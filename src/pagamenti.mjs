// Pagamenti dei crediti con Stripe Checkout. Serve solo STRIPE_SECRET_KEY (meglio una chiave con permessi limitati).
// I crediti si accreditano leggendo la sessione direttamente da Stripe (mai fidandosi di quello che arriva dal browser),
// una sola volta per sessione, sia dal ritorno dell'utente sia dal webhook.
import { CONFIG } from './config.mjs';
import { PACCHETTI, regola } from './crediti.mjs';
import { creaUscita, elencaRighe, perId } from './db.mjs';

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
  await creaUscita({ riga: 'pagamento', sessionId, attivita: a.id, euro, crediti, quando: new Date().toISOString(), email: s.customer_details?.email || '' });
  await regola(a.id, crediti, `Acquisto con carta, ${euro} €`);
  return crediti;
}
