# Catarina RH — verificación del canal WhatsApp de prueba

Fecha: 15 de diciembre de 2026

Estado: **VM publicada; callback de Meta pendiente; salida de Catarina apagada**.

## Resultado

- Trainmex conectó la integración **WhatsApp Business** de Replit. El transporte
  de salida ahora usa `@replit/connectors-sdk`, que inyecta la autorización
  sin copiar el token de Meta a logs o código.
- Una lectura GET por el conector confirmó que el ID telefónico configurado en
  Replit coincide con el número de prueba visible en Meta. No se expuso ningún
  identificador, token ni respuesta completa de la API.
- La captura de Meta muestra `messages` suscrito y el callback del Replit actual.
  El botón **Probar** entregó un POST de muestra al desarrollo: HTTP 200,
  `active: 0`, `denied: 1`, `outbound: false`. El remitente era de ejemplo; no
  produjo operación de negocio ni envío.
- Los intentos reales de mensaje entrante anteriores a seleccionar el destinatario
  no aparecieron en los logs de desarrollo. Meta envió después una plantilla al
  teléfono elegido; aún no se ha recibido una respuesta a esa plantilla.
- Se retiraron las variables temporales de salida de desarrollo y se confirmó
  que también están ausentes en producción. Catarina permanece con salida OFF.
- El app quedó publicado como VM con build exitoso y visibilidad pública. La raíz
  respondió HTTP 200. La ruta del webhook respondió 403 a un verify token
  deliberadamente inválido, el resultado esperado. Los Secrets de producción
  requeridos están presentes; no se expusieron sus valores.
- URL publicada verificada: `https://catarina-rh.replit.app`. Meta aún debe
  actualizar su callback de desarrollo a la ruta publicada.

## Verificaciones

| Verificación | Resultado |
|---|---|
| Conector WhatsApp Business | GET de teléfono de prueba PASS; el token no se leyó |
| Callback desde Meta | POST de muestra firmado, HTTP 200 |
| Remitente de muestra | Denegado; sin gestión ni envío |
| Entrada real de WhatsApp | Pendiente; Meta aún apunta al callback de desarrollo |
| Mensaje enviado por Catarina | Ninguno |
| `test:outbound` | PASS, 6 grupos; solo solicitudes simuladas |
| `test:preactivation` | PASS, 13 grupos |
| `test:webhook:e2e` | PASS, 6 grupos; HMAC y SQL simulados |
| `test:integral` | PASS, 12 grupos |
| `check` / `build` | PASS, 0 errores y 0 avisos / PASS |
| Neon y Secrets | Sin escrituras ni cambios |
| Publicación | VM, build exitoso, ruta pública comprobada |

## Siguiente paso controlado

Meta todavía apunta al callback de desarrollo. Actualiza la URL a
`https://catarina-rh.replit.app/api/whatsapp/webhook`, conserva el verify token
guardado en Replit Secrets y confirma `messages`. No compartas ese token en chat.
Después de que Meta confirme la configuración, se verifica una entrada real y,
con la autorización de una respuesta ya concedida, se habilita temporalmente el
envío para ese destino; los controles se apagan inmediatamente después. Una
aceptación HTTP de Meta no prueba que el teléfono haya recibido el mensaje.

Si el mensaje real no llega al callback público, no se harán reintentos de
envío. Se revisarán la entrega del webhook y la suscripción antes de volver a
habilitar la salida.
