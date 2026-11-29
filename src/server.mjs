// Server: riceve le chiamate Twilio, riconosce l'attività dal numero chiamato, e serve il pannello.
import http from 'node:http';
import { randomBytes, createHmac, timingSafeEqual } from 'node:crypto';
import { WebSocketServer } from 'ws';
import { CONFIG, googleConfigurato } from './config.mjs';
import { ChiamataTwilio } from './twilio-stream.mjs';
import { gestisciV1, preriscalda } from './v1-realtime.mjs';
import { elenca, perId, perToken, perNumero, crea, aggiorna, elimina } from './db.mjs';
import { nuovaAzienda, TIPI } from './modelli.mjs';
import { paginaLogin, paginaAdmin, paginaAzienda } from './pannello.mjs';
import { urlAutorizzazione, collega } from './google.mjs';

if (CONFIG.urlPubblico && !process.env.SEGRETO) console.warn('⚠️ Manca SEGRETO nel .env: il webhook ha un indirizzo facile da indovinare.');
if (!CONFIG.adminPassword) console.warn('⚠️ Manca ADMIN_PASSWORD nel .env: il pannello amministratore è disattivato.');

const gettoni = new Map(); // gettone monouso per il WebSocket → { aziendaId, scade }
const xml = (s) => String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));

const firma = (v) => createHmac('sha256', CONFIG.adminPassword + CONFIG.segreto).update(v).digest('hex');
const sessioneAdmin = () => firma('admin');
const uguali = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
function èAdmin(req) {
  if (!CONFIG.adminPassword) return false;
  const c = /(?:^|;\s*)sess=([a-f0-9]+)/.exec(req.headers.cookie || '');
  return Boolean(c) && uguali(c[1], sessioneAdmin());
}

async function corpo(req) {
  let s = '';
  for await (const c of req) { s += c; if (s.length > 200000) throw new Error('richiesta troppo grande'); }
  return Object.fromEntries(new URLSearchParams(s));
}

// "09:00-13:00, 15:00-19:00" → [["09:00","13:00"],["15:00","19:00"]]
function leggiFasce(testo) {
  const out = [];
  for (const m of String(testo || '').matchAll(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/g)) {
    const [h1, m1, h2, m2] = m.slice(1).map(Number);
    if (h1 < 24 && h2 <= 24 && m1 < 60 && m2 < 60 && h1 * 60 + m1 < h2 * 60 + m2) {
      out.push([`${String(h1).padStart(2, '0')}:${m1 === 0 ? '00' : String(m1).padStart(2, '0')}`, `${String(h2).padStart(2, '0')}:${String(m2).padStart(2, '0')}`]);
    }
  }
  return out;
}

function leggiServizi(testo) {
  return String(testo || '').split('\n').map((r) => r.trim()).filter(Boolean).map((r) => {
    const [nome, durata] = r.split('|').map((x) => x.trim());
    return { nome: nome.slice(0, 80), durata: Math.min(480, Math.max(5, parseInt(durata, 10) || 30)) };
  }).slice(0, 30);
}

const fusoValido = (f) => { try { new Intl.DateTimeFormat('it', { timeZone: f }); return true; } catch { return false; } };
const intero = (v, min, max, d) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d; };
const taglia = (s, n) => String(s ?? '').trim().slice(0, n);

function salvaDalForm(a, p, admin) {
  if (p.applicaModello) {
    const base = nuovaAzienda({ nome: a.nome, tipo: p.tipo });
    return aggiorna(a.id, { tipo: base.tipo, servizi: base.servizi, orari: base.orari, capacita: base.capacita, passo: base.passo });
  }
  if (p.scollega) return aggiorna(a.id, { google: null });
  const patch = {};
  if ('nome' in p) {
    Object.assign(patch, {
      nome: taglia(p.nome, 80) || a.nome,
      tipo: TIPI[p.tipo] ? p.tipo : a.tipo,
      info: taglia(p.info, 4000),
      servizi: leggiServizi(p.servizi).length ? leggiServizi(p.servizi) : a.servizi,
      capacita: intero(p.capacita, 1, 100, a.capacita),
      passo: intero(p.passo, 5, 120, a.passo),
      preavvisoMin: intero(p.preavvisoMin, 0, 10080, a.preavvisoMin),
      fuso: fusoValido(p.fuso) ? p.fuso : a.fuso,
      assistente: taglia(p.assistente, 30) || a.assistente,
      genere: p.genere === 'm' ? 'm' : 'f',
      voce: ['marin', 'cedar', 'coral', 'shimmer', 'ash', 'echo'].includes(p.voce) ? p.voce : a.voce,
      saluto: taglia(p.saluto, 300),
      orari: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((g) => [g, leggiFasce(p[`g${g}`])])),
    });
    if (admin && 'numero' in p) patch.numero = taglia(p.numero, 20);
  }
  if ('calendarioId' in p) patch.calendarioId = taglia(p.calendarioId, 200) || 'primary';
  return aggiorna(a.id, patch);
}

const nuovoGettone = (aziendaId) => {
  const g = randomBytes(12).toString('hex');
  gettoni.set(g, { aziendaId, scade: Date.now() + 60000 });
  return g;
};

const risposta = (res, codice, tipo, testo, extra = {}) => { res.writeHead(codice, { 'Content-Type': tipo, ...extra }); res.end(testo); };
const html = (res, testo, extra) => risposta(res, 200, 'text/html; charset=utf-8', testo, extra);
const vai = (res, dove, extra = {}) => { res.writeHead(303, { Location: dove, ...extra }); res.end(); };
const dillo = (msg) => `<?xml version="1.0" encoding="UTF-8"?><Response><Say language="it-IT">${xml(msg)}</Say></Response>`;

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const percorso = url.pathname;
  try {
    // ── Twilio: chiamata in arrivo ──
    if (req.method === 'POST' && percorso === `/twilio/${CONFIG.segreto}/voce`) {
      const p = await corpo(req);
      let azienda = perNumero(p.To);
      if (!azienda && elenca().length === 1) azienda = elenca()[0]; // con una sola attività non serve il numero
      if (!azienda) {
        console.log(`📞 ${p.CallSid}: nessuna attività per il numero ${p.To}`);
        return risposta(res, 200, 'text/xml', dillo('Questo numero non è ancora attivo. Ci scusi.'));
      }
      console.log(`📞 ${p.CallSid} da ${p.From} → ${azienda.nome}`);
      await preriscalda(p.CallSid, p.From, azienda);
      const host = CONFIG.urlPubblico ? new URL(CONFIG.urlPubblico).host : req.headers.host;
      return risposta(res, 200, 'text/xml', `<?xml version="1.0" encoding="UTF-8"?>
<Response><Connect><Stream url="wss://${xml(host)}/media/${nuovoGettone(azienda.id)}">
<Parameter name="from" value="${xml(p.From)}"/><Parameter name="to" value="${xml(p.To)}"/>
</Stream></Connect></Response>`);
    }

    if (req.method === 'GET' && percorso === '/salute') {
      return risposta(res, 200, 'application/json', JSON.stringify({ ok: true, aziende: elenca().length, openai: Boolean(CONFIG.openaiKey), google: googleConfigurato() }));
    }

    // ── Pannello amministratore ──
    if (percorso === '/admin') {
      if (!CONFIG.adminPassword) return risposta(res, 503, 'text/plain', 'Imposta ADMIN_PASSWORD nel file .env');
      if (req.method === 'POST') {
        const p = await corpo(req);
        if (p.password !== undefined) {
          if (uguali(firma(p.password), firma(CONFIG.adminPassword))) {
            return vai(res, '/admin', { 'Set-Cookie': `sess=${sessioneAdmin()}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000${CONFIG.urlPubblico.startsWith('https') ? '; Secure' : ''}` });
          }
          return html(res, paginaLogin('Password sbagliata'));
        }
        if (!èAdmin(req)) return vai(res, '/admin');
        if (p.crea) { crea({ nome: taglia(p.nome, 80), numero: taglia(p.numero, 20), tipo: p.tipo }); return html(res, paginaAdmin(elenca(), 'Attività creata. Manda al cliente il suo link.')); }
        if (p.elimina) { elimina(p.elimina); return html(res, paginaAdmin(elenca(), 'Attività eliminata.')); }
        return vai(res, '/admin');
      }
      return html(res, èAdmin(req) ? paginaAdmin(elenca()) : paginaLogin());
    }

    // ── Pannello dell'attività: /a/<token> ──
    const m = /^\/a\/([a-f0-9]+)$/.exec(percorso);
    if (m) {
      const a = perToken(m[1]);
      if (!a) return risposta(res, 404, 'text/plain', 'Pagina non trovata');
      if (req.method === 'POST') {
        const nuova = salvaDalForm(a, await corpo(req), èAdmin(req));
        return html(res, paginaAzienda(nuova, { admin: èAdmin(req), messaggio: 'Salvato.' }));
      }
      return html(res, paginaAzienda(a, { admin: èAdmin(req), messaggio: url.searchParams.get('ok') ? 'Google Calendar collegato.' : url.searchParams.get('errore') ? 'Collegamento non riuscito, riprova.' : '' }));
    }

    // ── Google Calendar: collegamento ──
    if (req.method === 'GET' && percorso === '/google/collega') {
      const a = perToken(url.searchParams.get('t'));
      if (!a || !googleConfigurato()) return risposta(res, 404, 'text/plain', 'Non disponibile');
      return vai(res, urlAutorizzazione(a.token));
    }
    if (req.method === 'GET' && percorso === '/google/callback') {
      const a = perToken(url.searchParams.get('state'));
      if (!a) return risposta(res, 400, 'text/plain', 'Richiesta non valida');
      if (!url.searchParams.get('code')) return vai(res, `/a/${a.token}?errore=1`);
      try { await collega(a, url.searchParams.get('code')); } catch (e) { console.error(e.message); return vai(res, `/a/${a.token}?errore=1`); }
      return vai(res, `/a/${a.token}?ok=1`);
    }

    risposta(res, 404, 'text/plain', 'Non trovato');
  } catch (e) {
    console.error(e);
    if (percorso.endsWith('/voce')) return risposta(res, 200, 'text/xml', dillo('Ci scusi, al momento non riusciamo a rispondere. Riprovi tra poco.'));
    risposta(res, 500, 'text/plain', 'Errore');
  }
});

// ── WebSocket dell'audio ──
const wss = new WebSocketServer({ noServer: true });
server.on('upgrade', (req, socket, head) => {
  const [, primo, gettone] = new URL(req.url, 'http://x').pathname.split('/');
  const g = gettoni.get(gettone);
  if (primo !== 'media' || !g || g.scade < Date.now()) { socket.write('HTTP/1.1 403 Forbidden\r\n\r\n'); return socket.destroy(); }
  gettoni.delete(gettone);
  const azienda = perId(g.aziendaId);
  if (!azienda) { socket.write('HTTP/1.1 404 Not Found\r\n\r\n'); return socket.destroy(); }
  wss.handleUpgrade(req, socket, head, (ws) => gestisciV1(new ChiamataTwilio(ws, '1'), azienda));
});
setInterval(() => { for (const [g, v] of gettoni) if (v.scade < Date.now()) gettoni.delete(g); }, 60000).unref();

server.listen(CONFIG.porta, () => console.log(`Receptionist in ascolto sulla porta ${CONFIG.porta} — ${elenca().length} attività`));
