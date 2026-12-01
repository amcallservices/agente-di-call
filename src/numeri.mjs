// Numeri di telefono di un'attività: uno principale e altri che portano allo stesso assistente.
// Ogni abbonamento comprato può avere il suo numero (lo assegna l'amministratore): se l'abbonamento finisce, quel numero si toglie da solo.
import { normalizza, perNumero, aggiorna } from './db.mjs';
import { numeriDi, abbonamentiDi } from './crediti.mjs';

// Elenco dei numeri senza (o con) un numero: il primo resta quello principale
export const senzaNumero = (a, num) => {
  const x = normalizza(num);
  const [numero = '', ...numeriExtra] = numeriDi(a).filter((n) => normalizza(n) !== x);
  return { numero, numeriExtra };
};
export const conNumero = (a, num) => {
  const x = normalizza(num), tutti = [...numeriDi(a)];
  if (!tutti.some((n) => normalizza(n) === x)) tutti.push(x);
  const [numero = '', ...numeriExtra] = tutti;
  return { numero, numeriExtra };
};
const valido = (n) => /^\+\d{8,15}$/.test(n);
const libero = async (a, n) => { const t = await perNumero(n); return !t || t.id === a.id; };

// L'amministratore collega un numero a un abbonamento (e lo aggiunge all'attività)
export async function assegnaNumero(a, subId, numero) {
  const subs = abbonamentiDi(a), s = subs.find((x) => x.id === subId);
  if (!s) throw new Error('abbonamento non trovato');
  const n = normalizza(numero);
  if (!valido(n)) throw new Error('scrivi il numero con il prefisso (+39…)');
  if (!(await libero(a, n))) throw new Error('questo numero è già assegnato a un\'altra attività');
  const base = s.numero && normalizza(s.numero) !== n ? { ...a, ...senzaNumero(a, s.numero) } : a;
  return aggiorna(a.id, { ...conNumero(base, n), abbonamenti: subs.map((x) => (x.id === subId ? { ...x, numero: n } : x)), abbonamento: null });
}

// L'amministratore toglie un numero all'attività (anche se è legato a un abbonamento)
export async function togliNumero(a, numero) {
  const x = normalizza(numero);
  if (!numeriDi(a).some((n) => normalizza(n) === x)) throw new Error('numero non trovato');
  return aggiorna(a.id, { ...senzaNumero(a, x), abbonamenti: abbonamentiDi(a).map((s) => (normalizza(s.numero) === x ? { ...s, numero: '' } : s)), abbonamento: null });
}

// Numeri aggiuntivi scritti dall'amministratore nella scheda (separati da virgola o a capo): solo quelli validi e liberi
export async function leggiNumeriExtra(a, testo) {
  const out = [];
  for (const t of String(testo || '').split(/[\n,;]/).map((x) => normalizza(x)).filter(Boolean)) {
    const n = /^00/.test(t) ? '+' + t.slice(2) : t;
    if (!valido(n)) throw new Error(`"${t}" non è un numero valido: serve il prefisso (+39…)`);
    if (!(await libero(a, n))) throw new Error(`${n} è già assegnato a un'altra attività`);
    if (!out.includes(n)) out.push(n);
  }
  return out;
}
