// Server delle chiamate: riceve i webhook di Twilio, riconosce l'attività dal numero chiamato e
// collega l'audio al modello. Serve anche il pannello, così si può provare tutto con un solo processo.
import http from 'node:http';
import { randomBytes } from 'node:crypto';
import { WebSocketServer } from 'ws';
import { CONFIG, googleConfigurato } from './config.mjs';
import { ChiamataTwilio } from './twilio-stream.mjs';
import { gestisciV1, preriscalda } from './v1-realtime.mjs';
import { puòChiamare, qualitaDa, bloccoProva, MOTIVI } from './crediti.mjs'; // (numero virtuale e crediti)
import { modelloDi } from './volume.mjs';
import { elenca, perNumero, perToken, conSupabase } from './db.mjs';
import { paginaProvaBrowser } from './prova-browser.mjs';
import { gestisciPannello } from './rotte-pannello.mjs';
import { gestisciWebhook, sipPronto } from './sip-openai.mjs';
import { saldoZadarma, zadarmaPronto } from './zadarma.mjs';
import { aggiornaSpeseZadarma } from './zadarma-spese.mjs';
import { spedisciPreventivo } from './vendita.mjs';
import { aziendaDaRiga, avviaCoda, avanzaElenchi, fineChiamata, twilioPronto, recuperaInterrotte, riprendiCoda, riagganciaChiamata, rimandaEmail } from './uscita.mjs';
import { perId, aggiorna } from './db.mjs';

if (CONFIG.urlPubblico && !process.env.SEGRETO) console.warn('⚠️ Manca SEGRETO: il webhook ha un indirizzo facile da indovinare.');
if (!CONFIG.adminPassword) console.warn('⚠️ Manca ADMIN_PASSWORD: il pannello amministratore è disattivato.');
if (!conSupabase) console.warn('⚠️ Supabase non configurato: uso il file locale (va bene solo per provare).');

const gettoni = new Map(); // gettone monouso per il WebSocket → { azienda, scade }
const xml = (s) => String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));
const risposta = (res, codice, tipo, testo) => { res.writeHead(codice, { 'Content-Type': tipo }); res.end(testo); };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dillo = (msg) => `<?xml version="1.0" encoding="UTF-8"?><Response><Say language="it-IT">${xml(msg)}</Say></Response>`;

async function corpoForm(req) {
  let s = '';
  for await (const c of req) { s += c; if (s.length > 200000) throw new Error('richiesta troppo grande'); }
  return Object.fromEntries(new URLSearchParams(s));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    // OpenAI: chiamata in arrivo dal numero Zadarma (SIP). Serve il corpo grezzo per controllare la firma.
    if (req.method === 'POST' && url.pathname === `/openai/${CONFIG.segreto}/webhook`) {
      let corpo = '';
      for await (const c of req) { corpo += c; if (corpo.length > 200000) throw new Error('richiesta troppo grande'); }
      const r = await gestisciWebhook(req.headers, corpo);
      return risposta(res, r.codice, 'text/plain; charset=utf-8', r.testo);
    }

    // Twilio: chiamata in arrivo
    if (req.method === 'POST' && url.pathname === `/twilio/${CONFIG.segreto}/voce`) {
      const p = await corpoForm(req);
      // Chiamata di prova (Twilio chiama il cellulare): si comporta come se il cellulare avesse chiamato il numero Twilio
      if (/^outbound/.test(p.Direction || '')) { const da = p.From; p.From = p.To; p.To = da; }
      let azienda = await perNumero(p.To);
      if (!azienda) { const tutte = await elenca(); if (tutte.length === 1) azienda = tutte[0]; } // con una sola attività non serve il numero
      if (!azienda) {
        console.log(`📞 ${p.CallSid}: nessuna attività per il numero ${p.To}`);
        return risposta(res, 200, 'text/xml', dillo('Questo numero non è ancora attivo. Ci scusi.'));
      }
      if (!puòChiamare(azienda, 'entrata', qualitaDa(modelloDi(azienda, CONFIG.v1.modello)))) {
        console.log(`📞 ${p.CallSid}: ${azienda.nome} senza crediti`);
        return risposta(res, 200, 'text/xml', dillo('Il servizio non è al momento disponibile. La invitiamo a riprovare più tardi.'));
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

    // Chiamata di prova: Twilio chiama un cellulare e, quando risponde, parla l'assistente.
    // Serve TWILIO_ACCOUNT_SID e TWILIO_AUTH_TOKEN. Il numero da cui parte deve essere registrato su un'attività.
    if (req.method === 'GET' && url.pathname === `/prova/${CONFIG.segreto}`) {
      const sid = process.env.TWILIO_ACCOUNT_SID, token = process.env.TWILIO_AUTH_TOKEN;
      if (!sid || !token) return risposta(res, 503, 'text/plain; charset=utf-8', 'Mancano TWILIO_ACCOUNT_SID e TWILIO_AUTH_TOKEN su Railway.');
      const a = url.searchParams.get('a') || '', da = url.searchParams.get('da') || '';
      if (!/^\+\d{8,15}$/.test(a) || !(await perNumero(da))) return risposta(res, 400, 'text/plain; charset=utf-8', 'Usa ?a=<cellulare con +prefisso>&da=<numero Twilio registrato su un\'attività nel pannello>.');
      const corpo = new URLSearchParams({ To: a, From: da, Url: `${CONFIG.urlVoce}/twilio/${CONFIG.segreto}/voce`, Method: 'POST' });
      const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Calls.json`, { method: 'POST', headers: { Authorization: 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' }, body: corpo });
      const j = await r.json().catch(() => ({}));
      console.log(`📞 prova: ${da} → ${a}: ${r.status} ${j.status || j.message || ''}`);
      return risposta(res, r.ok ? 200 : 502, 'text/plain; charset=utf-8', r.ok ? 'Sto chiamando il tuo cellulare: rispondi tra pochi secondi.' : `Twilio ha rifiutato: ${j.message || r.status}`);
    }

    // Controllo dell'abilitazione OpenAI per le uscite SIP dirette: invia una richiesta volutamente incompleta, non chiama nessuno
    if (req.method === 'GET' && url.pathname === `/diagnosi/${CONFIG.segreto}/live`) {
      try {
        const r = await fetch('https://api.openai.com/v1/live/sessions', { method: 'POST', headers: { Authorization: `Bearer ${CONFIG.openaiKey}`, 'Content-Type': 'application/json' }, body: '{}' });
        const t = (await r.text()).slice(0, 400);
        return risposta(res, 200, 'application/json', JSON.stringify({ stato: r.status, risposta: t }));
      } catch (e) { return risposta(res, 200, 'application/json', JSON.stringify({ errore: e.message })); }
    }
    // Controllo delle chiavi Zadarma: legge il saldo (non cambia nulla)
    if (req.method === 'GET' && url.pathname === `/zadarma/${CONFIG.segreto}/saldo`) {
      try { return risposta(res, 200, 'application/json', JSON.stringify(await saldoZadarma())); } catch (e) { return risposta(res, 200, 'application/json', JSON.stringify({ errore: e.message })); }
    }
    // ── Chiamate in uscita (le prepara l'amministratore dal pannello; qui si eseguono) ──
    // Il pannello avvisa che c'è qualcosa in coda: si chiamano solo richieste già salvate dall'amministratore.
    if (req.method === 'POST' && url.pathname === `/uscita/${CONFIG.segreto}/avvia`) {
      await avanzaElenchi().catch((e) => console.error('elenchi:', e.message));
      return risposta(res, 200, 'text/plain; charset=utf-8', await avviaCoda());
    }
    if (req.method === 'POST' && url.pathname === `/uscita/${CONFIG.segreto}/chiudi`) {
      return risposta(res, 200, 'text/plain; charset=utf-8', await riagganciaChiamata(url.searchParams.get('id') || ''));
    }
    if (req.method === 'POST' && url.pathname === `/uscita/${CONFIG.segreto}/email`) {
      return risposta(res, 200, 'text/plain; charset=utf-8', await rimandaEmail(url.searchParams.get('id') || '', url.searchParams.get('email') || ''));
    }
    // Preventivi: il pannello (Vercel) fa rimandare la email da qui, dove c'è la posta
    if (req.method === 'POST' && url.pathname === `/preventivi/${CONFIG.segreto}/reinvia`) {
      const e = await spedisciPreventivo(url.searchParams.get('id') || '', { force: true }).catch((x) => ({ ok: false, errore: x.message }));
      return risposta(res, 200, 'text/plain; charset=utf-8', e.ok ? 'ok' : (e.errore || 'errore'));
    }
    // Twilio: la persona ha risposto
    const mpu = url.pathname.match(new RegExp(`^/twilio/${CONFIG.segreto}/uscita/([a-f0-9]+)$`));
    if (req.method === 'POST' && mpu) {
      const p = await corpoForm(req);
      const riga = await perId(mpu[1]);
      if (!riga || riga.riga !== 'uscita') return risposta(res, 200, 'text/xml', dillo('Ci scusi, abbiamo sbagliato numero.'));
      const azienda = await aziendaDaRiga(riga);
      console.log(`📞 uscita ${p.CallSid} → ${riga.contatto || riga.destinatario}`);
      await preriscalda(p.CallSid, p.To, azienda, 2500);
      const g = randomBytes(12).toString('hex');
      gettoni.set(g, { azienda, scade: Date.now() + 60000 });
      const host = CONFIG.urlPubblico ? new URL(CONFIG.urlPubblico).host : req.headers.host;
      return risposta(res, 200, 'text/xml', `<?xml version="1.0" encoding="UTF-8"?>
<Response><Connect><Stream url="wss://${xml(host)}/media/${g}"><Parameter name="from" value="${xml(p.To)}"/><Parameter name="to" value="${xml(p.From)}"/></Stream></Connect></Response>`);
    }
    // Twilio: la chiamata è finita (anche senza risposta)
    if (req.method === 'POST' && url.pathname === `/twilio/${CONFIG.segreto}/stato`) {
      const p = await corpoForm(req);
      const id = url.searchParams.get('id') || '';
      const riga = await perId(id);
      if (riga?.riga === 'uscita' && riga.stato === 'in_corso') {
        const mappa = { 'no-answer': 'senza_risposta', busy: 'senza_risposta', failed: 'fallita', canceled: 'fallita' };
        await aggiorna(id, { stato: mappa[p.CallStatus] || 'finita', durataS: Number(p.CallDuration) || 0 });
      } else if (riga?.riga === 'uscita') await aggiorna(id, { durataS: Number(p.CallDuration) || 0 });
      fineChiamata(id, p.CallStatus);
      return risposta(res, 200, 'text/plain', 'ok');
    }
    // Prova dal browser di una chiamata in uscita: tu fai la persona chiamata
    const mu = url.pathname.match(/^\/provauscita\/([a-f0-9]+)(\/avvia)?$/);
    if (mu) {
      const riga = await perToken(mu[1]);
      if (!riga || riga.riga !== 'uscita') return risposta(res, 404, 'text/plain; charset=utf-8', 'Pagina non trovata');
      const azienda = await aziendaDaRiga(riga);
      if (req.method === 'GET' && !mu[2]) return risposta(res, 200, 'text/html; charset=utf-8', paginaProvaBrowser({ ...azienda, nome: 'Prova chiamata in uscita' }, mu[1], { base: '/provauscita/', intro: `Qui fai la parte della persona che riceve la chiamata${riga.contatto ? ` (${esc(riga.contatto)})` : ''}: l'assistente parlerà per primo, come in una vera telefonata.` }));
      if (req.method === 'POST' && mu[2]) {
        { const blocco = bloccoProva(azienda, 'uscita', riga.qualita === 'alta' ? 'alta' : 'standard'); if (blocco) return risposta(res, 402, 'application/json', JSON.stringify({ errore: MOTIVI[blocco] })); }
        const callSid = 'CAweb' + randomBytes(8).toString('hex');
        await preriscalda(callSid, '+390000000000', azienda);
        const g = randomBytes(12).toString('hex');
        gettoni.set(g, { azienda, scade: Date.now() + 60000 });
        return risposta(res, 200, 'application/json', JSON.stringify({ gettone: g, callSid, numero: '' }));
      }
    }

    // Prova dal browser: pagina + avvio (gettone monouso per il WebSocket)
    const mt = url.pathname.match(/^\/test\/([A-Za-z0-9]+)(\/avvia)?$/);
    if (mt) {
      const azienda = await perToken(mt[1]);
      if (!azienda) return risposta(res, 404, 'text/plain; charset=utf-8', 'Pagina non trovata');
      if (req.method === 'GET' && !mt[2]) return risposta(res, 200, 'text/html; charset=utf-8', paginaProvaBrowser(azienda, mt[1]));
      if (req.method === 'POST' && mt[2]) {
        { const blocco = bloccoProva(azienda, 'entrata', qualitaDa(modelloDi(azienda, CONFIG.v1.modello))); if (blocco) return risposta(res, 402, 'application/json', JSON.stringify({ errore: MOTIVI[blocco] || 'Servizio non disponibile: controlla numero e crediti nella tua scheda' })); }
        const callSid = 'CAweb' + randomBytes(8).toString('hex');
        await preriscalda(callSid, '+390000000000', azienda);
        const g = randomBytes(12).toString('hex');
        gettoni.set(g, { azienda, scade: Date.now() + 60000 });
        return risposta(res, 200, 'application/json', JSON.stringify({ gettone: g, callSid, numero: azienda.numero || '' }));
      }
    }

    if (req.method === 'GET' && url.pathname === '/salute') {
      return risposta(res, 200, 'application/json', JSON.stringify({ ok: true, supabase: conSupabase, openai: Boolean(CONFIG.openaiKey), google: googleConfigurato(), twilio: twilioPronto(), sip: sipPronto(), zadarma: zadarmaPronto() }));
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

server.listen(CONFIG.porta, () => { console.log(`Receptionist in ascolto sulla porta ${CONFIG.porta}`); const spese = () => aggiornaSpeseZadarma().catch((e) => console.error('spese Zadarma:', e.message)); spese(); setInterval(spese, 15 * 60000).unref(); recuperaInterrotte().catch(() => {}); riprendiCoda().catch(() => {}); setInterval(() => { recuperaInterrotte().catch(() => {}); riprendiCoda().catch(() => {}); }, 15000); });
