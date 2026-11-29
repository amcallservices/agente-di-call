// Date e orari nel fuso dell'attività, senza librerie esterne.
export const GIORNI = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
export const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
export const pad = (n) => String(n).padStart(2, '0');

export function parti(date, tz) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const o = {};
  for (const p of f.formatToParts(date)) o[p.type] = p.value;
  return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour, mi: +o.minute, s: +o.second };
}

function scarto(date, tz) {
  const p = parti(date, tz);
  return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(date.getTime() / 1000) * 1000;
}

// Ora "da orologio" nel fuso tz → istante reale (Date).
export function localeAUtc(y, m, d, h, mi, tz) {
  const ipotesi = Date.UTC(y, m - 1, d, h, mi);
  let t = ipotesi - scarto(new Date(ipotesi), tz);
  t = ipotesi - scarto(new Date(t), tz);
  return new Date(t);
}

export const dataValida = (iso) => /^\d{4}-\d{2}-\d{2}$/.test(iso || '') && !Number.isNaN(Date.parse(iso + 'T00:00:00Z'));
export const giornoSettimana = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
export function oggiIso(tz, adesso = new Date()) { const p = parti(adesso, tz); return `${p.y}-${pad(p.m)}-${pad(p.d)}`; }
export function aggiungiGiorni(iso, n) { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); }
export function dataParlata(iso) { const [y, m, d] = iso.split('-').map(Number); return `${GIORNI[giornoSettimana(iso)]} ${d} ${MESI[m - 1]}`; }
export const oraLocale = (tz, adesso = new Date()) => parti(adesso, tz).h;
