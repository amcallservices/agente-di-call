// Costi stimati di ogni chiamata: OpenAI dai token realmente usati, Twilio dai minuti. Registro per il pannello amministratore.
import { creaUscita } from './db.mjs';
import { addebita, qualitaDa } from './crediti.mjs';

// $ per 1 milione di token (listino OpenAI: gpt-realtime-2.1 e gpt-realtime-2.1-mini)
const PREZZI = {
  mini: { tIn: 0.6, tInC: 0.06, tOut: 2.4, aIn: 10, aInC: 0.3, aOut: 20 },
  pieno: { tIn: 4, tInC: 0.4, tOut: 24, aIn: 32, aInC: 0.4, aOut: 64 },
};
// $ al minuto Twilio (listino Italia): ricevere su numero locale, chiamare fisso, chiamare cellulare.
// Conferma del supporto Twilio (ticket 30543220, 1/12/2026): verso i cellulari italiani il prezzo dipende dal paese del numero chiamante:
// USA/Canada 0,0476, altro SEE 0,0445, numero italiano 0,3473 (rotta "Italy - Mobile", la più cara). Con il numero USA di oggi si paga 0,0476.
export const TWILIO = { entrata: 0.004, uscitaFisso: 0.0168, uscitaMobile: 0.0476 };

// Zadarma: tariffe in $ al minuto (entrata gratis, uscita verso i cellulari italiani 0,033 € = circa 0,036 $), modificabili con ZADARMA_USD_MIN_ENTRATA e ZADARMA_USD_MIN_USCITA.
// I valori predefiniti servono anche al pannello su Vercel, che non vede le variabili del server voce.
export const tariffeZadarma = () => ({ entrata: Number(process.env.ZADARMA_USD_MIN_ENTRATA ?? 0), uscita: Number(process.env.ZADARMA_USD_MIN_USCITA ?? 0.036) });
export const zadarmaSenzaTariffa = () => { const t = tariffeZadarma(); return !Number.isFinite(t.entrata) || !Number.isFinite(t.uscita); };
// Le chiamate Twilio hanno un CallSid che inizia con CA; quelle che arrivano da OpenAI via SIP (Zadarma) hanno un altro identificativo
export const fornitoreChiamata = (callSid) => (/^CA/.test(String(callSid || '')) ? 'twilio' : 'zadarma');
export function costoZadarma(direzione, durataS) {
  if (direzione === 'prova' || !durataS) return 0;
  const t = tariffeZadarma();
  const tariffa = direzione === 'entrata' ? t.entrata : t.uscita;
  return Number.isFinite(tariffa) ? (durataS / 60) * tariffa : 0; // Zadarma conta i secondi, non i minuti iniziati
}
// Canone fisso del numero italiano, in euro al mese IVA esclusa: non dipende dalle chiamate, il Registro lo mostra a parte
export const canoneZadarmaEur = () => Number(process.env.ZADARMA_CANONE_EUR_MESE ?? 6) || 0;
const CALCOLO_ZADARMA = 2; // versione del calcolo: le righe fatte con una versione precedente si ricalcolano una volta sola
const tariffaNota = (direzione) => Number.isFinite(tariffeZadarma()[direzione]); // direzione: entrata o uscita
const passataDaZadarma = (uscita) => String(uscita?.sid || '').startsWith('zadarma-');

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

export async function registra({ azienda, aziendaId, direzione, numero, modello, durataS, operazioni, conto, callSid, origine }) {
  const openai = costoOpenAI(modello, conto);
  const fornitore = fornitoreChiamata(callSid);
  const twilio = fornitore === 'twilio' ? costoTwilio(direzione, numero, durataS) : 0;
  const zadarma = fornitore === 'zadarma' ? costoZadarma(direzione, durataS) : 0;
  let crediti = 0;
  try { crediti = await addebita(aziendaId, direzione, qualitaDa(modello), durataS); } catch (e) { console.error('addebito non riuscito:', e.message); }
  try {
    await creaUscita({ riga: 'registro', quando: new Date().toISOString(), azienda, aziendaId, direzione, numero: numero || '', modello, durataS: Math.round(durataS), operazioni, origine, uso: conto, costoOpenAI: openai, costoTwilio: twilio, costoZadarma: zadarma, ...(fornitore === 'zadarma' && tariffaNota(direzione) ? { calcZadarma: CALCOLO_ZADARMA } : {}), fornitore, costo: openai + twilio + zadarma, crediti, callSid });
  } catch (e) { console.error('registro non salvato:', e.message); }
}

// ── Storico: porta nel registro le chiamate in uscita già fatte (token non noti: durata e costo OpenAI stimati) ──
// Se la durata non è stata salvata, si stima dalla trascrizione (circa 150 parole al minuto di conversazione)
const durataStimata = (r) => {
  const d = Number(r.durataS) || 0;
  if (d) return { durataS: d, stimata: false };
  const parole = String(r.trascrizione || '').split(/\s+/).filter(Boolean).length;
  return { durataS: Math.round(parole / 2.5), stimata: parole > 0 };
};
const STIMA = 2; // versione del calcolo stimato: se cambia, le righe stimate già importate si ricalcolano
function datiStorico(r) {
  const t = r.chiamataIl || r.creataIl;
  const { durataS } = durataStimata(r);
  const min = durataS / 60;
  // Stima ricalibrata sui token veri di OpenAI (30/11): voce dell'assistente circa 1000 token al minuto, più le istruzioni (testo) lette a ogni chiamata
  const conto = durataS > 0 ? { ...nuovoConto(), aIn: Math.round(min * 600), aOut: Math.round(min * 1000), tIn: 15000, tInC: 15000, tOut: 600 } : nuovoConto();
  const modello = r.qualita === 'alta' ? 'gpt-realtime' : 'gpt-realtime-2.1-mini';
  const direzione = r.destinatario ? 'uscita' : 'prova'; // senza numero era una prova nel browser
  const operazioni = r.esito?.esito ? [{ nome: 'salva_esito', ok: true, quando: t, dettaglio: r.esito.esito }] : [];
  const fornitore = passataDaZadarma(r) ? 'zadarma' : 'twilio';
  const openai = costoOpenAI(modello, conto);
  const twilio = fornitore === 'twilio' ? costoTwilio(direzione, r.destinatario, durataS) : 0;
  const zadarma = fornitore === 'zadarma' ? costoZadarma(direzione, durataS) : 0;
  return { quando: t, azienda: `${r.mittente || r.nome || 'Chiamate'} (chiamate in uscita)`, aziendaId: r.proprietario || '', direzione, telefono: r.destinatario || '', numero: '', modello, durataS, operazioni, uso: conto, costoOpenAI: openai, costoTwilio: twilio, costoZadarma: zadarma, ...(fornitore === 'zadarma' && tariffaNota(direzione) ? { calcZadarma: CALCOLO_ZADARMA } : {}), fornitore, costo: openai + twilio + zadarma, stima: STIMA };
}
export async function importaStorico() {
  const { elencaUscite, elencaRighe, aggiorna } = await import('./db.mjs');
  const [uscite, reg] = await Promise.all([elencaUscite(500), elencaRighe('registro', 2000)]);
  const perOrigine = new Map(reg.filter((r) => r.origine).map((r) => [r.origine, r]));
  let n = 0;
  for (const r of uscite) {
    if (r.fuoriRegistro || !['finita', 'senza_risposta', 'fallita', 'prova_browser'].includes(r.stato)) continue;
    const t = r.chiamataIl || r.creataIl;
    if (!t || Date.now() - new Date(t) < 2 * 60000) continue; // chiamata appena finita: la salva già il server
    const esistente = perOrigine.get(r.id);
    try {
      if (esistente) { // riga stimata importata prima con durata 0: si rifà con i dati migliori
        if (esistente.stimato && (esistente.stima || 1) < STIMA && durataStimata(r).durataS) await aggiorna(esistente.id, datiStorico(r)), n++;
        continue;
      }
      if (r.stato === 'prova_browser' && !r.trascrizione && !r.esito) continue;
      await creaUscita({ riga: 'registro', origine: r.id, stimato: true, crediti: 0, ...datiStorico(r) });
      n++;
    } catch (e) { console.error('storico:', e.message); }
  }
  return n;
}

// Chiamate Zadarma già nel registro (salvate senza tariffa, a minuti interi o contate come Twilio): si ricalcolano dalla durata
export async function ricalcolaZadarma() {
  const { elencaUscite, elencaRighe, aggiorna } = await import('./db.mjs');
  const [uscite, reg] = await Promise.all([elencaUscite(500), elencaRighe('registro', 2000)]);
  const daZadarma = new Set(uscite.filter(passataDaZadarma).map((u) => u.id));
  let n = 0;
  for (const r of reg) {
    const zadarma = r.fornitore === 'zadarma' || daZadarma.has(r.origine);
    if (!zadarma || r.calcZadarma === CALCOLO_ZADARMA || !['entrata', 'uscita'].includes(r.direzione) || !tariffaNota(r.direzione)) continue;
    const costoZ = costoZadarma(r.direzione, r.durataS);
    try {
      await aggiorna(r.id, { fornitore: 'zadarma', costoTwilio: 0, costoZadarma: costoZ, costo: (r.costoOpenAI || 0) + costoZ, calcZadarma: CALCOLO_ZADARMA });
      n++;
    } catch (e) { console.error('ricalcolo Zadarma:', e.message); }
  }
  return n;
}

// ── CSV (separatore ; e virgola decimale: si aprono direttamente in Excel italiano) ──
const cella = (v) => {
  if (v === null || v === undefined) return '';
  let s = typeof v === 'number' ? String(Math.round(v * 1e6) / 1e6).replace('.', ',') : String(v);
  if (/^[=+\-@\t\r]/.test(s) && typeof v !== 'number') s = "'" + s; // evita formule nei fogli
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (intest, righe) => '﻿' + [intest, ...righe].map((r) => r.map(cella).join(';')).join('\r\n') + '\r\n';
const roma = (q) => new Date(q).toLocaleString('sv-SE', { timeZone: 'Europe/Rome' }); // AAAA-MM-GG HH:MM:SS

export function csvChiamate(righe) {
  return csv(['data_ora', 'attivita', 'direzione', 'numero', 'modello', 'durata_secondi', 'durata_minuti', 'costo_openai_usd', 'costo_twilio_usd', 'costo_zadarma_usd', 'costo_totale_usd', 'crediti_addebitati', 'operazioni', 'token_audio_in', 'token_audio_in_cache', 'token_audio_out', 'token_testo_in', 'token_testo_in_cache', 'token_testo_out', 'costo_stimato', 'call_sid'],
    righe.map((r) => { const u = r.uso || {}; return [roma(r.quando), r.azienda, r.direzione, r.telefono || r.numero, r.modello, r.durataS || 0, (r.durataS || 0) / 60, r.costoOpenAI || 0, r.costoTwilio || 0, r.costoZadarma || 0, r.costo || 0, r.crediti || 0, (r.operazioni || []).length, u.aIn || 0, u.aInC || 0, u.aOut || 0, u.tIn || 0, u.tInC || 0, u.tOut || 0, r.stimato ? 'si' : 'no', r.callSid || '']; }));
}

export function csvOperazioni(righe) {
  const out = [];
  for (const r of righe) for (const o of r.operazioni || []) out.push([roma(o.quando || r.quando), r.azienda, r.direzione, o.nome, o.ok ? 'ok' : 'errore', o.dettaglio || '', o.errore || '', r.callSid || '']);
  return csv(['data_ora', 'attivita', 'direzione', 'operazione', 'esito', 'dettaglio', 'errore', 'call_sid'], out);
}

export function csvRiepilogo(righe) {
  const m = new Map();
  for (const r of righe) {
    const k = `${roma(r.quando).slice(0, 10)}|${r.azienda}|${r.direzione}`;
    const x = m.get(k) || { n: 0, s: 0, oa: 0, tw: 0, za: 0, op: 0 };
    x.n++; x.s += r.durataS || 0; x.oa += r.costoOpenAI || 0; x.tw += r.costoTwilio || 0; x.za += r.costoZadarma || 0; x.op += (r.operazioni || []).length;
    m.set(k, x);
  }
  return csv(['giorno', 'attivita', 'direzione', 'chiamate', 'minuti', 'operazioni', 'costo_openai_usd', 'costo_twilio_usd', 'costo_zadarma_usd', 'costo_totale_usd'],
    [...m].sort().map(([k, x]) => [...k.split('|'), x.n, x.s / 60, x.op, x.oa, x.tw, x.za, x.oa + x.tw + x.za]));
}

// Un solo file con tutto: una riga per chiamata, con operazioni, esito, risposte e trascrizione (per le uscite)
export function csvTutto(righe, uscite = []) {
  const perId = new Map(uscite.map((u) => [u.id, u]));
  const testoOp = (r) => (r.operazioni || []).map((o) => `${o.nome}${o.dettaglio ? `: ${o.dettaglio}` : ''}${o.ok ? '' : ' (errore)'}`).join(' | ');
  return csv(['data_ora', 'attivita', 'direzione', 'contatto', 'numero', 'modello', 'durata_secondi', 'durata_minuti', 'costo_openai_usd', 'costo_twilio_usd', 'costo_zadarma_usd', 'costo_totale_usd', 'crediti_addebitati', 'costo_stimato', 'operazioni', 'esito', 'riepilogo', 'risposte', 'da_richiamare', 'trascrizione', 'token_audio_in', 'token_audio_out', 'token_testo_in', 'token_testo_out', 'call_sid'],
    righe.map((r) => { const u = perId.get(r.origine) || {}; const e = u.esito || {}; const k = r.uso || {};
      return [roma(r.quando), r.azienda, r.direzione, u.contatto || '', r.telefono || r.numero, r.modello, r.durataS || 0, (r.durataS || 0) / 60, r.costoOpenAI || 0, r.costoTwilio || 0, r.costoZadarma || 0, r.costo || 0, r.crediti || 0, r.stimato ? 'si' : 'no', testoOp(r), e.esito || '', e.riepilogo || '', (e.risposte || []).map((x) => `${x.domanda}: ${x.risposta}`).join(' | '), e.richiamare_quando || '', u.trascrizione || '', (k.aIn || 0) + (k.aInC || 0), k.aOut || 0, (k.tIn || 0) + (k.tInC || 0), k.tOut || 0, r.callSid || '']; }));
}
