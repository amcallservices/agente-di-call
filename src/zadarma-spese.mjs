// Spesa vera di Zadarma: il server voce (che ha le chiavi) scarica le statistiche e le salva in archivio,
// così il Registro (anche su Vercel) mostra quello che Zadarma ha addebitato, non solo la stima.
import { perRiga, creaUscita, aggiorna } from './db.mjs';
import { richiestaZadarma, saldoZadarma, zadarmaPronto } from './zadarma.mjs';

export const RIGA = 'zadarma_vero';
const MAX_CHIAMATE = 3000, PAGINA = 1000;
const quando = (d) => d.toISOString().slice(0, 19).replace('T', ' ');

// Prima volta: ultimi 29 giorni (Zadarma accetta al massimo un mese). Poi gli ultimi 3, unendo per id: lo storico resta.
export async function aggiornaSpeseZadarma(adesso = Date.now()) {
  if (!zadarmaPronto()) return false;
  const salvata = await perRiga(RIGA);
  const giorni = salvata ? 3 : 29;
  const periodo = { start: quando(new Date(adesso - giorni * 86400000)), end: quando(new Date(adesso + 86400000)) }; // un giorno di margine per il fuso dell'account
  const nuove = [];
  for (let pagina = 0; pagina < 2; pagina++) { // Zadarma consente 3 richieste di statistiche al minuto
    const j = await richiestaZadarma('/v1/statistics/', { ...periodo, skip: String(pagina * PAGINA), limit: String(PAGINA) });
    nuove.push(...(j.stats || []));
    if ((j.stats || []).length < PAGINA) break;
  }
  const perId = new Map((salvata?.chiamate || []).map((c) => [c.id, c]));
  for (const s of nuove) {
    const id = String(s.id || `${s.callstart}|${s.to}`);
    perId.set(id, { id, quando: String(s.callstart || ''), a: String(s.to || ''), secondi: Number(s.billseconds) || 0, costo: Number(s.billcost) || 0, valuta: String(s.currency || ''), stato: String(s.disposition || '') });
  }
  const chiamate = [...perId.values()].sort((a, b) => b.quando.localeCompare(a.quando)).slice(0, MAX_CHIAMATE);
  const saldo = await saldoZadarma().catch(() => null);
  const dati = { chiamate, saldo: saldo ? Number(saldo.balance) : salvata?.saldo ?? null, valuta: saldo?.currency || salvata?.valuta || '', aggiornatoIl: new Date(adesso).toISOString() };
  if (salvata) await aggiorna(salvata.id, dati);
  else await creaUscita({ id: RIGA, riga: RIGA, ...dati }); // id fisso: una riga sola anche con più server
  return true;
}
