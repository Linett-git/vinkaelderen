# Lad Claude læse etiketterne: opsætning

Vinkælderen sender fotoet af etiketten til jeres egen lille mellemstation hos Cloudflare. Mellemstationen sender det videre til Claude og sender svaret tilbage til appen.
API-nøglen ligger kun som hemmelighed hos Cloudflare. Den kommer aldrig i appen, på GitHub eller i en chat.

## 1. Konto hos Anthropic (platform.claude.com)
1. Opret en konto på https://platform.claude.com med din e-mail, til dig selv.
2. Gå til Billing (https://platform.claude.com/spending/billing), vælg **Buy credits**, og køb $5 (ca. 35 kr. plus moms).
   Slå **ikke** auto-reload til. Så kan der aldrig bruges mere end puljen. En pulje på $5 rækker til flere tusind fotos.
3. Gå til API keys og opret en nøgle med navnet "vinkaelder". Nøglen vises kun én gang. Lad siden stå åben, til den er sat ind hos Cloudflare (trin 2.4).

## 2. Konto hos Cloudflare (gratis)
1. Opret en gratis konto på https://dash.cloudflare.com.
2. Gå til Workers & Pages, vælg Create, og start fra "Hello World". Kald mellemstationen "vinkaelder-claude".
3. Tryk Edit code, erstat alt med indholdet af worker.js fra GitHub, og tryk Deploy.
4. Gå til Settings og derefter Variables and Secrets, og tilføj to hemmeligheder (type Secret):
   - CLAUDE_KEY: nøglen fra Anthropic (sæt den kun ind her)
   - APP_CODE: en kode, du selv finder på, fx tre ord med tal
5. Send adressen til mig (den ender på workers.dev). Den er ikke hemmelig. Koden og nøglen må du ikke sende.

## 3. På telefonen
Åbn Vinkælderen, scroll ned til "Etiketlæsning med Claude", skriv koden, og tryk Gem.

## Sådan er det beskyttet
- Mellemstationen svarer kun, når koden er rigtig. Koden står kun på jeres telefoner.
- Puljen hos Anthropic sætter et loft over, hvad det kan koste.
- Fotos gemmes ikke hos Cloudflare. Anthropic sletter API-data inden for 30 dage.
- Uden internet, eller hvis Claude ikke svarer, læser telefonen selv etiketten som før.
