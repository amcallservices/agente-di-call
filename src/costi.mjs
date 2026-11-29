// Costi stimati di ogni chiamata: OpenAI dai token realmente usati, Twilio dai minuti. Registro per il pannello amministratore.
import { creaUscita } from './db.mjs';

// $ per 1 milione di token (listino OpenAI: gpt-realtime-2.1 e gpt-realtime-2.1-mini)
const PREZZI = {
  mini: { tIn: 0.6, tInC: 0.06, tOut: 2.4, aIn: 10, aInC: 0.3, aOut: 20 },
  pieno: { tIn: 4, tInC: 0.4, tOut: 24, aIn: 32, aInC: 0.4, aOut: 64 },
};
// $ al minuto Twilio (listino Italia): ricevere su numero locale, chiamare fisso, chiamare cellulare
export const TWILIO = { entrata: 0.004, uscitaFisso: 0.0168, uscitaMobile: 0.0445 };

export const nuovoConto = () => ({ tIn: 0, tInC: 0, aIn: 0, aInC: 0, tOut: 0, aOut: 0 });

export function aggiungiUso(c, u) {
  if (!u) return;
  const i = u.input_token_details || {}, o = u.output_token_details || {}, cd = i.cached_tokens_details || {};
  const tc = cd.text_tokens || 0, ac = cd.audio_tokens || 0;
  c.tIn += Math.max(0, (i.text_tokens || 0) - tc); c.tInC += tc;
  c.aIn += Math.max(0, (i.audio_tokens || 0) - ac); c.aInC += ac;
  c.tOut += o.text_tokens || 0; c.aOut += o.audio_tokens || 0;
}

export function costoOpenAI(modello, c) {
  const p = String(modello).includes('mini') ? PREZZI.mini : PREZZI.pieno;
  return (c.tIn * p.tIn + c.tInC * p.tInC + c.tOut * p.tOut + c.aIn * p.aIn + c.aInC * p.aInC + c.aOut * p.aOut) / 1e6;
}

export function costoTwilio(direzione, numero, durataS) {
  if (direzione === 'prova' || !durataS) return 0;
  const minuti = Math.ceil(durataS / 60); // Twilio arrotonda al minuto iniziato
  if (direzione === 'entrata') return minuti * TWILIO.entrata;
  return minuti * (/^\+39 ?3/.test(numero || '') ? TWILIO.uscitaMobile : TWILIO.uscitaFisso);
}

export async function registra({ azienda, aziendaId, direzione, numero, modello, durataS, operazioni, conto, callSid }) {
  const openai = costoOpenAI(modello, conto);
  const twilio = costoTwilio(direzione, numero, durataS);
  try {
    await creaUscita({ riga: 'registro', quando: new Date().toISOString(), azienda, aziendaId, direzione, numero: numero || '', modello, durataS: Math.round(durataS), operazioni, uso: conto, costoOpenAI: openai, costoTwilio: twilio, costo: openai + twilio, callSid });
  } catch (e) { console.error('registro non salvato:', e.message); }
}
