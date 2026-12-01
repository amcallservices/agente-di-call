// Chiamate in entrata dal numero italiano di Zadarma, senza passare da Twilio.
// Zadarma inoltra la chiamata (SIP) a OpenAI; OpenAI avvisa questo server con un webhook ("realtime.call.incoming"),
// il server la accetta con le istruzioni dell'attività e poi la segue da un secondo canale (sideband): trascrizione,
// strumenti (prenota, salva esito…), crediti e registro funzionano con lo stesso codice delle chiamate Twilio.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import WebSocket from 'ws';
import { CONFIG, DATI } from './config.mjs';
import { perNumero, elenca } from './db.mjs';
import { puòChiamare, qualitaDa } from './crediti.mjs';
import { modelloDi } from './volume.mjs';
import { saluto } from './persona.mjs';
import { aziendaDaRiga, chiusaSip } from './uscita.mjs';
import { richiestaInAttesa, prendiRichiesta, finitaSip } from './zadarma.mjs';
import { aggiorna } from './db.mjs';
import { gestisciV1, configurazioneSessione, registraSessione } from './v1-realtime.mjs';

const cartellaLog = join(DATI, 'registrazioni');
try { mkdirSync(cartellaLog, { recursive: true }); } catch {}

export const sipPronto = () => Boolean(CONFIG.openaiKey && process.env.OPENAI_WEBHOOK_SECRET);

// ── Firma del webhook (Standard Webhooks: webhook-id, webhook-timestamp, webhook-signature "v1,<base64>") ──
export function firmaValida(intestazioni, corpo, segreto = process.env.OPENAI_WEBHOOK_SECRET || '', adesso = Date.now()) {
  if (!segreto) return false;
  const id = intestazioni['webhook-id'], ts = intestazioni['webhook-timestamp'], firme = intestazioni['webhook-signature'];
  if (!id || !ts || !firme) return false;
  if (Math.abs(adesso / 1000 - Number(ts)) > 300) return false; // vecchio di più di 5 minuti: respinto
  const chiave = Buffer.from(segreto.replace(/^whsec_/, ''), 'base64');
  const atteso = createHmac('sha256', chiave).update(`${id}.${ts}.${corpo}`).digest();
  return String(firme).split(' ').some((f) => {
    const [v, b64] = f.split(',');
    if (v !== 'v1' || !b64) return false;
    const ricevuta = Buffer.from(b64, 'base64');
    return ricevuta.length === atteso.length && timingSafeEqual(ricevuta, atteso);
  });
}

// ── Numeri nelle intestazioni SIP ──
// "sip:+390575123456@host", "0575 123456", "390575123456", "3331234567" → +39…
export function numeroDaSip(testo) {
  const out = [];
  for (const m of String(testo || '').matchAll(/\+?\d[\d\s().-]{6,}\d/g)) {
    const d = m[0].replace(/[^\d+]/g, '');
    let n = d;
    if (!n.startsWith('+')) {
      if (/^00\d{8,}$/.test(n)) n = '+' + n.slice(2);
      else if (/^39\d{9,11}$/.test(n)) n = '+' + n;
      else if (/^0\d{5,10}$/.test(n)) n = '+39' + n;
      else if (/^3\d{8,9}$/.test(n)) n = '+39' + n;
      else if (/^[1-9]\d{10,14}$/.test(n)) n = '+' + n;
    }
    if (/^\+\d{8,15}$/.test(n) && !out.includes(n)) out.push(n);
  }
  return out;
}
const intest = (lista, nome) => (lista || []).filter((h) => String(h.name).toLowerCase() === nome).map((h) => String(h.value));
// L'attività chiamata: si provano i numeri trovati nelle intestazioni (non From, non Via/Call-ID); con una sola attività non serve
export async function attivitaDaSip(headers) {
  const lista = headers || [];
  const saltare = new Set(['from', 'via', 'call-id', 'cseq', 'user-agent', 'content-length', 'max-forwards', 'contact', 'allow', 'supported']);
  const ordine = ['to', 'p-called-party-id', 'diversion', 'history-info', 'x-called-number', 'x-original-to'];
  const ordinate = [...lista].sort((a, b) => {
    const ia = ordine.indexOf(String(a.name).toLowerCase()), ib = ordine.indexOf(String(b.name).toLowerCase());
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  });
  for (const h of ordinate) {
    if (saltare.has(String(h.name).toLowerCase())) continue;
    for (const n of numeroDaSip(h.value)) { const a = await perNumero(n); if (a) return { azienda: a, numero: n }; }
  }
  const tutte = await elenca();
  return tutte.length === 1 ? { azienda: tutte[0], numero: '' } : { azienda: null, numero: '' };
}
export const chiamanteDaSip = (headers) => numeroDaSip(intest(headers, 'from').join(' '))[0] || (intest(headers, 'from')[0] || '').slice(0, 40);

// ── Chiamata vista dal codice di v1-realtime.mjs: stessa interfaccia di ChiamataTwilio, ma l'audio lo gestisce OpenAI ──
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const auth = () => ({ Authorization: `Bearer ${CONFIG.openaiKey}` });
export class ChiamataSip {
  constructor(callId, chiamante, a) {
    this.callId = callId; this.callSid = callId; this.streamSid = callId; // streamSid pieno = la chiamata va registrata
    this.chiamante = chiamante; this.parametri = { from: chiamante, to: a || '' };
    this.versione = 'sip'; this.t0 = Date.now(); this.msTwilio = 0; this.chiusa = false;
    this.alPartire = null; this.alAudio = null; this.allaFine = null; this.allaMarca = null;
    this.file = join(cartellaLog, `${new Date().toISOString().replace(/[:.]/g, '-')}-sip.log`);
  }
  get sta_parlando() { return false; } // il taglio quando il cliente parla sopra lo fa OpenAI da solo
  inviaAudio() {} marca() {} svuota() {}
  async finitoDiParlare() { await pausa(2500); } // non sappiamo quando l'audio è arrivato al telefono: margine fisso
  riaggancia() {
    if (this.chiusa) return;
    this.log('📴 il receptionist chiude la chiamata');
    fetch(`https://api.openai.com/v1/realtime/calls/${encodeURIComponent(this.callId)}/hangup`, { method: 'POST', headers: auth() }).catch(() => {});
    this.fine();
  }
  fine() { // una sola volta, sia che chiuda il cliente sia che chiuda l'assistente
    if (this.chiusa) return;
    this.chiusa = true;
    this.log('fine chiamata');
    this.allaFine?.();
  }
  log(...a) {
    const riga = `[${((Date.now() - this.t0) / 1000).toFixed(2)}s] ` + a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ');
    console.log(`vsip ${riga}`);
    try { appendFileSync(this.file, riga + '\n'); } catch {}
  }
}

// ── Webhook ──
const post = (percorso, corpo) => fetch(`https://api.openai.com/v1/realtime/calls/${percorso}`, { method: 'POST', headers: { ...auth(), 'Content-Type': 'application/json' }, body: corpo ? JSON.stringify(corpo) : undefined });
const senzaFormato = (conf) => { // via SIP il formato dell'audio lo negozia il telefono: non si indica
  const c = JSON.parse(JSON.stringify(conf));
  if (c.audio?.input) delete c.audio.input.format;
  if (c.audio?.output) delete c.audio.output.format;
  return c;
};

const giàViste = new Map(); // id del webhook → quando: OpenAI può consegnare lo stesso evento due volte
export async function gestisciWebhook(intestazioni, corpo) {
  if (!firmaValida(intestazioni, corpo)) return { codice: 401, testo: 'firma non valida' };
  let ev; try { ev = JSON.parse(corpo); } catch { return { codice: 400, testo: 'json non valido' }; }
  const id = intestazioni['webhook-id'] || ev.id;
  for (const [k, t] of giàViste) if (Date.now() - t > 3600000) giàViste.delete(k);
  if (giàViste.has(id)) return { codice: 200, testo: 'già gestito' };
  giàViste.set(id, Date.now());
  if (ev.type !== 'realtime.call.incoming') return { codice: 200, testo: 'ignorato' };
  // si risponde subito 200 a OpenAI; la chiamata si accetta (o rifiuta) subito dopo
  setImmediate(() => accetta(ev.data).catch((e) => console.error('SIP: errore', e.message)));
  return { codice: 200, testo: 'ok' };
}

async function accetta(d) {
  const callId = d?.call_id;
  if (!callId) return;
  const headers = d.sip_headers || [];
  console.log(`📞 SIP ${callId}: intestazioni`, JSON.stringify(headers.map((h) => [h.name, String(h.value).slice(0, 80)])));
  let { azienda, numero } = await attivitaDaSip(headers);
  let chiamante = chiamanteDaSip(headers);
  // chiamata in uscita passata da Zadarma: c'è una richiesta in attesa e la chiamata porta il numero del cliente (o non è di nessuna attività)
  let uscita = null;
  const attesa = richiestaInAttesa();
  if (attesa) {
    const cifre = String(attesa.riga.destinatario || '').replace(/\D/g, '').slice(-9);
    const testo = headers.map((h) => `${h.name}:${h.value}`).join(' ').replace(/\D/g, '');
    if ((cifre && testo.includes(cifre)) || !azienda) { uscita = prendiRichiesta(callId); }
  }
  if (uscita) { azienda = await aziendaDaRiga(uscita); chiamante = uscita.destinatario; numero = uscita.da || ''; await aggiorna(uscita.id, { callIdSip: callId }).catch(() => {}); }
  const rifiuta = async (motivo) => { console.log(`📞 SIP ${callId}: rifiutata (${motivo})`); await post(`${encodeURIComponent(callId)}/reject`, { status_code: 603 }).catch(() => {}); };
  if (!azienda) return rifiuta('nessuna attività per il numero chiamato');
  if (!uscita && !puòChiamare(azienda, 'entrata', qualitaDa(modelloDi(azienda, CONFIG.v1.modello)))) return rifiuta(`${azienda.nome} senza crediti o numero non attivo`);

  const res = await post(`${encodeURIComponent(callId)}/accept`, senzaFormato(configurazioneSessione(azienda, chiamante)));
  if (!res.ok) { console.error(`SIP ${callId}: accept ${res.status}`, (await res.text().catch(() => '')).slice(0, 300)); return; }
  console.log(`📞 SIP ${callId} da ${chiamante || '?'} → ${azienda.nome}${numero ? ` (${numero})` : ''}`);

  // canale laterale: da qui arrivano trascrizione ed eventi, e partono saluto e risposte agli strumenti
  const ws = new WebSocket(`wss://api.openai.com/v1/realtime?call_id=${encodeURIComponent(callId)}`, { headers: auth() });
  const s = { ws, azienda, pronta: false, inAttesa: [], eventi: [], tAperta: Date.now() };
  s.ascoltatore = (dati) => s.eventi.push(dati);
  ws.on('message', s.ascoltatore);
  ws.on('open', () => {
    ws.send(JSON.stringify({ type: 'response.create', response: { instructions: `Rispondi al telefono dicendo, con tono cordiale e naturale: "${saluto(azienda)}"` } }));
    s.pronta = true;
    for (const m of s.inAttesa) ws.send(m);
    s.inAttesa = [];
  });
  ws.on('error', () => {});
  registraSessione(callId, s);
  const chiamata = new ChiamataSip(callId, chiamante, numero);
  gestisciV1(chiamata, azienda);
  chiamata.log('📞 chiamata SIP', { callId, da: chiamante, a: numero });
  chiamata.alPartire();
  if (uscita) {
    const orig = chiamata.allaFine;
    chiamata.allaFine = () => { orig?.(); chiusaSip(uscita.id, Math.round((Date.now() - chiamata.t0) / 1000)).finally(() => finitaSip(uscita.id)); };
    chiamata.log('📤 chiamata in uscita via Zadarma', { riga: uscita.id, a: uscita.destinatario });
  }
  ws.on('close', () => chiamata.fine());
}
