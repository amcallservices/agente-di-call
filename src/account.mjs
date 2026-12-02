// Account degli utenti: registrazione con email e password, accesso, verifica dell'email e recupero della password.
// Gli utenti sono righe 'utente' nello stesso archivio delle attività; ogni utente ha la sua attività (proprietario).
import { randomBytes, scryptSync, timingSafeEqual, createHash, createHmac } from 'node:crypto';
import { CONFIG } from './config.mjs';
import { creaUscita, elencaRighe, aggiorna, perId, crea } from './db.mjs';

const sha = (t) => createHash('sha256').update(String(t)).digest('hex');
const CHIAVE = () => process.env.SESSIONE_SEGRETO || (CONFIG.segreto + CONFIG.adminPassword + 'utenti');
const GIORNI_SESSIONE = 30;

export const validaEmail = (e) => { const s = String(e || '').trim().toLowerCase(); return s.length <= 120 && /^[^\s@,;:<>()"]+@[^\s@,;:<>()"]+\.[^\s@,;:<>()"]{2,}$/.test(s) ? s : ''; };
export const validaPassword = (p) => { const s = String(p || ''); return s.length >= 8 && s.length <= 100 ? s : ''; };

export function creaHash(password) {
  const sale = randomBytes(16).toString('hex');
  return `s1$${sale}$${scryptSync(password, sale, 64).toString('hex')}`;
}
export function controllaHash(password, salvato) {
  const [v, sale, h] = String(salvato || '').split('$');
  if (v !== 's1' || !sale || !h) return false;
  const a = Buffer.from(h, 'hex'), b = scryptSync(String(password), sale, 64);
  return a.length === b.length && timingSafeEqual(a, b);
}

// ── Posta: Brevo (BREVO_API_KEY + EMAIL_DA, via HTTPS), Resend (RESEND_API_KEY + EMAIL_DA) oppure SMTP (SMTP_URL).
// Su Railway le porte SMTP sono spesso bloccate: con una chiave API la posta passa da HTTPS e funziona sempre.
export const emailAttiva = () => Boolean(process.env.EMAIL_DA && (process.env.BREVO_API_KEY || process.env.RESEND_API_KEY || process.env.SMTP_URL));
const daParti = (da) => { const m = /^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/.exec(da); return m ? { name: m[1].trim() || undefined, email: m[2].trim() } : { email: String(da).trim() }; };
export async function inviaEmail(a, oggetto, testo, { html = '', replyTo = '', allegati = [] } = {}) {
  const da = process.env.EMAIL_DA;
  if (process.env.BREVO_API_KEY && da) {
    const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': process.env.BREVO_API_KEY, 'Content-Type': 'application/json', accept: 'application/json' }, signal: AbortSignal.timeout(20000), body: JSON.stringify({ sender: daParti(da), to: [{ email: a }], subject: oggetto, textContent: testo, ...(html ? { htmlContent: html } : {}), ...(replyTo ? { replyTo: { email: replyTo } } : {}), ...(allegati.length ? { attachment: allegati.map((x) => ({ name: x.nome, content: Buffer.from(x.dati).toString('base64') })) } : {}) }) });
    if (!r.ok) { const t = await r.text().catch(() => ''); throw new Error(`invio email non riuscito (${r.status}${t ? `: ${t.replace(/\s+/g, ' ').slice(0, 100)}` : ''})`); }
    return;
  }
  if (process.env.RESEND_API_KEY && da) {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: da, to: [a], subject: oggetto, text: testo, ...(html ? { html } : {}), ...(replyTo ? { reply_to: replyTo } : {}), ...(allegati.length ? { attachments: allegati.map((x) => ({ filename: x.nome, content: Buffer.from(x.dati).toString('base64') })) } : {}) }), signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error(`invio email non riuscito (${r.status})`);
    return;
  }
  if (process.env.SMTP_URL && da) {
    const { default: nodemailer } = await import('nodemailer');
    await nodemailer.createTransport(process.env.SMTP_URL, { connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000 }).sendMail({ from: da, to: a, subject: oggetto, text: testo, ...(html ? { html } : {}), ...(replyTo ? { replyTo } : {}), ...(allegati.length ? { attachments: allegati.map((x) => ({ filename: x.nome, content: Buffer.from(x.dati) })) } : {}) });
    return;
  }
  throw new Error('email non configurata');
}

// ── Archivio ──
export const utenti = () => elencaRighe('utente', 5000);
export const utentePerEmail = async (email) => (await utenti()).find((u) => u.email === email) || null;
export const utentePerId = async (id) => { const u = id ? await perId(id) : null; return u && u.riga === 'utente' ? u : null; };

// ── Sessione (cookie firmato; cambiando la password le sessioni vecchie decadono) ──
const pwv = (u) => sha(u.hash).slice(0, 10);
const firmaSessione = (t) => createHmac('sha256', CHIAVE()).update(t).digest('hex');
export function cookieSessione(u) {
  const t = `${u.id}.${Date.now() + GIORNI_SESSIONE * 86400000}.${pwv(u)}`;
  return `ut=${t}.${firmaSessione(t)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${GIORNI_SESSIONE * 86400}${CONFIG.urlPubblico.startsWith('https') ? '; Secure' : ''}`;
}
export const cookieEsci = () => 'ut=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0';
export async function utenteDa(req) {
  const c = /(?:^|;\s*)ut=([a-f0-9.]+)/.exec(req.headers.cookie || '');
  if (!c) return null;
  const parti = c[1].split('.');
  if (parti.length !== 4) return null;
  const [id, scade, v, f] = parti;
  const atteso = firmaSessione(`${id}.${scade}.${v}`);
  if (f.length !== atteso.length || !timingSafeEqual(Buffer.from(f), Buffer.from(atteso)) || Date.now() > Number(scade)) return null;
  const u = await utentePerId(id);
  return u && pwv(u) === v ? u : null;
}

// ── Limiti contro i tentativi in massa (in memoria) ──
const tentativi = new Map();
export function limite(chiave, max, finestraMs) {
  const ora = Date.now(), t = (tentativi.get(chiave) || []).filter((x) => ora - x < finestraMs);
  if (t.length >= max) { tentativi.set(chiave, t); return false; }
  t.push(ora); tentativi.set(chiave, t); return true;
}
export const ipDa = (req) => String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();

const nuovoToken = () => randomBytes(24).toString('hex');
const linkAssoluto = (percorso) => `${CONFIG.urlPubblico}${percorso}`;

// ── Operazioni ──
export async function registraUtente({ email, password, nomeAttivita }) {
  const e = validaEmail(email);
  if (!e) throw new Error('scrivi un\'email valida');
  if (!validaPassword(password)) throw new Error('la password deve avere almeno 8 caratteri');
  const nome = String(nomeAttivita || '').trim().slice(0, 80);
  if (!nome) throw new Error('scrivi il nome della tua attività');
  if (await utentePerEmail(e)) throw new Error('questa email è già registrata: accedi o recupera la password');
  const verifica = emailAttiva();
  const token = nuovoToken();
  const u = await creaUscita({ riga: 'utente', email: e, hash: creaHash(password), verificata: false, verificaHash: sha(token), verificaScade: Date.now() + 48 * 3600000, creatoIl: new Date().toISOString() });
  const att = await crea({ nome, numero: '', tipo: 'personalizzato' });
  await aggiorna(att.id, { proprietario: u.id, emailAccount: e });
  await aggiorna(u.id, { attivita: att.id, attivitaToken: att.token });
  if (verifica) {
    await inviaEmail(e, 'Conferma la tua email', `Ciao,\n\nper attivare il tuo account conferma l'email da questo link (valido 48 ore):\n${linkAssoluto(`/verifica/${token}`)}\n\nSe non hai chiesto tu l'account, ignora questo messaggio.`).catch(async (err) => { console.error('email di verifica:', err.message); });
  }
  return { utente: await perId(u.id), verificaRichiesta: verifica };
}

export async function verificaEmail(token) {
  const h = sha(token);
  const u = (await utenti()).find((x) => x.verificaHash === h && Date.now() < (x.verificaScade || 0));
  if (!u) return null;
  return aggiorna(u.id, { verificata: true, verificaHash: '', verificaScade: 0 });
}

export async function accedi(email, password, ip) {
  const e = validaEmail(email);
  if (!limite(`login:${ip}`, 20, 15 * 60000) || !limite(`login:${e}`, 8, 15 * 60000)) throw new Error('troppi tentativi, riprova tra qualche minuto');
  const u = e ? await utentePerEmail(e) : null;
  if (!u || !controllaHash(password, u.hash)) throw new Error('email o password sbagliate');
  if (!u.verificata && emailAttiva()) {
    const token = nuovoToken();
    await aggiorna(u.id, { verificaHash: sha(token), verificaScade: Date.now() + 48 * 3600000 });
    await inviaEmail(u.email, 'Conferma la tua email', `Ciao,\n\nper attivare il tuo account conferma l'email da questo link (valido 48 ore):\n${linkAssoluto(`/verifica/${token}`)}`).catch((err) => console.error('email di verifica:', err.message));
    throw new Error('prima conferma la tua email: ti abbiamo mandato un nuovo link');
  }
  return u;
}

// Crea il link per scegliere una nuova password; l'invio via email è a parte
export async function creaLinkReset(u) {
  const token = nuovoToken();
  await aggiorna(u.id, { resetHash: sha(token), resetScade: Date.now() + 3600000 });
  return linkAssoluto(`/reimposta/${token}`);
}
export async function richiediReset(email, ip) {
  const e = validaEmail(email);
  if (!limite(`reset:${ip}`, 5, 3600000) || (e && !limite(`reset:${e}`, 3, 3600000))) throw new Error('troppe richieste, riprova più tardi');
  const u = e ? await utentePerEmail(e) : null;
  if (u && emailAttiva()) {
    const link = await creaLinkReset(u);
    await inviaEmail(u.email, 'Recupero password', `Ciao,\n\nper scegliere una nuova password usa questo link (valido 1 ora):\n${link}\n\nSe non l'hai chiesto tu, ignora questo messaggio: la tua password resta quella di prima.`).catch((err) => console.error('email di recupero:', err.message));
  }
  return emailAttiva(); // la risposta è la stessa se l'email esiste o no
}
export const utentePerReset = async (token) => { const h = sha(token); return (await utenti()).find((x) => x.resetHash === h && Date.now() < (x.resetScade || 0)) || null; };
export async function reimposta(token, password) {
  if (!validaPassword(password)) throw new Error('la password deve avere almeno 8 caratteri');
  const u = await utentePerReset(token);
  if (!u) throw new Error('il link non è più valido: chiedine uno nuovo');
  return aggiorna(u.id, { hash: creaHash(password), resetHash: '', resetScade: 0, verificata: true }); // chi riceve il link ha accesso all'email
}

// Avviso all'amministratore (per esempio: numero da attivare). Serve la posta configurata e EMAIL_ADMIN
export async function avvisaAdmin(oggetto, testo) {
  if (!emailAttiva() || !process.env.EMAIL_ADMIN) return false;
  await inviaEmail(process.env.EMAIL_ADMIN, oggetto, testo).catch((e) => console.error('avviso admin:', e.message));
  return true;
}
