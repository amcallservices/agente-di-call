// Google Calendar: collegamento OAuth del cliente, lettura degli eventi e creazione degli appuntamenti.
import { CONFIG } from './config.mjs';
import { aggiorna } from './db.mjs';
import { localeAUtc, aggiungiGiorni } from './tempo.mjs';

const SCOPE = 'https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/userinfo.email';
export const redirectUri = () => `${CONFIG.urlPubblico}/google/callback`;

export function urlAutorizzazione(state) {
  const p = new URLSearchParams({
    client_id: CONFIG.google.clientId,
    redirect_uri: redirectUri(),
    response_type: 'code',
    scope: SCOPE,
    access_type: 'offline',
    prompt: 'consent', // senza questo Google non rimanda il refresh_token la seconda volta
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

async function richiestaToken(corpo) {
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: CONFIG.google.clientId, client_secret: CONFIG.google.clientSecret, ...corpo }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`Google token: ${j.error_description || j.error || r.status}`);
  return j;
}

export async function collega(azienda, codice) {
  const t = await richiestaToken({ grant_type: 'authorization_code', code: codice, redirect_uri: redirectUri() });
  let email = '';
  try {
    const u = await (await fetch('https://www.googleapis.com/oauth2/v2/userinfo', { headers: { Authorization: `Bearer ${t.access_token}` } })).json();
    email = u.email || '';
  } catch {}
  const google = { refreshToken: t.refresh_token || azienda.google?.refreshToken, accessToken: t.access_token, scade: Date.now() + (t.expires_in - 60) * 1000, email };
  await aggiorna(azienda.id, { google });
  azienda.google = google;
}

async function accessToken(azienda) {
  const g = azienda.google;
  if (!g?.refreshToken) throw new Error('Google Calendar non collegato');
  if (g.accessToken && g.scade > Date.now()) return g.accessToken;
  const t = await richiestaToken({ grant_type: 'refresh_token', refresh_token: g.refreshToken });
  const google = { ...g, accessToken: t.access_token, scade: Date.now() + (t.expires_in - 60) * 1000 };
  azienda.google = google; // l'oggetto resta valido per tutta la chiamata
  await aggiorna(azienda.id, { google }).catch((e) => console.error('salvataggio token Google:', e.message));
  return t.access_token;
}

export const collegato = (azienda) => Boolean(azienda.google?.refreshToken);

async function api(azienda, percorso, opzioni = {}) {
  const token = await accessToken(azienda);
  const r = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(azienda.calendarioId || 'primary')}${percorso}`, {
    ...opzioni,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`Google Calendar ${r.status}: ${j.error?.message || ''}`);
  return j;
}

// Eventi che occupano la giornata `data` (YYYY-MM-DD, nel fuso dell'attività).
export async function eventiDelGiorno(azienda, data) {
  const [y, m, d] = data.split('-').map(Number);
  const [y2, m2, d2] = aggiungiGiorni(data, 1).split('-').map(Number);
  const p = new URLSearchParams({
    timeMin: localeAUtc(y, m, d, 0, 0, azienda.fuso).toISOString(),
    timeMax: localeAUtc(y2, m2, d2, 0, 0, azienda.fuso).toISOString(),
    singleEvents: 'true',
    maxResults: '250',
    orderBy: 'startTime',
  });
  const j = await api(azienda, `/events?${p}`);
  return (j.items || [])
    .filter((e) => e.status !== 'cancelled' && e.transparency !== 'transparent')
    .map((e) => (e.start?.date
      ? { tuttoIlGiorno: true, inizio: new Date(e.start.date), fine: new Date(e.end.date) }
      : { inizio: new Date(e.start.dateTime), fine: new Date(e.end.dateTime) }));
}

// Con `invitato` (email) Google manda l'invito al cliente. Se l'invito non va (indirizzo rifiutato), l'appuntamento si salva lo stesso, senza invito.
export async function creaEvento(azienda, { titolo, descrizione, inizio, fine, invitato = '' }) {
  const evento = (conInvito) => ({
    method: 'POST',
    body: JSON.stringify({
      summary: titolo,
      description: descrizione,
      start: { dateTime: inizio.toISOString(), timeZone: azienda.fuso },
      end: { dateTime: fine.toISOString(), timeZone: azienda.fuso },
      ...(conInvito ? { attendees: [{ email: invitato }] } : {}),
    }),
  });
  if (!invitato) return api(azienda, '/events', evento(false));
  try {
    const e = await api(azienda, '/events?sendUpdates=all', evento(true));
    return { ...e, invitoInviato: true };
  } catch (err) {
    console.error('invito non inviato, salvo senza:', err.message);
    return api(azienda, '/events', evento(false));
  }
}
