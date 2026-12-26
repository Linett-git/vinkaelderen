// Vinkælderen: lille mellemstation hos Cloudflare, der lader Claude læse et etiketfoto.
// Indstillinger i Cloudflare (Settings > Variables and Secrets), begge som "Secret":
//   CLAUDE_KEY  API-nøglen fra platform.claude.com (indsættes KUN her)
//   APP_CODE    en kode, I selv finder på; den skrives ind i appen på hver telefon
// Valgfri (almindelig variabel): MODEL, fx "claude-haiku-5-5"
// Fotoet gemmes ikke her. Det sendes til Claude, og svaret sendes tilbage til appen.
// Version 3

const ORIGIN_DEFAULT = 'https://linett-git.github.io';
const PROMPT = `Du ser et foto af en vinetiket (forside eller bagside). Læs kun etiketten på den forreste flaske i midten af billedet. Ignorer andre flasker i baggrunden eller i siderne.
Svar KUN med ét JSON-objekt, uden forklaring og uden kodeblok. Brug tom streng, hvis du ikke er sikker. Gæt aldrig.
{"navn":"vinens navn eller cuvée","producent":"producent, domæne eller château","aargang":"årstal med 4 cifre","type":"rød|hvid|rosé|mousserende|dessert|hedvin","land":"land på dansk, fx Frankrig","region":"appellation eller område, fx Vacqueyras","druer":"druer adskilt af komma","ord":"de vigtigste ord på netop denne etiket, adskilt af mellemrum"}
Regler: Årgangen kan stå på en lille halsetiket øverst på flasken. Et grundlæggelsesår (fx "fondata", "depuis", "since", "seit", "est.") er aldrig årgangen. Byen i aftapperens adresse er ikke regionen. Standardtekst som "mis en bouteille", "appellation contrôlée" og "non filtré" er aldrig navnet. Appellationen alene er ikke navnet. Har vinen ikke et særskilt navn, så brug producentens navn som navn. Skriv navne med almindelige store og små bogstaver.`;
const FIELDS = ['navn', 'producent', 'aargang', 'type', 'land', 'region', 'druer', 'ord'];
const clean = s => String(s || '').replace(/\s+/g, '').toLowerCase();

export default {
  async fetch(req, env) {
    const ORIGIN = env.ORIGIN || ORIGIN_DEFAULT;
    const cors = { 'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin' };
    const fail = (msg, status) => Response.json({ error: msg }, { status, headers: cors });
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    // Tjek uden hemmeligheder: viser kun om de to indstillinger findes.
    if (req.method === 'GET') return Response.json({ version: 3, CLAUDE_KEY: !!env.CLAUDE_KEY, APP_CODE: !!env.APP_CODE }, { headers: cors });
    if (req.method !== 'POST') return fail('Kun POST', 405);
    const origin = req.headers.get('Origin');
    if (origin && origin !== ORIGIN) return fail('Ikke tilladt', 403);
    let body; try { body = await req.json() } catch { return fail('Forkert data', 400) }
    if (!env.APP_CODE) return fail('APP_CODE mangler i Cloudflare', 500);
    if (!env.CLAUDE_KEY) return fail('CLAUDE_KEY mangler i Cloudflare', 500);
    // Koden beskytter mod fremmede. Mellemrum og store/små bogstaver betyder ikke noget.
    if (!safeEqual(clean(body.code), clean(env.APP_CODE))) return fail('forkert kode', 401);
    const img = String(body.image || '');
    if (!img) return fail('billedet mangler', 400);
    if (img.length > 4_500_000) return fail('billedet er for stort', 413);
    if (!/^[A-Za-z0-9+/=]+$/.test(img.slice(0, 200))) return fail('billedet er ikke et JPEG-billede', 400);

    const model = env.MODEL || 'claude-haiku-5-5';
    const ask = thinkingOff => fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': String(env.CLAUDE_KEY).trim(), 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model, max_tokens: thinkingOff ? 1500 : 6000,
        ...(thinkingOff ? { thinking: { type: 'disabled' } } : {}),
        messages: [{ role: 'user', content: [
          { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: img } },
          { type: 'text', text: PROMPT }] }]
      })
    });
    let r, t;
    try {
      r = await ask(true); t = await r.text();
      // Afviser modellen indstillingen for tænkning, så prøv igen uden og med mere plads.
      if (r.status === 400 && /thinking/i.test(t)) { r = await ask(false); t = await r.text() }
    } catch (e) { return fail('Claude kunne ikke nås', 502) }
    if (!r.ok) {
      let msg = ''; try { msg = JSON.parse(t).error.message || '' } catch {}
      const why = r.status === 401 ? 'nøglen virker ikke (tjek CLAUDE_KEY i Cloudflare)'
        : r.status === 403 ? 'nøglen har ikke adgang'
        : /credit|balance|billing/i.test(msg) ? 'puljen hos Anthropic er brugt op'
        : r.status === 404 ? 'modellen ' + model + ' findes ikke'
        : r.status === 413 ? 'billedet er for stort'
        : r.status === 429 ? 'for mange forespørgsler lige nu, prøv igen om lidt'
        : r.status >= 500 ? 'Claude har travlt lige nu, prøv igen om lidt'
        : 'Claude afviste forespørgslen (' + r.status + ': ' + msg.slice(0, 120) + ')';
      return fail(why, 502);
    }
    let j; try { j = JSON.parse(t) } catch { return fail('uforståeligt svar fra Claude', 502) }
    const text = (j.content || []).filter(c => c.type === 'text').map(c => c.text || '').join('');
    const m = text.match(/\{[\s\S]*\}/); let o = null; try { o = m ? JSON.parse(m[0]) : null } catch {}
    if (!o) return fail(j.stop_reason === 'max_tokens' ? 'Claudes svar blev afbrudt' : 'Claude svarede ikke med felter', 422);
    const out = {}; for (const k of FIELDS) out[k] = typeof o[k] === 'string' ? o[k].trim().slice(0, 300) : (typeof o[k] === 'number' ? String(o[k]) : '');
    if (!FIELDS.slice(0, 7).some(k => out[k])) return fail('Claude kunne ikke læse noget på etiketten', 422);
    return Response.json(out, { headers: cors });
  }
};

function safeEqual(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0 }
