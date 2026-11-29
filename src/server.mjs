// Server delle chiamate: riceve i webhook di Twilio, riconosce l'attività dal numero chiamato e
// collega l'audio al modello. Serve anche il pannello, così si può provare tutto con un solo processo.
import http from 'node:http';
import { randomBytes } from 'node:crypto';
import { WebSocketServer } from 'ws';
import { CONFIG, googleConfigurato } from './config.mjs';
import { ChiamataTwilio } from './twilio-stream.mjs';
import { gestisciV1, preriscalda } from './v1-realtime.mjs';
import { elenca, perNumero, conSupabase } from './db.mjs';
import { gestisciPannello } from './rotte-pannello.mjs';

if (CONFIG.urlPubblico && !process.env.SEGRETO) console.warn('⚠️ Manca SEGRETO: il webhook ha un indirizzo facile da indovinare.');
if (!CONFIG.adminPassword) console.warn('⚠️ Manca ADMIN_PASSWORD: il pannello amministratore è disattivato.');
if (!conSupabase) console.warn('⚠️ Supabase non configurato: uso il file locale (va bene solo per provare).');

const gettoni = new Map(); // gettone monouso per il WebSocket → { azienda, scade }
const xml = (s) => String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));
const risposta = (res, codice, tipo, testo) => { res.writeHead(codice, { 'Content-Type': tipo }); res.end(testo); };
const dillo = (msg) => `<?xml version="1.0" encoding="UTF-8"?><Response><Say language="it-IT">${xml(msg)}</Say></Response>`;

async function corpoForm(req) {
  let s = '';
  for await (const c of req) { s += c; if (s.length > 200000) throw new Error('richiesta troppo grande'); }
  return Object.fromEntries(new URLSearchParams(s));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    // Twilio: chiamata in arrivo
    if (req.method === 'POST' && url.pathname === `/twilio/${CONFIG.segreto}/voce`) {
      const p = await corpoForm(req);
      let azienda = await perNumero(p.To);
      if (!azienda) { const tutte = await elenca(); if (tutte.length === 1) azienda = tutte[0]; } // con una sola attività non serve il numero
      if (!azienda) {
        console.log(`📞 ${p.CallSid}: nessuna attività per il numero ${p.To}`);
        return risposta(res, 200, 'text/xml', dillo('Questo numero non è ancora attivo. Ci scusi.'));
      }
      console.log(`📞 ${p.CallSid} da ${p.From} → ${azienda.nome}`);
      await preriscalda(p.CallSid, p.From, azienda); // intanto il telefono squilla e il saluto si prepara
      const g = randomBytes(12).toString('hex');
      gettoni.set(g, { azienda, scade: Date.now() + 60000 });
      const host = CONFIG.urlPubblico ? new URL(CONFIG.urlPubblico).host : req.headers.host;
      return risposta(res, 200, 'text/xml', `<?xml version="1.0" encoding="UTF-8"?>
<Response><Connect><Stream url="wss://${xml(host)}/media/${g}">
<Parameter name="from" value="${xml(p.From)}"/><Parameter name="to" value="${xml(p.To)}"/>
</Stream></Connect></Response>`);
    }

    if (req.method === 'GET' && url.pathname === '/salute') {
      return risposta(res, 200, 'application/json', JSON.stringify({ ok: true, supabase: conSupabase, openai: Boolean(CONFIG.openaiKey), google: googleConfigurato() }));
    }

    if (await gestisciPannello(req, res, url)) return;
    risposta(res, 404, 'text/plain', 'Non trovato');
  } catch (e) {
    console.error(e);
    if (url.pathname.endsWith('/voce')) return risposta(res, 200, 'text/xml', dillo('Ci scusi, al momento non riusciamo a rispondere. Riprovi tra poco.'));
    risposta(res, 500, 'text/plain', 'Errore');
  }
});

// Audio della telefonata
const wss = new WebSocketServer({ noServer: true });
server.on('upgrade', (req, socket, head) => {
  const [, primo, gettone] = new URL(req.url, 'http://x').pathname.split('/');
  const g = gettoni.get(gettone);
  if (primo !== 'media' || !g || g.scade < Date.now()) { socket.write('HTTP/1.1 403 Forbidden\r\n\r\n'); return socket.destroy(); }
  gettoni.delete(gettone);
  wss.handleUpgrade(req, socket, head, (ws) => gestisciV1(new ChiamataTwilio(ws, '1'), g.azienda));
});
setInterval(() => { for (const [g, v] of gettoni) if (v.scade < Date.now()) gettoni.delete(g); }, 60000).unref();

server.listen(CONFIG.porta, () => console.log(`Receptionist in ascolto sulla porta ${CONFIG.porta}`));
