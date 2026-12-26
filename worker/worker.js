// Vinkælderen: lille mellemstation hos Cloudflare, der lader Claude læse et etiketfoto.
// Indstillinger i Cloudflare (Settings > Variables and Secrets), alle som "Secret":
//   CLAUDE_KEY  API-nøglen fra platform.claude.com (indsættes KUN her)
//   APP_CODE    en kode, I selv finder på; den skrives ind i appen på hver telefon
// Valgfri (almindelig variabel): MODEL, fx "claude-haiku-5-5"
// Fotoet gemmes ikke her. Det sendes til Claude, og svaret sendes tilbage til appen.

const ORIGIN_DEFAULT = 'https://linett-git.github.io';
const PROMPT = `Du ser et foto af en vinetiket (forside eller bagside). Læs kun etiketten på den forreste flaske i midten af billedet. Ignorer andre flasker i baggrunden eller i siderne.
Svar KUN med JSON med disse felter. Brug tom streng, hvis du ikke er sikker. Gæt aldrig.
{"navn":"vinens navn eller cuvée","producent":"producent, domæne eller château","aargang":"årstal med 4 cifre","type":"rød|hvid|rosé|mousserende|dessert|hedvin","land":"land på dansk, fx Frankrig","region":"appellation eller område, fx Vacqueyras","druer":"druer adskilt af komma","ord":"de vigtigste ord på netop denne etiket, adskilt af mellemrum"}
Regler: Byen i aftapperens adresse er ikke regionen. Standardtekst som "mis en bouteille", "appellation contrôlée" og "non filtré" er aldrig navnet. Appellationen alene er ikke navnet. Har vinen ikke et særskilt navn, så brug producentens navn som navn. Skriv navne med almindelige store og små bogstaver.`;
const FIELDS = ['navn', 'producent', 'aargang', 'type', 'land', 'region', 'druer', 'ord'];

export default {
  async fetch(req, env) {
    const ORIGIN = env.ORIGIN || ORIGIN_DEFAULT;
    const cors = { 'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin' };
    const fail = (msg, status) => Response.json({ error: msg }, { status, headers: cors });
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (req.method !== 'POST') return fail('Kun POST', 405);
    const origin = req.headers.get('Origin');
    if (origin && origin !== ORIGIN) return fail('Ikke tilladt', 403);
    let body; try { body = await req.json() } catch { return fail('Forkert data', 400) }
    // Koden beskytter mod fremmede: appen og koden på GitHub er offentlige, men koden står kun på jeres telefoner.
    if (!env.APP_CODE || !safeEqual(String(body.code || ''), env.APP_CODE)) return fail('forkert kode', 401);
    const img = String(body.image || '');
    if (!img || img.length > 3_000_000 || !/^[A-Za-z0-9+/=]+$/.test(img.slice(0, 200))) return fail('Billedet mangler eller er for stort', 400);
    try {
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': env.CLAUDE_KEY, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model: env.MODEL || 'claude-haiku-5-5', max_tokens: 500, messages: [{ role: 'user', content: [
          { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: img } },
          { type: 'text', text: PROMPT }] }] })
      });
      if (!r.ok) {
        const t = await r.text();
        const why = r.status === 401 ? 'nøglen virker ikke' : /credit|balance/i.test(t) ? 'puljen hos Anthropic er brugt op' : 'Claude svarede ' + r.status;
        return fail(why, 502);
      }
      const j = await r.json();
      const text = (j.content || []).map(c => c.text || '').join('');
      const m = text.match(/\{[\s\S]*\}/); let o = {}; try { o = m ? JSON.parse(m[0]) : {} } catch {}
      const out = {}; for (const k of FIELDS) out[k] = typeof o[k] === 'string' ? o[k].trim().slice(0, 300) : '';
      return Response.json(out, { headers: cors });
    } catch (e) {
      return fail('Claude kunne ikke nås', 502);
    }
  }
};

function safeEqual(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0 }
