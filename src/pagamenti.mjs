// Pagamenti dei crediti con Stripe Checkout. Serve solo STRIPE_SECRET_KEY (meglio una chiave con permessi limitati).
// I crediti si accreditano leggendo la sessione direttamente da Stripe (mai fidandosi di quello che arriva dal browser),
// una sola volta per sessione, sia dal ritorno dell'utente sia dal webhook.
import { createHash } from 'node:crypto';
import { CONFIG } from './config.mjs';
import { PACCHETTI, NUMERI, FORNITORI, regola, abbonamentiDi, abbonamentoAttivo, numeriDi } from './crediti.mjs';
import { senzaNumero } from './numeri.mjs';
import { creaUscita, elencaRighe, perId, aggiorna } from './db.mjs';
import { avvisaAdmin } from './account.mjs';

export const pagamentiAttivi = () => Boolean(process.env.STRIPE_SECRET_KEY);
const api = (percorso, opzioni = {}) => fetch(`https://api.stripe.com/v1/${percorso}`, { ...opzioni, headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, ...(opzioni.headers || {}) }, signal: AbortSignal.timeout(15000) })
  .then(async (r) => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error?.message || `Stripe ${r.status}`); return j; });

export async function creaCheckout(attivita, indice, email) {
  const p = PACCHETTI[indice];
  if (!p) throw new Error('pacchetto non valido');
  const corpo = new URLSearchParams({
    mode: 'payment', locale: 'it', client_reference_id: attivita.id,
    'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': 'eur', 'line_items[0][price_data][unit_amount]': String(p.euro * 100),
    'line_items[0][price_data][product_data][name]': `${p.crediti} crediti Agente di call`,
    'line_items[0][price_data][product_data][description]': `Ricarica per ${attivita.nome}`,
    'metadata[attivita]': attivita.id, 'metadata[crediti]': String(p.crediti), 'metadata[euro]': String(p.euro),
    success_url: `${CONFIG.urlPubblico}/a/${attivita.token}?pagato=1&sid={CHECKOUT_SESSION_ID}`,
    cancel_url: `${CONFIG.urlPubblico}/a/${attivita.token}?annullato=1`,
  });
  if (email) corpo.set('customer_email', email);
  return (await api('checkout/sessions', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: corpo })).url;
}

// Accredita i crediti di una sessione pagata. Ritorna i crediti aggiunti (0 se già fatto o non pagata)
export async function accreditaSessione(sessionId) {
  if (!/^cs_[A-Za-z0-9_]+$/.test(String(sessionId || ''))) return 0;
  if ((await elencaRighe('pagamento', 5000)).some((x) => x.sessionId === sessionId)) return 0;
  const s = await api(`checkout/sessions/${sessionId}`);
  if (s.payment_status !== 'paid' || s.currency !== 'eur') return 0;
  const crediti = Number(s.metadata?.crediti), euro = Number(s.metadata?.euro);
  // il pacchetto deve esistere e l'importo pagato deve essere quello di listino
  if (!PACCHETTI.some((p) => p.crediti === crediti && p.euro === euro) || s.amount_total !== euro * 100) return 0;
  const a = await perId(s.metadata?.attivita);
  if (!a || a.riga) return 0;
  // il segno di pagamento ha un id fisso ricavato dalla sessione: se ritorno dell'utente e webhook arrivano insieme, il secondo non riesce a scriverlo e non accredita
  try { await creaUscita({ id: createHash('sha256').update(sessionId).digest('hex').slice(0, 12), riga: 'pagamento', sessionId, attivita: a.id, euro, crediti, quando: new Date().toISOString(), email: s.customer_details?.email || '' }); }
  catch (e) { if (e.codice === '23505' || /duplicate|già presente/i.test(e.message)) return 0; throw e; }
  await regola(a.id, crediti, `Acquisto con carta, ${euro} €`);
  return crediti;
}

// ── Numero virtuale: abbonamento mensile. Lo stato si legge sempre da Stripe, mai da quello che arriva dal browser ──
const MAIL_FORM = { 'Content-Type': 'application/x-www-form-urlencoded' };
export async function creaCheckoutNumero(attivita, email, tipo = 'it') {
  const n = NUMERI[tipo];
  if (!n) throw new Error('numero non valido');
  const corpo = new URLSearchParams({
    mode: 'subscription', locale: 'it', client_reference_id: attivita.id,
    'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': 'eur', 'line_items[0][price_data][unit_amount]': String(n.euro * 100),
    'line_items[0][price_data][recurring][interval]': 'month',
    'line_items[0][price_data][product_data][name]': `${n.nome} Agente di call`,
    'line_items[0][price_data][product_data][description]': `Numero di telefono dedicato per ${attivita.nome}. Disdici quando vuoi dalla tua scheda.`,
    'metadata[attivita]': attivita.id, 'metadata[tipo]': 'numero', 'metadata[numeroTipo]': tipo, 'subscription_data[metadata][attivita]': attivita.id, 'subscription_data[metadata][tipo]': 'numero', 'subscription_data[metadata][numeroTipo]': tipo,
    success_url: `${CONFIG.urlPubblico}/a/${attivita.token}?numero=ok&sid={CHECKOUT_SESSION_ID}`,
    cancel_url: `${CONFIG.urlPubblico}/a/${attivita.token}?annullato=1`,
  });
  if (email) corpo.set('customer_email', email);
  return (await api('checkout/sessions', { method: 'POST', headers: MAIL_FORM, body: corpo })).url;
}

// Allinea l'attività allo stato dell'abbonamento su Stripe. Ritorna l'attività aggiornata (o null se non è il nostro abbonamento)
export async function sincronizzaAbbonamento(subId) {
  if (!/^sub_[A-Za-z0-9_]+$/.test(String(subId || ''))) return null;
  const s = await api(`subscriptions/${subId}`);
  const voce = s.items?.data?.[0];
  // il tipo (americano/italiano) vale solo se l'importo pagato è quello di listino; gli abbonamenti vecchi, senza tipo, sono quelli da 50 €
  const tipo = NUMERI[s.metadata?.numeroTipo] ? s.metadata.numeroTipo : 'it';
  if (s.metadata?.tipo !== 'numero' || voce?.price?.unit_amount !== NUMERI[tipo].euro * 100 || voce?.price?.currency !== 'eur' || voce?.price?.recurring?.interval !== 'month') return null;
  const a = await perId(s.metadata?.attivita);
  if (!a || a.riga) return null;
  const fine = (s.current_period_end || voce.current_period_end || 0) * 1000;
  const nuovo = { id: s.id, tipo, stato: s.status, disdetta: Boolean(s.cancel_at_period_end || s.cancel_at), fine };
  const prima = abbonamentiDi(a), prec = prima.find((x) => x.id === s.id);
  const subs = prec ? prima.map((x) => (x.id === s.id ? { ...x, ...nuovo } : x)) : [...prima, nuovo];
  const eraAttivo = abbonamentoAttivo(prec), oraAttivo = abbonamentoAttivo(nuovo);
  let patch = { abbonamenti: subs, abbonamento: null };
  // se finisce un abbonamento con un numero suo, quel numero smette di funzionare (si toglie dall'attività)
  if (prec?.numero && eraAttivo && !oraAttivo) patch = { ...patch, ...senzaNumero(a, prec.numero), abbonamenti: subs.map((x) => (x.id === s.id ? { ...x, numero: '' } : x)) };
  const agg = await aggiorna(a.id, patch);
  const n = NUMERI[tipo], forn = FORNITORI[n.fornitore];
  if (oraAttivo && !eraAttivo) await avvisaAdmin('Numero virtuale da attivare', `${agg.nome} (${agg.emailAccount || 'senza email'}) ha acquistato un ${n.nome.toLowerCase()}. Crealo su ${forn}, collegalo al server e assegnalo nella sua scheda: ${CONFIG.urlPubblico}/a/${agg.token}`);
  if (eraAttivo && !oraAttivo) {
    const num = prec.numero || numeriDi(a).join(', ');
    if (num) await avvisaAdmin('Numero virtuale da rilasciare', `L'abbonamento di ${agg.nome} è terminato: rilascia il numero ${num} su ${forn} e toglilo dalla sua scheda se è ancora lì: ${CONFIG.urlPubblico}/a/${agg.token}`);
  }
  return agg;
}
export async function sincronizzaSessioneNumero(sessionId) {
  if (!/^cs_[A-Za-z0-9_]+$/.test(String(sessionId || ''))) return null;
  const s = await api(`checkout/sessions/${sessionId}`);
  if (s.mode !== 'subscription' || !s.subscription || !['paid', 'no_payment_required'].includes(s.payment_status)) return null;
  return sincronizzaAbbonamento(typeof s.subscription === 'string' ? s.subscription : s.subscription.id);
}
const abbonamentoDi = (a, subId) => abbonamentiDi(a).find((x) => x.id === subId);
export async function cambiaDisdetta(a, subId, disdici) {
  const s = abbonamentoDi(a, subId);
  if (!s || !abbonamentoAttivo(s)) throw new Error('abbonamento non trovato');
  await api(`subscriptions/${s.id}`, { method: 'POST', headers: MAIL_FORM, body: new URLSearchParams({ cancel_at_period_end: disdici ? 'true' : 'false' }) });
  return sincronizzaAbbonamento(s.id);
}
// Cancella subito: l'abbonamento si chiude ora, senza rimborso né ultima fattura; il suo numero si toglie dall'attività
export async function cancellaAbbonamento(a, subId) {
  const s = abbonamentoDi(a, subId);
  if (!s || !abbonamentoAttivo(s)) throw new Error('abbonamento non trovato');
  await api(`subscriptions/${s.id}`, { method: 'DELETE', headers: MAIL_FORM, body: new URLSearchParams({ prorate: 'false', invoice_now: 'false' }) });
  return sincronizzaAbbonamento(s.id);
}
// Toglie dalla lista un abbonamento già terminato (non tocca Stripe)
export async function rimuoviAbbonamento(a, subId) {
  const s = abbonamentoDi(a, subId);
  if (!s) throw new Error('abbonamento non trovato');
  if (abbonamentoAttivo(s)) throw new Error('prima disdici o cancella l\'abbonamento');
  return aggiorna(a.id, { abbonamenti: abbonamentiDi(a).filter((x) => x.id !== subId), abbonamento: null });
}
