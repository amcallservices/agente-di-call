// Tipo di attività "Vendita": catalogo, preventivi (calcoli, numerazione, email con PDF) e strumento per l'assistente.
// Tutti i conti li fa il codice: il modello non calcola mai un prezzo.
import { creaUscita, elencaRighe, perId, aggiorna } from './db.mjs';
import { inviaEmail, emailAttiva, utentePerId } from './account.mjs';
import { emailPulita, emailValida, leggiEmail, leggiEmailCitta } from './dopo.mjs';
import { Pdf, larghezza, aCapo } from './pdf-mini.mjs';

const taglia = (s, n) => String(s ?? '').trim().slice(0, n);
// Sito vetrina: accetta "esempio.it" o un indirizzo completo; solo http/https, altrimenti vuoto
export function leggiSito(v) {
  let u = String(v ?? '').trim().split(/\s+/)[0] || '';
  if (!u) return '';
  if (!/^https?:\/\//i.test(u)) u = `https://${u}`;
  if (u.length > 300) return '';
  try { const x = new URL(u); return /^https?:$/.test(x.protocol) && x.hostname.includes('.') ? u : ''; } catch { return ''; }
}
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slug = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'voce';
export const MAX_VOCI = 30;
export const PERIODI = { annuale: 'all\'anno', mensile: 'al mese' };

// ── Importi in centesimi ────────────────────────────────────────────────
// Numeri a voce: i prezzi si dicono sempre in parole, così il modello non sbaglia le cifre ("millequattrocentonovanta")
const U = ['zero', 'uno', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove', 'dieci', 'undici', 'dodici', 'tredici', 'quattordici', 'quindici', 'sedici', 'diciassette', 'diciotto', 'diciannove'];
const D = ['', '', 'venti', 'trenta', 'quaranta', 'cinquanta', 'sessanta', 'settanta', 'ottanta', 'novanta'];
function sotto1000(n) {
  const c = Math.floor(n / 100), r = n % 100; let o = c ? (c === 1 ? 'cento' : `${U[c]}cento`) : '';
  if (r < 20) return o + (r ? U[r] : '');
  const d = Math.floor(r / 10), u = r % 10; let dec = D[d];
  if (u === 1 || u === 8) dec = dec.slice(0, -1);
  return o + dec + (u ? (u === 3 ? 'tré' : U[u]) : '');
}
export function numeroInLettere(n) {
  n = Math.floor(Math.abs(Number(n) || 0)); if (n === 0) return 'zero';
  const m = Math.floor(n / 1000), r = n % 1000; let o = '';
  if (m) o = m === 1 ? 'mille' : `${sotto1000(m)}mila`;
  return o + (r ? sotto1000(r) : '');
}
export const euroParlato = (cent) => { const e = Math.floor((cent || 0) / 100), c = (cent || 0) % 100; return `${numeroInLettere(e)} euro${c ? ` e ${numeroInLettere(c)} centesimi` : ''}`; };
export const euro = (c) => new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format((c || 0) / 100).replace(/ /g, ' ');
export function leggiImporto(t) {
  const s = String(t ?? '').replace(/€|euro|eur/gi, '').replace(/\s/g, '');
  if (!s) return 0;
  const m = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/.exec(s) || /^(\d+)(?:\.(\d{1,2}))?$/.exec(s);
  if (!m) return 0;
  const intero = Number(m[1].replace(/\./g, ''));
  const dec = m[2] ? Number(m[2].padEnd(2, '0')) : 0;
  const c = intero * 100 + dec;
  return Number.isSafeInteger(c) && c >= 0 && c <= 100000000 ? c : 0;
}
const importoTesto = (c) => (c ? (c % 100 ? (c / 100).toFixed(2).replace('.', ',') : String(c / 100)) : '');

// ── Catalogo e impostazioni ─────────────────────────────────────────────
export const catalogoEsempio = () => [
  {
    id: 'pack-base', nome: 'Pack Base', descrizione: 'Il sito vetrina della tua attività, semplice, curato e pronto in poco tempo.',
    inclusi: ['Sito vetrina a pagina unica a scorrimento, con grafica curata (servizi, orari, mappa, galleria)', 'Adattato al cellulare', 'Modulo per gli appuntamenti collegato al Google Calendar del cliente', 'SEO locale di base', 'Dominio .it con rinnovo annuale, hosting e SSL', 'Piccole modifiche incluse'],
    unaTantum: 49000, ricorrente: 19900, periodo: 'annuale', note: '',
  },
  {
    id: 'pack-plus', nome: 'Pack Plus', descrizione: 'Tutto il Pack Base, con più pagine e più cura nei contenuti.',
    inclusi: ['Tutto quello che c\'è nel Pack Base', 'Sito di 4-5 pagine', 'Servizio fotografico e testi curati', 'SEO più approfondita'],
    unaTantum: 79000, ricorrente: 24900, periodo: 'annuale', note: '',
  },
];
// Come conversa l'assistente quando vende: empatia, leggerezza e domande per capire il bisogno. Chi vuole lo cambia nella scheda.
export const STILE_VENDITA = `Empatia prima di tutto. Nei primi secondi crea sintonia: sorridi con la voce, usa il nome della persona, prendi il suo ritmo e le sue parole (se dice "sito vetrina" dici anche tu "sito vetrina"). Se ha un tono di fretta, accorcia; se ha voglia di chiacchierare, chiacchiera.
Leggerezza e un po' di umorismo. Scherza con naturalezza e con un filo di autoironia (sei un assistente virtuale e puoi riderci su), segui le sue battute, mai battute su soldi, salute o problemi seri. Una risata ben piazzata rompe il ghiaccio più di qualsiasi presentazione.
Tira fuori le informazioni con curiosità vera, non con un interrogatorio:
- Domande aperte che iniziano con "come", "cosa", "raccontami": "Com'è che vi trovano oggi i clienti nuovi?", "Cosa vorrebbe che il sito facesse per lei?".
- Metodo situazione, problema, conseguenza, vantaggio: capisci com'è oggi (situazione), cosa non funziona (problema), cosa le costa non risolverlo (conseguenza: clienti persi, tempo, immagine) e come sarebbe se funzionasse (vantaggio). Falle dire a lei, con parole sue, perché il cambiamento le serve.
- Scala da uno a dieci: "Da uno a dieci, quanto è importante per lei avere un sito che colpisca?". Poi "perché non un numero più basso?" per farle dire i suoi motivi.
- Chiedi con naturalezza anche budget e tempi ("che ordine di investimento aveva in mente?", "per quando le servirebbe?") e se decide da sola o con qualcun altro ("lo vede da sola o c'è qualcuno con cui ne parla?").
- Se una risposta è vaga, riformulala con le sue parole e chiedi se hai capito bene ("quindi, se ho capito, il problema è che di sera nessuno vi trova online, giusto?").
- Annota mentalmente ogni dettaglio (attività, concorrenti, obiettivi, dubbi, budget, tempi, chi decide) e riportalo nel riepilogo finale.
Usa quello che scopri per proporre. Collega il pacchetto a ciò che ha detto ("mi diceva che di sera nessuno vi trova: ecco, questo serve proprio a quello"). Prima fai dire a lei che il problema c'è, poi proponi la soluzione.
Tecniche di persuasione oneste, che puoi usare:
- Piccoli sì: riassumi spesso ciò che ha detto e chiedi conferma, così costruisci un accordo passo dopo passo.
- Ancoraggio e confronto: se ha un'idea di budget alto o curiosità, parti dal pacchetto più completo e poi mostra quello più semplice; spiega la differenza in valore, non in sconti.
- Reciprocità: regala un consiglio utile e concreto prima di chiedere qualcosa.
- Alternative invece del sì o no: "preferisce che le prepari il preventivo del Plus o dell'Immersivo?".
- Dubbi: isolali ("a parte il prezzo, c'è altro che la frena?"), riconoscili, rispondi a quello e chiedi se ora è più chiaro. Usa il silenzio: dopo aver detto il prezzo lascia parlare lei.
- Prova sociale solo se vera e presente nel catalogo o nelle informazioni: mai inventare clienti, numeri o testimonianze.
Limiti, senza eccezioni: niente urgenza o scarsità inventata, niente bugie né promesse non scritte nel catalogo, niente pressioni, niente leve sulle paure o sulle insicurezze. Se dice di no, lo accetti con serenità e lasci una porta aperta. Tutto serve a capirla meglio e a proporre ciò che davvero le serve, per arrivare a chiudere con un sì convinto.`;

export const venditaIniziale = (nome = '') => ({
  emittente: nome, emailRisposta: '', telefono: '', sito: '', firma: '', regimeIva: '', aliquota: '', validita: 30, pagamento: '', condizioni: '', scontoMax: 0, stile: STILE_VENDITA, tutti: true, catalogo: catalogoEsempio(),
});

// Una voce per riga: Nome | Descrizione | Incluso 1; Incluso 2 | Prezzo una tantum | Prezzo ricorrente | annuale o mensile | Note
export function leggiCatalogo(testo) {
  const out = []; const usati = new Set();
  for (const riga of String(testo || '').split(/\r?\n/)) {
    const r = riga.trim(); if (!r) continue;
    const c = r.split('|').map((x) => x.trim());
    const nome = taglia(c[0], 80); if (!nome) continue;
    let id = slug(nome); for (let i = 2; usati.has(id); i++) id = `${slug(nome)}-${i}`;
    usati.add(id);
    const ricorrente = leggiImporto(c[4]);
    const per = /^m/i.test(c[5] || '') ? 'mensile' : /^a/i.test(c[5] || '') ? 'annuale' : '';
    out.push({
      id, nome, descrizione: taglia(c[1], 400), inclusi: String(c[2] || '').split(/;/).map((x) => taglia(x, 200)).filter(Boolean).slice(0, 20),
      unaTantum: leggiImporto(c[3]), ricorrente, periodo: ricorrente ? (per || 'annuale') : '', note: taglia(c.slice(6).join(' / '), 300),
    });
    if (out.length >= MAX_VOCI) break;
  }
  return out;
}
export const catalogoInTesto = (cat) => (cat || []).map((v) => [v.nome, v.descrizione, (v.inclusi || []).join('; '), importoTesto(v.unaTantum), importoTesto(v.ricorrente), v.ricorrente ? v.periodo : '', v.note].map((x) => String(x ?? '').replace(/\|/g, '/')).join(' | ')).join('\n');

const intero = (v, min, max, d) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d; };
export function leggiVendita(p, prima = {}) {
  const regime = ['esclusa', 'inclusa', 'nessuna'].includes(p.vdRegime) ? p.vdRegime : '';
  const al = String(p.vdAliquota ?? '').replace(',', '.').trim();
  return {
    emittente: taglia(p.vdEmittente, 120), emailRisposta: emailPulita(p.vdEmail) && emailValida(emailPulita(p.vdEmail)) ? emailPulita(p.vdEmail) : '', telefono: taglia(p.vdTel, 40), sito: leggiSito(p.vdSito),
    firma: taglia(p.vdFirma, 600), regimeIva: regime, aliquota: regime === 'nessuna' || al === '' || !Number.isFinite(Number(al)) ? '' : Math.min(100, Math.max(0, Number(al))),
    validita: intero(p.vdValidita, 1, 365, 30), pagamento: taglia(p.vdPagamento, 1500), condizioni: taglia(p.vdCondizioni, 3000),
    scontoMax: intero(p.vdSconto, 0, 100, 0), stile: 'vdStile' in p ? taglia(p.vdStile, 6000) : (prima.stile ?? STILE_VENDITA), tutti: 'vdCatalogo' in p ? Boolean(p.vdTutti) : (prima.tutti ?? true), catalogo: 'vdCatalogo' in p ? leggiCatalogo(p.vdCatalogo) : (prima.catalogo || []),
  };
}
export const valoriVendita = (v) => { const x = { ...venditaIniziale(), ...(v || {}) }; return { ...x, catalogoTesto: catalogoInTesto(x.catalogo) }; };

// Cosa manca perché il preventivo si possa spedire davvero
export function configMancante(v) {
  const m = [];
  if (!taglia(v?.emittente, 120)) m.push('nome o ragione sociale di chi emette il preventivo');
  if (!emailValida(v?.emailRisposta || '')) m.push('email di risposta');
  if (!['esclusa', 'inclusa', 'nessuna'].includes(v?.regimeIva)) m.push('regime IVA');
  else if (v.regimeIva !== 'nessuna' && !(v.aliquota !== '' && Number.isFinite(Number(v.aliquota)))) m.push('aliquota IVA');
  if (!(v?.catalogo || []).some((x) => x.unaTantum || x.ricorrente)) m.push('almeno una voce di catalogo con un prezzo');
  return m;
}

// ── Calcoli ─────────────────────────────────────────────────────────────
const arrotonda = (n) => Math.round(n + Number.EPSILON);
export function spezzaIva(importo, regime, aliquota) {
  const r = Number(aliquota) || 0;
  if (regime === 'esclusa') { const iva = arrotonda(importo * r / 100); return { imponibile: importo, iva, totale: importo + iva }; }
  if (regime === 'inclusa') { const imponibile = arrotonda(importo / (1 + r / 100)); return { imponibile, iva: importo - imponibile, totale: importo }; }
  return { imponibile: importo, iva: 0, totale: importo };
}
export function calcola(v, voci, sconto = 0) {
  const k = (100 - Math.min(100, Math.max(0, Number(sconto) || 0))) / 100;
  const righe = voci.map((x) => ({ id: x.id, nome: x.nome, descrizione: x.descrizione || '', inclusi: x.inclusi || [], note: x.note || '', periodo: x.periodo || '', unaTantum: arrotonda(x.unaTantum * k), ricorrente: arrotonda(x.ricorrente * k), listinoUnaTantum: x.unaTantum, listinoRicorrente: x.ricorrente }));
  const somma = (f) => righe.reduce((t, r) => t + f(r), 0);
  const unaTantum = spezzaIva(somma((r) => r.unaTantum), v.regimeIva, v.aliquota);
  const ricorrenti = ['annuale', 'mensile'].map((per) => ({ periodo: per, ...spezzaIva(somma((r) => (r.periodo === per ? r.ricorrente : 0)), v.regimeIva, v.aliquota) })).filter((x) => x.totale > 0);
  return { righe, totali: { unaTantum, ricorrenti } };
}
const ivaTesto = (p) => p.iva?.regime === 'esclusa' ? `Prezzi IVA esclusa (aliquota ${p.iva.aliquota}%)` : p.iva?.regime === 'inclusa' ? `Prezzi IVA inclusa (aliquota ${p.iva.aliquota}%)` : p.iva?.regime === 'nessuna' ? 'Operazione senza applicazione dell\'IVA' : 'IVA non specificata';

// ── Archivio: righe "preventivo" nella stessa tabella delle attività ────────
const giorno = (d) => new Date(d).toLocaleDateString('it-IT', { timeZone: 'Europe/Rome', day: '2-digit', month: '2-digit', year: 'numeric' });
const aggiungiGiorni = (d, n) => new Date(new Date(d).getTime() + n * 86400000).toISOString();
export const statoEffettivo = (p) => (p.stato === 'inviato' && p.scade && Date.now() > Date.parse(p.scade) + 86400000 ? 'scaduto' : p.stato);
export const NOMI_STATO = { inviato: 'Inviato', da_inviare: 'Da inviare', accettato: 'Accettato', scaduto: 'Scaduto', rifiutato: 'Rifiutato' };

let coda = Promise.resolve();
export const preventiviDi = async ({ attivita = '', tutti = false } = {}) => (await elencaRighe('preventivo', 5000)).filter((p) => tutti || p.attivita === attivita);
async function creaConNumero(dati) {
  const lavoro = coda.then(async () => {
    const anno = new Date().getFullYear();
    for (let t = 0; t < 6; t++) {
      const esistenti = (await elencaRighe('preventivo', 5000)).map((p) => /^PREV-(\d{4})-(\d+)$/.exec(p.num || '')).filter((m) => m && Number(m[1]) === anno).map((m) => Number(m[2]));
      const n = (esistenti.length ? Math.max(...esistenti) : 0) + 1 + t;
      const num = `PREV-${anno}-${String(n).padStart(4, '0')}`;
      try { return await creaUscita({ ...dati, riga: 'preventivo', id: num.toLowerCase(), num }); }
      catch (e) { if (!(e.codice === '23505' || /duplicate|già presente|unique/i.test(e.message))) throw e; }
    }
    throw new Error('numerazione preventivi non riuscita');
  });
  coda = lavoro.catch(() => {});
  return lavoro;
}

// ── Email e PDF ─────────────────────────────────────────────────────────
// Le altre voci del catalogo, mostrate nel preventivo ognuna per conto suo (mai sommate al pacchetto scelto)
function alternativeDi(p) {
  return (p.alternative || []).map((x) => { const c = calcola({ regimeIva: p.iva?.regime, aliquota: p.iva?.aliquota }, [x], p.sconto || 0); return { riga: c.righe[0], totali: c.totali }; });
}
const prezziAlt = (a) => [a.totali.unaTantum.totale ? `${euro(a.totali.unaTantum.totale)} una tantum` : '', ...a.totali.ricorrenti.map((x) => `${euro(x.totale)} ${PERIODI[x.periodo]}`)].filter(Boolean).join(' + ');
function righeTesto(p) {
  const L = [];
  p.voci.forEach((r) => {
    L.push(`- ${r.nome}${r.unaTantum ? `: ${euro(r.unaTantum)} una tantum` : ''}${r.ricorrente ? `${r.unaTantum ? ' +' : ':'} ${euro(r.ricorrente)} ${PERIODI[r.periodo] || ''}` : ''}`);
    (r.inclusi || []).forEach((i) => L.push(`    • ${i}`));
    if (r.note) L.push(`    Note: ${r.note}`);
  });
  return L;
}
function totaliTesto(p) {
  const t = p.totali; const L = [];
  if (t.unaTantum.totale) L.push(`Totale una tantum: ${euro(t.unaTantum.imponibile)}${t.unaTantum.iva ? ` + IVA ${euro(t.unaTantum.iva)} = ${euro(t.unaTantum.totale)}` : ''}`);
  t.ricorrenti.forEach((x) => L.push(`Totale ricorrente (${PERIODI[x.periodo]}): ${euro(x.imponibile)}${x.iva ? ` + IVA ${euro(x.iva)} = ${euro(x.totale)}` : ''}`));
  return L;
}
export function testoPreventivo(p) {
  const e = p.emittente || {};
  return [
    `${e.emittente || ''}`, `PREVENTIVO ${p.num} del ${giorno(p.data)}`, `Valido fino al ${giorno(p.scade)}`, '',
    `Per: ${p.cliente.nome}${p.cliente.azienda ? ` (${p.cliente.azienda})` : ''}`, `Email: ${p.cliente.email}${p.cliente.cellulare ? `  Cellulare: ${p.cliente.cellulare}` : ''}`, '',
    ...(alternativeDi(p).length ? ['PACCHETTO SCELTO'] : []), ...righeTesto(p), '', ...totaliTesto(p), ivaTesto(p),
    ...(alternativeDi(p).length ? ['', 'ALTRE OPZIONI (ognuna a sé, non sommate al pacchetto scelto)', ...alternativeDi(p).flatMap((a) => [`- ${a.riga.nome}: ${prezziAlt(a)}`, ...(a.riga.descrizione ? [`    ${a.riga.descrizione}`] : []), ...(a.riga.inclusi || []).map((i) => `    • ${i}`), ...(a.riga.note ? [`    Note: ${a.riga.note}`] : [])])] : []),
    ...(p.appuntamento ? ['', `Appuntamento concordato: ${p.appuntamento}`] : []),
    ...(p.note ? ['', `Note: ${p.note}`] : []),
    ...(e.pagamento ? ['', 'Modalità di pagamento', e.pagamento] : []),
    ...(e.condizioni ? ['', 'Condizioni', e.condizioni] : []),
    ...(e.firma || e.telefono ? ['', e.firma || '', e.telefono ? `Tel. ${e.telefono}` : ''] : []),
    ...(e.sito ? ['', `Il nostro sito: ${e.sito}`] : []),
  ].filter((x, i, a) => !(x === '' && a[i - 1] === '')).join('\n');
}
export function htmlPreventivo(p) {
  const e = p.emittente || {}; const td = 'padding:8px 10px;border-bottom:1px solid #e5e7eb;vertical-align:top';
  const righe = p.voci.map((r) => `<tr><td style="${td}"><b>${esc(r.nome)}</b>${r.descrizione ? `<br><span style="color:#555">${esc(r.descrizione)}</span>` : ''}${(r.inclusi || []).length ? `<ul style="margin:6px 0 0;padding-left:18px;color:#333">${r.inclusi.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}${r.note ? `<br><i style="color:#555">${esc(r.note)}</i>` : ''}</td><td style="${td};text-align:right;white-space:nowrap">${r.unaTantum ? euro(r.unaTantum) : '-'}</td><td style="${td};text-align:right;white-space:nowrap">${r.ricorrente ? `${euro(r.ricorrente)}<br><small style="color:#555">${PERIODI[r.periodo] || ''}</small>` : '-'}</td></tr>`).join('');
  const t = p.totali;
  const tot = [
    t.unaTantum.totale ? `<tr><td style="padding:4px 10px">Una tantum${t.unaTantum.iva ? ` (${euro(t.unaTantum.imponibile)} + IVA ${euro(t.unaTantum.iva)})` : ''}</td><td style="padding:4px 10px;text-align:right"><b>${euro(t.unaTantum.totale)}</b></td></tr>` : '',
    ...t.ricorrenti.map((x) => `<tr><td style="padding:4px 10px">Ricorrente ${PERIODI[x.periodo]}${x.iva ? ` (${euro(x.imponibile)} + IVA ${euro(x.iva)})` : ''}</td><td style="padding:4px 10px;text-align:right"><b>${euro(x.totale)}</b></td></tr>`),
  ].join('');
  const par = (titolo, testo) => (testo ? `<h3 style="margin:20px 0 4px;font-size:15px">${titolo}</h3><p style="margin:0;white-space:pre-line">${esc(testo)}</p>` : '');
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#111;max-width:640px;margin:0 auto">
<p style="margin:0 0 4px;font-size:13px;color:#555">${esc(e.emittente || '')}</p>
<h2 style="margin:0 0 4px">Preventivo ${esc(p.num)}</h2>
<p style="margin:0 0 16px;color:#555">del ${giorno(p.data)}, valido fino al ${giorno(p.scade)}</p>
<p style="margin:0 0 16px">Per <b>${esc(p.cliente.nome)}</b>${p.cliente.azienda ? ` (${esc(p.cliente.azienda)})` : ''}<br>${esc(p.cliente.email)}${p.cliente.cellulare ? `, ${esc(p.cliente.cellulare)}` : ''}</p>
${alternativeDi(p).length ? '<p style="margin:0 0 6px;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#1d4ed8"><b>Pacchetto scelto</b></p>' : ''}<table style="width:100%;border-collapse:collapse"><thead><tr style="background:#f3f4f6"><th style="padding:8px 10px;text-align:left">Voce</th><th style="padding:8px 10px;text-align:right">Una tantum</th><th style="padding:8px 10px;text-align:right">Ricorrente</th></tr></thead><tbody>${righe}</tbody></table>
<table style="width:100%;border-collapse:collapse;margin-top:12px;background:#f9fafb">${tot}</table>
<p style="margin:6px 0 0;font-size:12px;color:#555">${esc(ivaTesto(p))}</p>
${alternativeDi(p).length ? `<h3 style="margin:22px 0 2px;font-size:15px">Altre opzioni</h3><p style="margin:0 0 8px;font-size:12px;color:#555">Ogni opzione è a sé: i prezzi qui sotto non si sommano al pacchetto scelto.</p>${alternativeDi(p).map((a) => `<div style="border:1px solid #e5e7eb;border-radius:8px;padding:10px 12px;margin:0 0 8px"><b>${esc(a.riga.nome)}</b> <span style="float:right"><b>${esc(prezziAlt(a))}</b></span>${a.riga.descrizione ? `<br><span style="color:#555">${esc(a.riga.descrizione)}</span>` : ''}${(a.riga.inclusi || []).length ? `<ul style="margin:6px 0 0;padding-left:18px;color:#333">${a.riga.inclusi.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}${a.riga.note ? `<br><i style="color:#555">${esc(a.riga.note)}</i>` : ''}</div>`).join('')}` : ''}
${p.appuntamento ? `<p style="margin:16px 0 0"><b>Appuntamento concordato:</b> ${esc(p.appuntamento)}</p>` : ''}
${p.note ? `<p style="margin:12px 0 0"><b>Note:</b> ${esc(p.note)}</p>` : ''}
${par('Modalità di pagamento', e.pagamento)}${par('Condizioni', e.condizioni)}
${e.firma || e.telefono ? `<p style="margin:24px 0 0;white-space:pre-line">${esc(e.firma || '')}${e.telefono ? `\nTel. ${esc(e.telefono)}` : ''}</p>` : ''}
${e.sito ? `<p style="margin:16px 0 0">Il nostro sito: <a href="${esc(e.sito)}">${esc(e.sito)}</a></p>` : ''}
<p style="margin:20px 0 0;font-size:12px;color:#777">In allegato trovi il preventivo in PDF.</p></div>`;
}
export function pdfPreventivo(p) {
  const e = p.emittente || {}; const d = new Pdf(); const M = 48, W = d.w - M * 2; let y = 56;
  const nuova = () => { d.nuovaPagina(); y = 56; };
  const serve = (h) => { if (y + h > d.h - 60) nuova(); };
  const par = (testo, { size = 10, grassetto = false, x = M, max = W, colore = [0.1, 0.1, 0.1], salto = 4 } = {}) => { for (const r of aCapo(testo, max, size, grassetto)) { serve(size + 4); d.testo(x, y, r, { size, grassetto, colore }); y += size + 4; } y += salto; };
  par(e.emittente || '', { size: 11, grassetto: true, colore: [0.3, 0.3, 0.3], salto: 6 });
  par(`Preventivo ${p.num}`, { size: 20, grassetto: true, salto: 2 });
  par(`del ${giorno(p.data)}, valido fino al ${giorno(p.scade)}`, { size: 10, colore: [0.35, 0.35, 0.35], salto: 14 });
  par(`Per: ${p.cliente.nome}${p.cliente.azienda ? ` (${p.cliente.azienda})` : ''}`, { grassetto: true, salto: 0 });
  par(`${p.cliente.email}${p.cliente.cellulare ? `   ${p.cliente.cellulare}` : ''}`, { salto: 14 });
  if (alternativeDi(p).length) par('PACCHETTO SCELTO', { size: 9, grassetto: true, colore: [0.11, 0.31, 0.85], salto: 4 });
  const xU = M + W - 120, xR = M + W; const colV = xU - M - 30;
  d.rettangolo(M, y - 11, W, 18, [0.93, 0.94, 0.96]);
  d.testo(M + 6, y + 1, 'Voce', { size: 9.5, grassetto: true }); d.testo(xU, y + 1, 'Una tantum', { size: 9.5, grassetto: true, allinea: 'destra' }); d.testo(xR - 4, y + 1, 'Ricorrente', { size: 9.5, grassetto: true, allinea: 'destra' });
  y += 20;
  for (const r of p.voci) {
    const righe = [{ t: r.nome, g: true }, ...(r.descrizione ? aCapo(r.descrizione, colV - 6, 9).map((t) => ({ t, s: 9 })) : []), ...(r.inclusi || []).flatMap((i) => aCapo(i, colV - 20, 9).map((t, k) => ({ t: k ? t : `• ${t}`, s: 9, in: k ? 8 : 0 }))), ...(r.note ? aCapo(r.note, colV - 6, 9).map((t) => ({ t, s: 9 })) : [])];
    const h = righe.reduce((t, x) => t + (x.s || 10) + 3.5, 0) + 8;
    serve(h);
    let yy = y;
    righe.forEach((x) => { d.testo(M + 6 + (x.in || 0), yy, x.t, { size: x.s || 10, grassetto: x.g, colore: x.g ? [0, 0, 0] : [0.25, 0.25, 0.25] }); yy += (x.s || 10) + 3.5; });
    d.testo(xU, y, r.unaTantum ? euro(r.unaTantum) : '-', { size: 10, allinea: 'destra' });
    d.testo(xR - 4, y, r.ricorrente ? euro(r.ricorrente) : '-', { size: 10, allinea: 'destra' });
    if (r.ricorrente) d.testo(xR - 4, y + 12, PERIODI[r.periodo] || '', { size: 8, allinea: 'destra', colore: [0.4, 0.4, 0.4] });
    y += h; d.linea(M, y - 4, M + W, y - 4);
  }
  y += 6;
  const t = p.totali;
  const tr = (et, val, g = false) => { serve(16); d.testo(M + 6, y, et, { size: 10, grassetto: g }); d.testo(xR - 4, y, val, { size: 10, grassetto: g, allinea: 'destra' }); y += 16; };
  if (t.unaTantum.totale) { tr(`Una tantum${t.unaTantum.iva ? ` (imponibile ${euro(t.unaTantum.imponibile)}, IVA ${euro(t.unaTantum.iva)})` : ''}`, euro(t.unaTantum.totale), true); }
  t.ricorrenti.forEach((x) => tr(`Ricorrente ${PERIODI[x.periodo]}${x.iva ? ` (imponibile ${euro(x.imponibile)}, IVA ${euro(x.iva)})` : ''}`, euro(x.totale), true));
  par(ivaTesto(p), { size: 8.5, colore: [0.4, 0.4, 0.4], salto: 10 });
  const altre = alternativeDi(p);
  if (altre.length) {
    par('Altre opzioni', { size: 12, grassetto: true, salto: 1 });
    par('Ogni opzione è a sé: i prezzi non si sommano al pacchetto scelto.', { size: 8.5, colore: [0.4, 0.4, 0.4], salto: 6 });
    for (const a of altre) {
      const righe = [...(a.riga.descrizione ? aCapo(a.riga.descrizione, W - 12, 9).map((t) => ({ t })) : []), ...(a.riga.inclusi || []).flatMap((i) => aCapo(i, W - 30, 9).map((t, k) => ({ t: k ? t : `• ${t}`, in: k ? 8 : 0 }))), ...(a.riga.note ? aCapo(a.riga.note, W - 12, 9).map((t) => ({ t })) : [])];
      serve(30 + Math.min(righe.length, 3) * 12);
      d.testo(M + 6, y, a.riga.nome, { size: 10.5, grassetto: true }); d.testo(xR - 4, y, prezziAlt(a), { size: 10, grassetto: true, allinea: 'destra' }); y += 15;
      for (const x of righe) { serve(13); d.testo(M + 6 + (x.in || 0), y, x.t, { size: 9, colore: [0.25, 0.25, 0.25] }); y += 12.5; }
      d.linea(M, y - 4, M + W, y - 4); y += 6;
    }
    y += 4;
  }
  if (p.appuntamento) par(`Appuntamento concordato: ${p.appuntamento}`, { grassetto: true, salto: 8 });
  if (p.note) par(`Note: ${p.note}`, { salto: 8 });
  if (e.pagamento) { par('Modalità di pagamento', { grassetto: true, salto: 1 }); par(e.pagamento, { salto: 8 }); }
  if (e.condizioni) { par('Condizioni', { grassetto: true, salto: 1 }); par(e.condizioni, { size: 9, salto: 8 }); }
  if (e.firma || e.telefono) par(`${e.firma || ''}${e.telefono ? `\nTel. ${e.telefono}` : ''}`, { salto: e.sito ? 8 : 0 });
  if (e.sito) par(`Il nostro sito: ${e.sito}`, { salto: 0 });
  return d.buffer();
}

// ── Invio ───────────────────────────────────────────────────────────────
const inInvio = new Set();
const destinatarioCopia = async (p) => {
  const u = p.utente ? await utentePerId(p.utente).catch(() => null) : null;
  return [...new Set([process.env.EMAIL_ADMIN, u?.email].map((x) => String(x || '').trim().toLowerCase()).filter((x) => emailValida(x)))];
};
// Spedisce il preventivo al cliente. Con force=false non rimanda mai uno già inviato.
export async function spedisciPreventivo(id, { force = false } = {}) {
  const p = await perId(id);
  if (!p || p.riga !== 'preventivo') return { ok: false, errore: 'preventivo non trovato' };
  if (inInvio.has(id)) return { ok: false, errore: 'invio già in corso' };
  if (!force && p.stato !== 'da_inviare') return { ok: true, giaInviato: true };
  inInvio.add(id);
  const registra = (patch) => aggiorna(id, patch).catch(() => {});
  try {
    if (!emailAttiva()) { await registra({ stato: 'da_inviare', erroreInvio: 'email non configurata sul server' }); return { ok: false, errore: 'email non configurata sul server' }; }
    const mancante = force ? [] : configMancante({ ...(p.emittente || {}), catalogo: [{ unaTantum: 1 }], regimeIva: p.iva?.regime, aliquota: p.iva?.aliquota });
    if (mancante.length) { const m = `impostazioni mancanti: ${mancante.join(', ')}`; await registra({ stato: 'da_inviare', erroreInvio: m }); return { ok: false, errore: m }; }
    const allegati = [];
    try { allegati.push({ nome: `${p.num}.pdf`, dati: pdfPreventivo(p) }); } catch (e) { console.error('PDF preventivo:', e.message); }
    await inviaEmail(p.cliente.email, `Preventivo ${p.num}${p.emittente?.emittente ? ` - ${p.emittente.emittente}` : ''}`, testoPreventivo(p), { html: htmlPreventivo(p), replyTo: p.emittente?.emailRisposta || '', allegati });
    await registra({ stato: p.stato === 'accettato' || p.stato === 'rifiutato' ? p.stato : 'inviato', inviatoIl: new Date().toISOString(), erroreInvio: '', pdfAllegato: allegati.length > 0 });
    return { ok: true };
  } catch (e) {
    const m = String(e.message || e).slice(0, 160);
    await registra({ stato: p.stato === 'accettato' || p.stato === 'rifiutato' ? p.stato : 'da_inviare', erroreInvio: m });
    return { ok: false, errore: m };
  } finally { inInvio.delete(id); }
}
// Copia per l'amministratore (e per il titolare) con la trascrizione: una sola volta per preventivo
export async function inviaCopia(id, trascrizione = '') {
  const p = await perId(id);
  if (!p || p.riga !== 'preventivo') return false;
  if (p.copiaInviata) return false;
  if (trascrizione) await aggiorna(id, { trascrizione: String(trascrizione).slice(0, 60000) }).catch(() => {});
  if (!emailAttiva()) return false;
  const a = await destinatarioCopia(p);
  if (!a.length) return false;
  await aggiorna(id, { copiaInviata: true }).catch(() => {});
  const stato = NOMI_STATO[p.stato] || p.stato;
  const testo = `Copia del preventivo ${p.num} (${stato}${p.erroreInvio ? `: ${p.erroreInvio}` : ''}), chiamata ${p.canale === 'uscita' ? 'in uscita' : 'in entrata'}${p.chiamata?.numero ? ` con ${p.chiamata.numero}` : ''}.\n\n${testoPreventivo(p)}\n\n---------- Trascrizione ----------\n${trascrizione || p.trascrizione || '(non disponibile)'}\n`;
  let ok = false;
  for (const x of a) { try { await inviaEmail(x, `[Copia] Preventivo ${p.num} - ${p.cliente.nome}`, testo, { replyTo: p.cliente.email }); ok = true; } catch (e) { console.error('copia preventivo:', e.message); } }
  if (!ok) await aggiorna(id, { copiaInviata: false }).catch(() => {});
  return ok;
}
export async function cambiaStato(id, stato, { attivita = '', tutti = false } = {}) {
  const p = await perId(id);
  if (!p || p.riga !== 'preventivo' || (!tutti && p.attivita !== attivita)) return 'preventivo non trovato';
  if (!['accettato', 'rifiutato', 'inviato'].includes(stato)) return 'stato non valido';
  if (stato === 'inviato' && !p.inviatoIl) return 'non è ancora stato inviato: usa Reinvia';
  await aggiorna(id, { stato });
  return 'ok';
}

// ── Strumento dell'assistente ───────────────────────────────────────────
export const strumentoPreventivo = (a) => ({
  type: 'function',
  name: 'prepara_preventivo',
  description: 'Prepara e spedisce per email il preventivo con le voci del catalogo scelte dal cliente. Da chiamare UNA sola volta per chiamata, solo dopo che la persona ha detto di sì a ricevere il preventivo e ha confermato l\'email lettera per lettera. I prezzi e i totali li calcola il sistema: non calcolarli mai.',
  parameters: {
    type: 'object',
    properties: {
      nome: { type: 'string', description: 'Nome e cognome della persona' },
      azienda: { type: 'string', description: 'Nome dell\'attività del cliente, se l\'ha detto' },
      email: { type: 'string', description: 'Indirizzo email nel formato nome@dominio.it' },
      cellulare: { type: 'string', description: 'Cellulare, se l\'ha detto' },
      voci: { type: 'array', items: { type: 'string' }, description: `Codici delle voci del catalogo scelte. Codici validi: ${(a.vendita?.catalogo || []).map((x) => x.id).join(', ') || 'nessuno'}` },
      note: { type: 'string', description: 'Note libere utili, in breve' },
      appuntamento: { type: 'string', description: 'Giorno e ora dell\'appuntamento già fissato con prenota, se c\'è (esempio: giovedì 4 dicembre alle 10:30)' },
      sconto_percentuale: { type: 'number', description: 'Solo se il catalogo prevede uno sconto massimo e la persona lo chiede: percentuale da applicare, mai oltre il massimo' },
      consenso_esplicito: { type: 'boolean', description: 'true SOLO se la persona ha detto chiaramente a voce di voler ricevere il preventivo via email' },
      email_riconfermata: { type: 'boolean', description: 'true SOLO se hai riletto l\'email lettera per lettera e la persona ha detto che è giusta' },
    },
    required: ['nome', 'email', 'voci', 'consenso_esplicito', 'email_riconfermata'],
  },
});

// a = attività (in entrata) oppure attività di uscita; v = impostazioni di vendita. ctx: { trascrizione, canale, chiamataId, numero }
function importiParlati(totali, v) {
  const parlato = euroParlato;
  const d = [];
  if (totali?.unaTantum?.totale) d.push(`${parlato(totali.unaTantum.totale)} una tantum${v?.regimeIva === 'esclusa' ? ' più IVA' : ''}`);
  (totali?.ricorrenti || []).forEach((x) => d.push(`${parlato(x.totale)} ${PERIODI[x.periodo]}${v?.regimeIva === 'esclusa' ? ' più IVA' : ''}`));
  return d.join(', più ');
}
export async function preparaPreventivo(a, v, args, chiamata, ctx = {}) {
  if (!v) return { ok: false, errore: 'il catalogo non è disponibile' };
  if (chiamata.preventivoId) {
    // Correzione dell'indirizzo: stesso preventivo, reinviato alla email giusta (una persona può accorgersi dell'errore subito)
    const nuova = emailPulita(args.email).replace(/[.\-_+]+$/, '');
    const prec = await perId(chiamata.preventivoId).catch(() => null);
    if (nuova && emailValida(nuova) && prec?.cliente?.email && prec.cliente.email.toLowerCase() !== nuova.toLowerCase() && (chiamata.reinvii || 0) < 3) {
      if (args.email_riconfermata === true && (chiamata.emailLetta || '').toLowerCase() !== nuova.toLowerCase()) args = { ...args, email_riconfermata: false };
      if (args.email_riconfermata !== true) chiamata.emailLetta = nuova;
      if (args.email_riconfermata !== true) return { ok: false, errore: 'rileggi il nuovo indirizzo alla persona lettera per lettera con le città e chiedi se è giusto; poi richiama lo strumento', rileggi_alla_persona: leggiEmailCitta(nuova), istruzione: 'rileggi alla persona ESATTAMENTE questo testo, parola per parola' };
      await aggiorna(prec.id, { cliente: { ...prec.cliente, email: nuova }, stato: 'da_inviare', erroreInvio: '' });
      const es = await spedisciPreventivo(prec.id, { force: true });
      chiamata.reinvii = (chiamata.reinvii || 0) + 1;
      return { ok: true, reinviato: Boolean(es.ok), numero_preventivo: prec.num, email_registrata: nuova, importi_da_dire: importiParlati(prec.totali, v), nota: es.ok ? 'preventivo reinviato all\'indirizzo corretto: scusati per l\'errore e di\' che lo riceverà a breve; NON è un secondo preventivo' : 'reinvio non riuscito: di\' che lo faranno inviare a mano e prendi un recapito' };
    }
    return { ok: false, errore: 'in questa chiamata il preventivo è già stato preparato: non farne un altro, di\' solo che lo riceverà a breve' };
  }
  if (args.consenso_esplicito !== true) return { ok: false, errore: 'serve il consenso: chiedi alla persona se vuole ricevere il preventivo via email e aspetta che dica di sì, poi richiama lo strumento' };
  const email = emailPulita(args.email);
  if (!email || !emailValida(email)) return { ok: false, errore: 'l\'email manca o non sembra valida: fattela dettare lettera per lettera' };
  // L'indirizzo che parte è SOLO quello che lo strumento ha fatto rileggere alla persona: se il modello ne scrive un altro, si rilegge di nuovo
  const daConfermare = (chiamata.emailLetta || '').toLowerCase();
  if (args.email_riconfermata === true && daConfermare !== email.toLowerCase()) args = { ...args, email_riconfermata: false };
  if (args.email_riconfermata !== true) chiamata.emailLetta = email;
  if (args.email_riconfermata !== true) return { ok: false, errore: 'rileggi l\'email alla persona lettera per lettera e chiedi se è giusta; solo dopo richiama lo strumento', rileggi_alla_persona: leggiEmailCitta(email), istruzione: 'rileggi alla persona ESATTAMENTE questo testo, parola per parola, poi chiedi se è giusto e aspetta il sì; solo dopo richiama lo strumento con email_riconfermata true' };
  const nome = taglia(args.nome, 80);
  if (nome.length < 2 || /^(cliente|sconosciut[oa]?|anonim[oa]?|utente|signor[ae]?|n\/?a|non so|non noto|ignoto)$/i.test(nome)) return { ok: false, errore: 'manca il nome e cognome della persona: chiediglielo a voce prima di preparare il preventivo, non inventarlo' };
  const ids = [...new Set((Array.isArray(args.voci) ? args.voci : []).map((x) => String(x).trim()))];
  if (!ids.length) return { ok: false, errore: 'scegli almeno una voce del catalogo', voci_valide: v.catalogo.map((x) => ({ id: x.id, nome: x.nome })) };
  const scelte = ids.map((i) => v.catalogo.find((x) => x.id === i) || v.catalogo.find((x) => x.nome.toLowerCase() === i.toLowerCase()));
  if (scelte.some((x) => !x)) return { ok: false, errore: 'una voce non è nel catalogo: usa solo i codici validi', voci_valide: v.catalogo.map((x) => ({ id: x.id, nome: x.nome })) };
  const sconto = Number(args.sconto_percentuale) || 0;
  if (sconto < 0 || sconto > (Number(v.scontoMax) || 0)) return { ok: false, errore: Number(v.scontoMax) ? `lo sconto massimo è ${v.scontoMax}%` : 'non puoi offrire sconti: i prezzi sono quelli del catalogo' };
  const mancante = configMancante(v);
  const { righe, totali } = calcola(v, scelte, sconto);
  const alternative = v.tutti === false ? [] : v.catalogo.filter((x) => !scelte.includes(x)).map((x) => ({ id: x.id, nome: x.nome, descrizione: x.descrizione || '', inclusi: x.inclusi || [], note: x.note || '', periodo: x.periodo || '', unaTantum: x.unaTantum, ricorrente: x.ricorrente }));
  const adesso = new Date().toISOString();
  const attivita = a.uscita ? (a.uscita.attivitaVendita || '') : (a.id || '');
  const prop = a.uscita ? '' : (a.proprietario || '');
  let utente = prop;
  if (a.uscita && attivita) utente = (await perId(attivita).catch(() => null))?.proprietario || '';
  let riga;
  try {
    riga = await creaConNumero({
      attivita, attivitaNome: a.uscita ? (a.uscita.attivitaNome || a.nome) : a.nome, utente, canale: a.uscita ? 'uscita' : 'entrata',
      data: adesso, scade: aggiungiGiorni(adesso, Number(v.validita) || 30),
      cliente: { nome, azienda: taglia(args.azienda, 100), email, cellulare: taglia(args.cellulare, 30) || taglia(ctx.numero, 30) },
      voci: righe, alternative, sconto, totali, iva: { regime: v.regimeIva, aliquota: v.aliquota },
      emittente: { emittente: v.emittente, emailRisposta: v.emailRisposta, telefono: v.telefono, sito: leggiSito(v.sito), firma: v.firma, pagamento: v.pagamento, condizioni: v.condizioni },
      appuntamento: taglia(args.appuntamento, 120), note: taglia(args.note, 500),
      stato: 'da_inviare', erroreInvio: mancante.length ? `impostazioni mancanti: ${mancante.join(', ')}` : '', creataIl: adesso,
      chiamata: { id: ctx.chiamataId || '', canale: a.uscita ? 'uscita' : 'entrata', numero: ctx.numero || '' },
    });
  } catch (e) { chiamata.log('❌ preventivo non salvato', e.message); return { ok: false, errore: 'problema tecnico: di\' che lo faranno richiamare per mandare il preventivo' }; }
  chiamata.preventivoId = riga.id;
  const esito = mancante.length ? { ok: false, errore: 'impostazioni mancanti' } : await spedisciPreventivo(riga.id);
  if (esito.ok) chiamata.preventivoInviato = true;
  const dire = [importiParlati(totali, v)];
  return {
    ok: true, numero_preventivo: riga.num, importi_da_dire: dire[0], email_registrata: email,
    inviato: Boolean(esito.ok),
    nota: esito.ok ? 'preventivo spedito: di\' alla persona che lo riceverà a breve all\'indirizzo confermato, con il PDF in allegato; ripeti gli importi esattamente come in importi_da_dire' + (alternative.length ? '. Nel preventivo il pacchetto scelto è in evidenza e trovano anche gli altri pacchetti, ognuno a sé e non sommati: puoi dirlo in una frase' : '') : 'il preventivo è pronto ma l\'invio lo completerà il titolare: di\' alla persona che lo riceverà a breve, senza dare altri dettagli tecnici',
  };
}

// ── Testo per le istruzioni dell'assistente ───────────────────────────────
export function catalogoParlato(v) {
  return (v?.catalogo || []).map((x) => [
    `- Codice "${x.id}": ${x.nome}${x.descrizione ? `. ${x.descrizione}` : ''}`,
    x.unaTantum ? `  Prezzo una tantum: ${euro(x.unaTantum)} (a voce: "${euroParlato(x.unaTantum)}")` : '', x.ricorrente ? `  Prezzo ricorrente: ${euro(x.ricorrente)} ${PERIODI[x.periodo] || ''} (a voce: "${euroParlato(x.ricorrente)} ${PERIODI[x.periodo] || ''}")` : '',
    (x.inclusi || []).length ? `  Include: ${x.inclusi.join('; ')}` : '', x.note ? `  Note: ${x.note}` : '',
  ].filter(Boolean).join('\n')).join('\n');
}
export const ivaParlata = (v) => (v?.regimeIva === 'esclusa' ? `I prezzi del catalogo sono IVA esclusa (aliquota ${v.aliquota}%).` : v?.regimeIva === 'inclusa' ? `I prezzi del catalogo sono IVA inclusa (aliquota ${v.aliquota}%).` : v?.regimeIva === 'nessuna' ? 'Sui prezzi non si applica l\'IVA.' : 'Il regime IVA non è stato specificato: se te lo chiedono, di\' che nel preventivo sarà indicato.');

// ── CSV ─────────────────────────────────────────────────────────────────
const cella = (v) => {
  if (v === null || v === undefined) return '';
  let s = typeof v === 'number' ? String(v).replace('.', ',') : String(v);
  if (/^[=+\-@\t\r]/.test(s) && typeof v !== 'number') s = `'${s}`;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export function csvPreventivi(righe) {
  const intest = ['numero', 'data', 'scadenza', 'stato', 'attivita', 'canale', 'cliente', 'azienda', 'email', 'cellulare', 'voci', 'una_tantum_imponibile_eur', 'una_tantum_iva_eur', 'una_tantum_totale_eur', 'ricorrente_annuale_totale_eur', 'ricorrente_mensile_totale_eur', 'appuntamento', 'inviato_il', 'errore_invio'];
  const e = (c) => (c || 0) / 100;
  const rr = righe.map((p) => [p.num, giorno(p.data), giorno(p.scade), NOMI_STATO[statoEffettivo(p)] || p.stato, p.attivitaNome, p.canale === 'uscita' ? 'uscita' : 'entrata', p.cliente?.nome, p.cliente?.azienda, p.cliente?.email, p.cliente?.cellulare, (p.voci || []).map((x) => x.nome).join(' + '),
    e(p.totali?.unaTantum?.imponibile), e(p.totali?.unaTantum?.iva), e(p.totali?.unaTantum?.totale), e(p.totali?.ricorrenti?.find((x) => x.periodo === 'annuale')?.totale), e(p.totali?.ricorrenti?.find((x) => x.periodo === 'mensile')?.totale), p.appuntamento, p.inviatoIl ? giorno(p.inviatoIl) : '', p.erroreInvio]);
  return '﻿' + [intest, ...rr].map((r) => r.map(cella).join(';')).join('\r\n') + '\r\n';
}

// ── Modifica di un preventivo già creato (prima o dopo l'invio) ──
export async function modificaPreventivo(id, p, { attivita = '', tutti = false } = {}) {
  const r = await perId(id);
  if (!r || r.riga !== 'preventivo' || (!tutti && r.attivita !== attivita)) return { errore: 'preventivo non trovato' };
  const email = emailPulita(p.cEmail);
  if (!emailValida(email)) return { errore: 'l\'email del cliente non è valida' };
  const nome = taglia(p.cNome, 80); if (nome.length < 2) return { errore: 'scrivi il nome del cliente' };
  const voci = leggiCatalogo(p.voci); if (!voci.length) return { errore: 'serve almeno una voce' };
  const regime = ['esclusa', 'inclusa', 'nessuna'].includes(p.regime) ? p.regime : '';
  const al = String(p.aliquota ?? '').replace(',', '.').trim();
  const aliquota = regime === 'nessuna' || al === '' || !Number.isFinite(Number(al)) ? '' : Math.min(100, Math.max(0, Number(al)));
  const { righe, totali } = calcola({ regimeIva: regime, aliquota }, voci, 0);
  const scade = /^\d{4}-\d{2}-\d{2}$/.test(p.scade || '') ? new Date(`${p.scade}T12:00:00Z`).toISOString() : r.scade;
  const emailRisp = emailPulita(p.eEmail);
  await aggiorna(id, {
    cliente: { nome, azienda: taglia(p.cAzienda, 100), email, cellulare: taglia(p.cCell, 30) },
    voci: righe, sconto: 0, totali, iva: { regime, aliquota }, scade,
    appuntamento: taglia(p.appuntamento, 120), note: taglia(p.note, 500),
    emittente: { emittente: taglia(p.eNome, 120), emailRisposta: emailValida(emailRisp) ? emailRisp : '', telefono: taglia(p.eTel, 40), sito: r.emittente?.sito || '', firma: taglia(p.eFirma, 600), pagamento: taglia(p.ePag, 1500), condizioni: taglia(p.eCond, 3000) },
    modificatoIl: new Date().toISOString(),
  });
  return { ok: true };
}
