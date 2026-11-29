// Calcolo degli orari liberi: orari di apertura dell'attività meno gli eventi già in calendario.
import { localeAUtc, giornoSettimana, pad } from './tempo.mjs';

// eventi: [{ inizio: Date, fine: Date, tuttoIlGiorno?: boolean }]
export function calcolaSlot({ azienda, data, durata, eventi = [], adesso = new Date() }) {
  const tz = azienda.fuso;
  const fasce = azienda.orari?.[giornoSettimana(data)] || [];
  const [y, m, d] = data.split('-').map(Number);
  if (eventi.some((e) => e.tuttoIlGiorno)) return []; // es. "Chiuso per ferie"
  const minimo = adesso.getTime() + (azienda.preavvisoMin || 0) * 60000;
  const passo = azienda.passo || 15;
  const capacita = azienda.capacita || 1;
  const out = [];
  for (const [da, a] of fasce) {
    const [h1, m1] = da.split(':').map(Number);
    const [h2, m2] = a.split(':').map(Number);
    for (let t = h1 * 60 + m1; t + durata <= h2 * 60 + m2; t += passo) {
      const inizio = localeAUtc(y, m, d, Math.floor(t / 60), t % 60, tz);
      const fine = new Date(inizio.getTime() + durata * 60000);
      if (inizio.getTime() < minimo) continue;
      if (eventi.filter((e) => e.inizio < fine && e.fine > inizio).length >= capacita) continue;
      out.push({ ora: `${pad(Math.floor(t / 60))}:${pad(t % 60)}`, inizio, fine });
    }
  }
  return out;
}

// Non elenchiamo trenta orari al telefono: se il cliente ha un'ora in mente prendiamo i più vicini,
// altrimenti qualche orario distribuito nella giornata.
export function scegliSlot(slot, preferita = null, massimo = 5) {
  if (slot.length <= massimo) return slot.map((s) => s.ora);
  const minuti = (o) => { const [h, m] = o.split(':').map(Number); return h * 60 + m; };
  if (preferita && /^\d{1,2}:\d{2}$/.test(preferita)) {
    const p = minuti(preferita);
    return [...slot].sort((a, b) => Math.abs(minuti(a.ora) - p) - Math.abs(minuti(b.ora) - p)).slice(0, 4).map((s) => s.ora).sort();
  }
  const passo = (slot.length - 1) / (massimo - 1);
  return [...new Set(Array.from({ length: massimo }, (_, i) => slot[Math.round(i * passo)].ora))];
}
