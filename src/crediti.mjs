// Crediti: tariffe, pacchetti, saldo e contatori di ogni attività. L'amministratore e le attività senza piano a crediti sono illimitati.
import { perId, aggiorna } from './db.mjs';

// crediti al minuto (si addebita al secondo, arrotondando per eccesso al credito intero a fine chiamata)
export const TARIFFE = {
  entrata: { standard: 5, alta: 8 },
  uscita: { standard: 7, alta: 10 },
};
// Prezzo di listino: si può cambiare qui, il pagamento non è ancora attivo
export const PACCHETTI = [
  { euro: 10, crediti: 100 }, { euro: 25, crediti: 255 }, { euro: 50, crediti: 515 }, { euro: 100, crediti: 1050 },
  { euro: 250, crediti: 2600 }, { euro: 500, crediti: 5250 }, { euro: 1000, crediti: 10550 },
];

export const qualitaDa = (modello) => (String(modello || '').includes('mini') ? 'standard' : 'alta');
// le prove dal browser costano come una chiamata in entrata
const tipoTariffa = (direzione) => (direzione === 'uscita' ? 'uscita' : 'entrata');
export const tariffa = (direzione, qualita) => TARIFFE[tipoTariffa(direzione)][qualita === 'alta' ? 'alta' : 'standard'];
export const costoCrediti = (direzione, qualita, durataS) => Math.ceil(Math.max(0, durataS) * tariffa(direzione, qualita) / 60 - 1e-9);

export const aCrediti = (a) => a?.piano === 'crediti';
export const saldo = (a) => Math.max(0, Math.floor(Number(a?.crediti) || 0));
export const contatori = (a) => ({ chiamate: 0, secondi: 0, crediti: 0, ...(a?.contatori || {}) });

// Numero virtuale in abbonamento (solo per chi si registra da solo): americano 10 € al mese (Twilio) o italiano 50 € al mese (Zadarma), lo attiva l'amministratore
export const NUMERI = {
  it: { euro: 50, fornitore: 'zadarma', nome: 'Numero italiano', prefisso: '+39' },
  us: { euro: 10, fornitore: 'twilio', nome: 'Numero americano', prefisso: '+1' },
};
export const NUMERO = { euro: NUMERI.it.euro }; // (testi del sito: il numero italiano)
export const FORNITORI = { twilio: 'Twilio', zadarma: 'Zadarma' };
// Gli abbonamenti ai numeri sono una lista (uno per ogni numero comprato); i vecchi, con un solo "abbonamento", restano validi
export const abbonamentiDi = (a) => (Array.isArray(a?.abbonamenti) ? a.abbonamenti : a?.abbonamento ? [a.abbonamento] : []);
export const abbonamentoAttivo = (s) => ['active', 'trialing'].includes(s?.stato);
export const tipoAbbonamento = (s) => (NUMERI[s?.tipo] ? s.tipo : 'it');
export const tipoNumero = (a) => tipoAbbonamento(abbonamentiDi(a)[0]);
// Tutti i numeri dell'attività: quello principale e gli altri, che portano allo stesso assistente
export const numeriDi = (a) => [...new Set([a?.numero, ...(Array.isArray(a?.numeriExtra) ? a.numeriExtra : [])].filter(Boolean))];
// Con quale fornitore telefonico passa un numero: lo sceglie l'amministratore (campo fornitore), altrimenti dal prefisso (+39 Zadarma, il resto Twilio)
export const fornitoreDi = (numero, scelto = '') => (FORNITORI[scelto] ? scelto : String(numero || '').replace(/[^\d+]/g, '').startsWith('+39') ? 'zadarma' : 'twilio');
export const abbonamentoValido = (a) => abbonamentiDi(a).some(abbonamentoAttivo);
export const dataIt = (ms) => new Date(ms).toLocaleDateString('it-IT', { timeZone: 'Europe/Rome', day: 'numeric', month: 'long', year: 'numeric' });
export function statoNumero(a) {
  if (!a?.proprietario) return { codice: 'manuale', testo: 'gestito da te', ok: true };
  const subs = abbonamentiDi(a), attivi = subs.filter(abbonamentoAttivo), numeri = numeriDi(a);
  if (!subs.length) return numeri.length ? { codice: 'assegnato', testo: 'assegnato dall\'amministratore', ok: true } : { codice: 'nessuno', testo: 'non acquistato', ok: false };
  if (attivi.length) {
    if (!numeri.length) return { codice: 'da_attivare', testo: `pagato, da attivare su ${FORNITORI[NUMERI[tipoAbbonamento(attivi[0])].fornitore]}`, ok: false };
    const rinnovi = attivi.filter((x) => !x.disdetta);
    return rinnovi.length ? { codice: 'attivo', testo: `attivo, rinnovo il ${dataIt(Math.min(...rinnovi.map((x) => x.fine)))}`, ok: true } : { codice: 'disdetto', testo: `disdetto, attivo fino al ${dataIt(Math.max(...attivi.map((x) => x.fine)))}`, ok: true };
  }
  return numeri.length ? { codice: 'da_rilasciare', testo: `scaduto: rilascia il numero su ${FORNITORI[fornitoreDi(a.numero, a.fornitore)]}`, ok: false } : { codice: 'scaduto', testo: 'scaduto', ok: false };
}
// Perché non si può usare l'agente: '' = si può. Senza numero virtuale attivo non si usa nulla; poi servono i crediti
export function bloccoUso(a, direzione, qualita) {
  if (a?.proprietario) {
    if (!abbonamentiDi(a).length && a.numero) { /* numero dato dall'amministratore senza abbonamento: si può usare */ }
    else { if (!abbonamentoValido(a)) return 'numero'; if (!numeriDi(a).length) return 'attivazione'; }
  }
  if (aCrediti(a) && saldo(a) < tariffa(direzione, qualita)) return 'crediti';
  return '';
}
export const MOTIVI = { numero: 'Per le chiamate serve il numero virtuale: attivalo dalla tua scheda.', attivazione: 'Il tuo numero è in attivazione: appena è pronto potrai usare l\'assistente.', crediti: 'Crediti insufficienti: acquista un pacchetto dalla tua scheda.' };
// La prova dal browser non usa il numero: servono solo i crediti
export function bloccoProva(a, direzione, qualita) {
  return aCrediti(a) && saldo(a) < tariffa(direzione, qualita) ? 'crediti' : '';
}
// Può partire una chiamata? Serve il numero (se a registrazione) e almeno un minuto di credito
export const puòChiamare = (a, direzione, qualita) => !bloccoUso(a, direzione, qualita);
// Secondi massimi di una chiamata con il saldo che c'è (Infinity se illimitata)
export const secondiMassimi = (a, direzione, qualita) => (aCrediti(a) ? Math.floor(saldo(a) / tariffa(direzione, qualita) * 60) : Infinity);

// A fine chiamata: aggiorna contatori e, se a crediti, il saldo. Ritorna i crediti consumati (0 se illimitata)
export async function addebita(aziendaId, direzione, qualita, durataS) {
  if (!aziendaId || !durataS) return 0;
  const a = await perId(aziendaId);
  if (!a || a.riga) return 0;
  const c = contatori(a);
  const costo = aCrediti(a) ? costoCrediti(direzione, qualita, durataS) : 0;
  const patch = { contatori: { chiamate: c.chiamate + 1, secondi: c.secondi + Math.round(durataS), crediti: c.crediti + costo } };
  if (aCrediti(a)) patch.crediti = Math.max(0, saldo(a) - costo);
  await aggiorna(a.id, patch);
  return costo;
}

// Aggiunta o tolta di crediti da parte dell'amministratore (delta positivo o negativo)
export async function regola(aziendaId, delta, nota = '') {
  const a = await perId(aziendaId);
  if (!a) throw new Error('attività non trovata');
  const d = Math.trunc(Number(delta));
  if (!Number.isFinite(d) || d === 0) throw new Error('scrivi un numero di crediti');
  const nuovo = Math.max(0, saldo(a) + d);
  const mov = [{ quando: new Date().toISOString(), crediti: nuovo - saldo(a), nota: String(nota || '').slice(0, 80), saldo: nuovo }, ...(a.movimenti || [])].slice(0, 30);
  return aggiorna(a.id, { piano: 'crediti', crediti: nuovo, movimenti: mov });
}
export const impostaPiano = (id, piano) => aggiorna(id, piano === 'crediti' ? { piano: 'crediti', crediti: 0 } : { piano: 'illimitato' });
