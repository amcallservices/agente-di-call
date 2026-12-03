// Chiamate in uscita (solo amministratore): l'assistente chiama i numeri che gli dai e fa le domande che scrivi.
// Le richieste sono righe in archivio (stato in_coda → in_corso → finita…); il server voce le chiama una alla volta.
import { CONFIG } from './config.mjs';
import { elencaUscite, elencaRighe, creaUscita, aggiorna, perId, perRiga, normalizza, elimina } from './db.mjs';
import { oraLocale, parti, pad } from './tempo.mjs';
import { puòChiamare, qualitaDa, fornitoreDi } from './crediti.mjs';
import { zadarmaPronto, richiamata, aspettaChiamataSip, annullaAttesa, attendiFineSip, staSeguita } from './zadarma.mjs';
import { inviaDopoChiamata, emailPulita, emailValida, leggiDopo } from './dopo.mjs';

const FUSO = 'Europe/Rome';
const ORA_DA = 0, ORA_A = 24; // fascia consentita per le chiamate vere (non per le prove)
const MAX_GIORNO = Number(process.env.USCITA_MAX_GIORNO || 400);
export const STATI = { in_coda: 'In coda', in_corso: 'In corso', finita: 'Finita', senza_risposta: 'Senza risposta', fallita: 'Non riuscita', annullata: 'Annullata' };

export const MAX_ELENCO = 1000;
export const leggiNumero = (t) => {
  let n = String(t || '').replace(/[^\d+]/g, '');
  if (n.startsWith('00')) n = '+' + n.slice(2);
  if (!n.startsWith('+') && /^3\d{8,9}$/.test(n)) n = '+39' + n; // cellulare italiano scritto senza prefisso
  if (!n.startsWith('+') && /^393\d{8,9}$/.test(n)) n = '+' + n; // 39 davanti ma senza il più (capita nei file Excel)
  if (!n.startsWith('+') && /^[1-9]\d{10,14}$/.test(n)) n = '+' + n; // numero estero col prefisso ma senza il più (come nei file esportati da WhatsApp)
  return /^\+\d{8,15}$/.test(n) ? n : '';
};

// Un contatto per riga, oppure più contatti separati da virgola o punto e virgola.
// Vanno bene "Nome | numero", "Nome numero" e "Nome: numero" (anche solo il numero). Al massimo 1000 per elenco.
export function leggiContatti(testo) {
  const ok = [], scartati = [], visti = new Set(), doppi = [];
  const pezzi = String(testo || '').split(/[\n;,]/).map((x) => x.trim()).filter(Boolean);
  for (const r of pezzi) {
    let nome = '', numero = '';
    const i = r.lastIndexOf('|');
    if (i >= 0) { numero = leggiNumero(r.slice(i + 1)); nome = r.slice(0, i); }
    else {
      const m = /\+?\d[\d\s.\-()]{6,}\d/.exec(r);
      if (m) { numero = leggiNumero(m[0]); nome = (r.slice(0, m.index) + ' ' + r.slice(m.index + m[0].length)); }
      else numero = leggiNumero(r);
    }
    nome = nome.replace(/[:\-–]+\s*$/g, '').replace(/^\s*[:\-–]+/, '').trim().slice(0, 60);
    if (numero && visti.has(numero)) { if (!doppi.includes(numero)) doppi.push(numero); continue; }
    if (numero) visti.add(numero);
    (numero ? ok : scartati).push({ nome, numero, riga: r });
  }
  return { ok: ok.slice(0, MAX_ELENCO), scartati: scartati.map((x) => x.riga), doppi };
}

// L'attività "finta" con cui parte la sessione: la persona.mjs la riconosce da .uscita
// Il calendario Google dedicato alle chiamate in uscita (non è di nessuna attività): una riga a parte, con i suoi orari
export const GIORNI_APP = { lunven: [1, 2, 3, 4, 5], lunsab: [1, 2, 3, 4, 5, 6], tutti: [0, 1, 2, 3, 4, 5, 6] };
export const orariDa = (giorni, fasce) => Object.fromEntries((GIORNI_APP[giorni] || GIORNI_APP.lunven).map((g) => [g, fasce]));
export async function calendarioUscita(crea = false) {
  const r = await perRiga('calendario_uscita');
  if (r || !crea) return r;
  return creaUscita({ riga: 'calendario_uscita', nome: 'Calendario chiamate in uscita', servizi: [{ nome: 'Appuntamento', durata: 30, prezzo: '' }], orari: orariDa('lunven', [['09:00', '13:00'], ['15:00', '18:00']]), giorniApp: 'lunven', capacita: 1, passo: 30, preavvisoMin: 60, fuso: FUSO, google: null, calendarioId: 'primary' });
}

// "09:00-13:00, 15:00-19:00" → fasce (le stesse del pannello)
export function fasceDa(testo) {
  const ok = (h1, m1, h2, m2) => h1 < 24 && h2 <= 24 && m1 < 60 && m2 < 60 && h1 * 60 + m1 < h2 * 60 + m2;
  const p = (n) => String(n).padStart(2, '0');
  const out = [];
  for (const m of String(testo || '').matchAll(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/g)) {
    const [h1, m1, h2, m2] = m.slice(1).map(Number);
    if (ok(h1, m1, h2, m2)) out.push([`${p(h1)}:${p(m1)}`, `${p(h2)}:${p(m2)}`]);
  }
  if (out.length) return out;
  // forme più libere: "08:00,21:00", "8 21", "dalle 8 alle 21", "9-13, 15-18": si leggono gli orari a coppie
  const ore = [...String(testo || '').matchAll(/(\d{1,2})(?::(\d{2}))?/g)].map((m) => [Number(m[1]), Number(m[2] || 0)]);
  for (let i = 0; i + 1 < ore.length; i += 2) {
    const [h1, m1] = ore[i], [h2, m2] = ore[i + 1];
    if (ok(h1, m1, h2, m2)) out.push([`${p(h1)}:${p(m1)}`, `${p(h2)}:${p(m2)}`]);
  }
  return out;
}
// orari scelti nel modulo della chiamata (se presenti) al posto di quelli del calendario
const propri = (r) => { const f = fasceDa(r.fasce); return f.length ? { orari: orariDa(r.giorniApp, f), durata: Math.min(240, Math.max(5, parseInt(r.durataApp, 10) || 30)) } : null; };

export const aziendaUscita = (r, agenda = null) => ({
  servizi: [], orari: {},
  ...(agenda ? { id: agenda.id, servizi: propri(r) ? (agenda.servizi?.length ? agenda.servizi : [{ nome: 'Appuntamento', prezzo: '' }]).map((x) => ({ ...x, durata: propri(r).durata })) : agenda.servizi || [], orari: propri(r)?.orari || agenda.orari || {}, capacita: agenda.capacita, passo: propri(r)?.durata || agenda.passo, preavvisoMin: agenda.preavvisoMin, google: agenda.google, calendarioId: r.calendarioId || agenda.calendarioId } : {}),
  nome: r.mittente || 'la nostra azienda', assistente: r.assistente || 'Giulia', genere: r.genere || 'f', voce: r.voce || 'marin',
  fuso: agenda?.fuso || FUSO, volume: r.volume || 'normale', ambiente: r.ambiente || 'normale', qualita: r.qualita || 'standard', domande: [],
  tipo: 'personalizzato', prenotazioni: false, dopo: r.dopo || null,
  uscita: { proprietario: r.proprietario || '', id: r.id, contatto: r.contatto || '', destinatario: r.destinatario || '', istruzioni: r.istruzioni || '', domande: r.domande || [], agenda: Boolean(agenda) },
});

// L'attività "finta" completa di agenda e di saldo del proprietario (se la chiamata è di un utente)
export async function aziendaDaRiga(riga) {
  const agenda = riga.agenda ? await perId(riga.agenda) : null;
  const a = aziendaUscita(riga, agenda);
  if (riga.vendita) { // chiamata di una attività di tipo Vendita: catalogo e dati del preventivo
    const att = agenda && agenda.id === riga.vendita ? agenda : await perId(riga.vendita);
    if (att?.vendita) { a.vendita = att.vendita; a.uscita.attivitaVendita = att.id; a.uscita.attivitaNome = att.nome; }
  }
  if (riga.proprietario) { const o = await perId(riga.proprietario); if (o) { a.piano = o.piano; a.crediti = o.crediti; } }
  return a;
}

// Ogni modulo porta un codice usa-e-getta: se la pagina viene ricaricata o il pulsante premuto due volte, la richiesta non si ripete
const usati = new Map();
export function giàInviata(codice) {
  if (!codice) return false;
  const ora = Date.now();
  for (const [k, t] of usati) if (ora - t > 6 * 3600000) usati.delete(k);
  if (usati.has(codice)) return true;
  usati.set(codice, ora);
  return false;
}

export async function metti(richieste, comune) {
  const fatte = [];
  // un numero già in coda o in chiamata non si mette in coda una seconda volta
  const attive = new Set((await elencaUscite(300)).filter((x) => ['in_coda', 'in_corso'].includes(x.stato) && (x.proprietario || '') === (comune.proprietario || '')).map((x) => x.destinatario));
  richieste = richieste.filter((c) => !attive.has(c.numero));
  for (const c of richieste) fatte.push(await creaUscita({ ...comune, contatto: c.nome, destinatario: c.numero, stato: 'in_coda', creataIl: new Date().toISOString() }));
  return fatte;
}

export async function salvaEsito(id, esito) {
  const r = await perId(id);
  if (!r) return;
  await aggiorna(id, { esito: { ...(r.esito || {}), ...esito }, stato: 'finita' });
}
// Durante la chiamata: la trascrizione si aggiorna a ogni battuta, così il pannello la mostra in diretta
const ultimaLive = new Map(), codaLive = new Map();
export function trascrizioneLive(id, testo) {
  if (!id || !testo) return;
  const scrivi = () => { ultimaLive.set(id, Date.now()); aggiorna(id, { trascrizione: String(testo).slice(-20000) }).catch(() => {}); };
  const attesa = 1500 - (Date.now() - (ultimaLive.get(id) || 0));
  clearTimeout(codaLive.get(id));
  if (attesa <= 0) return scrivi();
  codaLive.set(id, setTimeout(scrivi, attesa)); // l'ultima battuta non si perde mai: parte appena finisce la pausa
}
export async function salvaTrascrizione(id, testo) {
  if (!id || !testo) return;
  await aggiorna(id, { trascrizione: String(testo).slice(0, 20000) }).catch(() => {});
  await mandaTrascrizione(id, String(testo).slice(0, 20000)).catch((e) => console.error('trascrizione per email:', e.message));
}
// A fine chiamata in uscita manda la trascrizione per email: al proprietario dell'attività, o all'amministratore se la gestisce lui
async function mandaTrascrizione(id, testo) {
  const r = await perId(id);
  if (!r || r.stato === 'prova_browser' || r.trascrizioneInviata) return;
  const { emailAttiva, inviaEmail, utentePerId } = await import('./account.mjs');
  if (!emailAttiva()) return;
  const a = r.proprietario ? (await utentePerId(r.proprietario))?.email : process.env.EMAIL_ADMIN;
  if (!a) return;
  const e = r.esito || {};
  const risp = (e.risposte || []).map((x) => `- ${x.domanda}: ${x.risposta}`).join('\n');
  const chi = r.contatto || r.destinatario || 'la persona chiamata';
  await inviaEmail(a, `Trascrizione della chiamata a ${chi}`, `Chiamata in uscita a ${chi}${r.destinatario ? ` (${r.destinatario})` : ''}.\n${e.esito ? `Esito: ${e.esito}\n` : ''}${e.riepilogo ? `Riepilogo: ${e.riepilogo}\n` : ''}${risp ? `\nRisposte:\n${risp}\n` : ''}\nTrascrizione:\n${testo}\n`);
  await aggiorna(id, { trascrizioneInviata: true }).catch(() => {});
}

// ── Coda (gira sul server voce) ──
const aspettaFine = new Map(); // id riga → funzione che sblocca la coda
let inCorso = false;
export const fineChiamata = (id, stato) => aspettaFine.get(id)?.(stato);

const auth = () => 'Basic ' + Buffer.from(`${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64');
export const twilioPronto = () => Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN);

// Il numero italiano (+39) passa da Zadarma, quello americano da Twilio. Finché Zadarma non è configurata sul server, tutto resta su Twilio come prima.
export const viaZadarma = (r) => fornitoreDi(r.da, r.fornitore) === 'zadarma' && zadarmaPronto() && Boolean(process.env.ZADARMA_INTERNO && CONFIG.openaiKey && process.env.OPENAI_WEBHOOK_SECRET);
export const uscitaPronta = () => twilioPronto() || zadarmaPronto();

// Zadarma chiama il cliente e, se risponde, lo collega a OpenAI: la chiamata arriva dal webhook SIP e si abbina a questa riga
async function eseguiZadarma(r) {
  const attesa = aspettaChiamataSip(r);
  try { await richiamata(r.destinatario); } catch (e) { annullaAttesa(); throw e; }
  await aggiorna(r.id, { sid: `zadarma-${r.id}` }).catch(() => {});
  console.log(`📤 uscita ${r.id}: ${r.da} → ${r.destinatario} (Zadarma)`);
  const q = await attesa;
  if (!q.arrivata) { const dopo = await perId(r.id); if (dopo?.stato === 'in_corso') await aggiorna(r.id, { stato: 'senza_risposta' }); return; }
  await attendiFineSip(r.id);
}
// La chiamata SIP abbinata è finita: si salva la durata e si chiude la riga se l'esito non l'ha già fatto
export async function chiusaSip(id, durataS) {
  const dopo = await perId(id);
  if (dopo?.stato === 'in_corso') await aggiornaSicuro(id, { stato: 'finita', durataS });
  else if (durataS) await aggiornaSicuro(id, { durataS });
}
const aggiornaSicuro = (id, patch) => aggiorna(id, patch).catch(() => {});

async function chiama(r) {
  const base = `${CONFIG.urlVoce}/twilio/${CONFIG.segreto}`;
  const corpo = new URLSearchParams({
    To: r.destinatario, From: r.da,
    Url: `${base}/uscita/${r.id}`, Method: 'POST', // solo i parametri base: l'account di prova Twilio rifiuta gli altri
  });
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Calls.json`, { method: 'POST', headers: { Authorization: auth(), 'Content-Type': 'application/x-www-form-urlencoded' }, body: corpo });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${j.message || `Twilio ${res.status}`} (codice ${j.code ?? '?'}, da ${r.da || 'vuoto'})`);
  return j.sid;
}

// Si guarda lo stato della chiamata ogni 4 secondi finché non finisce, poi si salvano stato e durata
async function attendiFine(id, sid) {
  let fine = null;
  for (let i = 0; i < 120 && !fine; i++) {
    await new Promise((ok) => setTimeout(ok, 4000));
    const s = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Calls/${sid}.json`, { headers: { Authorization: auth() } }).then((x) => x.json()).catch(() => ({}));
    if (['completed', 'busy', 'no-answer', 'failed', 'canceled'].includes(s.status)) fine = s;
  }
  const dopo = await perId(id);
  const mappa = { 'no-answer': 'senza_risposta', busy: 'senza_risposta', failed: 'fallita', canceled: 'fallita' };
  const durataS = Number(fine?.duration) || 0;
  // la durata si salva sempre, anche se l'esito è già stato scritto dall'assistente durante la chiamata
  if (dopo?.stato === 'in_corso') await aggiorna(id, { stato: mappa[fine?.status] || 'finita', durataS });
  else if (durataS) await aggiorna(id, { durataS });
}

// Controlla su Twilio le chiamate che risultano "in corso" e chiude quelle già finite (anche se il server che le seguiva si è riavviato)
const seguite = new Set();
async function chiudiSeFinita(r) {
  if (String(r.sid || '').startsWith('zadarma-') && staSeguita(r.id)) return; // chiamata Zadarma ancora seguita da questo server
  if (!r.sid || String(r.sid).startsWith('zadarma-')) {
    const eta = Date.now() - (Date.parse(r.chiamataIl || r.creataIl) || Date.now());
    if (eta > 3 * 60000) await aggiorna(r.id, r.riga === 'diretta' ? { stato: 'finita', fineIl: new Date().toISOString() } : { stato: 'fallita', esito: { ...(r.esito || {}), riepilogo: 'Interrotta da un riavvio del server.' } }).catch(() => {});
    return;
  }
  const c = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Calls/${r.sid}.json`, { headers: { Authorization: auth() } }).then((x) => x.json()).catch(() => ({}));
  if (!['completed', 'busy', 'no-answer', 'failed', 'canceled'].includes(c.status)) return;
  const dopo = await perId(r.id);
  if (!dopo || dopo.stato !== 'in_corso') return;
  const durataS = Number(c.duration) || 0;
  if (r.riga === 'diretta') await aggiorna(r.id, { stato: 'finita', fineIl: new Date().toISOString(), durataS }).catch(() => {});
  else await aggiorna(r.id, { stato: { 'no-answer': 'senza_risposta', busy: 'senza_risposta', failed: 'fallita', canceled: 'fallita' }[c.status] || 'finita', durataS }).catch(() => {});
}
export async function recuperaInterrotte() {
  if (!uscitaPronta()) return;
  const righe = [...(await elencaUscite(100).catch(() => [])), ...(await elencaRighe('diretta', 50).catch(() => []))];
  for (const r of righe) {
    if (r.stato !== 'in_corso' || seguite.has(r.id)) continue;
    seguite.add(r.id);
    chiudiSeFinita(r).finally(() => seguite.delete(r.id));
  }
}

// ── Elenchi: la lista dei contatti si carica una volta (anche da file CSV/Excel) e viene chiamata a poco a poco ──
// Una persona alla volta, quando la precedente ha finito: così nessuna richiesta scade in coda, i crediti si controllano
// prima di ogni chiamata e il limite giornaliero si rispetta senza annullare nulla. Ogni chiamata è una riga normale.
const FINALI = ['finita', 'senza_risposta', 'fallita', 'annullata'];
export async function creaElenco(contatti, comune, nome = '') {
  return creaUscita({
    riga: 'elenco', proprietario: comune.proprietario || '', nome: String(nome || '').slice(0, 80) || `Elenco del ${adesso()}`,
    comune, contatti: contatti.map((c) => ({ nome: c.nome || '', numero: c.numero, stato: 'da_chiamare', rigaId: '' })),
    stato: 'attivo', motivo: '', creataIl: new Date().toISOString(),
  });
}

// Elenchi di una attività di tipo Vendita: prima di partire si controllano doppioni e numeri già chiamati.
// "Non interessato" e "non richiamare" non si richiamano mai; gli altri casi si segnalano e si chiede cosa fare.
export async function controllaDuplicati(ok, doppi, proprietario = '') {
  const righe = (await elencaUscite(3000)).filter((r) => !r.prova && (r.proprietario || '') === (proprietario || '') && r.destinatario);
  const storico = new Map();
  for (const r of righe) { // la più recente per prima
    const e = r.esito?.esito || (['finita', 'senza_risposta'].includes(r.stato) ? r.stato : '');
    if (e && !storico.has(r.destinatario)) storico.set(r.destinatario, e);
  }
  const inCoda = new Set();
  for (const e of await elenchiDi(proprietario)) if (e.stato !== 'finito') for (const c of e.contatti || []) if (['da_chiamare', 'in_coda'].includes(c.stato)) inCoda.add(c.numero);
  const vietati = ok.filter((c) => ['rifiuta', 'non_chiamare'].includes(storico.get(c.numero)));
  const già = ok.filter((c) => storico.has(c.numero) && !vietati.includes(c));
  const inAltri = ok.filter((c) => inCoda.has(c.numero) && !storico.has(c.numero));
  return { vietati, già, inAltri, doppi: doppi || [], storico };
}
// Restituisce { daChiamare, messaggio, ferma }: ferma = non partire, chiedi all'utente (scelta: 'chiedi' | 'salta' | 'includi')
export async function preparaElencoVendita(ok, doppi, proprietario, scelta = 'chiedi') {
  const d = await controllaDuplicati(ok, doppi, proprietario);
  const segnalati = d.già.length + d.inAltri.length + d.doppi.length;
  const fmt = (l) => l.slice(0, 5).map((c) => c.nome ? `${c.nome} ${c.numero}` : c.numero).join(', ') + (l.length > 5 ? `… (+${l.length - 5})` : '');
  const parti = [];
  if (d.vietati.length) parti.push(`${d.vietati.length} da non richiamare (non interessati o da non chiamare): tolti (${fmt(d.vietati)})`);
  if (d.già.length) parti.push(`${d.già.length} già chiamati in passato (${fmt(d.già)})`);
  if (d.inAltri.length) parti.push(`${d.inAltri.length} già presenti in un altro elenco in corso (${fmt(d.inAltri)})`);
  if (d.doppi.length) parti.push(`${d.doppi.length} numeri ripetuti nel file (${d.doppi.slice(0, 5).join(', ')}${d.doppi.length > 5 ? '…' : ''}): li chiamo una volta sola`);
  const base = ok.filter((c) => !d.vietati.includes(c));
  if (segnalati && scelta === 'chiedi' && (d.già.length || d.inAltri.length)) {
    return { daChiamare: [], ferma: true, messaggio: `Errore: elenco non avviato. Ho trovato: ${parti.join('; ')}. Scegli qui sotto "Se un numero è già stato chiamato" (salta o richiama) e premi di nuovo Avvia.` };
  }
  const daChiamare = scelta === 'includi' ? base : base.filter((c) => !d.già.includes(c) && !d.inAltri.includes(c));
  return { daChiamare, ferma: false, messaggio: parti.length ? ` Controllo doppioni: ${parti.join('; ')}.` : '', saltati: ok.length - daChiamare.length };
}

export const elenchiDi = async (proprietario = '') => (await elencaRighe('elenco', 60)).filter((e) => (e.proprietario || '') === (proprietario || ''));
export const riepilogoElenco = (e) => {
  const c = e.contatti || [], n = (s) => c.filter((x) => x.stato === s).length;
  return { totale: c.length, fatti: c.filter((x) => FINALI.includes(x.stato)).length, risposto: n('finita'), senzaRisposta: n('senza_risposta'), nonRiuscite: n('fallita') + n('annullata') + n('saltato'), inCoda: n('in_coda'), daChiamare: n('da_chiamare') };
};
let avanzando = false;
export async function avanzaElenchi() {
  if (avanzando) return 0;
  avanzando = true;
  let messi = 0;
  try {
    const attivi = (await elencaRighe('elenco', 60)).filter((e) => e.stato === 'attivo');
    if (!attivi.length) return 0;
    const uscite = await elencaUscite(300);
    for (const e of attivi) {
      const contatti = e.contatti || [];
      let cambiato = false, stato = '', motivo = e.motivo || '';
      for (const c of contatti) {
        if (c.stato !== 'in_coda') continue;
        const r = uscite.find((y) => y.id === c.rigaId) || (c.rigaId ? await perId(c.rigaId) : null);
        if (!r) { c.stato = 'annullata'; cambiato = true; continue; }
        if (FINALI.includes(r.stato)) { c.stato = r.stato; cambiato = true; }
      }
      if (!contatti.some((c) => c.stato === 'in_coda')) {
        const prossimo = contatti.find((c) => c.stato === 'da_chiamare');
        if (!prossimo) { stato = 'finito'; motivo = ''; }
        else {
          const prop = e.proprietario ? await perId(e.proprietario) : null;
          const qualita = e.comune?.qualita === 'alta' ? 'alta' : qualitaDa('mini');
          const oggi = uscite.filter((x) => x.stato !== 'in_coda' && !x.prova && (x.proprietario || '') === (e.proprietario || '') && String(x.chiamataIl || '').slice(0, 10) === new Date().toISOString().slice(0, 10)).length;
          if (e.proprietario && (!prop || !puòChiamare(prop, 'uscita', qualita))) { stato = 'in_pausa'; motivo = 'Crediti o numero non disponibili: ricarica o controlla la scheda, poi premi Riprendi.'; }
          else if (oggi >= MAX_GIORNO) { motivo = `Limite di ${MAX_GIORNO} chiamate al giorno raggiunto: riprende domani.`; }
          else {
            motivo = '';
            const [riga] = await metti([{ nome: prossimo.nome, numero: prossimo.numero }], { ...e.comune, elenco: e.id });
            if (riga) { prossimo.stato = 'in_coda'; prossimo.rigaId = riga.id; messi++; } else prossimo.stato = 'saltato';
            cambiato = true;
          }
        }
      }
      if (cambiato || stato || motivo !== (e.motivo || '')) await aggiorna(e.id, { contatti, motivo, ...(stato ? { stato } : {}) }).catch(() => {});
    }
  } finally { avanzando = false; }
  return messi;
}
// Pausa, ripresa o eliminazione dell'elenco (solo del proprietario giusto). Le chiamate già in coda o in corso proseguono.
export async function gestisciElenco(id, azione, proprietario = '') {
  const e = await perId(id);
  if (!e || e.riga !== 'elenco' || (e.proprietario || '') !== (proprietario || '')) return 'elenco non trovato';
  if (azione === 'pausa') { await aggiorna(e.id, { stato: 'in_pausa' }); return 'Elenco in pausa: non parte nessuna nuova chiamata.'; }
  if (azione === 'riprendi') { await aggiorna(e.id, { stato: 'attivo', motivo: '' }); return 'Elenco ripreso.'; }
  if (azione === 'elimina') { await elimina(e.id); return 'Elenco eliminato.'; }
  return 'azione non valida';
}

export async function avviaCoda() {
  if (inCorso) return 'già in corso';
  if (!uscitaPronta()) return 'mancano le chiavi Twilio o Zadarma sul server';
  inCorso = true;
  (async () => {
    try {
      for (;;) {
        const coda = (await elencaUscite(100)).filter((r) => r.stato === 'in_coda').reverse();
        const r = coda[0];
        if (!r) break;
        const oggi = (await elencaUscite(300)).filter((x) => x.stato !== 'in_coda' && !x.prova && (x.proprietario || '') === (r.proprietario || '') && String(x.chiamataIl || '').slice(0, 10) === new Date().toISOString().slice(0, 10)).length;
        if (r.proprietario) {
          const o = await perId(r.proprietario);
          if (!o || !puòChiamare(o, 'uscita', r.qualita === 'alta' ? 'alta' : qualitaDa('mini'))) { await aggiorna(r.id, { stato: 'annullata', esito: { riepilogo: 'Numero virtuale o crediti non disponibili: controlla la tua scheda.' } }); continue; }
        }
        if (Date.now() - Date.parse(r.creataIl || 0) > 15 * 60000) { await aggiorna(r.id, { stato: 'annullata', esito: { riepilogo: 'Richiesta scaduta: era in coda da più di 15 minuti, non l\'ho chiamata.' } }); continue; }
        const h = oraLocale(FUSO);
        if (!r.prova && (h < ORA_DA || h >= ORA_A)) { await aggiorna(r.id, { stato: 'annullata', esito: { riepilogo: `Fuori orario: le chiamate partono tra le ${ORA_DA} e le ${ORA_A}.` } }); continue; }
        if (!r.prova && oggi >= MAX_GIORNO) { await aggiorna(r.id, { stato: 'annullata', esito: { riepilogo: `Limite di ${MAX_GIORNO} chiamate al giorno raggiunto.` } }); continue; }
        await aggiorna(r.id, { stato: 'in_corso', chiamataIl: new Date().toISOString() });
        try {
          if (viaZadarma(r)) await eseguiZadarma(r);
          else {
            if (!twilioPronto()) throw new Error('mancano le chiavi Twilio sul server: per questo numero non si può chiamare');
            const sid = await chiama(r);
            console.log(`📤 uscita ${r.id}: ${r.da} → ${r.destinatario} (${sid})`);
            await aggiorna(r.id, { sid }).catch(() => {});
            await attendiFine(r.id, sid);
          }
        } catch (e) {
          console.error('uscita fallita', e.message);
          await aggiorna(r.id, { stato: 'fallita', esito: { riepilogo: String(e.message).slice(0, 200) } });
        }
        await new Promise((ok) => setTimeout(ok, 8000)); // pausa tra una chiamata e l'altra
      }
    } finally { inCorso = false; }
  })();
  return 'avviata';
}

export const adesso = () => { const p = parti(new Date(), FUSO); return `${pad(p.d)}/${pad(p.m)} ${pad(p.h)}:${pad(p.mi)}`; };

// Chiamate in entrata: una riga temporanea mostra la conversazione in diretta nel pannello e sparisce a fine chiamata
export function nuovaDiretta(azienda, chi, sidDi = () => '') {
  let id = null, creando = null, ultimo = 0, testoFinale = '', timer = null;
  const scrivi = async (testo) => {
    if (!id) {
      creando ||= creaUscita({ riga: 'diretta', nome: azienda.nome, chi: chi || '', proprietario: azienda.id || '', stato: 'in_corso', chiamataIl: new Date().toISOString(), trascrizione: testo, ultimoAgg: Date.now(), sid: sidDi() || '' }).then((r) => { id = r.id; return r; }).catch(() => null);
      await creando; return;
    }
    await aggiorna(id, { trascrizione: testo, ultimoAgg: Date.now() }).catch(() => {});
  };
  return {
    aggiorna(testo) { testoFinale = testo; clearTimeout(timer); const attesa = id ? 1500 - (Date.now() - ultimo) : 0; const vai = () => { ultimo = Date.now(); scrivi(String(testoFinale).slice(-20000)); }; if (attesa <= 0) vai(); else timer = setTimeout(vai, attesa); },
    async dopo(patch) { try { await creando; if (id && patch) await aggiorna(id, patch); } catch {} },
    async fine() {
      try {
        clearTimeout(timer); await creando;
        if (!id) return;
        await aggiorna(id, { stato: 'finita', trascrizione: String(testoFinale).slice(-20000), fineIl: new Date().toISOString() });
        // si tengono solo le ultime 30 conversazioni in entrata, per l'amministratore
        const vecchie = (await elencaRighe('diretta', 200)).filter((x) => x.stato === 'finita').sort((a, b) => String(b.fineIl || '').localeCompare(String(a.fineIl || ''))).slice(30);
        for (const v of vecchie) await elimina(v.id);
      } catch {}
    },
  };
}

// Email al cliente: cosa è successo a fine chiamata, salvato sulla riga così il pannello può mostrare il pulsante
export const esitoDopo = (c) => (c.emailCliente ? { emailCliente: c.emailCliente, nomeCliente: c.nomeCliente || '', emailInviata: Boolean(c.dopoEsito?.ok), emailErrore: c.dopoEsito?.errore || '', emailQuando: c.dopoEsito ? new Date().toISOString() : '' } : null);

// Pulsante del pannello: manda (o rimanda) la email di quella conversazione, con il testo che il titolare ha scritto nel pannello.
// L'indirizzo è quello dettato in chiamata oppure quello scritto a mano accanto al pulsante.
export async function rimandaEmail(id, indirizzo = '') {
  const r = await perId(id);
  if (!r || !['uscita', 'diretta'].includes(r.riga)) return 'chiamata non trovata';
  const email = emailPulita(indirizzo || r.emailCliente || '');
  if (!email) return 'scrivi l\'indirizzo email a cui mandarla';
  if (!emailValida(email)) return 'l\'indirizzo email non è valido';
  const prop = r.proprietario ? await perId(r.proprietario) : null;
  const a = r.riga === 'uscita' ? aziendaUscita(r) : prop;
  if (!a) return 'attività non trovata';
  // il testo è sempre quello più recente scritto nel pannello: prima i dati salvati nel modulo delle chiamate in uscita, poi le impostazioni dell'attività, infine quello con cui era partita la chiamata
  const pieno = (d) => d && (d.testo || d.oggetto || d.firma || (d.link || []).length);
  const bozza = prop ? prop.bozzaUscita : (await calendarioUscita().catch(() => null))?.bozzaUscita;
  const dBozza = bozza ? leggiDopo(bozza) : null;
  const dopo = { ...(pieno(dBozza) ? dBozza : pieno(prop?.dopo) && r.riga === 'diretta' ? prop.dopo : pieno(r.dopo) ? r.dopo : pieno(prop?.dopo) ? prop.dopo : {}), email: true };
  const chiamata = { emailCliente: email, nomeCliente: r.nomeCliente || '' };
  const ops = [];
  await inviaDopoChiamata({ ...a, dopo }, chiamata, ops);
  const o = ops[0];
  await aggiorna(id, { emailCliente: email, emailInviata: Boolean(o?.ok), emailErrore: o?.errore || '', emailQuando: new Date().toISOString() }).catch(() => {});
  return o?.ok ? 'ok' : `email non inviata: ${o?.errore || 'errore sconosciuto'}`;
}

// Riaggancia una chiamata in corso (in uscita o in entrata) dal pannello: la chiede Twilio stessa
export async function riagganciaChiamata(id) {
  const r = await perId(id);
  if (!r || !['uscita', 'diretta'].includes(r.riga)) return 'chiamata non trovata';
  if (String(r.sid || '').startsWith('zadarma-')) { // chiamata passata da Zadarma: si riaaggancia dal lato OpenAI
    if (!r.callIdSip) return 'chiamata non ancora collegata: riprova tra qualche secondo';
    const x = await fetch(`https://api.openai.com/v1/realtime/calls/${encodeURIComponent(r.callIdSip)}/hangup`, { method: 'POST', headers: { Authorization: `Bearer ${CONFIG.openaiKey}` } }).catch(() => null);
    if (!x?.ok) return `OpenAI ha risposto ${x?.status || 'errore'}`;
    if (r.riga === 'uscita') await aggiorna(id, { esito: { ...(r.esito || {}), riepilogo: r.esito?.riepilogo || 'Chiamata terminata dal pannello.' } }).catch(() => {});
    return 'ok';
  }
  if (!twilioPronto()) return 'mancano le chiavi Twilio sul server';
  if (!r.sid) return 'chiamata non ancora collegata: riprova tra qualche secondo';
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Calls/${r.sid}.json`, { method: 'POST', headers: { Authorization: auth(), 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ Status: 'completed' }) });
  if (!res.ok) return `Twilio ha risposto ${res.status}`;
  if (r.riga === 'uscita') await aggiorna(id, { esito: { ...(r.esito || {}), riepilogo: r.esito?.riepilogo || 'Chiamata terminata dal pannello.' } }).catch(() => {});
  return 'ok';
}

// Se il server si riavvia mentre ci sono chiamate in coda, il ciclo che le fa partire si perde: qui lo si riprende.
// Le richieste più vecchie di 15 minuti vengono comunque annullate da avviaCoda, non partono mai in ritardo.
export async function riprendiCoda() {
  if (!uscitaPronta()) return;
  await avanzaElenchi().catch((e) => console.error('elenchi:', e.message));
  if ((await elencaUscite(100)).some((r) => r.stato === 'in_coda')) await avviaCoda();
}
