// Pagine HTML del pannello: login amministratore, elenco attività e scheda di configurazione.
import { TIPI, VOCI } from './modelli.mjs';
import { CONFIG, googleConfigurato } from './config.mjs';
import { collegato } from './google.mjs';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const STILE = `
:root{--b:#1f3a5f;--g:#eef1f5;--t:#1c2430;--ok:#1f7a4d;--no:#b3261e}
*{box-sizing:border-box}body{font:16px/1.5 system-ui,sans-serif;color:var(--t);background:var(--g);margin:0;padding:16px}
main{max-width:720px;margin:0 auto}h1{font-size:1.4rem;margin:.2em 0 1em}h2{font-size:1.1rem;margin:0 0 .6em}
section{background:#fff;border-radius:12px;padding:16px;margin:0 0 14px;box-shadow:0 1px 3px #0001}
label{display:block;font-weight:600;margin:.8em 0 .2em}small{display:block;color:#5b6676;font-weight:400}
input,select,textarea{width:100%;font:inherit;padding:9px 10px;border:1px solid #c7ced8;border-radius:8px;background:#fff}
textarea{min-height:110px}.riga{display:grid;grid-template-columns:110px 1fr;gap:8px;align-items:center;margin:.3em 0}
button,.btn{display:inline-block;background:var(--b);color:#fff;border:0;border-radius:8px;padding:10px 16px;font:inherit;font-weight:600;cursor:pointer;text-decoration:none}
button.sec,.btn.sec{background:#fff;color:var(--b);border:1px solid var(--b)}
.ok{color:var(--ok);font-weight:600}.no{color:var(--no);font-weight:600}.msg{background:#e7f4ec;border-radius:8px;padding:10px 12px;margin:0 0 14px}
code{background:#eef1f5;padding:2px 5px;border-radius:4px;word-break:break-all}.due{display:grid;grid-template-columns:1fr 1fr;gap:10px}
`;

const pagina = (titolo, corpo) => `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(titolo)}</title><style>${STILE}</style></head><body><main>${corpo}</main></body></html>`;

export const paginaLogin = (errore = '') => pagina('Accesso', `
<h1>Receptionist AI · Amministratore</h1>
<section><form method="post" action="/admin">
${errore ? `<p class="no">${esc(errore)}</p>` : ''}
<label>Password<input type="password" name="password" autofocus required></label><br><button>Entra</button></form></section>`);

export function paginaAdmin(aziende, messaggio = '') {
  const righe = aziende.map((a) => `
<section><h2>${esc(a.nome)}</h2>
<p>${esc(TIPI[a.tipo]?.etichetta || a.tipo)} · numero: <b>${esc(a.numero || 'da collegare')}</b> · calendario: <b class="${collegato(a) ? 'ok' : 'no'}">${collegato(a) ? 'collegato' : 'non collegato'}</b></p>
<p>Link del cliente per configurarsi:<br><code>${esc(CONFIG.urlPubblico)}/a/${esc(a.token)}</code></p>
<a class="btn" href="/a/${esc(a.token)}">Apri</a>
<form method="post" action="/admin" style="display:inline" onsubmit="return confirm('Eliminare ${esc(a.nome).replace(/'/g, '')}?')"><input type="hidden" name="elimina" value="${esc(a.id)}"> <button class="sec">Elimina</button></form></section>`).join('');
  return pagina('Amministratore', `
<h1>Attività</h1>${messaggio ? `<p class="msg">${esc(messaggio)}</p>` : ''}
<section><h2>Nuova attività</h2><form method="post" action="/admin">
<label>Nome<input name="nome" required placeholder="Studio dott. Rossi"></label>
<label>Tipo<select name="tipo">${Object.entries(TIPI).map(([k, t]) => `<option value="${k}">${esc(t.etichetta)}</option>`).join('')}</select></label>
<label>Numero Twilio dell'attività<small>formato internazionale, es. +390212345678</small><input name="numero" placeholder="+39..."></label><br>
<button name="crea" value="1">Crea</button></form></section>
${righe || '<p>Nessuna attività ancora.</p>'}
<p><small>Webhook Twilio da impostare su ogni numero (POST): <code>${esc(CONFIG.urlPubblico)}/twilio/${esc(CONFIG.segreto)}/voce</code></small></p>`);
}

const NOMI_GIORNI = [['1', 'Lunedì'], ['2', 'Martedì'], ['3', 'Mercoledì'], ['4', 'Giovedì'], ['5', 'Venerdì'], ['6', 'Sabato'], ['0', 'Domenica']];
const fasceTesto = (f) => (f || []).map(([a, b]) => `${a}-${b}`).join(', ');

export function paginaAzienda(a, { admin = false, messaggio = '' } = {}) {
  const lista = (t) => Object.entries(TIPI).map(([k, x]) => `<option value="${k}"${k === t ? ' selected' : ''}>${esc(x.etichetta)}</option>`).join('');
  const voci = VOCI.map(([k, n]) => `<option value="${k}"${k === a.voce ? ' selected' : ''}>${esc(n)}</option>`).join('');
  const servizi = a.servizi.map((s) => `${s.nome} | ${s.durata}`).join('\n');
  const giorni = NOMI_GIORNI.map(([k, n]) => `<div class="riga"><span>${n}</span><input name="g${k}" value="${esc(fasceTesto(a.orari?.[k]))}" placeholder="chiuso"></div>`).join('');
  const cal = collegato(a)
    ? `<p class="ok">Collegato${a.google.email ? ` come ${esc(a.google.email)}` : ''}</p>
       <label>Calendario da usare<small>"primary" è il calendario principale dell'account. Per un calendario dedicato incolla il suo ID (Impostazioni calendario → Integra calendario).</small><input name="calendarioId" value="${esc(a.calendarioId)}"></label>
       <br><button>Salva calendario</button> <button class="sec" name="scollega" value="1">Scollega Google Calendar</button>`
    : googleConfigurato()
      ? `<p class="no">Non collegato: finché non lo colleghi il receptionist usa solo gli orari di apertura e non scrive su nessun calendario.</p><a class="btn" href="/google/collega?t=${esc(a.token)}">Collega Google Calendar</a>`
      : `<p class="no">Il collegamento a Google non è ancora configurato sul server (mancano GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET o URL_PUBBLICO).</p>`;

  return pagina(a.nome, `
<h1>${esc(a.nome)}</h1>${messaggio ? `<p class="msg">${esc(messaggio)}</p>` : ''}
${admin ? '<p><a href="/admin">← Tutte le attività</a></p>' : ''}
<section><h2>Chiamate</h2>
<p>Numero da chiamare per provarlo: <b>${esc(a.numero || 'non ancora collegato')}</b></p></section>

<form method="post">
<section><h2>L'attività</h2>
<label>Nome dell'attività<input name="nome" value="${esc(a.nome)}" required></label>
<label>Tipo<small>Cambia le regole di conversazione. "Applica i valori di partenza" sostituisce servizi e orari con quelli standard del tipo.</small><select name="tipo">${lista(a.tipo)}</select></label>
${admin ? `<label>Numero Twilio<input name="numero" value="${esc(a.numero)}" placeholder="+39..."></label>` : ''}
<label>Informazioni utili<small>Indirizzo, come arrivare, parcheggio, prezzi, regole, domande frequenti. L'assistente risponde solo con ciò che scrivi qui.</small>
<textarea name="info">${esc(a.info)}</textarea></label></section>

<section><h2>Servizi</h2>
<label>Un servizio per riga: nome | durata in minuti<textarea name="servizi">${esc(servizi)}</textarea></label>
<div class="due"><label>Quanti appuntamenti insieme<small>Poltrone, ambulatori, tavoli…</small><input type="number" min="1" max="100" name="capacita" value="${a.capacita}"></label>
<label>Orari ogni (minuti)<small>Distanza tra un orario e il successivo</small><input type="number" min="5" max="120" step="5" name="passo" value="${a.passo}"></label></div>
<label>Preavviso minimo (minuti)<small>Per non prenotare "tra cinque minuti"</small><input type="number" min="0" name="preavvisoMin" value="${a.preavvisoMin}"></label></section>

<section><h2>Orari di apertura</h2>
<small>Fasce nel formato 09:00-13:00, 15:00-19:00. Lascia vuoto se chiuso.</small>${giorni}
<label>Fuso orario<input name="fuso" value="${esc(a.fuso)}"></label></section>

<section><h2>L'assistente</h2>
<div class="due"><label>Nome<input name="assistente" value="${esc(a.assistente)}"></label>
<label>Genere<select name="genere"><option value="f"${a.genere === 'f' ? ' selected' : ''}>Donna</option><option value="m"${a.genere === 'm' ? ' selected' : ''}>Uomo</option></select></label></div>
<label>Voce<select name="voce">${voci}</select></label>
<label>Frase di saluto<small>Facoltativa. Vuoto = "${esc(a.nome)}, buongiorno! Sono ${esc(a.assistente)}, l'assistente virtuale. Come posso aiutarla?" (dire che è virtuale è obbligatorio nell'UE).</small><input name="saluto" value="${esc(a.saluto)}"></label></section>

<p><button>Salva</button> <button class="sec" name="applicaModello" value="1" onclick="return confirm('Sostituire servizi e orari con quelli di partenza del tipo scelto?')">Applica i valori di partenza</button></p>
</form>

<section><h2>Google Calendar</h2><form method="post">${cal}</form></section>`);
}
