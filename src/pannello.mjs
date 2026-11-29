// Pagine HTML del pannello: login amministratore, elenco attività e scheda del cliente.
import { TIPI, VOCI } from './modelli.mjs';
import { CONFIG, googleConfigurato } from './config.mjs';
import { collegato } from './google.mjs';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Icone: Lucide (stile linea, uno solo per tutto il pannello)
const IC = {
  check: '<path d="M20 6 9 17l-5-5"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
  calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  mic: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  trash: '<path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  back: '<path d="m15 18-6-6 6-6"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
};
const ico = (n) => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;

const STILE = `
:root{--bg:#f3f5f7;--sf:#fff;--ink:#121a22;--mu:#566170;--ln:#dfe4ea;--ac:#0a6c5a;--ach:#085748;--acs:#e2f1ed;--wr:#8a5200;--wrs:#fff3d9;--er:#a32018;--ers:#fdeceb;--r:12px;--rc:8px}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 Figtree,system-ui,sans-serif}
a{color:var(--ac)}
.app{max-width:760px;margin:0 auto;padding:20px 16px 120px}
.top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 20px}
.marchio{font-weight:700;letter-spacing:-.01em}
h1{font-size:1.75rem;line-height:1.15;letter-spacing:-.02em;margin:0;font-weight:700;text-wrap:balance}
h2{font-size:1.1rem;line-height:1.3;margin:0;font-weight:650;letter-spacing:-.01em}
.sub{color:var(--mu);margin:.35em 0 0;text-wrap:pretty}
.card{background:var(--sf);border:1px solid var(--ln);border-radius:var(--r);padding:20px;margin:0 0 16px}
.card>header{margin:0 0 16px}.card>header p{margin:.25em 0 0;color:var(--mu);font-size:.95rem}
label{display:block;font-weight:600;margin:16px 0 6px;font-size:.95rem}
.card label:first-of-type{margin-top:0}
.aiuto{display:block;color:var(--mu);font-weight:400;font-size:.88rem;margin:2px 0 6px;text-wrap:pretty}
input,select,textarea{width:100%;font:inherit;color:var(--ink);padding:11px 12px;min-height:44px;border:1px solid #c3cad3;border-radius:var(--rc);background:#fff;transition:border-color .18s,box-shadow .18s}
input:hover,select:hover,textarea:hover{border-color:#8f99a6}
input:focus-visible,select:focus-visible,textarea:focus-visible,button:focus-visible,a:focus-visible,summary:focus-visible{outline:3px solid #7fc4b6;outline-offset:2px}
textarea{min-height:120px;resize:vertical}
.due{display:grid;grid-template-columns:1fr 1fr;gap:12px}.tre{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
@media(max-width:560px){.due,.tre{grid-template-columns:1fr}.card{padding:16px}}
.btn,button{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:0 18px;border:1px solid var(--ac);border-radius:var(--rc);background:var(--ac);color:#fff;font:inherit;font-weight:600;cursor:pointer;text-decoration:none;transition:background-color .18s,transform .15s,border-color .18s,color .18s}
.btn:active,button:active{transform:scale(.97)}
@media(hover:hover){.btn:hover,button:hover{background:var(--ach);border-color:var(--ach)}}
.btn.sec,button.sec{background:#fff;color:var(--ac)}
@media(hover:hover){.btn.sec:hover,button.sec:hover{background:var(--acs);border-color:var(--ac)}}
.btn.pic,button.pic{min-height:36px;padding:0 12px;font-size:.92rem}
button.ghost{background:transparent;border-color:transparent;color:var(--mu)}
@media(hover:hover){button.ghost:hover{background:#eceff2;color:var(--ink);border-color:transparent}}
button.peri{background:#fff;color:var(--er);border-color:#e6b9b5}
@media(hover:hover){button.peri:hover{background:var(--ers);border-color:var(--er)}}
.ico{width:18px;height:18px;flex:none}
.chip{display:inline-flex;align-items:center;gap:6px;min-height:28px;padding:0 10px;border-radius:999px;font-size:.85rem;font-weight:600;background:#eceff2;color:var(--mu)}
.chip.ok{background:var(--acs);color:var(--ach)}.chip.wr{background:var(--wrs);color:var(--wr)}.chip .ico{width:14px;height:14px}
.msg{border-radius:var(--rc);padding:12px 14px;margin:0 0 16px;background:var(--acs);color:#083f34;font-weight:600}
.msg.er{background:var(--ers);color:var(--er)}
.passi{list-style:none;margin:0;padding:0}
.passi li{display:flex;gap:12px;align-items:flex-start;padding:12px 0;border-top:1px solid var(--ln)}
.passi li:first-child{border-top:0;padding-top:0}.passi li:last-child{padding-bottom:0}
.tondo{flex:none;width:26px;height:26px;border-radius:50%;border:2px solid #b4bcc6;display:grid;place-items:center;color:#fff;margin-top:1px}
.tondo .ico{width:15px;height:15px;stroke-width:3}
.fatto .tondo{background:var(--ac);border-color:var(--ac)}
.passi strong{display:block;line-height:1.3}.passi small{color:var(--mu);font-size:.9rem}
.passi .btn{margin-top:8px}
.barra{height:6px;background:#e7ebef;border-radius:99px;overflow:hidden;margin:12px 0 0}.barra i{display:block;height:100%;background:var(--ac);border-radius:99px}
.numero{font-size:1.35rem;font-weight:700;letter-spacing:.01em;font-variant-numeric:tabular-nums}
.azioni{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}
.giorno{display:grid;grid-template-columns:140px 1fr;gap:8px 12px;align-items:start;padding:12px 0;border-top:1px solid var(--ln)}
.giorno:first-of-type{border-top:0}
@media(max-width:560px){.giorno{grid-template-columns:1fr}}
.interr{display:flex;align-items:center;gap:10px;font-weight:600;margin:0;min-height:44px;cursor:pointer}
.interr input{position:absolute;opacity:0;width:1px;height:1px}
.interr .sw{flex:none;width:44px;height:26px;border-radius:99px;background:#b4bcc6;position:relative;transition:background-color .18s}
.interr .sw:after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:transform .18s}
.interr input:checked+.sw{background:var(--ac)}.interr input:checked+.sw:after{transform:translateX(18px)}
.interr input:focus-visible+.sw{outline:3px solid #7fc4b6;outline-offset:2px}
.fasce{display:grid;gap:8px}.fascia{display:flex;align-items:center;gap:8px}.fascia input{min-width:0}.fascia span{color:var(--mu)}
.chiuso{color:var(--mu);margin:0;min-height:44px;display:flex;align-items:center}
.servizio{display:grid;grid-template-columns:1fr 96px 120px 44px;gap:8px;margin:0 0 8px}
@media(max-width:560px){.servizio{grid-template-columns:1fr 1fr 44px}.servizio input:first-child{grid-column:1/-1}}
.servizio button{padding:0}
.domanda{display:grid;grid-template-columns:1fr 150px 44px;gap:8px;margin:0 0 8px}
@media(max-width:560px){.domanda{grid-template-columns:1fr 44px}.domanda input{grid-column:1/-1}.domanda select{grid-column:1}}
.domanda button{padding:0}
details.avanzate{margin-top:16px;border-top:1px solid var(--ln);padding-top:12px}
summary{cursor:pointer;font-weight:600;min-height:44px;display:flex;align-items:center;color:var(--ac)}
.anteprima{margin-top:14px;padding:12px 14px;border-radius:var(--rc);background:#f1f3f6;color:var(--mu);font-size:.95rem}.anteprima b{display:block;color:var(--ink);font-weight:600;margin-top:2px}
.salva{position:fixed;left:0;right:0;bottom:0;background:rgba(255,255,255,.96);border-top:1px solid var(--ln);padding:12px 16px calc(12px + env(safe-area-inset-bottom));z-index:5}
.salva div{max-width:760px;margin:0 auto;display:flex;gap:10px;align-items:center;justify-content:space-between}
.salva span{color:var(--mu);font-size:.92rem}
.lista{display:grid;gap:16px}
.att h2{font-size:1.2rem}.att .riga{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
.att .azioni{align-items:center}.att .azioni form{margin:0 0 0 auto}
.vuoto{text-align:center;padding:28px 16px;color:var(--mu)}
.guida ol{margin:10px 0 0;padding-left:1.2em}.guida li{margin:4px 0}
code{background:#eceff2;padding:2px 6px;border-radius:6px;word-break:break-all;font-size:.88rem}
.cod{display:flex;gap:8px;align-items:stretch;margin-top:10px}.cod code{flex:1;padding:10px 12px;border-radius:var(--rc);display:block}
details.nuova{margin:0 0 16px}details.nuova>summary{list-style:none;background:var(--ac);color:#fff;border-radius:var(--rc);padding:0 18px;display:inline-flex;gap:8px;width:auto}
details.nuova[open]>summary{margin-bottom:12px}
.accesso{min-height:100dvh;display:grid;place-items:center;padding:16px}.accesso .card{width:100%;max-width:400px}
.testo{background:var(--sf);border:1px solid var(--ln);border-radius:var(--r);padding:24px;max-width:720px;margin:0 auto}
.testo h1{margin-bottom:.6em}.testo h2{margin:1.4em 0 .4em}.testo p{margin:.5em 0}
.piede{display:flex;gap:18px;flex-wrap:wrap;margin:20px auto 0;max-width:720px;font-size:.92rem}
@media(prefers-reduced-motion:reduce){*{transition:none!important}}
`;

const pagina = (titolo, corpo, { pubblica = false, larga = false } = {}) => `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${pubblica ? '' : '<meta name="robots" content="noindex">'}<title>${esc(titolo)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;650;700&display=swap" rel="stylesheet">
<style>${STILE}</style></head><body>${corpo}</body></html>`;

const messaggioHtml = (m) => (m ? `<div class="msg${/^Errore|già assegnato|non riuscito/.test(m) ? ' er' : ''}" role="status">${esc(m)}</div>` : '');

export const paginaLogin = (errore = '') => pagina('Accesso', `
<div class="accesso"><div class="card"><header><div class="marchio">Agente di call</div><h1 style="margin-top:12px">Area riservata</h1><p class="sub">Inserisci la password per gestire le attività.</p></header>
<form method="post" action="/admin">
${errore ? `<div class="msg er" role="alert">${esc(errore)}. Riprova.</div>` : ''}
<label for="pw">Password</label><input id="pw" type="password" name="password" autocomplete="current-password" autofocus required>
<div class="azioni"><button style="width:100%">Entra</button></div></form></div></div>`);

const COPIA_JS = `<script>document.addEventListener('click',function(e){var b=e.target.closest('[data-copia]');if(!b)return;var t=b.getAttribute('data-copia'),o=b.textContent;(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(function(){b.textContent='Copiato';setTimeout(function(){b.textContent=o},1600)},function(){prompt('Copia questo testo:',t)})});</script>`;

export function paginaAdmin(aziende, messaggio = '') {
  const schede = aziende.map((a) => {
    const cal = collegato(a);
    const link = `${CONFIG.urlPubblico}/a/${a.token}`;
    return `<article class="card att"><header style="margin:0"><h2>${esc(a.nome)}</h2><p class="sub">${esc(TIPI[a.tipo]?.etichetta || a.tipo)}</p></header>
<div class="riga"><span class="chip ${a.numero ? 'ok' : 'wr'}">${ico('phone')}${a.numero ? esc(a.numero) : 'Numero da collegare'}</span>
<span class="chip ${cal ? 'ok' : 'wr'}">${ico('calendar')}${cal ? 'Calendario collegato' : 'Calendario da collegare'}</span></div>
<div class="azioni"><a class="btn" href="/a/${esc(a.token)}">Apri scheda</a>
<a class="btn sec" href="${esc(CONFIG.urlVoce)}/test/${esc(a.token)}" target="_blank" rel="noopener">${ico('mic')}Prova nel browser</a>
<button type="button" class="sec" data-copia="${esc(link)}">Copia link cliente</button>
<form method="post" action="/admin" onsubmit="return confirm('Eliminare ${esc(a.nome).replace(/'/g, '')}? Non si può annullare.')"><input type="hidden" name="elimina" value="${esc(a.id)}"><button class="peri" aria-label="Elimina ${esc(a.nome)}">${ico('trash')}Elimina</button></form></div></article>`;
  }).join('');
  const webhook = `${CONFIG.urlVoce}/twilio/${CONFIG.segreto}/voce`;
  return pagina('Attività', `<div class="app">
<div class="top"><span class="marchio">Agente di call</span></div>
<div style="margin:0 0 20px"><h1>Le tue attività</h1><p class="sub">Ogni attività ha un numero di telefono, un assistente e un calendario.</p></div>
${messaggioHtml(messaggio)}
<details class="nuova"${aziende.length ? '' : ' open'}><summary>${ico('plus')}Nuova attività</summary>
<form method="post" action="/admin" class="card" style="margin-top:12px"><header><h2>Dati di base</h2><p>Il resto lo compila il cliente dal suo link.</p></header>
<label for="n">Nome dell'attività</label><input id="n" name="nome" required placeholder="Studio dott. Rossi">
<label for="t">Tipo di attività</label><select id="t" name="tipo">${Object.entries(TIPI).map(([k, t]) => `<option value="${k}">${esc(t.etichetta)}</option>`).join('')}</select>
<label for="nu">Numero di telefono</label><span class="aiuto">Il numero Twilio a cui rispondono le chiamate, con prefisso (+39…). Si può aggiungere dopo.</span><input id="nu" name="numero" inputmode="tel" placeholder="+39 02 1234567">
<div class="azioni"><button name="crea" value="1">Crea attività</button></div></form></details>
<div class="lista">${schede || '<div class="card vuoto">Non hai ancora nessuna attività. Creane una qui sopra per iniziare.</div>'}</div>
<section class="card guida" style="margin-top:16px"><header><h2>Collegare un numero Twilio</h2><p>Si fa una sola volta per numero.</p></header>
<ol><li>In Twilio apri il numero, sezione <b>Voice configuration</b>.</li><li>Alla voce <b>A call comes in</b> scegli <b>Webhook</b>, metodo <b>POST</b>.</li><li>Incolla questo indirizzo e salva.</li></ol>
<div class="cod"><code>${esc(webhook)}</code><button type="button" class="sec" data-copia="${esc(webhook)}">Copia</button></div></section></div>${COPIA_JS}`);
}

const NOMI_GIORNI = [['1', 'Lunedì'], ['2', 'Martedì'], ['3', 'Mercoledì'], ['4', 'Giovedì'], ['5', 'Venerdì'], ['6', 'Sabato'], ['0', 'Domenica']];
const fasceTesto = (f) => (f || []).map(([a, b]) => `${a}-${b}`).join(', ');

export function paginaAzienda(a, { admin = false, messaggio = '' } = {}) {
  const cal = collegato(a);
  const lista = (t) => Object.entries(TIPI).map(([k, x]) => `<option value="${k}"${k === t ? ' selected' : ''}>${esc(x.etichetta)}</option>`).join('');
  const voci = VOCI.map(([k, n]) => `<option value="${k}"${k === a.voce ? ' selected' : ''}>${esc(n)}</option>`).join('');
  const giorni = NOMI_GIORNI.map(([k, n]) => `<div class="giorno" data-g="${k}" data-v="${esc(fasceTesto(a.orari?.[k]))}" data-n="${n}"><noscript><label>${n}<input name="g${k}" value="${esc(fasceTesto(a.orari?.[k]))}" placeholder="chiuso"></label></noscript></div>`).join('');
  const domande = (a.domande || []).map((d) => `${d.testo} | ${d.obbligatoria ? 'o' : 'f'}`).join('\n');
  const servizi = a.servizi.map((s) => `${s.nome} | ${s.durata} | ${s.prezzo || ''}`).join('\n');
  const prova = `${CONFIG.urlVoce}/test/${a.token}`;
  const passi = [
    { ok: Boolean(a.numero), t: 'Numero di telefono', d: a.numero ? `Le chiamate a ${a.numero} arrivano al tuo assistente.` : 'Il numero non è ancora collegato. Lo configura chi ti ha dato questo link.' },
    { ok: String(a.info || '').trim().length > 20, t: 'Informazioni utili', d: 'Indirizzo, prezzi e risposte alle domande più frequenti, qui sotto.', ancora: '#attivita', cta: 'Compila ora' },
    { ok: cal, t: 'Google Calendar', d: cal ? 'Gli appuntamenti finiscono nel tuo calendario.' : 'Collegalo per salvare gli appuntamenti e non doppiare gli orari.', ancora: '#calendario', cta: 'Collega' },
  ];
  const fatti = passi.filter((p) => p.ok).length;
  const lisPassi = passi.map((p) => `<li class="${p.ok ? 'fatto' : ''}"><span class="tondo">${p.ok ? ico('check') : ''}</span><div><strong>${esc(p.t)}</strong><small>${esc(p.d)}</small>${!p.ok && p.ancora ? `<br><a class="btn sec pic" href="${p.ancora}">${esc(p.cta)}</a>` : ''}</div></li>`).join('');
  const blocco = cal
    ? `<p><span class="chip ok">${ico('check')}Collegato${a.google.email ? ` come ${esc(a.google.email)}` : ''}</span></p>
       <label for="cid">Calendario da usare</label><span class="aiuto">Lascia "primary" per il calendario principale. Per uno dedicato incolla il suo ID (Impostazioni del calendario, sezione Integra calendario).</span><input id="cid" name="calendarioId" value="${esc(a.calendarioId)}">
       <div class="azioni"><button>Salva calendario</button><button class="ghost" name="scollega" value="1" onclick="return confirm('Scollegare Google Calendar? Gli appuntamenti non verranno più scritti nel calendario.')">Scollega</button></div>`
    : googleConfigurato()
      ? `<p>Collegando il tuo Google Calendar l'assistente vede quando sei occupato e inserisce gli appuntamenti da solo. Finché non lo colleghi usa solo gli orari di apertura.</p><div class="azioni"><a class="btn" href="/google/collega?t=${esc(a.token)}">${ico('calendar')}Collega Google Calendar</a></div>`
      : `<p><span class="chip wr">Non disponibile</span></p><p class="sub">Il collegamento a Google non è ancora attivo su questo server.</p>`;

  return pagina(a.nome, `<div class="app">
<div class="top"><span class="marchio">Agente di call</span>${admin ? `<a class="btn sec pic" href="/admin">${ico('back')}Tutte le attività</a>` : ''}</div>
<div style="margin:0 0 20px"><h1>${esc(a.nome)}</h1><p class="sub">${esc(TIPI[a.tipo]?.etichetta || '')}</p></div>
${messaggioHtml(messaggio)}

<section class="card"><header><h2>${fatti === passi.length ? 'Tutto pronto' : 'Per iniziare'}</h2><p>${fatti} di ${passi.length} passaggi completati</p><div class="barra"><i style="width:${Math.round((fatti / passi.length) * 100)}%"></i></div></header><ul class="passi">${lisPassi}</ul></section>

<section class="card"><header><h2>Prova l'assistente</h2><p>Parla con lui come farebbe un cliente, prima di dare il numero a tutti.</p></header>
${a.numero ? `<div class="sub">Numero dell'assistente</div><div class="numero">${esc(a.numero)}</div>` : ''}
<div class="azioni"><a class="btn" href="${esc(prova)}" target="_blank" rel="noopener">${ico('mic')}Parla dal browser</a></div>
<p class="sub" style="margin-top:12px">Usa le cuffie e consenti il microfono quando il browser lo chiede.</p></section>

<form method="post" id="modulo">
<section class="card" id="attivita"><header><h2>L'attività</h2><p>Queste informazioni servono all'assistente per rispondere bene.</p></header>
<label for="nome">Nome dell'attività</label><input id="nome" name="nome" value="${esc(a.nome)}" required>
<label for="tipo">Tipo di attività</label><span class="aiuto">Cambia lo stile della conversazione e le regole (per esempio le urgenze mediche). "Personalizzato" serve per un assistente che parla o insegna ciò che scrivi tu.</span><select id="tipo" name="tipo">${lista(a.tipo)}</select>
${admin ? `<label for="numero">Numero Twilio</label><input id="numero" name="numero" value="${esc(a.numero)}" placeholder="+39…" inputmode="tel">` : ''}
<label for="info">Informazioni utili</label><span class="aiuto">Indirizzo, come arrivare, parcheggio, prezzi, regole, domande frequenti. L'assistente risponde solo con quello che scrivi qui.</span>
<textarea id="info" name="info" placeholder="Es. Siamo in via Roma 10, parcheggio gratuito dietro l'edificio. Accettiamo carte e contanti.">${esc(a.info)}</textarea></section>

<section class="card sez-compito" id="compito"><header><h2>Cosa deve fare l'assistente</h2><p>Scrivi con parole tue cosa deve dire, spiegare o insegnare a chi chiama. Più sei preciso, meglio risponde.</p></header>
<label for="comp">Il suo compito</label><span class="aiuto">Per esempio: "Sei un insegnante di chitarra. Insegna i primi tre accordi, uno alla volta, e chiedi a chi chiama di ripeterli." Oppure: "Presenta il nostro corso e rispondi alle domande."</span>
<textarea id="comp" name="compito" style="min-height:220px" maxlength="8000" placeholder="Cosa deve dire o insegnare, in che modo, a chi si rivolge, cosa non deve fare…">${esc(a.compito || '')}</textarea>
<span class="aiuto">Per i contenuti lunghi (lezioni, schede, domande e risposte) usa anche "Informazioni utili" qui sopra: l'assistente usa solo quello che scrivi.</span>
<input type="hidden" name="prenotazioni" value="0"><label class="interr" style="margin-top:14px"><input type="checkbox" id="pren" name="prenotazioni" value="1"${a.prenotazioni === true ? ' checked' : ''}><span class="sw"></span>Può anche prendere appuntamenti</label>
<span class="aiuto">Se lo attivi compaiono servizi, orari e domande ai clienti.</span></section>

<section class="card sez-pren"><header><h2>Cosa offri</h2><p>I servizi che i clienti possono prenotare, con durata e prezzo. Il prezzo è facoltativo: se lo lasci vuoto l'assistente non lo dice.</p></header>
<div id="servizi"></div><noscript><textarea name="servizi">${esc(servizi)}</textarea></noscript>
<button type="button" class="sec" id="aggServizio">${ico('plus')}Aggiungi servizio</button>
<details class="avanzate"><summary>Impostazioni avanzate</summary>
<div class="due" style="margin-top:8px"><div><label for="cap">Quanti appuntamenti insieme</label><span class="aiuto">Poltrone, ambulatori, tavoli.</span><input id="cap" type="number" min="1" max="100" name="capacita" value="${a.capacita}"></div>
<div><label for="passo">Un orario ogni (minuti)</label><span class="aiuto">Distanza tra un orario e il successivo.</span><input id="passo" type="number" min="5" max="120" step="5" name="passo" value="${a.passo}"></div></div>
<label for="prea">Preavviso minimo (minuti)</label><span class="aiuto">Per non accettare prenotazioni "tra cinque minuti".</span><input id="prea" type="number" min="0" name="preavvisoMin" value="${a.preavvisoMin}">
<label for="fuso">Fuso orario</label><input id="fuso" name="fuso" value="${esc(a.fuso)}">
<div class="azioni"><button class="sec" name="applicaModello" value="1" onclick="return confirm('Sostituire servizi e orari con quelli di partenza del tipo scelto?')">Ripristina servizi e orari standard</button></div></details></section>

<section class="card"><header><h2>Domande ai clienti</h2><p>Cosa deve chiedere l'assistente, per esempio "Ha allergie?" o "Che targa ha l'auto?". Con le prenotazioni le risposte finiscono nell'evento del calendario. Nella formazione le fa all'inizio ("Che livello ha?", "Cosa vuole imparare?") e le usa per adattare le spiegazioni. Fino a 20. Se non ne scrivi, non fa domande aggiuntive.</p></header>
<div id="domande"></div><noscript><textarea name="domande">${esc(domande)}</textarea></noscript>
<button type="button" class="sec" id="aggDomanda">${ico('plus')}Aggiungi domanda</button> <span class="aiuto" id="contaDomande" style="display:inline"></span></section>

<section class="card sez-pren"><header><h2>Quando sei aperto</h2><p>L'assistente propone appuntamenti solo in questi orari.</p></header>${giorni}</section>

<section class="card"><header><h2>L'assistente</h2><p>Come si presenta e come suona.</p></header>
<div class="due"><div><label for="ass">Nome</label><input id="ass" name="assistente" value="${esc(a.assistente)}"></div>
<div><label for="gen">Genere</label><select id="gen" name="genere"><option value="f"${a.genere === 'f' ? ' selected' : ''}>Donna</option><option value="m"${a.genere === 'm' ? ' selected' : ''}>Uomo</option></select></div></div>
<label for="voce">Voce</label><select id="voce" name="voce">${voci}</select>
<label for="sal">Frase di saluto</label><span class="aiuto">Facoltativa. Se la lasci vuota usa quella standard. Deve dire che è un assistente virtuale (obbligo nell'UE).</span><input id="sal" name="saluto" value="${esc(a.saluto)}">
<div class="anteprima">Chi chiama sentirà<b id="anteprima"></b></div></section>

<div class="salva"><div><span id="stato">Le modifiche non sono ancora salvate.</span><button>Salva modifiche</button></div></div>
</form>

<section class="card" id="calendario"><header><h2>Google Calendar</h2><p>Dove finiscono gli appuntamenti.</p></header><form method="post">${blocco}</form></section></div>
<script>
(function(){
var f=document.getElementById('modulo');
// Servizi
var box=document.getElementById('servizi');
function riga(n,d,pr){var r=document.createElement('div');r.className='servizio';
 r.innerHTML='<input aria-label="Nome del servizio" placeholder="Es. Taglio" maxlength="80"><input aria-label="Durata in minuti" type="number" min="5" max="480" step="5" placeholder="Minuti"><input aria-label="Prezzo in euro (facoltativo)" placeholder="Prezzo, es. ${esc(TIPI[a.tipo]?.esempioPrezzo || '40')}" maxlength="40"><button type="button" class="ghost" aria-label="Rimuovi servizio">${ico('x')}</button>';
 r.children[0].value=n||'';r.children[1].value=d||'';r.children[2].value=pr||'';r.children[3].onclick=function(){r.remove()};box.appendChild(r)}
${JSON.stringify(a.servizi.map((s) => [s.nome, s.durata, s.prezzo || '']))}.forEach(function(s){riga(s[0],s[1],s[2])});
if(!box.children.length)riga('',30);
document.getElementById('aggServizio').onclick=function(){riga('',30);box.lastChild.children[0].focus()};
var ts=document.createElement('textarea');ts.name='servizi';ts.hidden=true;f.appendChild(ts);
// Domande ai clienti
var dom=document.getElementById('domande'),cd=document.getElementById('contaDomande'),ad=document.getElementById('aggDomanda');
function conta(){var n=dom.children.length;cd.textContent=n+' di 20';ad.disabled=n>=20}
function domanda(t,ob){var r=document.createElement('div');r.className='domanda';
 r.innerHTML='<input aria-label="Domanda" placeholder="Es. Ha allergie o intolleranze?" maxlength="200"><select aria-label="Tipo di domanda"><option value="o">Obbligatoria</option><option value="f">Facoltativa</option></select><button type="button" class="ghost" aria-label="Rimuovi domanda">${ico('x')}</button>';
 r.children[0].value=t||'';r.children[1].value=ob===false?'f':'o';r.children[2].onclick=function(){r.remove();conta();f.dispatchEvent(new Event('change'))};dom.appendChild(r);conta()}
${JSON.stringify((a.domande || []).map((d) => [d.testo, d.obbligatoria]))}.forEach(function(d){domanda(d[0],d[1])});
ad.onclick=function(){if(dom.children.length<20){domanda('',true);dom.lastChild.children[0].focus()}};
var td=document.createElement('textarea');td.name='domande';td.hidden=true;f.appendChild(td);
// Orari
function fascia(c,da,a){var e=document.createElement('div');e.className='fascia';
 e.innerHTML='<input type="time" aria-label="Dalle" value="'+(da||'09:00')+'"><span>alle</span><input type="time" aria-label="Alle" value="'+(a||'13:00')+'"><button type="button" class="ghost" aria-label="Rimuovi fascia">${ico('x')}</button>';
 e.lastChild.onclick=function(){e.remove()};c.appendChild(e)}
document.querySelectorAll('.giorno').forEach(function(g){
 var k=g.dataset.g,v=(g.dataset.v||'').split(',').map(function(x){return x.trim()}).filter(Boolean);
 g.innerHTML='<label class="interr"><input type="checkbox"'+(v.length?' checked':'')+'><span class="sw"></span>'+g.dataset.n+'</label><div class="corpo"></div>';
 var cb=g.querySelector('input'),corpo=g.querySelector('.corpo'),h=document.createElement('input');h.type='hidden';h.name='g'+k;g.appendChild(h);
 var fasce=document.createElement('div');fasce.className='fasce';var agg=document.createElement('button');agg.type='button';agg.className='sec pic';agg.textContent='Aggiungi una fascia';
 agg.onclick=function(){fascia(fasce,'15:00','19:00')};
 var chiuso=document.createElement('p');chiuso.className='chiuso';chiuso.textContent='Chiuso';
 corpo.appendChild(chiuso);corpo.appendChild(fasce);corpo.appendChild(agg);
 v.forEach(function(x){var p=x.split('-');fascia(fasce,p[0],p[1])});
 function mostra(){var o=cb.checked;chiuso.style.display=o?'none':'flex';fasce.style.display=o?'grid':'none';agg.style.display=o?'inline-flex':'none';if(o&&!fasce.children.length)fascia(fasce,'09:00','13:00')}
 cb.onchange=mostra;mostra();g.leggi=function(){h.value=cb.checked?[].map.call(fasce.children,function(e){return e.children[0].value+'-'+e.children[2].value}).join(', '):''}});
f.addEventListener('submit',function(){
 td.value=[].map.call(dom.children,function(r){var t=r.children[0].value.replace(/\\|/g,'/').trim();return t?t+' | '+r.children[1].value:''}).filter(Boolean).join('\\n');
 ts.value=[].map.call(box.children,function(r){var n=r.children[0].value.replace(/\\|/g,'/').trim(),d=r.children[1].value,pr=r.children[2].value.replace(/\\|/g,'/').trim();return n&&d?n+' | '+d+' | '+pr:''}).filter(Boolean).join('\\n');
 document.querySelectorAll('.giorno').forEach(function(g){g.leggi&&g.leggi()})});
// Tipo personalizzato: mostra il compito, nasconde le sezioni per gli appuntamenti
function tipoVista(){var pers=document.getElementById('tipo').value==='personalizzato',pren=document.getElementById('pren').checked;
 document.querySelectorAll('.sez-compito').forEach(function(e){e.style.display=pers?'':'none'});
 document.querySelectorAll('.sez-pren').forEach(function(e){e.style.display=(!pers||pren)?'':'none'})}
document.getElementById('tipo').addEventListener('change',tipoVista);document.getElementById('pren').addEventListener('change',tipoVista);tipoVista();
// Anteprima saluto
function ant(){var s=document.getElementById('sal').value.trim(),n=document.getElementById('nome').value.trim(),a=document.getElementById('ass').value.trim();
 document.getElementById('anteprima').textContent=s||(n+', buongiorno! Sono '+a+', l\\'assistente virtuale. Come posso aiutarla?')}
['sal','nome','ass'].forEach(function(i){document.getElementById(i).addEventListener('input',ant)});ant();
f.addEventListener('input',function(){document.getElementById('stato').textContent='Hai modifiche da salvare.'});
f.addEventListener('change',function(){document.getElementById('stato').textContent='Hai modifiche da salvare.'});
})();
</script>`);
}

// ── Pagine pubbliche (richieste anche da Google per la schermata di consenso) ──
const paginaPubblica = (titolo, corpo) => pagina(titolo, `<article class="testo">${corpo}</article>`, { pubblica: true });
const PIEDE = '<nav class="piede"><a href="/">Home</a><a href="/privacy">Privacy</a><a href="/termini">Termini di servizio</a></nav>';

export const paginaHome = () => paginaPubblica('Agente di call', `
<h1>Agente di call</h1>
<section><p>Agente di call è un assistente telefonico virtuale per attività come studi medici, parrucchieri, ristoranti e officine. Risponde alle chiamate, comunica gli orari disponibili e registra gli appuntamenti direttamente nel Google Calendar dell'attività.</p>
<p>Per usare il servizio, il titolare dell'attività riceve un link riservato dal quale configura orari, servizi e, se vuole, collega il proprio Google Calendar.</p>
<p style="margin-top:20px"><a class="btn" href="/admin">Accesso amministratore</a></p></section>${PIEDE}`);

export const paginaPrivacy = () => paginaPubblica('Informativa sulla privacy', `
<h1>Informativa sulla privacy</h1>
<section><h2>Chi siamo</h2><p>Agente di call (agente-di-call.vercel.app) è un servizio che offre un assistente telefonico virtuale alle attività. Contatto del titolare del trattamento: stramantonio@gmail.com.</p>
<h2>Dati che trattiamo</h2>
<p>Dati dell'attività inseriti nel pannello (nome, orari, servizi, numero di telefono). Dati degli appuntamenti presi per telefono (nome del chiamante, numero di telefono, data e ora, servizio richiesto). Se il titolare collega Google Calendar, il suo indirizzo email e un token di accesso al calendario.</p>
<h2>Uso dei dati di Google</h2>
<p>Con il consenso del titolare, il servizio accede al suo Google Calendar solo per leggere gli impegni del giorno, così da proporre orari liberi, e per creare gli eventi degli appuntamenti. I dati di Google non sono venduti, non sono usati per pubblicità né per addestrare modelli di intelligenza artificiale e non sono condivisi con terzi, salvo i fornitori tecnici necessari al servizio. L'uso dei dati ricevuti dalle API di Google rispetta la <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, inclusi i requisiti di Uso limitato.</p>
<h2>Fornitori tecnici</h2><p>Vercel (hosting), Supabase (database), Twilio (telefonia), OpenAI (elaborazione della conversazione vocale) e Google (calendario).</p>
<h2>Registrazioni e assistente virtuale</h2><p>Chi chiama viene informato che parla con un assistente virtuale.</p>
<h2>Conservazione e cancellazione</h2><p>I dati sono conservati finché il servizio è attivo. Il titolare può scollegare Google Calendar in qualsiasi momento dal proprio account Google (myaccount.google.com/permissions) e chiedere la cancellazione dei dati scrivendo a stramantonio@gmail.com.</p>
<h2>Diritti</h2><p>Puoi chiedere accesso, rettifica o cancellazione dei tuoi dati scrivendo a stramantonio@gmail.com.</p></section>${PIEDE}`);

export const paginaTermini = () => paginaPubblica('Termini di servizio', `
<h1>Termini di servizio</h1>
<section><p>Agente di call fornisce un assistente telefonico virtuale che risponde alle chiamate di un'attività e registra gli appuntamenti. Usando il servizio il titolare dell'attività accetta quanto segue.</p>
<p>Il titolare è responsabile dei contenuti inseriti (orari, servizi, messaggi) e di informare i chiamanti, come previsto dalla legge, che parlano con un assistente virtuale. Il servizio è fornito "così com'è": può contenere errori o interruzioni, e il titolare deve verificare gli appuntamenti nel proprio calendario. Non è adatto a gestire emergenze: per le urgenze mediche i chiamanti sono invitati a contattare il 112.</p>
<p>Il titolare può smettere di usare il servizio e scollegare Google Calendar in qualsiasi momento. Possiamo sospendere il servizio in caso di uso scorretto. Per domande: stramantonio@gmail.com. Il trattamento dei dati è descritto nell'<a href="/privacy">informativa sulla privacy</a>.</p></section>${PIEDE}`);
