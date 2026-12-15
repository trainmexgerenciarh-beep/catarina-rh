---
name: Meta webhook live mode
description: Replit publishing and Meta app mode independently control real WhatsApp webhook delivery.
---

Publishing Catarina on Replit makes its callback URL reachable, but it does not publish the separate Meta app. Meta's developer dashboard warns that an unpublished app receives only test webhooks from its app panel; real production events require the Meta app to be live. Keep these two publication states distinct.

**Why:** The user published the Replit app, but Meta still showed its own app as unpublished and warned that real webhook events would not be integrated.

**How to apply:** First verify the public Replit callback and `messages` subscription. Then have the owner complete Meta's app publication requirements before testing a real inbound message. Keep Catarina's outbound gates off until the callback passes Meta verification.
