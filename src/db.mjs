// Archivio delle attività. Con SUPABASE_URL e SUPABASE_SECRET_KEY usa la tabella "aziende" di Supabase
// (è quello che serve online: pannello su Vercel e server voce leggono gli stessi dati).
// Senza, usa un file JSON locale, comodo per provare in locale.
import { readFileSync, writeFileSync, existsSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { DATI } from './config.mjs';
import { nuovaAzienda } from './modelli.mjs';

const sbUrl = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const sbKey = process.env.SUPABASE_SECRET_KEY || '';
export const conSupabase = Boolean(sbUrl && sbKey);

export const normalizza = (n) => String(n || '').replace(/[^\d+]/g, '');
const nuoviId = () => ({ id: randomBytes(6).toString('hex'), token: randomBytes(18).toString('hex') });

// ── Supabase ────────────────────────────────────────────────────────────
const daRiga = (r) => ({ ...r.dati, id: r.id, token: r.token, numero: r.numero });
const inRiga = (a) => { const { id, token, numero, ...dati } = a; return { id, token, numero: numero || '', dati, aggiornata: new Date().toISOString() }; };

async function sb(query = '', { metodo = 'GET', corpo } = {}) {
  const headers = { apikey: sbKey, 'Content-Type': 'application/json', Prefer: 'return=representation' };
  if (sbKey.startsWith('eyJ')) headers.Authorization = `Bearer ${sbKey}`; // vecchie chiavi JWT; le nuove sb_secret_ vanno solo in apikey
  const r = await fetch(`${sbUrl}/rest/v1/aziende${query}`, { method: metodo, headers, body: corpo ? JSON.stringify(corpo) : undefined });
  const t = await r.text();
  if (!r.ok) {
    let j = {}; try { j = JSON.parse(t); } catch {}
    const e = new Error(`Supabase ${metodo} ${r.status}: ${j.message || t.slice(0, 200)}`);
    e.codice = j.code; e.status = r.status;
    throw e;
  }
  return t ? JSON.parse(t) : [];
}
const un = async (query) => { const r = await sb(`?select=*&${query}&limit=1`); return r[0] ? daRiga(r[0]) : undefined; };

// ── File locale ─────────────────────────────────────────────────────────
const file = join(DATI, 'aziende.json');
let locali = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];
function salvaFile() {
  const tmp = file + '.tmp';
  writeFileSync(tmp, JSON.stringify(locali, null, 2), { mode: 0o600 });
  renameSync(tmp, file);
}

// ── Interfaccia comune (tutta asincrona) ────────────────────────────────
export async function elenca() {
  if (!conSupabase) return locali.filter((a) => !a.riga);
  return (await sb('?select=*&dati-%3E%3Eriga=is.null&order=creata.asc')).map(daRiga);
}

// Chiamate in uscita: righe della stessa tabella, con dati.riga = 'uscita' (così non compaiono tra le attività).
export async function elencaUscite(limite = 60) {
  if (!conSupabase) return locali.filter((a) => a.riga === 'uscita').slice(-limite).reverse();
  return (await sb(`?select=*&dati-%3E%3Eriga=eq.uscita&order=aggiornata.desc&limit=${limite}`)).map(daRiga);
}
export async function elencaRighe(tipo, limite = 200) {
  if (!conSupabase) return locali.filter((a) => a.riga === tipo).slice(-limite).reverse();
  return (await sb(`?select=*&dati-%3E%3Eriga=eq.${encodeURIComponent(tipo)}&order=aggiornata.desc&limit=${limite}`)).map(daRiga);
}
export async function perRiga(tipo) {
  if (!conSupabase) return locali.find((a) => a.riga === tipo);
  const r = await sb(`?select=*&dati-%3E%3Eriga=eq.${encodeURIComponent(tipo)}&limit=1`);
  return r[0] ? daRiga(r[0]) : undefined;
}
export async function creaUscita(dati) {
  const a = { ...nuoviId(), numero: '', riga: 'uscita', ...dati };
  // la colonna "numero" è unica ed è quella delle attività: nelle righe di registro il telefono va in un campo a parte
  if (a.riga === 'registro' && a.numero) { a.telefono = a.numero; a.numero = ''; }
  if (!conSupabase) {
    if (dati.id && locali.some((x) => x.id === dati.id)) { const e = new Error('già presente'); e.codice = '23505'; throw e; }
    locali.push(a); salvaFile(); return a;
  }
  return daRiga((await sb('', { metodo: 'POST', corpo: inRiga(a) }))[0]);
}
export async function perId(id) {
  if (!conSupabase) return locali.find((a) => a.id === id);
  return un(`id=eq.${encodeURIComponent(id)}`);
}
export async function perToken(t) {
  if (!t) return undefined;
  if (!conSupabase) return locali.find((a) => a.token === t);
  return un(`token=eq.${encodeURIComponent(t)}`);
}
export async function perNumero(n) {
  const x = normalizza(n);
  if (!x) return undefined;
  const extra = (a) => !a.riga && (a.numeriExtra || []).some((e) => normalizza(e) === x);
  if (!conSupabase) return locali.find((a) => (a.numero && normalizza(a.numero) === x) || extra(a));
  return (await un(`numero=eq.${encodeURIComponent(x)}`)) || (await elenca()).find(extra); // i numeri aggiuntivi stanno dentro i dati dell'attività
}

export async function crea({ nome, numero, tipo }) {
  const a = { ...nuovaAzienda({ nome, tipo }), ...nuoviId(), numero: normalizza(numero), piano: 'crediti', crediti: 0, contatori: { chiamate: 0, secondi: 0, crediti: 0 } };
  if (!conSupabase) {
    if (a.numero && locali.some((x) => x.numero === a.numero)) { const e = new Error('numero già usato'); e.codice = '23505'; throw e; }
    locali.push(a); salvaFile(); return a;
  }
  return daRiga((await sb('', { metodo: 'POST', corpo: inRiga(a) }))[0]);
}

// patch = campi di primo livello da cambiare (nome, servizi, google, numero…)
const codaAgg = new Map();
export function aggiorna(id, patch) {
  const prima = codaAgg.get(id) || Promise.resolve();
  const ora = prima.catch(() => {}).then(() => aggiornaOra(id, patch));
  codaAgg.set(id, ora);
  ora.catch(() => {}).finally(() => { if (codaAgg.get(id) === ora) codaAgg.delete(id); });
  return ora;
}
async function aggiornaOra(id, patch) {
  if ('numero' in patch) patch = { ...patch, numero: normalizza(patch.numero) };
  if (!conSupabase) {
    const a = locali.find((x) => x.id === id);
    if (!a) return null;
    if (patch.numero && locali.some((x) => x.id !== id && x.numero === patch.numero)) { const e = new Error('numero già usato'); e.codice = '23505'; throw e; }
    Object.assign(a, patch); salvaFile(); return a;
  }
  const attuale = await perId(id);
  if (!attuale) return null;
  const nuova = { ...attuale, ...patch };
  const riga = inRiga(nuova);
  const r = await sb(`?id=eq.${encodeURIComponent(id)}`, { metodo: 'PATCH', corpo: { numero: riga.numero, dati: riga.dati, aggiornata: riga.aggiornata } });
  return r[0] ? daRiga(r[0]) : null;
}

export async function elimina(id) {
  if (!conSupabase) { locali = locali.filter((a) => a.id !== id); return salvaFile(); }
  await sb(`?id=eq.${encodeURIComponent(id)}`, { metodo: 'DELETE' });
}
