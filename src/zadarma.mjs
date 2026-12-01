// Zadarma (numero italiano): chiamate in uscita. Il server chiede a Zadarma una richiamata "predicted":
// Zadarma chiama prima il cliente e, solo se risponde, lo collega al nostro interno, che inoltra la chiamata a OpenAI (SIP).
// Da lì la chiamata arriva al webhook come quelle in entrata e si riconosce perché c'è una richiesta in attesa (vedi sip-openai.mjs).
import { createHash, createHmac } from 'node:crypto';

const BASE = 'https://api.zadarma.com';
export const zadarmaPronto = () => Boolean(process.env.ZADARMA_KEY && process.env.ZADARMA_SECRET);

// Firma Zadarma: base64( hex( hmac-sha1( percorso + parametri + md5(parametri) ) ) ), parametri ordinati e codificati come in un URL
export const parametriOrdinati = (p) => Object.keys(p).sort().map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(p[k])}`.replace(/%20/g, '+')).join('&');
export function firmaZadarma(percorso, testoParametri, segreto = process.env.ZADARMA_SECRET || '') {
  const md5 = createHash('md5').update(testoParametri).digest('hex');
  const hex = createHmac('sha1', segreto).update(percorso + testoParametri + md5).digest('hex');
  return Buffer.from(hex).toString('base64');
}
export async function richiestaZadarma(percorso, parametri = {}, metodo = 'GET') {
  if (!zadarmaPronto()) throw new Error('mancano le chiavi Zadarma sul server');
  const testo = parametriOrdinati(parametri);
  const firma = firmaZadarma(percorso, testo);
  const url = `${BASE}${percorso}${metodo === 'GET' && testo ? `?${testo}` : ''}`;
  const res = await fetch(url, { method: metodo, headers: { Authorization: `${process.env.ZADARMA_KEY}:${firma}`, ...(metodo === 'POST' ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) }, ...(metodo === 'POST' ? { body: testo } : {}) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.status === 'error') throw new Error(`Zadarma: ${j.message || res.status}`);
  return j;
}
export const saldoZadarma = () => richiestaZadarma('/v1/info/balance/');

// Interno (o login SIP) che Zadarma collega al cliente: deve inoltrare a OpenAI. Si imposta con ZADARMA_INTERNO.
export async function richiamata(destinatario, daNumero = '') {
  const interno = process.env.ZADARMA_INTERNO;
  if (!interno) throw new Error('manca ZADARMA_INTERNO (l\'interno Zadarma che inoltra a OpenAI)');
  const p = { from: interno, to: String(destinatario).replace(/[^\d]/g, ''), predicted: 'true' };
  if (daNumero) p.sip = String(daNumero).replace(/[^\d+]/g, '');
  return richiestaZadarma('/v1/request/callback/', p);
}

// Chiamate abbinate in corso: id riga → funzione che sblocca la coda alla fine
const finite = new Map();
// Una richiesta alla volta (la coda è sequenziale): la chiamata SIP in arrivo a OpenAI si abbina a questa
let inAttesa = null; // { riga, scade, risolvi }
export function aspettaChiamataSip(riga, attesaMs = 120000) {
  return new Promise((risolvi) => {
    const voce = { riga, scade: Date.now() + attesaMs, risolvi };
    inAttesa = voce;
    setTimeout(() => { if (inAttesa === voce) { inAttesa = null; risolvi({ arrivata: false }); } }, attesaMs);
  });
}
export const annullaAttesa = () => { inAttesa = null; };
export const staSeguita = (id) => finite.has(id);
export const richiestaInAttesa = () => (inAttesa && inAttesa.scade > Date.now() ? inAttesa : null);
export function prendiRichiesta(callId) { const v = richiestaInAttesa(); if (!v) return null; inAttesa = null; v.risolvi({ arrivata: true, callId }); return v.riga; }
export const attendiFineSip = (id, maxMs = 30 * 60000) => new Promise((ok) => { finite.set(id, ok); setTimeout(() => { if (finite.get(id) === ok) { finite.delete(id); ok('timeout'); } }, maxMs); });
export const finitaSip = (id) => { const ok = finite.get(id); if (ok) { finite.delete(id); ok('finita'); } };
