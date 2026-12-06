// "Dopo la chiamata": a fine chiamata il server manda una email al cliente, all'indirizzo che ha dettato.
// Oggetto, testo, link e firma li scrive il titolare nel pannello: l'assistente non scrive mai la mail e non può inventare un link.
import { inviaEmail, emailAttiva, utentePerId } from './account.mjs';

const tagli = (s, n) => String(s ?? '').trim().slice(0, n);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const MAX_LINK = 10;

// Un link per riga: "Testo del link | https://indirizzo" oppure solo l'indirizzo. Si accettano solo http e https.
export function leggiLink(testo) {
  const out = [];
  for (const riga of String(testo || '').split(/\r?\n/)) {
    const r = riga.trim();
    if (!r) continue;
    const i = r.lastIndexOf('|');
    let t = i >= 0 ? r.slice(0, i).trim() : '';
    let u = (i >= 0 ? r.slice(i + 1) : r).trim();
    if (i < 0) { const m = r.match(/^(.*?)\s*(https?:\/\/\S+)$/i); if (m) { t = m[1].replace(/[:\-–]\s*$/, '').trim(); u = m[2]; } }
    if (!/^https?:\/\/\S+$/i.test(u) || u.length > 400) continue;
    try { new URL(u); } catch { continue; }
    out.push({ t: (t || u).slice(0, 120), u });
    if (out.length >= MAX_LINK) break;
  }
  return out;
}
export const linkInTesto = (link) => (link || []).map((l) => (l.t && l.t !== l.u ? `${l.t} | ${l.u}` : l.u)).join('\n');

// Dai campi del modulo alla configurazione salvata
export function leggiDopo(p) {
  return { email: p.dopoEmail === '1', oggetto: tagli(p.dopoOggetto, 150), testo: tagli(p.dopoTesto, 3000), link: leggiLink(p.dopoLink), firma: tagli(p.dopoFirma, 600) };
}
// Dalla configurazione ai valori del modulo
export const valoriDopo = (d) => ({ dopoEmail: d?.email ? '1' : '', dopoOggetto: d?.oggetto || '', dopoTesto: d?.testo || '', dopoLink: linkInTesto(d?.link), dopoFirma: d?.firma || '' });
export const campiDopoDaValori = (v) => ({ dopoEmail: v?.dopoEmail || '', dopoOggetto: v?.dopoOggetto || '', dopoTesto: v?.dopoTesto || '', dopoLink: v?.dopoLink || '', dopoFirma: v?.dopoFirma || '' });

export const emailValida = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 120;
// "mario chiocciola gmail punto com" → mario@gmail.com. "at" e "punto" si traducono solo se sono parole a sé: i nomi come "mattia" o "puntoni" restano intatti.
// Alfabeto da telefono italiano: "Ancona, Savona, Torino" = a, s, t. Si decodifica solo con almeno tre parole di fila, così un nome come "roma" dentro un indirizzo resta com'è.
const CITTA = { ancona: 'a', bologna: 'b', como: 'c', domodossola: 'd', empoli: 'e', firenze: 'f', genova: 'g', hotel: 'h', imola: 'i', jolly: 'j', kappa: 'k', livorno: 'l', milano: 'm', napoli: 'n', otranto: 'o', palermo: 'p', quarto: 'q', roma: 'r', savona: 's', torino: 't', udine: 'u', venezia: 'v', washington: 'w', xilofono: 'x', yacht: 'y', zara: 'z' };
export function decodificaCitta(testo) {
  const parti = String(testo || '').split(/([\s,;.]+)/);
  const out = [];
  for (let i = 0; i < parti.length; i += 2) {
    let j = i; const run = [];
    while (j < parti.length && CITTA[String(parti[j]).toLowerCase()]) { run.push(CITTA[parti[j].toLowerCase()]); j += 2; }
    if (run.length >= 3) { out.push(run.join('')); i = j - 2; } else out.push(parti[i]);
    if (parti[i + 1] !== undefined && run.length < 3) out.push(parti[i + 1]);
    else if (run.length >= 3) out.push(' ');
  }
  return out.join('').replace(/\s+/g, ' ');
}
const PUNTO = new Set(['punto', 'dot', 'virgola']);
const TRATTINO = new Set(['trattino', 'meno', 'dash', 'hyphen']);
const BASSO = new Set(['underscore', 'sottolineato', 'underline']);
const PIU = new Set(['più', 'piu', 'plus']);
const CITTA_EXTRA = { bari: 'b', catania: 'c', padova: 'p', siena: 's', orvieto: 'o', zurigo: 'z', kursaal: 'k', quaranta: 'q', ics: 'x', ipsilon: 'y', ypsilon: 'y', ipsylon: 'y', ypsylon: 'y', yacht: 'y', doppiavu: 'w', washington: 'w', xilofono: 'x' };
// nomi di lettera che non sono città: si capiscono anche da soli ("ipsilon", "ics", "kappa", "doppia vu")
const NOMI_LETTERA = new Set(['ipsilon', 'ypsilon', 'ipsylon', 'ypsylon', 'ics', 'kappa', 'jolly', 'doppiavu']);
const lettDa = (w) => CITTA[w] || CITTA_EXTRA[w] || '';
// Traduce a parole ciò che si dice dettando: simboli (punto, trattino, trattino basso, più), "A come Ancona", "doppia T", città di fila.
function parole(testo) {
  const t = String(testo || '').toLowerCase().replace(/doppi[ao]\s+(?:vu|v|vi)\b/g, 'doppiavu').replace(/[;,]+/g, ' ').split(/\s+/).filter(Boolean);
  const out = [];
  let doppia = false; let inDett = false;
  const metti = (x) => { out.push(doppia ? x + x : x); doppia = false; };
  for (let i = 0; i < t.length; i++) {
    const w = t[i], n = t[i + 1];
    if (['doppia', 'doppio', 'doppie'].includes(w)) { doppia = true; continue; }
    if (w === 'due' && n && (n.length === 1 || t[i + 2] === 'come') && /^[a-z]/.test(n)) { doppia = true; continue; }
    // "I di Imola", "Y di Y", "W di Washington": la lettera è la prima, la città dopo "di" serve solo a farsi capire
    if ((t[i + 1] === 'di' || t[i + 1] === 'come') && t[i + 2] && w.length === 1 && /^[a-z]$/.test(w) && (t[i + 2].startsWith(w) || lettDa(t[i + 2]))) { metti(lettDa(t[i + 2]) || w); inDett = true; i += 2; continue; }
    // "..., Domodossola e Y di Y": quella "e" è una congiunzione, non una lettera
    if (w === 'e' && n && n.length === 1 && (t[i + 2] === 'di' || t[i + 2] === 'come') && t[i + 3] && t[i + 3].startsWith(n)) continue;
    if (t[i + 1] === 'come' && t[i + 2] && (w.length === 1 || lettDa(w) || lettDa(t[i + 2]))) { metti(w.length === 1 ? w : lettDa(w) || lettDa(t[i + 2])); i += 2; continue; }
    if (w === 'chiocciola' || w === 'arroba' || w === 'at') { out.push('@'); continue; }
    if (PUNTO.has(w)) { out.push('.'); continue; }
    if (TRATTINO.has(w)) { if (BASSO.has(n) || n === 'basso') { out.push('_'); i++; } else out.push('-'); continue; }
    if (BASSO.has(w)) { out.push('_'); continue; }
    if (PIU.has(w)) { out.push('+'); continue; }
    if (NOMI_LETTERA.has(w)) { metti(lettDa(w)); continue; }
    // dentro una dettatura "T di Torino, E di Empoli, Domodossola, y98": una città detta da sola vale la sua lettera
    if (inDett && lettDa(w) && !(n === 'di' || n === 'come')) { metti(lettDa(w)); continue; }
    if (lettDa(w)) { // città di fila: con almeno tre si decodificano, così un nome come "roma" resta com'è
      let j = i; const run = [];
      while (j < t.length && lettDa(t[j])) { run.push(lettDa(t[j])); j++; }
      if (run.length >= 3) { out.push(...(doppia ? [run[0] + run[0], ...run.slice(1)] : run)); doppia = false; i = j - 1; continue; }
    }
    metti(w);
  }
  return out.join('');
}
// Se l'ultimo messaggio con la chiocciola è stato dettato con le città, restituisce l'indirizzo decodificato dal parlato
// (più affidabile di quello che il modello scrive da solo). Vuoto se non c'è una dettatura chiara.
export function emailSpellataDi(righe) {
  const utente = (righe || []).filter((r) => String(r).startsWith('Persona: ')).map((r) => String(r).slice(9)).slice(-6);
  for (let i = utente.length - 1; i >= 0; i--) {
    const r = utente[i];
    if (!/@|chiocciola|\bat\b|gmail|hotmail|libero|outlook|yahoo/i.test(r)) continue;
    const coppie = (r.toLowerCase().match(/(?:^|[\s,.;])[a-z]\s+(?:di|come)\s+[a-zàèéìòù]+/g) || []).length;
    // anche solo le città, senza lettere ("Torino, Empoli, Roma..."): bastano almeno sei città dell'alfabeto
    const nomi = new Set([...Object.keys(CITTA), ...Object.keys(CITTA_EXTRA)]);
    const soloCitta = (r.toLowerCase().match(/[a-zàèéìòù]+/g) || []).filter((w) => nomi.has(w)).length;
    if (coppie < 5 && soloCitta < 6) {
      // nessuna dettatura con le città: vale un indirizzo già scritto per intero ("l'email è teresagoldy98@gmail.com")
      const intera = ((r.toLowerCase().match(/[a-z0-9][a-z0-9._+-]*@[a-z0-9-]+(?:\.[a-z0-9-]+)+/g) || []).pop() || '').replace(/[.\-_+]+$/, '');
      return intera && emailValida(intera) ? intera : '';
    }
    // si parte dalla prima lettera dettata: parole come "allora" o "ecco" prima non fanno parte dell'indirizzo
    const inizio = r.search(new RegExp(`(?:^|[\\s,.;])(?:[a-zA-Z]\\s+(?:di|come)\\s+[a-zA-ZàèéìòùÀ-ú]+|(?:${[...nomi].join('|')}))(?=[\\s,.;]|$)`, 'i'));
    const e = emailPulita(inizio > 0 ? r.slice(inizio) : r).replace(/[.\-_+]+$/, '');
    return emailValida(e) ? e : '';
  }
  return '';
}
export const emailPulita = (e) => parole(String(e || '').replace(/(chiocciola)/gi, ' $1 ')).replace(/^((?:[a-z0-9]-){3,}[a-z0-9]?)@/, (m) => m.replace(/-/g, '')).slice(0, 120);

// Come si legge un indirizzo a voce: lettera per lettera, con i domini comuni come parole intere (così è sempre uguale e comprensibile)
const CIFRE = ['zero', 'uno', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove'];
const DOMINI = new Set(['gmail', 'hotmail', 'outlook', 'libero', 'yahoo', 'icloud', 'live', 'tiscali', 'virgilio', 'alice', 'fastwebnet', 'pec', 'msn', 'aruba', 'legalmail', 'proton', 'protonmail']);
const SUFFISSI = new Set(['com', 'it', 'net', 'org', 'eu', 'info', 'biz', 'edu', 'gov', 'me', 'io', 'co', 'uk', 'de', 'fr', 'es']);
const lettera1 = (c) => (/\d/.test(c) ? CIFRE[Number(c)] : c === '.' ? 'punto' : c === '-' ? 'trattino' : c === '_' ? 'trattino basso' : c === '+' ? 'più' : c);
// Le lettere uguali di fila si leggono "doppia t" (o "tripla t"), così la doppia si sente e si può correggere
const lettere = (t) => { const out = []; const c = [...t]; for (let i = 0; i < c.length; i++) { let n = 1; while (/[a-z]/.test(c[i]) && c[i + n] === c[i]) n++; out.push(n === 1 ? lettera1(c[i]) : n === 2 ? `doppia ${c[i]}` : `${n} volte ${c[i]}`); i += n - 1; } return out.join(', '); };
// Come rileggere l'indirizzo alla persona: ogni lettera con la sua città, esattamente come la si detta ("T di Torino, E di Empoli...")
const NOME_CITTA = { a: 'Ancona', b: 'Bologna', c: 'Como', d: 'Domodossola', e: 'Empoli', f: 'Firenze', g: 'Genova', h: 'Hotel', i: 'Imola', j: 'Jolly', k: 'Kappa', l: 'Livorno', m: 'Milano', n: 'Napoli', o: 'Otranto', p: 'Palermo', q: 'Quarto', r: 'Roma', s: 'Savona', t: 'Torino', u: 'Udine', v: 'Venezia', w: 'Washington', x: 'Xilofono', y: 'Ipsilon', z: 'Zara' };
const CIFRE_PAROLE = ['zero', 'uno', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove'];
const conCitta = (txt) => {
  const out = []; const c = [...String(txt || '').toLowerCase()];
  for (let i = 0; i < c.length; i++) {
    const x = c[i];
    if (NOME_CITTA[x]) { const dop = c[i + 1] === x; out.push(`${dop ? 'doppia ' : ''}${x.toUpperCase()} di ${NOME_CITTA[x]}`); if (dop) i++; }
    else if (/[0-9]/.test(x)) { let n = x; while (/[0-9]/.test(c[i + 1] || '')) n += c[++i]; out.push([...n].map((d) => CIFRE_PAROLE[d]).join(' ')); }
    else if (x === '.') out.push('punto'); else if (x === '-') out.push('trattino'); else if (x === '_') out.push('trattino basso'); else if (x === '+') out.push('più');
  }
  return out.join(', ');
};
export function leggiEmailCitta(e) {
  const [locale, dominio = ''] = String(e || '').split('@');
  const parti = dominio.split('.');
  const dom = parti.map((p, i) => (i === parti.length - 1 ? (SUFFISSI.has(p) ? p : conCitta(p)) : (DOMINI.has(p) ? p : conCitta(p)))).join(', punto, ');
  return `${conCitta(locale)}, chiocciola, ${dom}`;
}
export function leggiEmail(e) {
  const [locale, dominio = ''] = String(e || '').split('@');
  const parti = dominio.split('.');
  const dom = parti.map((p, i) => (i === parti.length - 1 ? (SUFFISSI.has(p) ? p : lettere(p)) : (DOMINI.has(p) ? p : lettere(p)))).join(', punto, ');
  return `${lettere(locale)}, chiocciola, ${dom}`;
}

const TESTO_BASE = 'Ciao {nome},\n\ngrazie per la telefonata con {attivita}.';
const sostituisci = (s, v) => String(s).replace(/\s*\{nome\}/gi, v.nome ? ` ${v.nome}` : '').replace(/\{attivita\}/gi, v.attivita || '');

// Testo e versione con link cliccabili della mail
export function costruisciEmail(d, v) {
  const corpo = sostituisci(d.testo || TESTO_BASE, v).trim();
  const oggetto = sostituisci(d.oggetto || 'Da parte di {attivita}', v).trim().slice(0, 150);
  const link = d.link || [];
  const testo = [corpo, link.length ? `Link utili:\n${link.map((l) => (l.t === l.u ? l.u : `${l.t}: ${l.u}`)).join('\n')}` : '', d.firma ? `--\n${d.firma}` : ''].filter(Boolean).join('\n\n') + '\n';
  const par = (s) => s.split(/\n{2,}/).map((x) => `<p style="margin:0 0 14px">${esc(x).replace(/\n/g, '<br>')}</p>`).join('');
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#222">${par(corpo)}${link.length ? `<p style="margin:0 0 6px"><b>Link utili</b></p><ul style="margin:0 0 14px;padding-left:20px">${link.map((l) => `<li><a href="${esc(l.u)}">${esc(l.t)}</a></li>`).join('')}</ul>` : ''}${d.firma ? `<p style="margin:18px 0 0;padding-top:10px;border-top:1px solid #ddd;color:#555">${esc(d.firma).replace(/\n/g, '<br>')}</p>` : ''}</div>`;
  return { oggetto, testo, html };
}

export const strumentoEmailCliente = {
  type: 'function',
  name: 'salva_email_cliente',
  description: "Salva l'indirizzo email dettato dalla persona, a cui a fine chiamata arriverà la email dell'attività. Da chiamare dopo che hai ripetuto l'indirizzo lettera per lettera e la persona ha confermato. Se non vuole riceverla, chiamalo con rifiuta=true.",
  parameters: {
    type: 'object',
    properties: {
      email: { type: 'string', description: 'Indirizzo nel formato nome@dominio.it. Vuoto solo se rifiuta=true.' },
      nome: { type: 'string', description: 'Nome della persona, se lo conosci (serve a salutarla nella email)' },
      rifiuta: { type: 'boolean', description: 'true SOLO se la persona non vuole ricevere la email' },
    },
    required: [],
  },
};

export function istruzioniDopo(a) {
  const d = a.dopo;
  if (!d?.email) return `
# Email
In questa chiamata non puoi mandare email, messaggi o link: non prometterlo mai e non chiedere l'indirizzo email per questo scopo. Se la persona li chiede, di' con gentilezza che non puoi inviarli adesso e proponi un'alternativa (per esempio che la ricontatterà il titolare, o che può trovare le informazioni sul sito).
`;
  const anteprima = String(d.testo || '').replace(/\s+/g, ' ').slice(0, 220);
  return `
# Email dopo la chiamata
A fine chiamata il sistema manda una email alla persona${d.oggetto ? ` (oggetto: "${d.oggetto}")` : ''}${anteprima ? `. Contenuto, solo perché tu sappia rispondere se te lo chiede: ${anteprima}` : ''}${(d.link || []).length ? `. Contiene ${d.link.length === 1 ? 'un link' : `${d.link.length} link`} utili` : ''}.
ORDINE DELLA CHIAMATA (rispettalo, non saltare i passi): 1) entra in sintonia, 2) spiega il prodotto, 3) chiedi l'email, 4) solo dopo, se previsto, l'appuntamento.
1) Sintonia: dopo il saluto scambia almeno tre battute vere prima di parlare di altro. Chiedi come sta, come si chiama (se non lo sai), di cosa si occupa o cosa fa nella vita, e ascolta davvero: commenta quello che dice, mostra interesse, usa il suo nome, tieni il suo tono (leggera se è scherzosa, rapida se è di fretta). Niente interrogatorio, niente formule da centralino. Se è chiaramente di fretta o fredda, accorcia ma non saltare del tutto questo passo.
2) Prodotto: prima di chiedere qualsiasi cosa, spiega in due o tre frasi semplici cos'è il prodotto o il servizio di cui parlano le tue istruzioni e perché può interessarle, collegandoti a quello che ti ha detto di sé. Verifica che sia interessata ("ti incuriosisce?"). Non nominare mai un "link" o un'email prima di averlo spiegato: la persona non deve chiedersi di cosa stai parlando.
3) Email: solo quando ha capito il prodotto e mostra interesse, proponi di mandarle il link ("Se vuoi ti mando il link via email così lo guardi con calma: a quale indirizzo posso scriverti?"). Se non è interessata non insistere e non chiederla.
Come raccogliere l'indirizzo senza sbagliare: se la persona usa le città ("Ancona, Savona, Torino..." per a, s, t) passa a salva_email_cliente le parole esattamente come le ha dette: il sistema le trasforma in lettere, tu non indovinare. chiedi di dirlo LENTAMENTE, lettera per lettera (le parti normali dopo la chiocciola, come gmail o hotmail, possono dirle intere); non fidarti di come lo suoni da solo, e di' tu "chiocciola" e "punto" per aiutarla. Poi chiama salva_email_cliente con quello che hai capito: lo strumento ti restituisce il testo "rileggi_alla_persona": leggilo ESATTAMENTE com'è, piano, lettera per lettera, senza cambiarlo e senza rileggerlo a modo tuo, e chiedi "è giusto?". Se non è giusto, chiedi quale lettera è sbagliata o di ridirlo, e richiama salva_email_cliente con l'indirizzo corretto (sostituisce il precedente). Se dopo due tentativi non riesci, proponi di scriverla in un altro momento e vai avanti. Se non vuole darla, chiama salva_email_cliente con rifiuta=true e vai avanti senza insistere.
Solo dopo aver salvato l'email, se le tue istruzioni prevedono un appuntamento, proponilo e fissalo: quando prenoti usa la stessa email già salvata, senza richiederla di nuovo.
Il testo, i link e la firma li scrive il sistema: tu non scrivere, non leggere né inventare indirizzi web o altri contenuti. Quando la persona ha confermato l'indirizzo, di' solo che la riceverà a breve.
`;
}

export function salvaEmailCliente(a, args, chiamata) {
  if (!a.dopo?.email) return { ok: false, errore: 'questa attività non invia email' };
  if (args.rifiuta) { chiamata.emailRifiutata = true; return { ok: true, nota: 'va bene, nessuna email: non insistere' }; }
  const e = emailPulita(args.email);
  if (!emailValida(e)) return { ok: false, errore: "l'indirizzo non sembra valido: fallo ripetere con calma, lettera per lettera, e richiama lo strumento" };
  chiamata.emailCliente = e;
  if (args.nome) chiamata.nomeCliente = String(args.nome).trim().slice(0, 60);
  return { ok: true, email_registrata: e, rileggi_alla_persona: leggiEmail(e), nota: 'leggi alla persona esattamente "rileggi_alla_persona" e chiedi se è giusto; se sì, di\' solo che la riceverà a breve; se no, falla correggere e richiama lo strumento' };
}

// Limite di sicurezza: al massimo 300 email al giorno per attività
const contatori = new Map();
const sotto = (chi) => { const g = new Date().toISOString().slice(0, 10); const k = `${g}|${chi}`; for (const x of contatori.keys()) if (!x.startsWith(g)) contatori.delete(x); const n = (contatori.get(k) || 0) + 1; contatori.set(k, n); return n <= 300; };

// A fine chiamata: manda la mail (una sola per chiamata) e la annota tra le operazioni del registro
export async function inviaDopoChiamata(a, chiamata, operazioni) {
  const d = a.dopo;
  if (!d?.email || !chiamata.emailCliente || chiamata.dopoInviata) return;
  chiamata.dopoInviata = true;
  const quando = new Date().toISOString();
  const nota = (ok, extra = {}) => { chiamata.dopoEsito = { ok, errore: extra.errore || '' }; operazioni.push({ nome: 'email_cliente', ok, quando, dettaglio: chiamata.emailCliente, ...extra }); };
  if (!emailAttiva()) { nota(false, { errore: 'email non configurata sul server' }); return; }
  if (!sotto(a.id || a.uscita?.proprietario || a.nome)) { nota(false, { errore: 'limite giornaliero raggiunto' }); return; }
  try {
    const { oggetto, testo, html } = costruisciEmail(d, { nome: chiamata.nomeCliente || '', attivita: a.nome || '' });
    const prop = a.uscita ? a.uscita.proprietario : a.proprietario;
    const replyTo = prop ? (await utentePerId(prop).catch(() => null))?.email : '';
    await inviaEmail(chiamata.emailCliente, oggetto, testo, { html, replyTo });
    nota(true);
  } catch (e) {
    console.error('email dopo la chiamata:', e.message);
    nota(false, { errore: String(e.message).slice(0, 120) });
  }
}

// Campi del modulo: stesso blocco nella scheda e nelle chiamate in uscita (utente e amministratore)
export function campiDopoHtml(v, id = 'dp') {
  const x = { dopoEmail: '', dopoOggetto: '', dopoTesto: '', dopoLink: '', dopoFirma: '', ...v };
  return `<input type="hidden" name="dopoForm" value="1">
<label class="spunta" style="display:flex;gap:10px;align-items:flex-start;margin-top:6px"><input type="checkbox" name="dopoEmail" value="1"${x.dopoEmail ? ' checked' : ''} style="width:auto;margin-top:4px"><span>A fine chiamata manda una email alla persona, all'indirizzo che ti ha dettato</span></label>
<label for="${id}o">Oggetto della email</label><input id="${id}o" name="dopoOggetto" maxlength="150" value="${esc(x.dopoOggetto)}" placeholder="Da parte di {attivita}">
<label for="${id}t">Testo della email</label><span class="aiuto">Scrivilo tu: l'assistente non lo cambia. Puoi usare {nome} (il nome della persona, se lo ha detto) e {attivita}. Se lasci vuoto manda un saluto semplice.</span><textarea id="${id}t" name="dopoTesto" rows="5" maxlength="3000" placeholder="Ciao {nome},&#10;grazie per averci chiamato. Qui trovi le informazioni che ti avevamo promesso.">${esc(x.dopoTesto)}</textarea>
<label for="${id}l">Link da inserire</label><span class="aiuto">Uno per riga, al massimo ${MAX_LINK}: "Testo del link | https://indirizzo". Compaiono nella email come link cliccabili, esattamente come li scrivi.</span><textarea id="${id}l" name="dopoLink" rows="3" maxlength="2000" placeholder="Prenota online | https://esempio.it/prenota&#10;Listino | https://esempio.it/prezzi">${esc(x.dopoLink)}</textarea>
<label for="${id}f">Firma</label><span class="aiuto">In fondo alla email, per esempio nome, telefono e sito.</span><textarea id="${id}f" name="dopoFirma" rows="3" maxlength="600" placeholder="Studio dott. Rossi&#10;Tel. 06 1234567">${esc(x.dopoFirma)}</textarea>`;
}
