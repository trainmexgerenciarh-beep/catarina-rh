import {ReplitConnectors} from "@replit/connectors-sdk";

/** Two gates: explicit app approval AND explicit destination allowlist. */
type InteractiveButton = {id:string;title:string};
type InteractiveRow = {id:string;title:string;description?:string};
export type OutboundMessage =
  {to:string;kind:"text";text:string;lastInboundAt:number} |
  {to:string;kind:"template";name:string;language:string;components?:unknown[]} |
  {to:string;kind:"interactive";interactive:
    {type:"button";body:string;buttons:InteractiveButton[]} |
    {type:"list";body:string;buttonText:string;rows:InteractiveRow[]};lastInboundAt:number};
export class OutboundFailure extends Error{
  certainty:"RETRYABLE_REJECTED"|"PERMANENT_REJECTED"|"UNKNOWN";
  httpStatus:number|null;
  constructor(certainty:"RETRYABLE_REJECTED"|"PERMANENT_REJECTED"|"UNKNOWN",httpStatus:number|null=null){
    super("WHATSAPP_SEND_NOT_CONFIRMED");this.name="OutboundFailure";this.certainty=certainty;this.httpStatus=httpStatus;
  }
}
const connectorFetch:typeof fetch=async(input,init)=>{
  const target=input instanceof Request?new URL(input.url):new URL(input.toString());
  const connectors=new ReplitConnectors();
  return connectors.proxy("whatsapp-business",`${target.pathname}${target.search}`,{
    method:init?.method??"GET",headers:Object.fromEntries(new Headers(init?.headers).entries()),
    body:typeof init?.body==="string"?init.body:undefined,signal:init?.signal
  });
};
export async function sendWhatsApp(message:OutboundMessage,approval:{reviewed:true}|null=null,
  request:typeof fetch=connectorFetch) {
  if(!approval?.reviewed||process.env.WHATSAPP_OUTBOUND_APPROVED!=="true")
    return {status:"BLOCKED" as const,reason:"Salida desactivada; requiere revisión y autorización explícita"};
  const allow=(process.env.WHATSAPP_OUTBOUND_ALLOWLIST??"").split(",").map(v=>v.trim());
  if(!/^\d{8,15}$/.test(message.to)||!allow.includes(message.to))throw new Error("DESTINATION_NOT_APPROVED");
  const phoneId=process.env.WHATSAPP_PHONE_NUMBER_ID;
  if(!phoneId||!/^\d+$/.test(phoneId))throw new Error("WHATSAPP_CONFIGURATION_REQUIRED");
  if(message.kind!=="template"&&(!Number.isFinite(message.lastInboundAt)||message.lastInboundAt>Date.now()||
    Date.now()-message.lastInboundAt>=24*3600000))throw new Error("APPROVED_TEMPLATE_REQUIRED");
  if(message.kind==="template"&&(!/^[a-z0-9_]+$/.test(message.name)||!/^[a-z]{2}(?:_[A-Z]{2})?$/.test(message.language)))
    throw new Error("INVALID_TEMPLATE_CONFIGURATION");
  let body:Record<string,unknown>;
  if(message.kind==="text"){
    if(!message.text.trim()||message.text.length>4096)throw new Error("INVALID_TEXT_MESSAGE");
    body={type:"text",text:{body:message.text}};
  }else if(message.kind==="template"){
    body={type:"template",template:{name:message.name,language:{code:message.language},components:message.components??[]}};
  }else{
    const item=message.interactive;
    if(!item.body.trim()||item.body.length>1024)throw new Error("INVALID_INTERACTIVE_BODY");
    if(item.type==="button"){
      if(item.buttons.length<1||item.buttons.length>3||item.buttons.some(b=>
        !/^[A-Za-z0-9:_-]{1,256}$/.test(b.id)||!b.title.trim()||b.title.length>20))
        throw new Error("INVALID_INTERACTIVE_BUTTONS");
      body={type:"interactive",interactive:{type:"button",body:{text:item.body},
        action:{buttons:item.buttons.map(b=>({type:"reply",reply:{id:b.id,title:b.title}}))}}};
    }else{
      if(item.rows.length<1||item.rows.length>10||item.buttonText.length>20||
        !item.buttonText.trim()||item.rows.some(r=>!/^[A-Za-z0-9:_-]{1,256}$/.test(r.id)||
          !r.title.trim()||r.title.length>24||(r.description?.length??0)>72))
        throw new Error("INVALID_INTERACTIVE_LIST");
      body={type:"interactive",interactive:{type:"list",body:{text:item.body},
        action:{button:item.buttonText,sections:[{title:"Opciones",rows:item.rows}]} }};
    }
  }
  let r:Response;
  try{r=await request(`https://graph.facebook.com/v27.0/${phoneId}/messages`,{
      method:"POST",headers:{"content-type":"application/json"},
      signal:AbortSignal.timeout(10000),
      body:JSON.stringify({messaging_product:"whatsapp",to:message.to,...body})
    });}catch{throw new OutboundFailure("UNKNOWN");}
  if(!r.ok)throw new OutboundFailure(r.status===429?"RETRYABLE_REJECTED":r.status>=400&&r.status<500&&r.status!==408?
    "PERMANENT_REJECTED":"UNKNOWN",r.status);
  let result:unknown;
  try{result=await r.json();}catch{throw new OutboundFailure("UNKNOWN",r.status);}
  const receipt=(result as {messages?:{id?:unknown}[]})?.messages?.[0]?.id;
  if(typeof receipt!=="string"||!receipt)throw new OutboundFailure("UNKNOWN",r.status);
  return {status:"ACCEPTED" as const,messageId:receipt};
}
