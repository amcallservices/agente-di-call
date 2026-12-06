// Pagine HTML del pannello: login amministratore, elenco attività e scheda del cliente.
import { campiDopoHtml, valoriDopo } from './dopo.mjs';
import { valoriVendita, configMancante, catalogoInTesto, statoEffettivo, NOMI_STATO as NOMI_STATO_PREV, euro, PERIODI } from './vendita.mjs';
import { righeDaCsv, contattiDaRighe, righeDaXlsx, contattiDaFile } from './contatti-file.mjs';
import { riepilogoElenco } from './uscita.mjs';
import { TIPI, VOCI } from './modelli.mjs';
import { COPIONI } from './copioni.mjs';
import { CONFIG, googleConfigurato } from './config.mjs';
import { collegato } from './google.mjs';
import { TARIFFE, PACCHETTI, NUMERO, NUMERI, abbonamentiDi, abbonamentoAttivo, tipoAbbonamento, numeriDi, aCrediti, saldo, contatori, statoNumero, fornitoreDi, FORNITORI } from './crediti.mjs';
import { pagamentiAttivi } from './pagamenti.mjs';
import { emailAttiva } from './account.mjs';
import { DESCRIZIONE, FAQ, datiStrutturati } from './seo.mjs';
import { canoneZadarmaEur } from './costi.mjs';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Icone: Lucide (stile linea, uno solo per tutto il pannello)
const IC = {
  check: '<path d="M20 6 9 17l-5-5"/>',
  download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
  calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  mic: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  trash: '<path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  back: '<path d="m15 18-6-6 6-6"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  msg: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  euro: '<path d="M4 10h12M4 14h9M19 6a7.7 7.7 0 0 0-5.2-2A7.9 7.9 0 0 0 6 12c0 4.4 3.5 8 7.8 8 2 0 3.8-.8 5.2-2"/>',
  book: '<path d="M12 7v14M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01"/>',
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  sparkle: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 17v4M17 19h4"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
};
const ico = (n) => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;

const STILE = `
:root{--bg:#f4f7fc;--sf:#fff;--ink:#0f1f3d;--mu:#4f5d78;--ln:#dbe3f0;--ac:#1d4ed8;--ach:#1e40af;--acs:#e8effd;--wr:#8a5200;--wrs:#fff3d9;--er:#a32018;--ers:#fdeceb;--r:12px;--rc:8px}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 Figtree,system-ui,sans-serif}
a{color:var(--ac)}
.app{max-width:760px;margin:0 auto;padding:20px 16px 120px}
.top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 20px}
.marchio{font-weight:700;letter-spacing:-.01em;display:inline-flex;align-items:center;gap:8px;text-decoration:none;color:inherit}.marchio img{border-radius:7px;display:block}
h1{font-size:1.75rem;line-height:1.15;letter-spacing:-.02em;margin:0;font-weight:700;text-wrap:balance}
h2{font-size:1.1rem;line-height:1.3;margin:0;font-weight:650;letter-spacing:-.01em}
.sub{color:var(--mu);margin:.35em 0 0;text-wrap:pretty}
.card{background:var(--sf);border:1px solid var(--ln);border-radius:var(--r);padding:20px;margin:0 0 16px}
.card>header{margin:0 0 16px}.card>header p{margin:.25em 0 0;color:var(--mu);font-size:.95rem}
label{display:block;font-weight:600;margin:16px 0 6px;font-size:.95rem}
.card label:first-of-type{margin-top:0}
.aiuto{display:block;color:var(--mu);font-weight:400;font-size:.88rem;margin:2px 0 6px;text-wrap:pretty}
input,select,textarea{width:100%;font:inherit;color:var(--ink);padding:11px 12px;min-height:44px;border:1px solid #c2cce0;border-radius:var(--rc);background:#fff;transition:border-color .18s,box-shadow .18s}
input:hover,select:hover,textarea:hover{border-color:#8a96b0}
input:focus-visible,select:focus-visible,textarea:focus-visible,button:focus-visible,a:focus-visible,summary:focus-visible{outline:3px solid #93b4f5;outline-offset:2px}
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
@media(hover:hover){button.ghost:hover{background:#e9eef7;color:var(--ink);border-color:transparent}}
button.peri{background:#fff;color:var(--er);border-color:#e6b9b5}
@media(hover:hover){button.peri:hover{background:var(--ers);border-color:var(--er)}}
.ico{width:18px;height:18px;flex:none}
.chip{display:inline-flex;align-items:center;gap:6px;min-height:28px;padding:0 10px;border-radius:999px;font-size:.85rem;font-weight:600;background:#e9eef7;color:var(--mu)}
.chip.ok{background:var(--acs);color:var(--ach)}.chip.wr{background:var(--wrs);color:var(--wr)}.chip .ico{width:14px;height:14px}
.msg{border-radius:var(--rc);padding:12px 14px;margin:0 0 16px;background:var(--acs);color:#1e3a8a;font-weight:600}
.msg.er{background:var(--ers);color:var(--er)}
.passi{list-style:none;margin:0;padding:0}
.passi li{display:flex;gap:12px;align-items:flex-start;padding:12px 0;border-top:1px solid var(--ln)}
.passi li:first-child{border-top:0;padding-top:0}.passi li:last-child{padding-bottom:0}
.tondo{flex:none;width:26px;height:26px;border-radius:50%;border:2px solid #b3bfd6;display:grid;place-items:center;color:#fff;margin-top:1px}
.tondo .ico{width:15px;height:15px;stroke-width:3}
.fatto .tondo{background:var(--ac);border-color:var(--ac)}
.passi strong{display:block;line-height:1.3}.passi small{color:var(--mu);font-size:.9rem}
.passi .btn{margin-top:8px}
.barra{height:6px;background:#e4eaf5;border-radius:99px;overflow:hidden;margin:12px 0 0}.barra i{display:block;height:100%;background:var(--ac);border-radius:99px}
.numero{font-size:1.35rem;font-weight:700;letter-spacing:.01em;font-variant-numeric:tabular-nums}
.azioni{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}
.giorno{display:grid;grid-template-columns:140px 1fr;gap:8px 12px;align-items:start;padding:12px 0;border-top:1px solid var(--ln)}
.giorno:first-of-type{border-top:0}
@media(max-width:560px){.giorno{grid-template-columns:1fr}}
.interr{display:flex;align-items:center;gap:10px;font-weight:600;margin:0;min-height:44px;cursor:pointer}
.interr input{position:absolute;opacity:0;width:1px;height:1px}
.interr .sw{flex:none;width:44px;height:26px;border-radius:99px;background:#b3bfd6;position:relative;transition:background-color .18s}
.interr .sw:after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:transform .18s}
.interr input:checked+.sw{background:var(--ac)}.interr input:checked+.sw:after{transform:translateX(18px)}
.interr input:focus-visible+.sw{outline:3px solid #93b4f5;outline-offset:2px}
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
.anteprima{margin-top:14px;padding:12px 14px;border-radius:var(--rc);background:#eef2f9;color:var(--mu);font-size:.95rem}.anteprima b{display:block;color:var(--ink);font-weight:600;margin-top:2px}
.salva{position:fixed;left:0;right:0;bottom:0;background:rgba(255,255,255,.96);border-top:1px solid var(--ln);padding:12px 16px calc(12px + env(safe-area-inset-bottom));z-index:5}
.salva div{max-width:760px;margin:0 auto;display:flex;gap:10px;align-items:center;justify-content:space-between}
.salva span{color:var(--mu);font-size:.92rem}
body:has(.salva){padding-bottom:calc(110px + env(safe-area-inset-bottom))}
.lista{display:grid;gap:16px}
.att h2{font-size:1.2rem}.att .riga{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
.att .azioni{align-items:center}.att .azioni form{margin:0 0 0 auto}
.vuoto{text-align:center;padding:28px 16px;color:var(--mu)}
.guida ol{margin:10px 0 0;padding-left:1.2em}.guida li{margin:4px 0}
code{background:#e9eef7;padding:2px 6px;border-radius:6px;word-break:break-all;font-size:.88rem}
.cod input{flex:1;margin:0;min-width:0}.cod{display:flex;gap:8px;align-items:stretch;margin-top:10px}.cod code{flex:1;padding:10px 12px;border-radius:var(--rc);display:block}
details.nuova{margin:0 0 16px}details.nuova>summary{list-style:none;background:var(--ac);color:#fff;border-radius:var(--rc);padding:0 18px;display:inline-flex;gap:8px;width:auto}
details.nuova[open]>summary{margin-bottom:12px}
.accesso{min-height:100dvh;display:grid;place-items:center;padding:16px}.accesso .card{width:100%;max-width:400px}
.testo{background:var(--sf);border:1px solid var(--ln);border-radius:var(--r);padding:24px;max-width:720px;margin:0 auto}
.testo h1{margin-bottom:.6em}.testo h2{margin:1.4em 0 .4em}.testo p{margin:.5em 0}
.piede{display:flex;gap:18px;flex-wrap:wrap;margin:20px auto 0;max-width:720px;font-size:.92rem}
.vai{position:sticky;top:0;z-index:4;display:flex;gap:6px;overflow-x:auto;margin:0 -16px 16px;padding:8px 16px;background:rgba(244,247,252,.94);scrollbar-width:none}
.vai::-webkit-scrollbar{display:none}
.vai a{flex:none;display:inline-flex;align-items:center;min-height:40px;padding:0 14px;border-radius:999px;color:var(--mu);font-weight:600;font-size:.92rem;text-decoration:none;border:1px solid transparent;transition:background-color .18s,color .18s}
@media(hover:hover){.vai a:hover{background:#e1e8f5;color:var(--ink)}}
.vai a.on{background:var(--ac);color:#fff}
.card{scroll-margin-top:64px}
.sug{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 0}
.sug button{min-height:36px;padding:0 12px;font-size:.9rem;font-weight:500;background:#fff;color:var(--ink);border-color:#c2cce0}
@media(hover:hover){.sug button:hover{background:var(--acs);border-color:var(--ac);color:var(--ach)}}
.sug .aiuto{width:100%;margin:0}
.riep{display:flex;flex-wrap:wrap;gap:8px 20px;margin:14px 0 0;color:var(--mu)}
.riep b{color:var(--ink)}
.cerca{margin:0 0 16px}
.altro{position:relative;margin-left:auto}
.altro summary{list-style:none;min-height:44px;padding:0 12px;border-radius:var(--rc);color:var(--mu);font-weight:600;cursor:pointer;display:inline-flex;align-items:center}
.altro summary::-webkit-details-marker{display:none}
@media(hover:hover){.altro summary:hover{background:#e9eef7;color:var(--ink)}}
.altro form{margin:6px 0 0}
.avviso{margin-top:12px;padding:10px 12px;border-radius:var(--rc);background:var(--wrs);color:var(--wr);font-size:.92rem;font-weight:600}
details.guida>summary{padding:0;color:var(--ink);font-size:1.1rem;font-weight:650}

html{scroll-behavior:smooth}
@keyframes entra{from{opacity:0;transform:translateY(8px) scale(.98)}to{opacity:1;transform:none}}
.app.largo{max-width:1280px}.app.med{max-width:1040px}
.titolo{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap;margin:0 0 24px}
.shell{display:grid;grid-template-columns:minmax(0,1fr);gap:24px;align-items:start}
@media(min-width:900px){.shell{grid-template-columns:210px minmax(0,1fr)}
.shell .vai{position:sticky;top:24px;flex-direction:column;overflow:visible;margin:0;padding:0;background:none;gap:2px}
.shell .vai a{justify-content:flex-start;gap:12px;border-radius:var(--rc);padding:0 12px}
.shell .vai a.on{background:var(--acs);color:var(--ach)}}
@media(min-width:1200px){.shell{grid-template-columns:210px minmax(0,1fr) 320px}}
.vai a{gap:8px}
.pt{width:10px;height:10px;border-radius:50%;border:2px solid #b3bfd6;flex:none}.pt.ok{background:var(--ac);border-color:var(--ac)}
.anteprima-col{display:none}
@media(min-width:1200px){.anteprima-col{display:block;position:sticky;top:24px}}
.tel{background:var(--sf);border:1px solid var(--ln);border-radius:24px;padding:18px;display:grid;gap:16px}
.tel .pv-t{font-size:.76rem;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--mu)}
.tel ul{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:6px;font-size:.93rem}
.tel li{display:flex;justify-content:space-between;gap:12px}.tel li span:last-child{color:var(--mu);text-align:right}
.pv-b{margin-top:8px;padding:10px 14px;border-radius:16px;border-bottom-left-radius:4px;background:var(--acs);color:#172e6e;line-height:1.45}
.anteprima-col .aiuto{margin:10px 4px 0}
.toast{position:fixed;left:50%;bottom:24px;transform:translate(-50%,16px);opacity:0;z-index:30;background:var(--ink);color:#fff;padding:12px 18px;border-radius:12px;font-weight:600;max-width:calc(100% - 32px);transition:opacity .25s,transform .25s;pointer-events:none}
.toast.alto{bottom:92px}.toast.on{opacity:1;transform:translate(-50%,0)}.toast.er{background:var(--er)}
.filtri{display:flex;gap:12px;flex-wrap:wrap;align-items:center;justify-content:space-between;margin:0 0 16px}
.sch{display:flex;gap:6px;flex-wrap:wrap}
.sch button{min-height:40px;padding:0 14px;border-radius:999px;background:transparent;color:var(--mu);border:1px solid transparent;font-weight:600}
@media(hover:hover){.sch button:hover{background:#e1e8f5;color:var(--ink);border-color:transparent}}
.sch button[aria-pressed=true]{background:var(--ink);color:#fff;border-color:var(--ink)}
.sch b{font-weight:600;opacity:.7;margin-left:6px}
.cerca{max-width:280px;margin:0}
.griglia{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,440px),1fr));gap:16px}
.att{margin:0;display:flex;flex-direction:column;gap:14px}
.att header{margin:0;display:flex;align-items:center;gap:14px}.att header>div{flex:1;min-width:0}
.att h2{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.av{flex:none;width:44px;height:44px;border-radius:50%;background:var(--acs);color:var(--ach);display:grid;place-items:center;font-weight:700;font-size:1.1rem}
.ver{list-style:none;margin:0;padding:0;display:grid;gap:8px;font-size:.95rem}
.ver li{display:flex;align-items:center;gap:10px}.ver .ico{width:18px;height:18px;flex:none}
.ver .ok{color:var(--ach)}.ver .no{color:var(--wr)}
.ver .v{color:var(--mu);margin-left:auto;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:55%}
.att .azioni{margin-top:auto;padding-top:2px}
dialog{border:1px solid var(--ln);border-radius:16px;padding:24px;width:calc(100% - 32px);max-width:480px;color:var(--ink);background:var(--sf);box-shadow:0 24px 60px rgba(15,31,61,.2)}
dialog::backdrop{background:rgba(15,31,61,.45)}
dialog[open]{animation:entra .22s cubic-bezier(.22,1,.36,1)}
dialog h2{margin:0 0 4px}dialog .azioni{justify-content:flex-end}
@media(prefers-reduced-motion:reduce){*{transition:none!important}}
`;

const STILE_EXTRA = `
.schede{display:flex;gap:4px;margin:0 0 20px;border-bottom:1px solid var(--ln);overflow-x:auto;scrollbar-width:none}.schede::-webkit-scrollbar{display:none}
.schede .scheda{flex:none;display:inline-flex;align-items:center;gap:8px;min-height:46px;padding:0 16px;margin:0 0 -1px;background:none;color:var(--mu);border:0;border-bottom:3px solid transparent;border-radius:var(--rc) var(--rc) 0 0;font-weight:600;cursor:pointer;transition:color .18s,background-color .18s}
.schede .scheda svg{width:18px;height:18px}
@media(hover:hover){.schede .scheda:hover{background:#e6ecf7;color:var(--ink)}}
.schede .scheda[aria-selected=true]{color:var(--ac);border-bottom-color:var(--ac)}
.schede a.scheda{text-decoration:none}.schede .scheda[aria-current=page]{color:var(--ac);border-bottom-color:var(--ac)}
.schede .scheda:focus-visible{outline:2px solid var(--ac);outline-offset:-2px}
.pannello[hidden]{display:none!important}.pannello{animation:entra .25s cubic-bezier(.22,1,.36,1) backwards}
.modo{display:flex;align-items:center;gap:10px 14px;flex-wrap:wrap;padding:12px 14px;margin:0 0 16px;border-radius:var(--rc);background:var(--acs);color:#1e3a8a}
.modo b{display:inline-block;padding:3px 10px;border-radius:99px;background:var(--ac);color:#fff;font-size:.8rem;letter-spacing:.04em;text-transform:uppercase}
.modo span{flex:1 1 260px}.modo a{font-weight:600;white-space:nowrap}

.skip{position:absolute;left:-999px;top:8px;z-index:60;background:#fff;color:var(--ink);padding:10px 14px;border-radius:var(--rc);font-weight:600}.skip:focus{left:8px}
.card{transition:box-shadow .2s,border-color .2s}
@media(hover:hover){.card:hover{border-color:#c4cde0;box-shadow:0 8px 24px rgba(15,31,61,.06)}}
main>*,.colmain>.card,.colmain>form>.card,.app>.card,.duecol>.card,.perc{animation:entra .4s cubic-bezier(.22,1,.36,1) backwards}
.top .btn,.titolo .btn{white-space:nowrap}
.perc{margin:0 0 20px}
.perc-t{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap}
.perc-t h2{font-size:1.25rem}.perc-t .sub{margin-top:4px}
.perc ol{list-style:none;margin:18px 0 0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;counter-reset:ps}
.perc li a{display:flex;flex-direction:column;gap:6px;height:100%;padding:14px;border:1px solid var(--ln);border-radius:var(--rc);text-decoration:none;color:var(--ink);background:#fff;transition:border-color .18s,background-color .18s,transform .15s,box-shadow .18s}
@media(hover:hover){.perc li a:hover{border-color:var(--ac);transform:translateY(-2px);box-shadow:0 8px 20px rgba(29,78,216,.1)}}
.perc li.ok a{background:var(--acs);border-color:#b7cdf5}
.perc li.ora a{border-color:var(--ac);box-shadow:0 0 0 3px #cddcf8}
.perc .n{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:#e9eef7;color:var(--mu);font-weight:700;font-size:.92rem}
.perc li.ok .n{background:var(--ac);color:#fff}.perc li.ora .n{background:var(--ink);color:#fff}
.perc .n .ico{width:16px;height:16px;stroke-width:3}
.perc strong{line-height:1.25}.perc small{color:var(--mu);font-size:.88rem;line-height:1.35}
.perc li.ok small{color:#2c4a8a}
.duecol{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));gap:16px;align-items:start;margin:0 0 20px}
.duecol>.card{margin:0!important}
.tour-fab{position:fixed;right:16px;bottom:16px;z-index:7;min-height:44px;padding:0 16px;border-radius:999px;background:var(--ink);border-color:var(--ink);color:#fff;box-shadow:0 8px 24px rgba(15,31,61,.25)}
@media(hover:hover){.tour-fab:hover{background:#1a2d52;border-color:#1a2d52}}
.tour-fab.su{bottom:88px}
.wa-fab{position:fixed;left:16px;bottom:16px;z-index:7;min-height:44px;padding:0 16px;border-radius:999px;background:#128c4a;color:#fff;display:inline-flex;align-items:center;gap:8px;font-weight:600;text-decoration:none;box-shadow:0 8px 24px rgba(15,31,61,.25)}
.wa-fab.su{bottom:88px}
@media(hover:hover){.wa-fab:hover{background:#0e7440}}
.wa-fab:focus-visible{outline:3px solid var(--ac);outline-offset:2px}
@media(max-width:560px){.wa-fab .et{display:none}.wa-fab{width:48px;padding:0;justify-content:center}}
@media(max-width:560px){.tour-fab .et{display:none}.tour-fab{width:48px;padding:0}}
.tv-blocco{position:fixed;inset:0;z-index:40;background:transparent}
.tv-ev{position:fixed;z-index:41;border-radius:14px;box-shadow:0 0 0 9999px rgba(15,31,61,.58);outline:3px solid #fff;pointer-events:none;transition:top .3s cubic-bezier(.22,1,.36,1),left .3s cubic-bezier(.22,1,.36,1),width .3s cubic-bezier(.22,1,.36,1),height .3s cubic-bezier(.22,1,.36,1)}
.tv-ev.pieno{top:50%!important;left:50%!important;width:0!important;height:0!important;outline:0}
.tv-box{position:fixed;z-index:42;width:min(360px,calc(100% - 24px));background:var(--sf);border-radius:16px;padding:20px;box-shadow:0 24px 60px rgba(15,31,61,.35);animation:entra .25s cubic-bezier(.22,1,.36,1) both}
.tv-box h3{margin:0 0 6px;font-size:1.1rem;line-height:1.3}.tv-box p{margin:0;color:var(--mu)}
.tv-pie{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:16px;flex-wrap:wrap}
.tv-pt{display:flex;gap:5px;align-items:center}.tv-pt i{width:7px;height:7px;border-radius:99px;background:#c2cce0;transition:width .2s,background-color .2s}.tv-pt i.on{width:20px;background:var(--ac)}
.tv-az{display:flex;gap:8px}.tv-az button{min-height:40px;padding:0 14px}
.tv-x{position:absolute;top:8px;right:8px;min-height:36px;width:36px;padding:0}
@media(prefers-reduced-motion:reduce){main>*,.colmain>.card,.colmain>form>.card,.app>.card,.duecol>.card,.perc,.tv-box{animation:none!important}.tv-ev{transition:none!important}html{scroll-behavior:auto}}
`;

// Visita guidata: passi con evidenziazione, riapribile dal pulsante "Visita guidata". Si ricorda se l'hai già vista.
const TOUR_JS = `<script>
(function(){
function mem(){try{return window.localStorage}catch(e){return null}}
window.avviaTour=function(chiave,passi,manuale){
  var ls=mem(),ridotto=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(document.querySelector('.tv-box'))return;
  var lista=passi.filter(function(p){if(!p.s)return true;var e=document.querySelector(p.s);return e&&(p.tab||e.getClientRects().length>0)});
  if(!lista.length)return;
  var i=0,prima=document.activeElement;
  var blocco=document.createElement('div');blocco.className='tv-blocco';
  var ev=document.createElement('div');ev.className='tv-ev';
  var box=document.createElement('div');box.className='tv-box';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-labelledby','tv-t');
  document.body.appendChild(blocco);document.body.appendChild(ev);document.body.appendChild(box);
  function chiudi(){window.removeEventListener('resize',posiziona);window.removeEventListener('scroll',posiziona,true);document.removeEventListener('keydown',tasti);blocco.remove();ev.remove();box.remove();if(ls)try{ls.setItem(chiave,'1')}catch(e){}if(prima&&prima.focus)try{prima.focus()}catch(e){}}
  function posiziona(){
    var p=lista[i],e=p.s?document.querySelector(p.s):null;
    if(!e){ev.className='tv-ev pieno';box.style.top=Math.max(8,(window.innerHeight-box.offsetHeight)/2)+'px';box.style.left=Math.max(8,(window.innerWidth-box.offsetWidth)/2)+'px';return}
    ev.className='tv-ev';box.style.transform='';
    var r=e.getBoundingClientRect(),m=8,vw=window.innerWidth,vh=window.innerHeight;
    var t=Math.max(4,r.top-m),h=Math.min(r.height+m*2,vh-8);
    ev.style.top=t+'px';ev.style.left=Math.max(4,r.left-m)+'px';ev.style.width=Math.min(r.width+m*2,vw-8)+'px';ev.style.height=h+'px';
    var bw=box.offsetWidth,bh=box.offsetHeight,x=Math.min(Math.max(12,r.left),vw-bw-12),y;
    if(vw<560){y=(r.top+r.height/2<vh/2)?vh-bh-12:12;x=(vw-bw)/2}
    else if(r.bottom+m+bh+16<vh)y=r.bottom+m+12;
    else if(r.top-m-bh-16>0)y=r.top-m-bh-12;
    else{y=vh-bh-16;x=Math.min(vw-bw-16,Math.max(16,r.right+16))}
    box.style.left=x+'px';box.style.top=Math.max(8,y)+'px';
  }
  function mostra(){
    var p=lista[i],ultimo=i===lista.length-1;
    var pt='';for(var k=0;k<lista.length;k++)pt+='<i'+(k===i?' class="on"':'')+'></i>';
    box.innerHTML='<button type="button" class="ghost tv-x" aria-label="Chiudi la visita guidata" data-x>&times;</button><h3 id="tv-t"></h3><p></p><div class="tv-pie"><div class="tv-pt" aria-hidden="true">'+pt+'</div><div class="tv-az">'+(i>0?'<button type="button" class="sec" data-ind>Indietro</button>':'<button type="button" class="ghost" data-x>Salta</button>')+'<button type="button" data-av>'+(ultimo?'Fine':'Avanti')+'</button></div></div>';
    box.querySelector('h3').textContent=p.t;box.querySelector('p').textContent=p.d;
    if(p.tab&&window.vaiScheda)window.vaiScheda(p.tab,true);
    var e=p.s?document.querySelector(p.s):null;
    if(e){var r=e.getBoundingClientRect();if(r.top<80||r.bottom>window.innerHeight-80)window.scrollTo({top:Math.max(0,r.top+window.scrollY-Math.max(90,(window.innerHeight-Math.min(r.height,window.innerHeight*0.45))/3)),behavior:ridotto?'auto':'smooth'})}
    posiziona();setTimeout(posiziona,ridotto?0:380);
    var b=box.querySelector('[data-av]');if(b)b.focus({preventScroll:true});
  }
  function tasti(e){if(e.key==='Escape')chiudi();else if(e.key==='ArrowRight'){e.preventDefault();avanti()}else if(e.key==='ArrowLeft'){e.preventDefault();indietro()}else if(e.key==='Tab'){var f=box.querySelectorAll('button');if(!f.length)return;var a=f[0],z=f[f.length-1];if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}}}
  function avanti(){if(i>=lista.length-1)chiudi();else{i++;mostra()}}
  function indietro(){if(i>0){i--;mostra()}}
  box.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-av'))avanti();else if(b.hasAttribute('data-ind'))indietro();else if(b.hasAttribute('data-x'))chiudi()});
  blocco.addEventListener('click',function(){});
  window.addEventListener('resize',posiziona);window.addEventListener('scroll',posiziona,true);document.addEventListener('keydown',tasti);
  mostra();
};
window.preparaTour=function(chiave,passi,auto){
  document.addEventListener('click',function(e){var b=e.target.closest('[data-tour]');if(b){e.preventDefault();avviaTour(chiave,passi,true)}});
  var ls=mem(),vista=false;try{vista=ls&&ls.getItem(chiave)==='1'}catch(e){}
  if(auto&&!vista&&!/[?&]notour=1/.test(location.search))setTimeout(function(){avviaTour(chiave,passi,false)},900);
};
})();
</script>`;
const tour = (chiave, passi, auto) => `<script>preparaTour(${JSON.stringify(chiave)},${JSON.stringify(passi).replace(/</g, '\\u003c')},${auto ? 'true' : 'false'})</script>`;
// Visite guidate delle pagine dell'area amministratore e delle chiamate in uscita (si riaprono dal pulsante "Visita guidata")
const PASSI_ADMIN = [
  { t: 'Il pannello amministratore', d: 'Da qui gestisci tutti i clienti: crei le attività, controlli lo stato, assegni uno o più numeri (americani con Twilio, italiani con Zadarma) e vedi i costi. Questa guida si riapre quando vuoi.' },
  { s: '.schede', t: 'Il menu', d: 'Tre aree: Attività (i tuoi clienti), Chiamate in uscita (le chiamate che fa l\'assistente) e Registro e costi (ogni chiamata con il suo costo).' },
  { s: '[data-apri="dlgNuova"]', t: 'Nuova attività', d: 'Crei un cliente a mano. Chi si registra da solo compare qui senza che tu faccia nulla.' },
  { s: '.filtri', t: 'Filtra e cerca', d: 'Vedi tutte le attività, solo quelle pronte a ricevere chiamate o quelle da completare. La ricerca trova un cliente dal nome.' },
  { s: '.att', t: 'Una attività', d: 'Il segno di spunta dice cosa è a posto: numero, calendario, crediti e contenuti. "Pronta" vuol dire che può ricevere chiamate.' },
  { s: '.att .azioni', t: 'Cosa puoi fare', d: 'Apri la scheda (qui assegni i numeri, disdici gli abbonamenti e gestisci i crediti), prova l\'assistente, copia il link del cliente o elimini l\'attività.' },
  { s: '[data-apri="dlgGuida"]', t: 'Collegare Twilio', d: 'La guida per collegare un numero Twilio al server delle chiamate: lo stesso indirizzo vale per tutti i numeri americani. I numeri italiani passano da Zadarma e si collegano da lì.' },
];
const PASSI_USCITA = (admin) => [
  { t: 'Le chiamate in uscita', d: 'Qui dici all\'assistente chi chiamare e cosa chiedere. Puoi provare tutto dal browser prima di far partire chiamate vere.' },
  { s: '.modo', t: 'Entrata o uscita', d: 'Questa fascia ti ricorda sempre cosa stai impostando: qui le chiamate che fa l\'assistente. Quelle che ricevi si impostano nella scheda.' },
  { s: '#is', t: 'Le istruzioni', d: 'Scrivi perché chiama e cosa deve dire, come lo spiegheresti a una persona. Più sei preciso, meglio fa la telefonata.' },
  { s: '#dq', t: 'Le domande', d: 'Una per riga, al massimo 20. Se lasci vuoto sceglie lui le domande più adatte. Le risposte finiscono nel registro.' },
  { s: '#as', t: 'Nome e voce', d: 'Scegli come si chiama l\'assistente, la voce e il modello: quello economico costa meno al minuto, quello preciso capisce meglio.' },
  { s: '#da', t: 'Da quale numero chiama', d: 'Chi riceve la chiamata vede questo numero. Se è americano (+1) la chiamata passa da Twilio, se è italiano (+39) da Zadarma: scegli tu di volta in volta.' },
  { s: '#forn', t: 'Fornitore della chiamata', d: 'Di solito lascia Automatico: il fornitore dipende dal numero. Scegli Twilio o Zadarma solo se vuoi forzarlo per questa chiamata.' },
  { s: '#daN', t: 'Da quale numero chiama', d: 'Hai più di un numero: scegli quale vedrà chi riceve la chiamata. Quello americano passa da Twilio, quello italiano da Zadarma.' },
  { s: '#numeri', t: 'Chi chiamare', d: admin ? 'Scrivi i numeri, uno per riga, con il prefisso (+39). Puoi aggiungere il nome dopo il numero.' : 'Scrivi i numeri, uno per riga, con il prefisso (+39). Servono il numero attivo e i crediti.' },
  { s: 'button[value="browser"]', t: 'Prova nel browser', d: 'Fai tu la parte della persona che riceve la chiamata. Costa crediti come una chiamata vera, ma non serve il numero.' },
];
const PASSI_REGISTRO = [
  { t: 'Registro e costi', d: 'Ogni chiamata con durata, operazioni e costo. I costi sono stime in dollari: la fattura vera è quella dei fornitori (OpenAI, Twilio e Zadarma).' },
  { s: '.schede', t: 'Il menu', d: 'Da qui torni alle attività o alle chiamate in uscita.' },
  { s: '#r-riepilogo', t: 'Oggi, mese, totale', d: 'Quanto è costato il servizio in questi periodi, diviso tra OpenAI e Twilio.' },
  { s: '#r-csv', t: 'Scarica i dati', d: 'Un file CSV con tutto, per analizzarlo in un foglio di calcolo: costi, esiti, risposte e trascrizioni.' },
  { s: '#r-elenco', t: 'Le chiamate', d: 'Per ognuna vedi chi, quando, quanto è durata, l\'esito e il riepilogo. Apri i dettagli per consumi e trascrizione.' },
];

const PASSI_SCHEDA_ADMIN = [
  { t: 'La scheda di un cliente', d: 'Stai guardando la scheda come amministratore. Qui vedi tutto di questa attività e puoi assegnare il numero e gestire i crediti. Il cliente vede solo la sua.' },
  { s: '#schede', t: 'Le schede', d: 'Inizio (percorso del cliente), Numero e crediti, Il tuo assistente e Account.' },
  { s: '#crediti', tab: 'numero', t: 'Gestione crediti', d: 'Sotto il saldo trovi i comandi per aggiungere o togliere crediti e per rendere illimitata l\'attività. L\'utente non vede questi comandi.' },
  { s: '#numero-sez', tab: 'numero', t: 'I numeri del cliente', d: 'Ogni numero ha il suo abbonamento e il suo fornitore (Twilio o Zadarma). Qui vedi lo stato, puoi collegare o cambiare il numero, disdire (resta attivo fino a fine periodo) o cancellare subito, e togliere i numeri assegnati senza pagamento.' },
  { s: '#numero', tab: 'assistente', t: 'Il numero principale', d: 'Scrivi qui il numero con il prefisso e salva: al cliente arriva un\'email che il numero è attivo. Nel campo "Altri numeri" puoi aggiungerne quanti vuoi: portano tutti allo stesso assistente. Il fornitore si sceglie dal prefisso, oppure a mano.' },
  { s: '#attivita', tab: 'assistente', t: 'Tipo e informazioni', d: 'Il tipo di attività imposta servizi, orari e regole di partenza; le informazioni sono ciò che usa l\'assistente: le scrive di solito il cliente, ma puoi modificarle anche tu.' },
  { s: '.salva', tab: 'assistente', t: 'Salva', d: 'Ogni modifica diventa attiva solo dopo "Salva modifiche".' },
  { s: '#vai-uscita', tab: 'inizio', t: 'Chiamate in uscita', d: 'Le chiamate in uscita di questa attività si impostano da qui.' },
];
const PASSI_REGISTRATI = [
  { t: 'Crea il tuo account', d: 'Bastano pochi dati. Dopo la registrazione compri i crediti, descrivi la tua attività e provi l\'assistente.' },
  { s: '#na', t: 'Il nome della tua attività', d: 'Lo userà l\'assistente per presentarsi a chi chiama.' },
  { s: '#em', t: 'La tua email', d: 'Ti serve per accedere e per ricevere le comunicazioni importanti, come l\'attivazione del numero.' },
  { s: '#pw', t: 'La password', d: 'Almeno 8 caratteri. Ti consigliamo una password che non usi altrove.' },
];

const BTN_TOUR = (extra = '') => `<button type="button" class="sec pic" data-tour${extra}>${ico('help')}Visita guidata</button>`;

const ICONE_HEAD = '<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" href="/icon-32.png" type="image/png" sizes="32x32"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="manifest" href="/manifest.webmanifest">';
// Meta per i motori di ricerca e per le AI: solo le pagine pubbliche (pubblica) vengono indicizzate, le altre restano private
function metaPagina(titolo, { pubblica, descrizione = DESCRIZIONE, percorso = '', schema = false }) {
  if (!pubblica) return '<meta name="robots" content="noindex,nofollow">';
  const base = CONFIG.urlPubblico || '';
  const url = base ? `${base}${percorso}` : '';
  const t = esc(titolo), d = esc(descrizione);
  return `<meta name="robots" content="index,follow,max-snippet:-1,max-image-preview:large"><meta name="description" content="${d}">${url ? `<link rel="canonical" href="${esc(url)}">` : ''}
<meta property="og:type" content="website"><meta property="og:locale" content="it_IT"><meta property="og:site_name" content="Agente di call"><meta property="og:title" content="${t}"><meta property="og:description" content="${d}">${url ? `<meta property="og:url" content="${esc(url)}">` : ''}<meta property="og:image" content="${esc(base)}/og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Agente di call: chi chiama trova sempre risposta">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${t}"><meta name="twitter:description" content="${d}"><meta name="twitter:image" content="${esc(base)}/og.png">${schema && base ? datiStrutturati(base).map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`).join('') : ''}`;
}
const pagina = (titolo, corpo, { pubblica = false, larga = false, descrizione, percorso, schema } = {}) => `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${metaPagina(titolo, { pubblica, descrizione, percorso, schema })}<title>${esc(titolo)}</title>
${ICONE_HEAD}
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;650;700&display=swap" rel="stylesheet">
<meta name="theme-color" content="#1d4ed8"><style>${STILE}${STILE_EXTRA}</style></head><body>${TOUR_JS}<a class="skip" href="#contenuto">Vai al contenuto</a><div id="contenuto">${corpo}</div></body></html>`;

// Menu unico dell'area amministratore: stesse voci su tutte le pagine, quella aperta è evidenziata
const navAdmin = (k) => `<nav class="schede" aria-label="Area amministratore">${[['attivita', '/admin', 'Attività', 'home'], ['uscita', '/admin/uscita', 'Chiamate in uscita', 'phone'], ['diretta', '/admin/diretta', 'In diretta', 'mic'], ['preventivi', '/admin/preventivi', 'Preventivi', 'book'], ['registro', '/admin/registro', 'Registro e costi', 'euro']].map(([id, href, t, ic]) => `<a class="scheda" href="${href}"${id === k ? ' aria-current="page"' : ''}>${ico(ic)}<span>${t}</span></a>`).join('')}</nav>`;

// Dice sempre se si stanno impostando le chiamate in entrata o in uscita
const modo = (dir, link) => dir === 'entrata'
  ? `<div class="modo" role="note"><b>In entrata</b><span>Stai impostando le chiamate che <u>ricevi</u>: quando un cliente telefona al tuo numero risponde l'assistente.</span>${link ? `<a href="${link}">Vai alle chiamate in uscita</a>` : ''}</div>`
  : `<div class="modo" role="note"><b>In uscita</b><span>Stai impostando le chiamate che <u>fa</u> l'assistente: telefona ai numeri che gli dai. Le impostazioni delle chiamate che ricevi sono nella scheda.</span>${link ? `<a href="${link}">Vai alle chiamate in entrata</a>` : ''}</div>`;

// Sotto la trascrizione di ogni chiamata finita: stato dell'invio e pulsante per mandare (o rimandare) l'email. L'indirizzo è quello dettato in chiamata, se c'è, oppure si scrive a mano.
const emailChiamataHtml = (r, azione = '') => {
  if (['in_corso', 'in_coda'].includes(r.stato) || !r.trascrizione) return '';
  const stato = r.emailCliente ? (r.emailInviata ? `Email inviata a ${esc(r.emailCliente)}` : `Email non ancora inviata${r.emailErrore ? ` (${esc(r.emailErrore)})` : ''}`) : (r.dopo && !r.dopo.email ? 'L\'opzione email non era attiva in questa chiamata. Scrivi l\'indirizzo per mandarla ora.' : 'Nessuna email dettata in questa chiamata. Scrivi l\'indirizzo per mandarla ora.');
  return `<form method="post"${azione ? ` action="${azione}"` : ''} style="margin:10px 0 0;display:flex;gap:10px;align-items:center;flex-wrap:wrap" onsubmit="var b=this.querySelector('button');setTimeout(function(){b.disabled=true;b.textContent='Invio…'},0)"><input type="hidden" name="azione" value="invia_email"><input type="hidden" name="id" value="${esc(r.id)}"><span class="sub" style="margin:0;flex-basis:100%">${stato}</span><input type="email" name="email" value="${esc(r.emailCliente || '')}" placeholder="nome@esempio.it" required maxlength="120" aria-label="Indirizzo email" style="flex:1;min-width:200px;margin:0"><button class="sec">${r.emailInviata ? 'Rimanda email' : 'Invia email'}</button></form>`;
};
const messaggioHtml = (m, alto = false) => (m ? `<script>mostraToast(${JSON.stringify(m).replace(/</g, '\\u003c')},${/^Errore|già assegnato|non riuscito/.test(m)},${alto})</script>` : '');

export const paginaLogin = (errore = '') => pagina('Accesso', `
<div class="accesso"><div class="card"><header><div class="marchio"><img src="/favicon.svg" alt="" width="26" height="26">Agente di call</div><h1 style="margin-top:12px">Area riservata</h1><p class="sub">Inserisci la password per gestire le attività.</p></header>
<form method="post" action="/admin">
${errore ? `<div class="msg er" role="alert">${esc(errore)}. Riprova.</div>` : ''}
<label for="pw">Password</label><input id="pw" type="password" name="password" autocomplete="current-password" autofocus required>
<div class="azioni"><button style="width:100%">Entra</button></div></form></div></div>`);

const LIVE_JS = (percorso) => `<script>(function(){var box=document.getElementById('live');if(!box)return;var vista=false;
function e(t){return String(t).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function giro(){fetch(${JSON.stringify(percorso)}+'?live=1',{cache:'no-store',credentials:'same-origin'}).then(function(r){return r.json()}).then(function(j){
var c=j.chiamate||[];if(!c.length){if(vista){location.reload();return}box.innerHTML='';return}vista=true;
box.innerHTML=c.map(function(x){var righe=(x.trascrizione||'').split('\\n').filter(Boolean).map(function(l){var a=/^Assistente:/.test(l);return '<p style="margin:6px 0"><b>'+(a?'Assistente':'Persona')+':</b> '+e(l.replace(/^(Assistente|Persona):\\s*/,''))+'</p>'}).join('')||'<p class="sub">Sta squillando o la conversazione deve ancora iniziare.</p>';
return '<article class="card" style="margin-bottom:12px;border-color:var(--ac,#2563eb)"><div style="display:flex;gap:8px;align-items:center"><b>'+e(x.chi)+'</b><span class="stato" style="margin-left:auto">In diretta</span><button type="button" class="peri riag" data-id="'+e(x.id)+'" style="margin:0">Riaggancia</button></div><div class="live-t" style="max-height:320px;overflow:auto;margin-top:8px">'+righe+'</div></article>'}).join('');
box.querySelectorAll('.riag').forEach(function(b){b.onclick=function(){if(!confirm('Riagganciare la chiamata adesso?'))return;b.disabled=true;b.textContent='Chiudo…';fetch(${JSON.stringify(percorso)},{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'azione=riaggancia&id='+encodeURIComponent(b.dataset.id)}).then(function(r){return r.text()}).then(function(t){if(t!=='ok'){b.disabled=false;b.textContent='Riaggancia';alert('Non sono riuscito a riagganciare: '+t)}}).catch(function(){b.disabled=false;b.textContent='Riaggancia'})}});box.querySelectorAll('.live-t').forEach(function(d){d.scrollTop=d.scrollHeight})}).catch(function(){})}
giro();setInterval(giro,3000)})();</script>`;
const COPIA_JS = `<script>window.mostraToast=function(t,er,alto){var e=document.getElementById('toast');if(!e){e=document.createElement('div');e.id='toast';e.setAttribute('role','status');document.body.appendChild(e)}e.textContent=t;e.className='toast'+(er?' er':'')+(alto?' alto':'')+' on';clearTimeout(e._t);if(!er)e._t=setTimeout(function(){e.classList.remove('on')},4200)};
document.addEventListener('click',function(e){var b=e.target.closest('[data-copia]');if(!b)return;var t=b.getAttribute('data-copia');(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(function(){mostraToast('Copiato negli appunti')},function(){prompt('Copia questo testo:',t)})});</script>`;

export function paginaAdmin(aziende, messaggio = '') {
  const cifre = (n) => String(n || '').replace(/\D/g, '');
  const conta = {};
  for (const a of aziende) if (cifre(a.numero)) conta[cifre(a.numero)] = (conta[cifre(a.numero)] || []).concat(a.nome);
  const contenuti = (a) => (a.tipo === 'personalizzato' ? String(a.compito || '') : String(a.info || '')).trim();
  const pronta = (a) => Boolean(a.numero) && collegato(a) && Boolean(contenuti(a));
  const pronte = aziende.filter(pronta).length;
  const riga = (ok, testo, valore) => `<li><span class="${ok ? 'ok' : 'no'}">${ico(ok ? 'check' : 'clock')}</span>${esc(testo)}<span class="v">${esc(valore)}</span></li>`;
  const schede = aziende.map((a) => {
    const cal = collegato(a);
    const ok = pronta(a);
    const link = `${CONFIG.urlPubblico}/a/${a.token}`;
    const doppio = cifre(a.numero) && conta[cifre(a.numero)].length > 1 ? conta[cifre(a.numero)].filter((n) => n !== a.nome) : [];
    return `<article class="card att" data-nome="${esc(a.nome.toLowerCase())}" data-stato="${ok ? 'pronte' : 'da'}">
<header><span class="av" aria-hidden="true">${esc((a.nome.trim()[0] || '?').toUpperCase())}</span><div><h2>${esc(a.nome)}</h2><p class="sub" style="margin:0">${esc(TIPI[a.tipo]?.etichetta || a.tipo)}</p></div><span class="chip ${ok ? 'ok' : 'wr'}">${ok ? ico('check') + 'Pronta' : 'Da completare'}</span></header>
<ul class="ver">${riga(Boolean(a.numero), 'Numero di telefono', a.numero || 'da collegare')}${riga(cal, 'Google Calendar', cal ? 'collegato' : 'da collegare')}${a.proprietario ? riga(statoNumero(a).ok, 'Numero virtuale', statoNumero(a).testo) : ''}${riga(!aCrediti(a) || saldo(a) > 0, 'Crediti', aCrediti(a) ? `${saldo(a)} crediti, ${minTxt(contatori(a).secondi)} min usati` : `illimitati, ${minTxt(contatori(a).secondi)} min usati`)}${riga(Boolean(contenuti(a)), a.tipo === 'personalizzato' ? 'Compito dell\'assistente' : 'Informazioni utili', contenuti(a) ? 'compilate' : 'da compilare')}</ul>
${doppio.length ? `<div class="avviso" role="alert">Questo numero è usato anche da: ${esc(doppio.join(', '))}. Le chiamate possono finire all'attività sbagliata: lascia il numero a una sola.</div>` : ''}
<div class="azioni"><a class="btn" href="/a/${esc(a.token)}?admin=1">Apri scheda</a>
<a class="btn sec" href="${esc(CONFIG.urlVoce)}/test/${esc(a.token)}" target="_blank" rel="noopener">${ico('mic')}Prova</a>
<button type="button" class="sec" data-copia="${esc(link)}">${ico('link')}Copia link</button>
<button type="button" class="ghost" style="margin-left:auto" data-apri="dlgElimina" data-id="${esc(a.id)}" data-nome="${esc(a.nome)}" aria-label="Elimina ${esc(a.nome)}">${ico('trash')}</button></div></article>`;
  }).join('');
  const webhook = `${CONFIG.urlVoce}/twilio/${CONFIG.segreto}/voce`;
  return pagina('Attività', `<div class="app med">
<div class="top"><span class="marchio"><img src="/favicon.svg" alt="" width="26" height="26">Agente di call</span><span style="display:flex;gap:8px">${BTN_TOUR()}<button type="button" class="ghost pic" data-apri="dlgGuida">Collegare Twilio</button><a class="btn sec pic" href="/">Vai al sito</a></span></div>
${navAdmin('attivita')}
<button type="button" class="tour-fab" data-tour aria-label="Visita guidata">${ico('help')}<span class="et">Visita guidata</span></button>
${tour('tour-admin', PASSI_ADMIN, false)}
<div id="live" aria-live="polite"></div>
<div class="titolo"><div><h1>Le tue attività</h1><p class="sub">${aziende.length ? `${aziende.length} ${aziende.length === 1 ? 'attività' : 'attività'}, ${pronte} ${pronte === 1 ? 'pronta' : 'pronte'} a ricevere chiamate.` : 'Ogni attività ha un numero di telefono, un assistente e un calendario.'}</p></div><button type="button" data-apri="dlgNuova">${ico('plus')}Nuova attività</button></div>
${(() => { const da = aziende.filter((a) => statoNumero(a).codice === 'da_attivare'), ri = aziende.filter((a) => statoNumero(a).codice === 'da_rilasciare'); return da.length || ri.length ? `<div class="avviso" role="alert">${da.length ? `<b>Numeri da attivare su Twilio:</b> ${esc(da.map((a) => a.nome).join(', '))}. ` : ''}${ri.length ? `<b>Numeri da rilasciare:</b> ${esc(ri.map((a) => a.nome).join(', '))}.` : ''}</div>` : ''; })()}
${aziende.length ? `<div class="filtri"><div class="sch" role="group" aria-label="Filtra le attività"><button type="button" data-f="tutte" aria-pressed="true">Tutte<b>${aziende.length}</b></button><button type="button" data-f="pronte" aria-pressed="false">Pronte<b>${pronte}</b></button><button type="button" data-f="da" aria-pressed="false">Da completare<b>${aziende.length - pronte}</b></button></div>
<input class="cerca" id="cerca" type="search" placeholder="Cerca un'attività" aria-label="Cerca un'attività"></div>` : ''}
<div class="griglia" id="lista">${schede || `<div class="card vuoto" style="grid-column:1/-1"><p style="margin:0 0 14px">Non hai ancora nessuna attività.</p><button type="button" data-apri="dlgNuova">${ico('plus')}Crea la prima attività</button></div>`}</div>
<div class="card vuoto" id="nessuna" style="display:none;margin-top:16px">Nessuna attività corrisponde alla ricerca.</div>
</div>

<dialog id="dlgNuova"><form method="post" action="/admin"><h2>Nuova attività</h2><p class="sub" style="margin:0 0 16px">Il resto lo compila il cliente dal suo link.</p>
<label for="n">Nome dell'attività</label><input id="n" name="nome" required placeholder="Studio dott. Rossi" autofocus>
<label for="t">Tipo di attività</label><select id="t" name="tipo">${Object.entries(TIPI).map(([k, t]) => `<option value="${k}">${esc(t.etichetta)}</option>`).join('')}</select>
<label for="nu">Numero di telefono</label><span class="aiuto">Il numero Twilio a cui rispondono le chiamate, con prefisso (+39…). Si può aggiungere dopo.</span><input id="nu" name="numero" inputmode="tel" placeholder="+39 02 1234567">
<div class="azioni" style="margin-top:20px"><button type="button" class="ghost" data-chiudi>Annulla</button><button name="crea" value="1">Crea attività</button></div></form></dialog>

<dialog id="dlgElimina"><form method="post" action="/admin"><h2>Eliminare l'attività?</h2><p class="sub" style="margin:0 0 4px"><b class="nome-el"></b> verrà eliminata con tutti i suoi dati. Non si può annullare.</p><input type="hidden" name="elimina" value="">
<div class="azioni" style="margin-top:20px"><button type="button" class="sec" data-chiudi autofocus>Annulla</button><button class="peri">${ico('trash')}Elimina</button></div></form></dialog>

<dialog id="dlgGuida"><h2>Collegare un numero Twilio</h2><p class="sub" style="margin:0 0 8px">Lo stesso indirizzo vale per tutti i numeri: per ogni nuovo numero ripeti solo questi passaggi.</p>
<p style="margin:0 0 8px"><a href="https://console.twilio.com/us1/develop/phone-numbers/manage/incoming" target="_blank" rel="noopener"><b>Apri i tuoi numeri su Twilio</b></a></p>
<ol style="padding-left:1.2em;margin:12px 0"><li>In Twilio <a href="https://console.twilio.com/us1/develop/phone-numbers/manage/incoming" target="_blank" rel="noopener">apri il numero</a>, sezione <b>Voice configuration</b>.</li><li>Alla voce <b>A call comes in</b> scegli <b>Webhook</b>, metodo <b>POST</b>.</li><li>Incolla questo indirizzo e salva.</li></ol>
<div class="cod"><code>${esc(webhook)}</code><button type="button" class="sec" data-copia="${esc(webhook)}">Copia</button></div>
<div class="azioni" style="margin-top:20px"><button type="button" data-chiudi>Chiudi</button></div></dialog>
${LIVE_JS('/admin/uscita')}${COPIA_JS}${messaggioHtml(messaggio)}
<script>
document.addEventListener('click',function(e){var b=e.target.closest('[data-apri]');
 if(b){var d=document.getElementById(b.dataset.apri);if(b.dataset.id){d.querySelector('[name=elimina]').value=b.dataset.id;d.querySelector('.nome-el').textContent=b.dataset.nome}d.showModal();return}
 var c=e.target.closest('[data-chiudi]');if(c){c.closest('dialog').close();return}
 if(e.target.tagName==='DIALOG')e.target.close()});
var stato='tutte',q='',cerca=document.getElementById('cerca');
function filtra(){var n=0;document.querySelectorAll('#lista .att').forEach(function(e){var ok=(stato==='tutte'||e.dataset.stato===stato)&&e.dataset.nome.indexOf(q)>=0;e.style.display=ok?'':'none';if(ok)n++});var x=document.getElementById('nessuna');if(x&&document.querySelector('#lista .att'))x.style.display=n?'none':'block'}
document.querySelectorAll('.sch button').forEach(function(b){b.onclick=function(){stato=b.dataset.f;document.querySelectorAll('.sch button').forEach(function(o){o.setAttribute('aria-pressed',o===b?'true':'false')});filtra()}});
if(cerca)cerca.addEventListener('input',function(){q=cerca.value.trim().toLowerCase();filtra()});
</script>`);
}


const ETICHETTE_ESITO = { appuntamento_fissato: 'Appuntamento fissato', completata: 'Completata', rifiuta: 'Ha rifiutato', da_richiamare: 'Da richiamare', persona_assente: 'Persona assente', segreteria: 'Segreteria', non_chiamare: 'Non chiamare più' };

// Carica contatti da un file CSV o Excel: il file si legge nel browser e riempie il campo Contatti, da controllare prima di avviare
export const contattiFileHtml = () => `<div style="margin:6px 0 10px"><label for="cf" style="margin-top:0">Oppure carica uno o più file CSV o Excel</label><span class="aiuto">Uno o più file .csv o .xlsx (puoi sceglierne diversi insieme) con i numeri di telefono (e, se vuoi, i nomi). Capisco da solo le colonne. Si legge qui nel tuo browser: i numeri si aggiungono al campo qui sotto, li controlli e poi premi "Avvia le chiamate".</span><input id="cf" type="file" multiple accept=".csv,.xlsx,.xlsm,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"><input type="hidden" name="nomeElenco" id="cfn" value=""><p class="sub" id="cfs" role="status" style="margin:6px 0 0"></p></div>
<script>(function(){${righeDaCsv}
${contattiDaRighe}
${righeDaXlsx}
${contattiDaFile}
var inp=document.getElementById('cf'),st=document.getElementById('cfs'),nm=document.getElementById('cfn');
if(!inp)return;
inp.addEventListener('change',async function(){var fs=Array.prototype.slice.call(inp.files||[]);if(!fs.length)return;var co=document.getElementById('co');st.textContent='Leggo '+(fs.length>1?fs.length+' file…':'il file…');
var tot=0,nomi=[],testi=[],vuoti=[],err=[];
for(var i=0;i<fs.length;i++){var f=fs[i];try{var r=await contattiDaFile(f.name,new Uint8Array(await f.arrayBuffer()));
if(!r.n){vuoti.push(f.name);continue;}tot+=r.n;testi.push(r.testo);nomi.push(f.name.replace(/[.][^.]+$/,''));}catch(e){err.push(f.name+' ('+e.message+')');}}
if(testi.length){co.value=(co.value.trim()?co.value.trim()+String.fromCharCode(10):'')+testi.join(String.fromCharCode(10));nm.value=nomi.length>1?nomi.length+' file ('+nomi.slice(0,3).join(', ')+(nomi.length>3?'…':'')+')':nomi[0];}
var m=tot?'Letti '+tot+' contatti da '+testi.length+(testi.length>1?' file':' file')+". Controlla l'elenco qui sotto e premi Avvia le chiamate.":'Non ho trovato numeri di telefono: controlla che ci sia una colonna con i numeri.';
if(vuoti.length)m+=' Senza numeri: '+vuoti.join(', ')+'.';if(err.length)m+=' Errore: '+err.join('; ')+'.';st.textContent=m;
inp.value='';});})();</script>`;

// Selettore "chi chiama e cosa dice": l'attività da cui partono le chiamate e il copione consigliato per il suo tipo di attività.
// Nel pannello admin sceglie tra tutte le attività e compila nome, numero, voce e copione; nel pannello utente passa all'altra attività dell'account.
export function selettoreHtml({ attivita = [], correnteToken = '', tipoCorrente = '', admin = false } = {}) {
  const tipi = Object.entries(TIPI).filter(([k]) => COPIONI[k]).map(([k, t]) => `<option value="${k}">${esc(t.etichetta)}</option>`).join('');
  const opzioni = attivita.map((x) => admin
    ? `<option value="${esc(x.id)}" data-nome="${esc(x.nome)}" data-numero="${esc(x.numero || '')}" data-tipo="${esc(x.tipo || '')}" data-assistente="${esc(x.assistente || '')}" data-voce="${esc(x.voce || '')}">${esc(x.nome)}${x.numero ? ` (${esc(x.numero)})` : ''}</option>`
    : `<option value="/a/${esc(x.token)}/uscita"${x.token === correnteToken ? ' selected' : ''}>${esc(x.nome)}${x.numero ? ` (${esc(x.numero)})` : ''}</option>`).join('');
  const sceltaAtt = attivita.length > (admin ? 0 : 1)
    ? `<label for="att" style="margin-top:0">${admin ? 'Attività che chiama' : 'Attività che chiama (la tua)'}</label><span class="aiuto">${admin ? 'Scegli l\'attività: compilo io il nome, il numero da cui chiama e la voce. Puoi cambiare tutto dopo.' : 'Le chiamate escono dal numero e col nome dell\'attività scelta.'}</span><select id="att"${admin ? ' data-admin="1"' : ' onchange="if(this.value)location.href=this.value"'}>${admin ? '<option value="">Scegli un\'attività…</option>' : ''}${opzioni}</select>`
    : '';
  const json = JSON.stringify(COPIONI).replace(/</g, '\\u003c');
  return `<div class="card" style="margin-bottom:18px;background:transparent">${sceltaAtt}
<label for="cp"${sceltaAtt ? '' : ' style="margin-top:0"'}>Copione consigliato per il tipo di attività</label><span class="aiuto">Scegli il tipo e metto qui sotto istruzioni e domande adatte, che puoi modificare. Se hai già scritto qualcosa, ti chiedo prima se sostituirlo.${tipoCorrente && TIPI[tipoCorrente] ? ` Questa attività è di tipo: ${esc(TIPI[tipoCorrente].etichetta)}.` : ''}</span>
<select id="cp"><option value="">Scegli il tipo…</option>${tipi}</select></div>
<script>(function(){var C=${json};var t=document.getElementById('cp');
function set(i,v){var e=document.getElementById(i);if(e&&v)e.value=v;}
function applica(k){var c=C[k];if(!c)return;var is=document.getElementById('is'),dq=document.getElementById('dq');
if((is.value.trim()||dq.value.trim())&&!confirm('Sostituire le istruzioni e le domande che hai scritto con quelle consigliate per questo tipo di attività?')){t.value='';return;}
is.value=c.istruzioni;dq.value=c.domande.join(String.fromCharCode(10));}
if(t)t.addEventListener('change',function(){applica(t.value);});
var a=document.getElementById('att');
if(a&&a.getAttribute('data-admin'))a.addEventListener('change',function(){var o=a.options[a.selectedIndex];if(!o||!o.value)return;
set('mi',o.getAttribute('data-nome'));set('da',o.getAttribute('data-numero'));set('as',o.getAttribute('data-assistente'));set('vo',o.getAttribute('data-voce'));
var tp=o.getAttribute('data-tipo');if(tp&&C[tp]){t.value=tp;applica(tp);}});})();</script>`;
}

// Elenchi caricati: avanzamento e pulsanti per mettere in pausa, riprendere o eliminare
export function elenchiHtml(elenchi = []) {
  if (!elenchi.length) return '';
  const etichetta = { attivo: 'In corso', in_pausa: 'In pausa', finito: 'Finito' };
  const card = (e) => {
    const r = riepilogoElenco(e);
    const pct = r.totale ? Math.round((r.fatti / r.totale) * 100) : 0;
    const bottoni = e.stato === 'attivo' ? `<button name="azione" value="elenco_pausa" class="sec">Pausa</button>` : e.stato === 'in_pausa' ? `<button name="azione" value="elenco_riprendi">Riprendi</button>` : '';
    return `<article class="card" style="margin-bottom:10px"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b>${esc(e.nome || 'Elenco')}</b><span class="chip">${etichetta[e.stato] || esc(e.stato)}</span></div>
<div style="height:8px;background:var(--bd,#e5e7eb);border-radius:99px;margin:10px 0 6px;overflow:hidden" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><div style="height:100%;width:${pct}%;background:var(--ac,#0f766e)"></div></div>
<p class="sub" style="margin:0">${r.fatti} chiamate su ${r.totale}: ${r.risposto} concluse, ${r.senzaRisposta} senza risposta${r.nonRiuscite ? `, ${r.nonRiuscite} non riuscite` : ''}${r.daChiamare ? `, ${r.daChiamare} ancora da chiamare` : ''}.</p>
${e.motivo ? `<p class="sub" style="margin:6px 0 0">${esc(e.motivo)}</p>` : ''}
<form method="post" style="margin:10px 0 0;display:flex;gap:8px;flex-wrap:wrap"><input type="hidden" name="id" value="${esc(e.id)}">${bottoni}<button name="azione" value="elenco_elimina" class="ghost" onclick="return confirm('Eliminare questo elenco? Le chiamate già in corso proseguono, le altre non partono.')">Elimina</button></form></article>`;
  };
  return `<h2 style="margin:24px 0 8px">Elenchi di contatti</h2>${elenchi.map(card).join('')}`;
}

export const CONFERMA_JS = `<script>function confermaChiamata(f,e){var b=e.submitter&&e.submitter.value;if(b!=='avvia'&&b!=='mio'){return true;}if(f.elements.conferma.value==='1'){return true;}var t;if(b==='mio'){var n=(f.elements.mio.value||'').trim();if(!n){return true;}t='Vuoi far squillare il tuo telefono al numero '+n+'?';}else{var r=(f.elements.contatti.value||'').split(/[\\n;,]/).filter(function(x){return x.trim();});if(!r.length){return true;}t=r.length===1?'Vuoi avviare la chiamata a: '+r[0].trim()+'?':'Vuoi avviare '+r.length+' chiamate? Primo contatto: '+r[0].trim();}
var o=document.createElement('div');o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');o.style.cssText='position:fixed;inset:0;background:rgba(15,23,42,.45);display:flex;align-items:center;justify-content:center;z-index:50;padding:16px';
var c=document.createElement('div');c.style.cssText='background:#fff;border-radius:12px;max-width:420px;width:100%;padding:20px;box-shadow:0 10px 30px rgba(15,23,42,.25)';
var p=document.createElement('p');p.style.cssText='margin:0 0 16px;font-size:16px;line-height:1.5';p.textContent=t+' Le chiamate partono subito.';
var d=document.createElement('div');d.style.cssText='display:flex;gap:8px;justify-content:flex-end';
var no=document.createElement('button');no.type='button';no.className='sec';no.textContent='Annulla';
var si=document.createElement('button');si.type='button';si.textContent='Conferma e chiama';
no.onclick=function(){o.remove()};
si.onclick=function(){f.elements.conferma.value='1';var h=document.createElement('input');h.type='hidden';h.name='azione';h.value=b;f.appendChild(h);o.remove();f.submit()};
d.appendChild(no);d.appendChild(si);c.appendChild(p);c.appendChild(d);o.appendChild(c);document.body.appendChild(o);si.focus();return false;}</script>`;
const CHIP_STATO = { in_coda: 'wr', in_corso: 'wr', finita: 'ok', senza_risposta: '', fallita: '', annullata: '' };
const NOMI_STATO = { in_coda: 'In coda', in_corso: 'In corso', finita: 'Finita', senza_risposta: 'Senza risposta', fallita: 'Non riuscita', annullata: 'Annullata', prova_browser: 'Prova nel browser' };

export function paginaUscita(righe, { messaggio = '', link = '', valori = {}, twilio = true, calendario = null, elenchi = [], attivitaAdmin = [] } = {}) {
  const cal = calendario || {};
  const calOk = collegato(cal);
  const v = { mittente: '', assistente: 'Giulia', genere: 'f', voce: 'marin', qualita: 'alta', volume: 'normale', ambiente: 'normale', appuntamenti: '', domande: '', da: '', istruzioni: '', contatti: '', mio: '', giorniApp: 'lunven', fasce: '', durataApp: '30', ...valori };
  const voci = VOCI.map(([k, n]) => `<option value="${k}"${k === v.voce ? ' selected' : ''}>${esc(n)}</option>`).join('');
  const quando = (r) => { const d = new Date(r.chiamataIl || r.creataIl || 0); return Number.isNaN(+d) || !+d ? '' : d.toLocaleString('it-IT', { timeZone: 'Europe/Rome', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); };
  const storico = righe.map((r) => {
    const e = r.esito || {};
    const risp = (e.risposte || []).map((x) => `<li><b>${esc(x.domanda)}</b><br>${esc(x.risposta)}</li>`).join('');
    const dettaglio = (risp || r.trascrizione) ? `<details style="margin-top:8px"><summary style="cursor:pointer;font-weight:600">Risposte e trascrizione</summary>${risp ? `<ul style="padding-left:1.1em;margin:8px 0">${risp}</ul>` : ''}${r.trascrizione ? `<pre style="white-space:pre-wrap;font:inherit;margin:8px 0;color:var(--mu)">${esc(r.trascrizione)}</pre>` : ''}</details>` : '';
    return `<article class="card" style="margin-bottom:10px"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b>${esc(r.contatto || r.destinatario || 'Prova nel browser')}</b>${r.destinatario ? `<span class="sub" style="margin:0">${esc(r.destinatario)}</span>` : ''}<span class="chip ${CHIP_STATO[r.stato] || ''}" style="margin-left:auto">${esc(NOMI_STATO[r.stato] || r.stato)}</span>${['in_coda', 'in_corso'].includes(r.stato) ? '' : `<form method="post" action="/admin/uscita" style="margin:0"><input type="hidden" name="id" value="${esc(r.id)}"><button name="azione" value="elimina" class="ghost" aria-label="Elimina questa chiamata" title="Elimina">${ico('trash')}</button></form>`}</div>
<p class="sub" style="margin:6px 0 0">${esc(quando(r))}${e.esito ? ` · ` : ''}${e.esito ? esc(ETICHETTE_ESITO[e.esito] || e.esito) : ''}${r.durataS ? ` · ${Math.round(r.durataS / 6) / 10} min` : ''}</p>
${e.riepilogo ? `<p style="margin:8px 0 0">${esc(e.riepilogo)}</p>` : ''}${e.richiamare_quando ? `<p class="sub" style="margin:4px 0 0">Richiamare: ${esc(e.richiamare_quando)}</p>` : ''}${dettaglio}${emailChiamataHtml(r)}</article>`;
  }).join('');
  return pagina('Chiamate in uscita', `<div class="app med">
<div class="top"><span class="marchio"><img src="/favicon.svg" alt="" width="26" height="26">Agente di call</span><span style="display:flex;gap:8px">${BTN_TOUR()}<a class="btn sec pic" href="/">Vai al sito</a></span></div>
${navAdmin('uscita')}
<button type="button" class="tour-fab" data-tour aria-label="Visita guidata">${ico('help')}<span class="et">Visita guidata</span></button>
${tour('tour-uscita-admin', PASSI_USCITA(true), false)}
<div class="titolo"><div><h1>Chiamate in uscita</h1><p class="sub">Solo per l'amministratore. L'assistente chiama i numeri che inserisci e fa le domande che scrivi.</p></div></div>
${modo('uscita', '/admin')}
${twilio ? '' : '<div class="avviso" role="alert">Sul server delle chiamate (Railway) mancano TWILIO_ACCOUNT_SID e TWILIO_AUTH_TOKEN: le prove nel browser funzionano, le chiamate vere no.</div>'}
<section class="card" style="margin-bottom:16px"><h2>Calendario per gli appuntamenti</h2>
${calOk ? `<p class="sub" style="margin:0 0 12px"><span class="chip ok">${ico('check')}Google Calendar collegato</span></p>
<form method="post" action="/admin/uscita"><div class="due"><div><label for="sv">Tipo di appuntamento</label><input id="sv" name="servizio" maxlength="60" value="${esc(cal.servizi?.[0]?.nome || 'Appuntamento')}"></div><div><label for="du">Durata in minuti</label><input id="du" name="durata" inputmode="numeric" value="${esc(cal.servizi?.[0]?.durata || 30)}"></div></div>
<div class="due"><div><label for="gi">Giorni</label><select id="gi" name="giorni"><option value="lunven"${cal.giorniApp !== 'lunsab' && cal.giorniApp !== 'tutti' ? ' selected' : ''}>Lunedì-venerdì</option><option value="lunsab"${cal.giorniApp === 'lunsab' ? ' selected' : ''}>Lunedì-sabato</option><option value="tutti"${cal.giorniApp === 'tutti' ? ' selected' : ''}>Tutti i giorni</option></select></div><div><label for="fa">Orari</label><input id="fa" name="fasce" value="${esc(((cal.orari?.[1] || [['09:00', '13:00'], ['15:00', '18:00']]).map(([x, y]) => `${x}-${y}`)).join(', '))}"></div></div>
<label for="cl">Calendario</label><span class="aiuto">Lascia "primary" per il calendario principale dell'account collegato, oppure incolla l'ID di un altro suo calendario.</span><input id="cl" name="calendarioId" maxlength="200" value="${esc(cal.calendarioId || 'primary')}">
<div class="azioni" style="margin-top:16px"><button name="azione" value="scollega_calendario" class="ghost" formnovalidate>Scollega</button><button name="azione" value="salva_calendario">Salva</button></div></form>`
: `<p class="sub" style="margin:0 0 12px">Collega l'account Google dove vuoi che l'assistente scriva gli appuntamenti fissati durante le chiamate. È separato dalle attività.</p>${googleConfigurato() ? `<a class="btn" href="/admin/uscita?collega=1">${ico('link')}Collega Google Calendar</a>` : '<p class="sub">Google non è configurato sul server.</p>'}`}</section>
${link ? `<div class="card" style="margin-bottom:16px"><p style="margin:0 0 12px">La prova è pronta. Usa le cuffie: fai tu la parte della persona che riceve la chiamata.</p><a class="btn" href="${esc(link)}" target="_blank" rel="noopener">${ico('mic')}Apri la prova</a></div>` : ''}
<form method="post" action="/admin/uscita" class="card" id="fu" style="margin-bottom:24px" onsubmit="return confermaChiamata(this,event)"><input type="hidden" name="conferma" value=""><input type="hidden" name="nonce" value="${Math.random().toString(36).slice(2)}${Date.now().toString(36)}">
<h2>Chi chiama e cosa dice</h2>
${selettoreHtml({ attivita: attivitaAdmin, admin: true })}
<h2>Cosa deve fare</h2>
<label for="mi">Chiama a nome di</label><span class="aiuto">Come si presenta l'assistente quando chiama: "sono Giulia, l'assistente virtuale di …". Scrivi il nome della tua attività.</span><input id="mi" name="mittente" required maxlength="80" value="${esc(v.mittente)}" placeholder="Studio dott. Rossi">
<label for="is">Istruzioni per la chiamata</label><span class="aiuto">Scrivi come lo spiegheresti a un collaboratore: perché chiama, cosa deve ottenere (per esempio fissare un appuntamento), cosa chiedere, cosa fare se la persona non può parlare (proporre di richiamare) e cosa non deve dire. Esempio: "Chiama i clienti che hanno disdetto e proponi un nuovo appuntamento questa settimana."</span><textarea id="is" name="istruzioni" required rows="8" maxlength="20000" placeholder="Chiamo per ricordare l'appuntamento di domani e chiedere se confermano.&#10;Domande:&#10;1. Confermi l'appuntamento?&#10;2. Preferisci essere avvisato anche via SMS?">${esc(v.istruzioni)}</textarea>
<label for="dq">Domande da fare (facoltative)</label><span class="aiuto">Una per riga, al massimo 20, per esempio "Preferisce mattina o pomeriggio?". Sono le informazioni che l'assistente deve raccogliere e riportarti nell'esito della chiamata. Se lasci vuoto, sceglie da solo le domande più adatte.</span><textarea id="dq" name="domande" rows="4" maxlength="4000" placeholder="Lascia vuoto per farle scegliere all'assistente">${esc(v.domande)}</textarea>
<h2 style="margin-top:28px">Dopo la chiamata</h2><span class="aiuto">Se vuoi, a fine chiamata la persona riceve una email con il testo, i link e la firma che scrivi qui. L'indirizzo lo detta lei durante la chiamata.</span>
${campiDopoHtml(v, 'dpu4')}
<div class="due"><div><label for="as">Nome dell'assistente</label><input id="as" name="assistente" maxlength="30" value="${esc(v.assistente)}"></div>
<div><label for="ge">Genere</label><select id="ge" name="genere"><option value="f"${v.genere !== 'm' ? ' selected' : ''}>Donna</option><option value="m"${v.genere === 'm' ? ' selected' : ''}>Uomo</option></select></div></div>
<div class="due"><div><label for="vo">Voce</label><select id="vo" name="voce">${voci}</select></div>
<div><label for="qu">Modello vocale</label><select id="qu" name="qualita"><option value="standard"${v.qualita === 'standard' ? ' selected' : ''}>Economico: realtime 2.1 mini</option><option value="alta"${v.qualita !== 'standard' ? ' selected' : ''}>Più preciso: gpt-realtime (costa di più)</option></select></div></div>
<div class="due"><div><label for="vl">Volume della voce</label><select id="vl" name="volume"><option value="normale"${v.volume === 'normale' ? ' selected' : ''}>Normale</option><option value="alto"${v.volume === 'alto' ? ' selected' : ''}>Alto</option><option value="massimo"${v.volume === 'massimo' ? ' selected' : ''}>Massimo</option></select></div>
<div><label for="am">Rumore intorno</label><select id="am" name="ambiente"><option value="normale"${v.ambiente === 'normale' ? ' selected' : ''}>Ambiente tranquillo</option><option value="rumoroso"${v.ambiente === 'rumoroso' ? ' selected' : ''}>Rumoroso</option><option value="molto"${v.ambiente === 'molto' ? ' selected' : ''}>Molto rumoroso (non si interrompe)</option></select></div></div>
<label class="spunta" style="display:flex;gap:10px;align-items:flex-start;margin-top:14px${calOk ? '' : ';opacity:.6'}"><input type="checkbox" name="appuntamenti" value="1"${v.appuntamenti && calOk ? ' checked' : ''}${calOk ? '' : ' disabled'} style="width:auto;margin-top:4px"><span>L'assistente può fissare appuntamenti nel calendario${calOk ? '' : ' (collega prima Google Calendar qui sopra)'}</span></label>
<div class="due" style="margin-top:10px"><div><label for="gap">Giorni in cui proporre appuntamenti</label><select id="gap" name="giorniApp"><option value="lunven"${v.giorniApp !== 'lunsab' && v.giorniApp !== 'tutti' ? ' selected' : ''}>Lunedì-venerdì</option><option value="lunsab"${v.giorniApp === 'lunsab' ? ' selected' : ''}>Lunedì-sabato</option><option value="tutti"${v.giorniApp === 'tutti' ? ' selected' : ''}>Tutti i giorni</option></select></div><div><label for="dap">Durata (minuti)</label><input id="dap" name="durataApp" inputmode="numeric" value="${esc(v.durataApp || '30')}"></div></div>
<label for="fap">Orari da proporre</label><span class="aiuto">Gli orari liberi che l'assistente può offrire, per esempio 09:00-13:00, 15:00-20:00. Se lasci vuoto usa quelli del calendario.</span><input id="fap" name="fasce" value="${esc(v.fasce || '')}" placeholder="09:00-13:00, 15:00-18:00">
<label for="da">Numero da cui chiama</label><span class="aiuto">Il numero che vedrà chi riceve la chiamata, con prefisso. Se è americano (+1) la chiamata passa da Twilio, se è italiano (+39) da Zadarma.</span><input id="da" name="da" inputmode="tel" value="${esc(v.da)}" placeholder="+39 …"><datalist id="numeri"></datalist>
<label for="forn">Fornitore della chiamata</label><span class="aiuto">Automatico: il numero americano (+1) passa da Twilio, quello italiano (+39) da Zadarma. Scegli un fornitore solo se vuoi forzarlo per questa chiamata.</span><select id="forn" name="fornitore"><option value=""${!v.fornitore ? ' selected' : ''}>Automatico (dal numero)</option><option value="twilio"${v.fornitore === 'twilio' ? ' selected' : ''}>Twilio</option><option value="zadarma"${v.fornitore === 'zadarma' ? ' selected' : ''}>Zadarma</option></select>

<h2 style="margin-top:28px">Provalo prima</h2>
<div class="azioni" style="justify-content:flex-start;flex-wrap:wrap"><button name="azione" value="browser" class="sec" formnovalidate>${ico('mic')}Prova nel browser</button></div>
<label for="io">Oppure falla squillare sul tuo telefono</label><span class="aiuto">Con l'account Twilio di prova funziona solo con numeri già verificati in Twilio. Parte subito, a qualsiasi ora.</span>
<div class="cod"><input id="io" name="mio" inputmode="tel" value="${esc(v.mio)}" placeholder="+39 3…"><button name="azione" value="mio" class="sec">Chiamami</button></div>

<h2 style="margin-top:28px">Chi chiamare</h2>
<label for="co">Contatti</label><span class="aiuto">Uno per riga (o separati da virgola): nome e numero con prefisso internazionale (+39). Per esempio: Mario Rossi | +39 333 1234567 oppure paolo +39 328 1234567, magda +39 349 1234567. Il nome serve all'assistente per salutare. Al massimo 1000 per elenco. Chiama solo persone che hanno dato il consenso a essere contattate. Le chiamate partono una alla volta, a poco a poco: se sono tante ci mettono ore, e puoi mettere in pausa l'elenco quando vuoi.</span>${contattiFileHtml()}<textarea id="co" name="contatti" rows="6" placeholder="Mario Rossi | +39 333 1234567">${esc(v.contatti)}</textarea>
<label class="spunta" style="display:flex;gap:10px;align-items:flex-start;margin-top:14px"><input type="checkbox" name="consenso" value="1" style="width:auto;margin-top:4px"><span>Confermo che queste persone possono essere chiamate (consenso o rapporto con loro) e che non sono iscritte al Registro delle opposizioni.</span></label>
<div class="azioni" style="margin-top:18px"><button name="azione" value="avvia">${ico('phone')}Avvia le chiamate</button><button name="azione" value="salva_dati" class="sec">Salva i dati</button><button name="azione" value="reset_dati" class="ghost" onclick="return confirm('Azzerare tutti i dati salvati e svuotare il modulo?')">Azzera i dati</button></div>
<p class="sub" style="margin:10px 0 0">Con "Salva i dati" istruzioni, domande, voce e contatti restano nel modulo ogni volta che torni, finché non li cancelli tu o premi "Azzera i dati".</p>
</form>
<div id="live" aria-live="polite"></div>
${elenchiHtml(elenchi)}
<div style="display:flex;align-items:center;gap:12px;margin-bottom:8px"><h2 style="margin:0">Ultime chiamate</h2>${righe.some((r) => !['in_coda', 'in_corso'].includes(r.stato)) ? `<form method="post" action="/admin/uscita" style="margin:0 0 0 auto" onsubmit="return confirm('Eliminare tutte le chiamate dall\\'elenco?')"><button name="azione" value="pulisci" class="sec">${ico('trash')}Elimina tutte</button></form>` : ''}</div>
${storico || '<div class="card vuoto">Ancora nessuna chiamata.</div>'}
</div>${LIVE_JS('/admin/uscita')}${COPIA_JS}${CONFERMA_JS}${messaggioHtml(messaggio)}`);
}


const NOMI_OP = { controlla_disponibilita: 'Controllo disponibilità', prenota: 'Prenotazione', prepara_preventivo: 'Preventivo preparato', salva_esito: 'Esito salvato', salva_email_cliente: 'Email del cliente salvata', email_cliente: 'Email inviata al cliente', termina_chiamata: 'Chiamata chiusa' };
const NOMI_DIR = { entrata: 'In entrata', uscita: 'In uscita', prova: 'Prova nel browser' };
// Valore di un credito per noi: il pacchetto più piccolo (10 € per 100 crediti)
const EURO_CREDITO = PACCHETTI[0].euro / PACCHETTI[0].crediti;
const eur = (n) => `${Number(n || 0).toFixed(2).replace('.', ',')} €`;
const usd = (n) => `$${Number(n || 0).toFixed(n >= 1 ? 2 : 4)}`;
const durataTxt = (s) => `${Math.floor((s || 0) / 60)}:${String(Math.round((s || 0) % 60)).padStart(2, '0')}`;


// Tutto ciò che accade, in un posto solo: chiamate in corso e ultime conversazioni, in entrata e in uscita, di ogni attività
export function paginaDiretta(righe, { messaggio = '' } = {}) {
  const ET = { in_corso: 'In corso', finita: 'Finita', senza_risposta: 'Senza risposta', fallita: 'Fallita', annullata: 'Annullata', in_coda: 'In coda', prova_browser: 'Prova nel browser' };
  const q = (r) => Date.parse(r.chiamataIl || r.creataIl || '') || 0;
  const lista = righe.filter((r) => r.stato !== 'in_coda' && (r.trascrizione || r.esito || r.stato !== 'prova_browser')).sort((a, b) => q(b) - q(a)).slice(0, 60);
  const quando = (r) => (q(r) ? new Date(q(r)).toLocaleString('it-IT', { timeZone: 'Europe/Rome', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
  const elenco = lista.map((r) => {
    const entrata = r.riga === 'diretta';
    const chi = entrata ? `${r.nome || 'Chiamata'}${r.chi ? ` · da ${r.chi}` : ''}` : `${r.contatto || r.destinatario || 'Prova'}${r.mittente ? ` · per ${r.mittente}` : ''}`;
    const e = r.esito || {};
    const righeT = String(r.trascrizione || '').split('\n').filter(Boolean).map((l) => `<p style="margin:6px 0"><b>${/^Assistente:/.test(l) ? 'Assistente' : 'Persona'}:</b> ${esc(l.replace(/^(Assistente|Persona):\s*/, ''))}</p>`).join('');
    return `<article class="card" style="margin-bottom:10px"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="chip">${entrata ? 'In entrata' : 'In uscita'}</span><b>${esc(chi)}</b><span class="sub">${esc(quando(r))}${r.durataS ? `, ${(r.durataS / 60).toFixed(1)} min` : ''}</span><span class="stato" style="margin-left:auto">${esc(ET[r.stato] || r.stato || '')}</span>${r.stato === 'in_corso' ? '' : `<form method="post" action="/admin/diretta" style="margin:0" onsubmit="return confirm(\'Eliminare questa conversazione?\')"><input type="hidden" name="id" value="${esc(r.id)}"><button name="azione" value="elimina" class="ghost" aria-label="Elimina questa conversazione" title="Elimina">${ico('trash')}</button></form>`}</div>${e.riepilogo ? `<p style="margin:8px 0 0">${esc(e.riepilogo)}</p>` : ''}${righeT ? `<details style="margin-top:8px"${r.stato === 'in_corso' ? ' open' : ''}><summary style="cursor:pointer;font-weight:600">Trascrizione</summary>${righeT}</details>` : ''}${emailChiamataHtml(r, '/admin/diretta')}</article>`;
  }).join('');
  return pagina('In diretta', `<div class="app med">
<div class="top"><span class="marchio"><img src="/favicon.svg" alt="" width="26" height="26">Agente di call</span><span style="display:flex;gap:8px"><a class="btn sec pic" href="/">Vai al sito</a></span></div>
${navAdmin('diretta')}
<div class="titolo"><div><h1>In diretta</h1><p class="sub">Tutte le chiamate di tutte le attività, in entrata e in uscita. Quelle in corso si aggiornano da sole ogni 3 secondi; per ognuna puoi riagganciare. Le ultime 30 conversazioni in entrata restano qui.</p></div></div>
<div id="live" aria-live="polite"></div>
<div style="display:flex;align-items:center;gap:12px;margin:24px 0 8px"><h2 style="margin:0">Ultime conversazioni</h2>${lista.some((r) => r.stato !== 'in_corso') ? `<form method="post" action="/admin/diretta" style="margin:0 0 0 auto" onsubmit="return confirm(\'Eliminare tutte le conversazioni finite dall\\'elenco?\')"><button name="azione" value="pulisci" class="sec">${ico('trash')}Elimina tutte</button></form>` : ''}</div>
${elenco || '<div class="card vuoto">Ancora nessuna conversazione.</div>'}
</div>${LIVE_JS('/admin/uscita')}${COPIA_JS}${messaggioHtml(messaggio)}`);
}

// Quello che Zadarma ha addebitato davvero, dalle sue statistiche (aggiornate dal server voce)
function riquadroZadarma(z) {
  if (!z?.aggiornatoIl) return '<p class="sub" style="margin:0 0 20px">Spesa vera di Zadarma: non ancora scaricata. Nei totali qui sopra Zadarma è solo una stima.</p>';
  const soldi = (n, v) => `${Number(n || 0).toFixed(4).replace('.', ',')} ${esc(v === 'EUR' ? '€' : v)}`;
  const pagate = z.chiamate.filter((c) => c.secondi > 0 || c.costo > 0);
  const valute = [...new Set(pagate.map((c) => c.valuta))];
  const totale = valute.map((v) => soldi(pagate.filter((c) => c.valuta === v).reduce((t, c) => t + c.costo, 0), v)).join(' + ') || soldi(0, z.valuta);
  const secondi = pagate.reduce((t, c) => t + c.secondi, 0);
  const dal = z.chiamate.at(-1)?.quando.slice(0, 10).split('-').reverse().join('/');
  const righe = pagate.slice(0, 50).map((c) => `<tr><td>${esc(c.quando)}</td><td>${esc(c.a)}</td><td>${c.secondi}</td><td>${soldi(c.costo, c.valuta)}</td></tr>`).join('');
  return `<div class="card" style="padding:16px;margin-bottom:20px"><p class="sub" style="margin:0">Zadarma, spesa vera delle chiamate${dal ? ` dal ${esc(dal)}` : ''} (dalle statistiche Zadarma, IVA esclusa)</p><p style="margin:6px 0 0;font-size:1.5rem;font-weight:600">${totale}</p><p class="sub" style="margin:4px 0 0">${pagate.length} chiamate addebitate, ${secondi} secondi${z.saldo === null || z.saldo === undefined ? '' : `. Saldo: <b>${soldi(z.saldo, z.valuta)}</b>`}. Aggiornata il ${esc(new Date(z.aggiornatoIl).toLocaleString('it-IT', { timeZone: 'Europe/Rome' }))}. Nei totali in dollari qui sopra Zadarma resta una stima.</p>${righe ? `<details style="margin-top:8px"><summary style="cursor:pointer;font-weight:600">Chiamate addebitate</summary><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.95rem"><thead><tr style="text-align:left"><th>Data (ora Zadarma)</th><th>Numero</th><th>Secondi</th><th>Costo</th></tr></thead><tbody>${righe}</tbody></table></div></details>` : ''}</div>`;
}

export function paginaRegistro(righe, messaggio = '', zadarma = null) {
  righe = [...righe].sort((a, b) => new Date(b.quando) - new Date(a.quando)); // per data della chiamata, anche dopo un ricalcolo
  const somma = (lista) => ({ n: lista.length, min: lista.reduce((t, r) => t + (r.durataS || 0), 0) / 60, oa: lista.reduce((t, r) => t + (r.costoOpenAI || 0), 0), tw: lista.reduce((t, r) => t + (r.costoTwilio || 0), 0), za: lista.reduce((t, r) => t + (r.costoZadarma || 0), 0), cr: lista.reduce((t, r) => t + (r.crediti || 0), 0) });
  const adesso = Date.now();
  const oggi = somma(righe.filter((r) => new Date(r.quando).toDateString() === new Date(adesso).toDateString()));
  const mese = somma(righe.filter((r) => adesso - new Date(r.quando) < 30 * 86400000));
  const tutto = somma(righe);
  const blocco = (t, x) => `<div class="card" style="padding:16px"><p class="sub" style="margin:0">${t}</p><p style="margin:6px 0 0;font-size:1.5rem;font-weight:600">${usd(x.oa + x.tw + x.za)}</p><p class="sub" style="margin:4px 0 0">${x.n} chiamate, ${x.min.toFixed(1)} min<br>OpenAI ${usd(x.oa)}, Twilio ${usd(x.tw)}, Zadarma ${usd(x.za)}<br>Crediti spesi dagli utenti: <b>${x.cr}</b> = <b>${eur(x.cr * EURO_CREDITO)}</b></p></div>`;
  const perAtt = {};
  for (const r of righe) { const k = r.azienda || 'Senza nome'; (perAtt[k] ||= []).push(r); }
  const tabella = Object.entries(perAtt).map(([k, l]) => { const x = somma(l); return `<tr><td>${esc(k)}</td><td>${x.n}</td><td>${x.min.toFixed(1)}</td><td>${usd(x.oa)}</td><td>${usd(x.tw)}</td><td>${usd(x.za)}</td><td><b>${usd(x.oa + x.tw + x.za)}</b></td><td>${x.cr}</td><td><b>${eur(x.cr * EURO_CREDITO)}</b></td></tr>`; }).join('');
  const quando = (r) => new Date(r.quando).toLocaleString('it-IT', { timeZone: 'Europe/Rome', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const elenco = righe.map((r) => {
    const ops = (r.operazioni || []).map((o) => `<li>${o.ok ? ico('check') : ico('clock')} ${esc(NOMI_OP[o.nome] || o.nome)}${o.dettaglio ? `, ${esc(o.dettaglio)}` : ''}${o.errore ? ` (${esc(o.errore)})` : ''}</li>`).join('');
    const u = r.uso || {};
    return `<article class="card" style="margin-bottom:10px"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><b>${esc(r.azienda || '')}</b><span class="chip">${esc(NOMI_DIR[r.direzione] || r.direzione)}</span><span class="sub" style="margin:0 0 0 auto">${esc(quando(r))}</span><form method="post" action="/admin/registro" style="margin:0" onsubmit="return confirm('Eliminare questa riga dal registro?')"><input type="hidden" name="id" value="${esc(r.id)}"><button name="azione" value="elimina" class="ghost" aria-label="Elimina dal registro" title="Elimina">${ico('trash')}</button></form></div>
<p style="margin:8px 0 0">Durata ${durataTxt(r.durataS)}, modello ${esc(r.modello || '')}${r.telefono || r.numero ? `, numero ${esc(r.telefono || r.numero)}` : ''}</p>
<p style="margin:4px 0 0"><b>${usd(r.costo)}</b>${r.crediti ? ` <span class="chip">${r.crediti} crediti = ${eur(r.crediti * EURO_CREDITO)}</span>` : ''} <span class="sub">(OpenAI ${usd(r.costoOpenAI)}, Twilio ${usd(r.costoTwilio)}${r.fornitore === 'zadarma' ? `, Zadarma ${usd(r.costoZadarma)}` : ''})</span></p>
<details style="margin-top:8px"><summary style="cursor:pointer;font-weight:600">Operazioni e consumi</summary>${ops ? `<ul style="list-style:none;padding:0;margin:8px 0">${ops}</ul>` : '<p class="sub">Nessuna operazione.</p>'}<p class="sub" style="margin:4px 0 0">Token audio: ${(u.aIn || 0) + (u.aInC || 0)} in, ${u.aOut || 0} out. Token testo: ${(u.tIn || 0) + (u.tInC || 0)} in, ${u.tOut || 0} out.</p></details></article>`;
  }).join('');
  return pagina('Registro', `<div class="app med">
<div class="top"><span class="marchio"><img src="/favicon.svg" alt="" width="26" height="26">Agente di call</span><span style="display:flex;gap:8px">${BTN_TOUR()}<a class="btn sec pic" href="/">Vai al sito</a></span></div>
${navAdmin('registro')}
<button type="button" class="tour-fab" data-tour aria-label="Visita guidata">${ico('help')}<span class="et">Visita guidata</span></button>
${tour('tour-registro', PASSI_REGISTRO, false)}
<div class="titolo"><div><h1>Registro e costi</h1><p class="sub">Ogni chiamata con durata, operazioni e costo. I costi sono stime in dollari: OpenAI dai token realmente usati, Twilio dai minuti (listino Italia), Zadarma dai secondi (entrata gratis, uscita verso cellulare italiano circa $0,036 al minuto). La fattura vera è quella dei fornitori. I crediti spesi dagli utenti sono valutati 0,10 € l'uno (pacchetto da 10 € per 100 crediti): è l'incasso corrispondente, da confrontare con i costi in dollari.</p></div></div>
<div class="griglia" id="r-riepilogo" style="margin-bottom:20px">${blocco('Oggi', oggi)}${blocco('Ultimi 30 giorni', mese)}${blocco('Tutto il registro', tutto)}</div>
${canoneZadarmaEur() ? `<p class="sub" style="margin:-8px 0 20px">Canone fisso del numero italiano Zadarma: <b>${eur(canoneZadarmaEur())} al mese</b> (IVA esclusa), non compreso nei totali in dollari qui sopra.</p>` : ''}
${riquadroZadarma(zadarma)}
${`<h2>Scarica per analisi</h2><div id="r-csv" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:24px"><a class="btn pic" href="/admin/registro/tutto.csv">${ico('download')}Tutto in un file (CSV)</a><a class="btn sec pic" href="/admin/registro/chiamate.csv">${ico('download')}Chiamate (CSV)</a><a class="btn sec pic" href="/admin/registro/operazioni.csv">${ico('download')}Operazioni (CSV)</a><a class="btn sec pic" href="/admin/registro/riepilogo.csv">${ico('download')}Riepilogo per giorno (CSV)</a></div>${righe.some((r) => r.stimato) ? '<p class="sub">Le chiamate in uscita già fatte prima del registro sono state aggiunte con il costo OpenAI stimato dai minuti (colonna costo_stimato = si). Le chiamate in entrata e le prove nel browser precedenti non erano state salvate e non si possono recuperare.</p>' : ''}`}${tabella ? `<h2>Per attività</h2><div class="card" style="overflow-x:auto;margin-bottom:24px"><table style="width:100%;border-collapse:collapse;font-size:.95rem"><thead><tr style="text-align:left"><th>Attività</th><th>Chiamate</th><th>Minuti</th><th>OpenAI</th><th>Twilio</th><th>Zadarma</th><th>Totale</th><th>Crediti</th><th>Incasso</th></tr></thead><tbody>${tabella}</tbody></table></div>` : ''}
<div id="r-elenco" style="display:flex;align-items:center;gap:12px;margin-bottom:8px"><h2 style="margin:0">Chiamate</h2>${righe.length ? `<form method="post" action="/admin/registro" style="margin:0 0 0 auto" onsubmit="return confirm('Eliminare tutto il registro? I file CSV scaricati restano, i dati qui no.')"><button name="azione" value="pulisci" class="sec">${ico('trash')}Elimina tutto</button></form>` : ''}</div>${elenco || '<div class="card vuoto">Ancora nessuna chiamata registrata. Compaiono qui al termine di ogni chiamata, anche di prova.</div>'}
</div>${COPIA_JS}${messaggioHtml(messaggio)}`);
}


// Elenco dei preventivi: per attività (a) oppure tutti (amministratore, a = null)
export function paginaPreventivi(a, righe, { admin = false, messaggio = '' } = {}) {
  const base = a ? `/a/${esc(a.token)}/preventivi` : '/admin/preventivi';
  const quando = (d) => (d ? new Date(d).toLocaleString('it-IT', { timeZone: 'Europe/Rome', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
  const giorno = (d) => (d ? new Date(d).toLocaleDateString('it-IT', { timeZone: 'Europe/Rome', day: '2-digit', month: '2-digit', year: 'numeric' }) : '');
  const ordinate = [...righe].sort((x, y) => String(y.data).localeCompare(String(x.data)));
  const daInviare = ordinate.filter((r) => r.stato === 'da_inviare');
  const chip = (r) => { const st = statoEffettivo(r); return `<span class="chip ${['inviato', 'accettato'].includes(st) ? 'ok' : st === 'rifiutato' ? '' : 'wr'}">${esc(NOMI_STATO_PREV[st] || st)}</span>`; };
  const tot = (r) => [r.totali?.unaTantum?.totale ? `${euro(r.totali.unaTantum.totale)} una tantum` : '', ...(r.totali?.ricorrenti || []).map((x) => `${euro(x.totale)} ${PERIODI[x.periodo]}`)].filter(Boolean).join(' + ');
  const carte = ordinate.map((r) => {
    const c = r.cliente || {};
    const bottone = (azione, testo, extra = '', cls = 'sec') => `<form method="post" action="${base}" style="margin:0"><input type="hidden" name="id" value="${esc(r.id)}"><button class="${cls}" name="azione" value="${azione}"${extra}>${testo}</button></form>`;
    return `<article class="card" style="margin-bottom:10px"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><b>${esc(r.num)}</b>${chip(r)}<span class="sub" style="margin:0 0 0 auto">${esc(giorno(r.data))}, valido fino al ${esc(giorno(r.scade))}</span></div>
<p style="margin:8px 0 0"><b>${esc(c.nome)}</b>${c.azienda ? ` (${esc(c.azienda)})` : ''}<br><span class="sub">${esc(c.email)}${c.cellulare ? `, ${esc(c.cellulare)}` : ''}</span></p>
<p style="margin:6px 0 0">${esc((r.voci || []).map((x) => x.nome).join(' + '))}: <b>${esc(tot(r))}</b>${r.iva?.regime === 'esclusa' ? ' <span class="sub">(IVA esclusa)</span>' : ''}</p>
${admin && r.attivitaNome ? `<p class="sub" style="margin:4px 0 0">Attività: ${esc(r.attivitaNome)}</p>` : ''}${r.appuntamento ? `<p class="sub" style="margin:4px 0 0">Appuntamento: ${esc(r.appuntamento)}</p>` : ''}
${r.erroreInvio ? `<p class="avviso" role="status">Non inviato: ${esc(r.erroreInvio)}</p>` : r.inviatoIl ? `<p class="sub" style="margin:4px 0 0">Inviato il ${esc(quando(r.inviatoIl))}${r.pdfAllegato === false ? ' (senza PDF)' : ' con il PDF'}</p>` : ''}
<p class="sub" style="margin:4px 0 0">Chiamata ${r.canale === 'uscita' ? 'in uscita' : 'in entrata'}${r.chiamata?.numero ? ` con ${esc(r.chiamata.numero)}` : ''}${r.canale === 'uscita' ? ` · <a href="${admin ? '/admin/uscita' : `/a/${esc(a?.token || '')}/uscita`}">apri le chiamate in uscita</a>` : admin ? ' · <a href="/admin/registro">apri il registro</a>' : ''}</p>
${r.trascrizione ? `<details style="margin-top:8px"><summary style="cursor:pointer;font-weight:600">Trascrizione della chiamata</summary><pre style="white-space:pre-wrap;font:inherit;margin:8px 0 0">${esc(r.trascrizione)}</pre></details>` : ''}
<div class="azioni" style="margin-top:10px"><a class="btn sec" href="${base}/${esc(r.id)}">Apri e modifica</a>${bottone('reinvia', 'Reinvia', ` onclick="return confirm('Rimandare il preventivo a ${esc(c.email).replace(/'/g, '')}?')"`, r.stato === 'da_inviare' ? '' : 'sec')}${r.stato !== 'accettato' ? `<form method="post" action="${base}" style="margin:0"><input type="hidden" name="id" value="${esc(r.id)}"><input type="hidden" name="stato" value="accettato"><button class="sec" name="azione" value="stato">Segna accettato</button></form>` : ''}${r.stato !== 'rifiutato' ? `<form method="post" action="${base}" style="margin:0"><input type="hidden" name="id" value="${esc(r.id)}"><input type="hidden" name="stato" value="rifiutato"><button class="sec" name="azione" value="stato">Segna rifiutato</button></form>` : ''}</div></article>`;
  }).join('');
  return pagina('Preventivi', `<div class="app med">
<div class="top"><span class="marchio"><img src="/favicon.svg" alt="" width="26" height="26">Agente di call</span>${admin ? '<a class="btn sec pic" href="/admin">' + ico('back') + 'Tutte le attività</a>' : `<a class="btn sec pic" href="/a/${esc(a.token)}">${ico('back')}Torna alla scheda</a>`}</div>
${admin && !a ? navAdmin('preventivi') : ''}
<div class="titolo"><div><h1>Preventivi${a ? `: ${esc(a.nome)}` : ''}</h1><p class="sub">Quelli preparati dall'assistente durante le chiamate, con lo stato di invio. Un preventivo inviato risulta "Scaduto" dopo la data di validità.</p></div><div class="azioni" style="margin:0"><a class="btn pic" href="${base}.csv">${ico('download')}Scarica CSV</a></div></div>
${daInviare.length ? `<p class="avviso" role="status"><b>${daInviare.length} ${daInviare.length === 1 ? 'preventivo da inviare' : 'preventivi da inviare'}.</b> Puoi aprirlo e completarlo, oppure premere Reinvia per mandarlo lo stesso.</p>` : ''}
${carte || '<section class="card"><p class="sub" style="margin:0">Ancora nessun preventivo. Compaiono qui quando l\'assistente ne prepara uno in chiamata.</p></section>'}
</div>${messaggioHtml(messaggio)}`);
}

// Apertura e modifica di un singolo preventivo
export function paginaPreventivoModifica(r, base, { admin = false, messaggio = '' } = {}) {
  const c = r.cliente || {}, e = r.emittente || {};
  const data = (d) => new Date(d).toISOString().slice(0, 10);
  const sel = (v, k, t) => `<option value="${k}"${(r.iva?.regime || '') === k ? ' selected' : ''}>${t}</option>`;
  const campo = (id, et, val, extra = '') => `<label for="${id}">${et}</label><input id="${id}" name="${id}" value="${esc(val)}"${extra}>`;
  return pagina(r.num, `<div class="app med">
<div class="top"><span class="marchio"><img src="/favicon.svg" alt="" width="26" height="26">Agente di call</span><a class="btn sec pic" href="${base}">${ico('back')}Tutti i preventivi</a></div>
<div class="titolo"><div><h1>${esc(r.num)}</h1><p class="sub">${esc(NOMI_STATO_PREV[statoEffettivo(r)] || r.stato)}${r.inviatoIl ? `, inviato il ${esc(new Date(r.inviatoIl).toLocaleString('it-IT', { timeZone: 'Europe/Rome' }))}` : ''}. Puoi cambiare tutto: i totali li ricalcola il sistema quando salvi.</p></div></div>
${r.erroreInvio ? `<p class="avviso" role="status">Non inviato: ${esc(r.erroreInvio)}. Puoi inviarlo lo stesso con "Salva e invia".</p>` : ''}
<form method="post" action="${base}/${esc(r.id)}">
<section class="card"><header><h2>Cliente</h2></header>
<div class="due"><div>${campo('cNome', 'Nome e cognome', c.nome, ' maxlength="80"')}</div><div>${campo('cAzienda', 'Attività', c.azienda, ' maxlength="100"')}</div></div>
<div class="due"><div>${campo('cEmail', 'Email', c.email, ' type="email" maxlength="120"')}</div><div>${campo('cCell', 'Cellulare', c.cellulare, ' maxlength="30" inputmode="tel"')}</div></div></section>
<section class="card"><header><h2>Voci e prezzi</h2><p>Una voce per riga: Nome | Descrizione | Cosa include (separato da punto e virgola) | Una tantum in euro | Ricorrente in euro | annuale o mensile | Note.</p></header>
<textarea id="voci" name="voci" rows="8" maxlength="12000" aria-label="Voci del preventivo">${esc(catalogoInTesto(r.voci || []))}</textarea>
<div class="due"><div><label for="regime">Regime IVA</label><select id="regime" name="regime">${sel(0, '', 'Non specificata')}${sel(0, 'esclusa', 'Prezzi IVA esclusa')}${sel(0, 'inclusa', 'Prezzi IVA inclusa')}${sel(0, 'nessuna', 'Senza IVA')}</select></div><div>${campo('aliquota', 'Aliquota IVA (%)', r.iva?.aliquota ?? '', ' inputmode="decimal" maxlength="6"')}</div></div>
<div class="due"><div>${campo('scade', 'Valido fino al', data(r.scade), ' type="date"')}</div><div>${campo('appuntamento', 'Appuntamento concordato', r.appuntamento || '', ' maxlength="120"')}</div></div>
<label for="note">Note</label><textarea id="note" name="note" rows="2" maxlength="500">${esc(r.note || '')}</textarea></section>
<section class="card"><header><h2>Chi emette, pagamento e condizioni</h2></header>
<div class="due"><div>${campo('eNome', 'Chi emette il preventivo', e.emittente, ' maxlength="120"')}</div><div>${campo('eEmail', 'Email di risposta', e.emailRisposta, ' type="email" maxlength="120"')}</div></div>
${campo('eTel', 'Telefono', e.telefono, ' maxlength="40"')}
<label for="ePag">Modalità di pagamento</label><textarea id="ePag" name="ePag" rows="3" maxlength="1500">${esc(e.pagamento || '')}</textarea>
<label for="eCond">Condizioni</label><textarea id="eCond" name="eCond" rows="4" maxlength="3000">${esc(e.condizioni || '')}</textarea>
<label for="eFirma">Firma</label><textarea id="eFirma" name="eFirma" rows="3" maxlength="600">${esc(e.firma || '')}</textarea></section>
<div class="azioni"><button name="azione" value="salva">Salva</button><button class="sec" name="azione" value="salva_invia" onclick="return confirm('Salvare e inviare il preventivo a ' + document.getElementById('cEmail').value + '?')">Salva e invia</button></div>
</form></div>${messaggioHtml(messaggio)}`);
}

const NOMI_GIORNI = [['1', 'Lunedì'], ['2', 'Martedì'], ['3', 'Mercoledì'], ['4', 'Giovedì'], ['5', 'Venerdì'], ['6', 'Sabato'], ['0', 'Domenica']];
const fasceTesto = (f) => (f || []).map(([a, b]) => `${a}-${b}`).join(', ');



// Registrazione, accesso, recupero password. tipo: accedi | registrati | dimenticata | reimposta | avviso
export function paginaAccesso(tipo, { errore = '', ok = '', valori = {}, token = '', titolo = '', testo = '', emailAttiva = false } = {}) {
  const msg = `${errore ? `<div class="msg er" role="alert">${esc(errore)}.</div>` : ''}${ok ? `<div class="msg" role="status">${esc(ok)}</div>` : ''}`;
  const email = (v) => `<label for="em">Email</label><input id="em" type="email" name="email" autocomplete="email" inputmode="email" maxlength="120" required value="${esc(v || '')}">`;
  const pw = (nuova) => `<label for="pw">Password</label>${nuova ? '<span class="aiuto">Almeno 8 caratteri.</span>' : ''}<input id="pw" type="password" name="password" autocomplete="${nuova ? 'new-password' : 'current-password'}" minlength="${nuova ? 8 : 1}" maxlength="100" required>`;
  const conferma = '<label for="pw2">Ripeti la password</label><input id="pw2" type="password" name="password2" autocomplete="new-password" minlength="8" maxlength="100" required>';
  const forme = {
    accedi: { h: 'Accedi', s: 'Entra nella tua area per gestire il tuo assistente.', corpo: `<form method="post" action="/accedi">${msg}${email(valori.email)}${pw(false)}<div class="azioni"><button style="width:100%">Accedi</button></div></form><p class="sub" style="margin:16px 0 0"><a href="/password-dimenticata">Password dimenticata?</a> &nbsp; <a href="/registrati">Crea un account</a></p>` },
    registrati: { h: 'Crea il tuo account', s: 'Scegli la tua email e una password: ti servono per tornare nella tua area.', corpo: `<form method="post" action="/registrati">${msg}<label for="na">Nome della tua attività</label><input id="na" name="nome" maxlength="80" required value="${esc(valori.nome || '')}" placeholder="Studio dott. Rossi">${email(valori.email)}${pw(true)}${conferma}<label class="spunta" style="display:flex;gap:10px;align-items:flex-start;margin-top:14px"><input type="checkbox" name="consenso" value="1" required style="width:auto;margin-top:4px"><span>Ho letto e accetto i <a href="/termini">Termini</a> e la <a href="/privacy">Privacy</a>.</span></label><div class="azioni"><button style="width:100%">Crea account</button></div></form><p class="sub" style="margin:16px 0 0">Hai già un account? <a href="/accedi">Accedi</a></p>` },
    dimenticata: { h: 'Recupera la password', s: emailAttiva ? 'Scrivi la tua email: ti mandiamo un link per sceglierne una nuova.' : 'Il recupero automatico non è ancora attivo: chiedi a chi ti ha dato l\'accesso di mandarti il link per la nuova password.', corpo: `<form method="post" action="/password-dimenticata">${msg}${email(valori.email)}<div class="azioni"><button style="width:100%"${emailAttiva ? '' : ' disabled'}>Manda il link</button></div></form><p class="sub" style="margin:16px 0 0"><a href="/accedi">Torna all'accesso</a></p>` },
    reimposta: { h: 'Scegli una nuova password', s: 'Poi potrai accedere con la nuova password.', corpo: `<form method="post" action="/reimposta/${esc(token)}">${msg}${pw(true)}${conferma}<div class="azioni"><button style="width:100%">Salva la password</button></div></form>` },
    avviso: { h: titolo, s: testo, corpo: `${msg}<div class="azioni"><a class="btn" style="width:100%;text-align:center" href="/accedi">Vai all'accesso</a></div>` },
  };
  const f = forme[tipo] || forme.accedi;
  return pagina(f.h, `${WA_BTN(false)}<div class="accesso"><div class="card"><header><div class="marchio"><img src="/favicon.svg" alt="" width="26" height="26">Agente di call</div><h1 style="margin-top:12px">${esc(f.h)}</h1><p class="sub">${esc(f.s)}</p></header>${f.corpo}</div></div>${tipo === 'registrati' ? `<button type="button" class="tour-fab" data-tour aria-label="Visita guidata">${ico('help')}<span class="et">Visita guidata</span></button>${tour('tour-registrati', PASSI_REGISTRATI, false)}` : ''}`, tipo === 'registrati' ? { pubblica: true, percorso: '/registrati', descrizione: 'Crea il tuo account su Agente di call: compri i crediti, descrivi la tua attività e provi subito l\'assistente telefonico dal browser.' } : {});
}

// Percorso dell'utente: cosa fare, in ordine, con il prossimo passo evidenziato
function percorsoUtente(a, utente, prova) {
  if (!a.proprietario) return '';
  const st = statoNumero(a);
  const emailOk = !emailAttiva() || Boolean(utente?.verificata);
  const creditiOk = !aCrediti(a) || saldo(a) > 0 || (a.movimenti || []).length > 0;
  const info = String(a.info || '').trim().length > 20 || String(a.compito || '').trim().length > 20;
  const passi = [
    { ok: emailOk, t: 'Conferma l\'email', d: emailOk ? 'Fatto.' : 'Apri il link che ti abbiamo scritto.', href: '#account-sez', cta: 'Controlla la tua casella email' },
    { ok: creditiOk, t: 'Compra i crediti', d: creditiOk ? `Hai ${saldo(a)} crediti.` : 'Servono per provare e per le chiamate. Da 10 €.', href: '#crediti', cta: 'Scegli un pacchetto' },
    { ok: info, t: 'Descrivi la tua attività', d: info ? 'Informazioni inserite.' : 'Orari, prezzi, risposte ai clienti.', href: '#attivita', cta: 'Compila le informazioni' },
    { ok: st.ok, t: 'Attiva il numero', d: st.ok ? `Il tuo numero: ${a.numero}` : st.codice === 'da_attivare' ? 'Pagato: lo stiamo attivando.' : `Numero americano ${NUMERI.us.euro} € al mese o italiano ${NUMERI.it.euro} € al mese. Serve per ricevere le chiamate dei clienti.`, href: '#numero-sez', cta: st.codice === 'da_attivare' ? 'Attendi l\'attivazione' : 'Attiva il numero' },
    { ok: collegato(a), t: 'Collega il calendario', d: collegato(a) ? 'Collegato.' : 'Facoltativo: salva gli appuntamenti.', href: '#calendario', cta: 'Collega Google Calendar', facolt: true },
  ];
  const obbl = passi.filter((x) => !x.facolt), fatti = obbl.filter((x) => x.ok).length;
  const prossimo = obbl.find((x) => !x.ok);
  const lista = passi.map((x, i) => `<li class="${x.ok ? 'ok' : x === prossimo ? 'ora' : ''}"><a href="${x.href}"><span class="n">${x.ok ? ico('check') : i + 1}</span><strong>${esc(x.t)}</strong><small>${esc(x.d)}</small></a></li>`).join('');
  const azione = prossimo
    ? `<a class="btn" href="${prossimo.href}">${esc(prossimo.cta)}${ico('arrow')}</a>`
    : `<a class="btn" href="${esc(prova)}" target="_blank" rel="noopener">${ico('mic')}Prova l'assistente</a>`;
  return `<section class="card perc" id="sez-inizio"><div class="perc-t"><div><h2>${prossimo ? 'Il tuo percorso' : 'Tutto pronto'}</h2><p class="sub">${prossimo ? `${fatti} di ${obbl.length} passaggi fatti. Prossimo: ${esc(prossimo.t.toLowerCase())}.` : 'Puoi provare l\'assistente e dare il numero ai tuoi clienti.'}</p></div>${azione}</div>
<div class="barra" role="progressbar" aria-valuemin="0" aria-valuemax="${obbl.length}" aria-valuenow="${fatti}" aria-label="Passaggi completati"><i style="width:${Math.round((fatti / obbl.length) * 100)}%"></i></div><ol>${lista}</ol></section>`;
}

const PASSI_UTENTE = (admin) => [
  { t: 'Benvenuto nella tua area', d: 'Qui compri i crediti, descrivi la tua attività, provi l\'assistente e attivi il numero. Ti mostriamo dove si trova ogni cosa. Puoi riaprire questa guida quando vuoi.' },
  { s: '#schede', t: 'Quattro schede', d: 'Inizio, Numero e crediti, Il tuo assistente e Account. Ne vedi una alla volta, così non ti perdi.' },
  { s: '#sez-inizio', tab: 'inizio', t: 'Il tuo percorso', d: 'I passaggi in ordine. Quello evidenziato è il prossimo da fare, e il pulsante in alto ti ci porta.' },
  { s: '#crediti', tab: 'numero', t: 'I crediti', d: 'Ogni minuto di prova o di chiamata consuma crediti. Qui vedi il saldo, i minuti usati e i pacchetti da acquistare con carta.' },
  { s: '#numero-sez', tab: 'numero', t: 'Il numero di telefono', d: `Serve per ricevere le chiamate dei clienti e per chiamare tu. Costa ${NUMERI.us.euro} € al mese se americano, ${NUMERI.it.euro} € al mese se italiano. Puoi averne più di uno, ognuno col suo abbonamento: con Disdici resta attivo fino a fine periodo, con Cancella subito si ferma subito e senza rimborso. Se te lo ha assegnato l\'amministratore lo lasci con Rilascia.` },
  { s: '#attivita', tab: 'assistente', t: 'Nome, tipo e informazioni', d: 'Scegli il tipo di attività (studio medico, palestra, agenzia immobiliare, call center…): imposta servizi, orari e regole di partenza. Poi scrivi indirizzo, prezzi e risposte alle domande frequenti: l\'assistente risponde solo con quello che scrivi qui.' },
  { s: '#sez-assistente', tab: 'assistente', t: 'Nome e voce', d: 'Scegli come si chiama, la voce e il modello. Il modello economico costa meno al minuto, quello preciso capisce meglio i nomi.' },
  { s: '.salva', tab: 'assistente', t: 'Salva le modifiche', d: 'Dopo ogni cambiamento premi Salva: finché non lo fai, l\'assistente usa le impostazioni precedenti.' },
  { s: '#vai-prova', tab: 'inizio', t: 'Provalo subito', d: 'Con i crediti puoi parlare con il tuo assistente dal browser, come farebbe un cliente, anche prima di avere il numero.' },
  { s: '#vai-uscita', tab: 'inizio', t: 'Chiamate in uscita', d: 'Se vuoi, l\'assistente può anche chiamare i numeri che gli dai e fare le domande che scegli. Serve il numero attivo; con più numeri scegli da quale chiamare.' },
];

// Numeri virtuali in abbonamento: l'utente può comprarne quanti vuole (americani o italiani), ognuno col suo abbonamento da disdire o cancellare
function sezioneNumero(a, admin) {
  if (!a.proprietario) return '';
  const st = statoNumero(a), pagamenti = pagamentiAttivi(), subs = abbonamentiDi(a), numeri = numeriDi(a);
  const url = `/a/${esc(a.token)}${admin ? '/' : '/numero'}`;
  const dataFine = (ms) => new Date(ms).toLocaleDateString('it-IT', { timeZone: 'Europe/Rome', day: 'numeric', month: 'long', year: 'numeric' });
  const bott = (azione, sub, testo, classe, conferma, extra = '') => `<form method="post"${admin ? '' : ` action="${url}"`} style="display:inline-block;margin:8px 8px 0 0"><input type="hidden" name="sub" value="${esc(sub)}">${extra}<button name="azione" value="${azione}" class="${classe}"${conferma ? ` onclick="return confirm('${conferma}')"` : ''}>${testo}</button></form>`;
  const chipForn = (n) => `<span class="chip">Entrata e uscita via ${FORNITORI[fornitoreDi(n)]}</span>`;
  const righe = subs.map((s) => {
    const t = NUMERI[tipoAbbonamento(s)], on = abbonamentoAttivo(s);
    const stato = !on ? '<span class="chip">Terminato</span>' : s.disdetta ? `<span class="chip wr">Disdetto, attivo fino al ${dataFine(s.fine)}</span>` : `<span class="chip ok">Attivo, rinnovo il ${dataFine(s.fine)}</span>`;
    const num = s.numero ? `<b>${esc(s.numero)}</b> ${chipForn(s.numero)}` : on ? '<i>numero in attivazione</i>' : '';
    const pre = admin ? 'admin_' : '';
    const azioni = on ? (s.disdetta ? bott(pre + 'riattiva', s.id, 'Annulla la disdetta', 'sec') : bott(pre + 'disdici', s.id, 'Disdici', 'sec', 'Disdire questo numero? Resta attivo fino alla fine del periodo già pagato, poi non viene più rinnovato.')) + bott(pre + 'cancella', s.id, 'Cancella subito', 'sec', 'Cancellare subito? Abbonamento chiuso ora, numero spento e nessun rimborso.')
      : admin ? '' : bott('rimuovi', s.id, 'Rimuovi', 'sec');
    const assegna = admin && on ? `<form method="post" style="margin:8px 0 0"><input type="hidden" name="sub" value="${esc(s.id)}"><div class="cod"><input name="numero" inputmode="tel" value="${esc(s.numero || '')}" placeholder="+39…" aria-label="Numero di questo abbonamento"><button name="azione" value="admin_numero">${s.numero ? 'Cambia numero' : 'Collega numero'}</button></div></form>` : '';
    return `<div style="padding:12px 0;border-top:1px solid var(--linea,#e5e5e5)"><p style="margin:0">${esc(t.nome)} a ${t.euro} € al mese ${stato}</p>${num ? `<p style="margin:4px 0 0">${num}</p>` : ''}${azioni}${assegna}</div>`;
  }).join('');
  const liberi = numeri.filter((n) => !subs.some((s) => s.numero === n));
  const assegnati = liberi.length ? `<p style="margin:12px 0 0">${subs.length ? 'Altri numeri' : 'I tuoi numeri'}: ${liberi.map((n) => `<b>${esc(n)}</b> ${chipForn(n)}`).join(', ')}${subs.length ? '' : ' (assegnati dall\'amministratore)'}</p>${liberi.map((n) => `<form method="post"${admin ? '' : ` action="${url}"`} style="display:inline-block;margin:8px 8px 0 0"><input type="hidden" name="numero" value="${esc(n)}"><button name="azione" value="${admin ? 'admin_togli' : 'rilascia'}" class="sec" onclick="return confirm('${admin ? 'Togliere' : 'Rilasciare'} ${esc(n)}? Smette di rispondere alle chiamate.')">${admin ? 'Togli' : 'Rilascia'} ${esc(n)}</button></form>`).join('')}` : '';
  const acquisto = admin ? '' : pagamenti ? `<p class="sub" style="margin:16px 0 0">${numeri.length || subs.length ? 'Vuoi un altro numero? Porta alle chiamate dello stesso assistente.' : `Per ricevere le chiamate dei clienti ti serve un numero di telefono dedicato, senza crediti inclusi. Intanto puoi già provare l'assistente dal browser con i crediti.`}</p>` + ['us', 'it'].map((t) => `<form method="post" action="${url}" style="margin:8px 8px 0 0;display:inline-block"><input type="hidden" name="tipo" value="${t}"><button name="azione" value="acquista">${NUMERI[t].nome} a ${NUMERI[t].euro} € al mese</button></form>`).join('') : '<p class="sub" style="margin:12px 0 0">L\'acquisto online non è ancora attivo.</p>';
  const intro = st.codice === 'da_attivare' ? '<p style="margin:0">Pagamento ricevuto. Stiamo attivando il tuo numero: appena è pronto lo vedi qui e ti arriva un\'email. Intanto puoi provare l\'assistente dal browser.</p>' : st.codice === 'da_rilasciare' || st.codice === 'scaduto' ? '<p style="margin:0">L\'abbonamento è terminato: il numero non è più attivo.</p>' : '';
  return `<section class="card" id="numero-sez" style="margin-bottom:20px"><h2 style="margin:0 0 8px">Numeri virtuali ${st.ok ? '<span class="chip ok">Attivo</span>' : st.codice === 'da_attivare' ? '<span class="chip wr">In attivazione</span>' : ''}</h2>${intro}${righe}${assegnati}${acquisto}</section>`;
}

// Blocco "Account" nella scheda: email, stato e, per l'amministratore, il link per reimpostare la password
function sezioneAccount(utente, admin, linkReset) {
  if (!utente) return '';
  return `<section class="card" id="account-sez" style="margin-bottom:20px"><h2 style="margin:0 0 4px">Account</h2><p style="margin:0">${esc(utente.email)} ${utente.verificata ? '<span class="chip ok">Email confermata</span>' : '<span class="chip wr">Email non confermata</span>'}</p>
${admin ? `<form method="post" style="margin-top:12px"><input type="hidden" name="azione" value="resetlink"><button class="sec">Crea link per nuova password</button></form>${linkReset ? `<p class="sub" style="margin:12px 0 4px">Mandalo all'utente: vale 1 ora.</p><input readonly value="${esc(linkReset)}" onclick="this.select()">` : ''}` : '<p class="sub" style="margin:8px 0 0"><a href="/esci">Esci</a></p>'}</section>`;
}

const NOMI_SERVIZI = [['entrata', 'standard', 'Chiamata in entrata, modello economico'], ['entrata', 'alta', 'Chiamata in entrata, modello preciso'], ['uscita', 'standard', 'Chiamata in uscita, modello economico'], ['uscita', 'alta', 'Chiamata in uscita, modello preciso']];
const minTxt = (s) => `${Math.round((s || 0) / 6) / 10}`.replace('.', ',');

// Saldo, contatori, listino e pacchetti; per l'amministratore anche i comandi per aggiungere o togliere crediti
function sezioneCrediti(a, admin) {
  const cr = aCrediti(a), s = saldo(a), c = contatori(a);
  const listino = NOMI_SERVIZI.map(([d, q, n]) => `<tr><td>${esc(n)}</td><td><b>${TARIFFE[d][q]}</b></td><td>${cr ? Math.floor(s / TARIFFE[d][q]) : '-'}</td></tr>`).join('');
  const acquisto = pagamentiAttivi() && !admin;
  const pacchetti = PACCHETTI.map((p, i) => `<tr><td>${p.euro} €</td><td><b>${p.crediti}</b></td><td>${(p.euro / p.crediti).toFixed(3).replace('.', ',')} €</td>${acquisto ? `<td><button name="pacchetto" value="${i}" class="sec">Acquista</button></td>` : ''}</tr>`).join('');
  const mov = (a.movimenti || []).map((m) => `<li>${esc(new Date(m.quando).toLocaleString('it-IT', { timeZone: 'Europe/Rome', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }))}: <b>${m.crediti > 0 ? '+' : ''}${m.crediti}</b>${m.nota ? ` (${esc(m.nota)})` : ''}, saldo ${m.saldo}</li>`).join('');
  const comandi = admin ? `<form method="post" class="card" style="margin-top:12px;padding:16px"><input type="hidden" name="azione" value="crediti"><h3 style="margin:0 0 8px">Gestione crediti (solo amministratore)</h3>
<div class="due"><div><label for="cd">Crediti</label><input id="cd" name="crediti" inputmode="numeric" placeholder="100"></div><div><label for="cn">Nota</label><input id="cn" name="nota" maxlength="80" placeholder="Pacchetto da 10 €"></div></div>
<div class="azioni" style="margin-top:12px;flex-wrap:wrap"><button name="op" value="aggiungi">Aggiungi crediti</button><button name="op" value="togli" class="sec">Togli crediti</button>${cr ? '<button name="op" value="illimitato" class="ghost" onclick="return confirm(\'Rendere illimitata questa attività? Non verranno più scalati crediti.\')">Rendi illimitata</button>' : '<button name="op" value="crediti" class="sec">Passa ai crediti</button>'}</div>
${mov ? `<details style="margin-top:12px"><summary style="cursor:pointer;font-weight:600">Ultimi movimenti</summary><ul style="list-style:none;padding:0;margin:8px 0">${mov}</ul></details>` : ''}</form>` : '';
  return `<section class="card" id="crediti" style="margin-bottom:20px"><h2 style="margin:0 0 4px">Crediti</h2>
<p style="margin:0;font-size:2rem;font-weight:600">${cr ? s : 'Illimitati'}${cr ? ' <span class="sub" style="font-size:1rem;font-weight:400">crediti</span>' : ''}</p>
<p class="sub" style="margin:4px 0 12px">${minTxt(c.secondi)} minuti di chiamata usati, ${c.crediti} crediti consumati, ${c.chiamate} chiamate${cr && s === 0 ? '. Crediti finiti: le chiamate in entrata non vengono prese finché non ricarichi.' : ''}</p>
<details><summary style="cursor:pointer;font-weight:600">Quanto costano i servizi</summary>
<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;margin:8px 0"><thead><tr style="text-align:left"><th>Servizio</th><th>Crediti al minuto</th><th>Minuti con il tuo saldo</th></tr></thead><tbody>${listino}</tbody></table></div>
<p class="sub" style="margin:0">Si paga al secondo e si arrotonda al credito intero a fine chiamata. Prenotazioni, inviti email e trascrizioni sono inclusi. Le prove dal browser costano come una chiamata in entrata.</p></details>
<details style="margin-top:8px"${acquisto ? ' open' : ''}><summary style="cursor:pointer;font-weight:600">Pacchetti di crediti</summary>
${acquisto ? `<form method="post" action="/a/${esc(a.token)}/acquista">` : ''}<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;margin:8px 0"><thead><tr style="text-align:left"><th>Prezzo</th><th>Crediti</th><th>Per credito</th>${acquisto ? '<th></th>' : ''}</tr></thead><tbody>${pacchetti}</tbody></table></div>${acquisto ? '</form>' : ''}
<p class="sub" style="margin:0">${pagamentiAttivi() ? 'Pagamento sicuro con carta su Stripe. I crediti arrivano subito dopo il pagamento.' : 'L\'acquisto online non è ancora attivo: per ricaricare contatta chi ti ha dato questo link.'}</p></details>
${comandi}</section>`;
}

export function paginaUscitaUtente(a, righe, { messaggio = '', link = '', valori = {}, elenchi = [], attivitaUtente = [] } = {}) {
  const cr = aCrediti(a), s = saldo(a), calOk = collegato(a);
  const v = { istruzioni: '', domande: '', assistente: a.assistente || 'Giulia', genere: a.genere || 'f', voce: a.voce || 'marin', qualita: a.qualita === 'alta' ? 'alta' : 'standard', volume: a.volume || 'normale', ambiente: a.ambiente || 'normale', appuntamenti: '', contatti: '', mio: '', giorniApp: 'lunven', fasce: '', durataApp: '30', ...valori };
  const voci = VOCI.map(([k, n]) => `<option value="${k}"${k === v.voce ? ' selected' : ''}>${esc(n)}</option>`).join('');
  const quando = (r) => { const d = new Date(r.chiamataIl || r.creataIl || 0); return Number.isNaN(+d) || !+d ? '' : d.toLocaleString('it-IT', { timeZone: 'Europe/Rome', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); };
  const storico = righe.map((r) => {
    const e = r.esito || {};
    const risp = (e.risposte || []).map((x) => `<li><b>${esc(x.domanda)}</b><br>${esc(x.risposta)}</li>`).join('');
    const dett = (risp || r.trascrizione) ? `<details style="margin-top:8px"><summary style="cursor:pointer;font-weight:600">Risposte e trascrizione</summary>${risp ? `<ul style="padding-left:1.1em;margin:8px 0">${risp}</ul>` : ''}${r.trascrizione ? `<pre style="white-space:pre-wrap;font:inherit;margin:8px 0;color:var(--mu)">${esc(r.trascrizione)}</pre>` : ''}</details>` : '';
    return `<article class="card" style="margin-bottom:10px"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b>${esc(r.contatto || r.destinatario || 'Prova nel browser')}</b>${r.destinatario ? `<span class="sub" style="margin:0">${esc(r.destinatario)}</span>` : ''}<span class="chip ${CHIP_STATO[r.stato] || ''}" style="margin-left:auto">${esc(NOMI_STATO[r.stato] || r.stato)}</span>${['in_coda', 'in_corso'].includes(r.stato) ? '' : `<form method="post" style="margin:0"><input type="hidden" name="id" value="${esc(r.id)}"><button name="azione" value="elimina" class="ghost" aria-label="Elimina questa chiamata" title="Elimina">${ico('trash')}</button></form>`}</div>
<p class="sub" style="margin:6px 0 0">${esc(quando(r))}${e.esito ? `, ${esc(ETICHETTE_ESITO[e.esito] || e.esito)}` : ''}${r.durataS ? `, ${minTxt(r.durataS)} min` : ''}</p>
${e.riepilogo ? `<p style="margin:8px 0 0">${esc(e.riepilogo)}</p>` : ''}${e.richiamare_quando ? `<p class="sub" style="margin:4px 0 0">Richiamare: ${esc(e.richiamare_quando)}</p>` : ''}${dett}${emailChiamataHtml(r)}</article>`;
  }).join('');
  const costo = `Costa ${TARIFFE.uscita.standard} crediti al minuto con il modello economico e ${TARIFFE.uscita.alta} con il più preciso.${cr ? ` Hai ${s} crediti: bastano per ${Math.floor(s / TARIFFE.uscita.standard)} minuti di chiamata.` : ''}`;
  return pagina('Chiamate in uscita', `<div class="app med">
<div class="top"><span class="marchio"><img src="/favicon.svg" alt="" width="26" height="26">Agente di call</span><span style="display:flex;gap:8px">${BTN_TOUR()}<a class="btn sec pic" href="/a/${esc(a.token)}">${ico('back')}${esc(a.nome)}</a></span></div>
<button type="button" class="tour-fab" data-tour aria-label="Visita guidata">${ico('help')}<span class="et">Visita guidata</span></button>${WA_BTN(false)}
${tour('tour-uscita-utente', PASSI_USCITA(false), false)}
<div class="titolo"><div><h1>Chiamate in uscita</h1><p class="sub">L'assistente chiama i numeri che gli dai e fa le domande che vuoi, a nome di ${esc(a.nome)}. ${esc(costo)}</p></div></div>
${modo('uscita', `/a/${esc(a.token)}`)}
${link ? `<div class="card" style="margin-bottom:16px"><p style="margin:0 0 8px"><b>Prova pronta.</b> Apri il link e fai la parte della persona chiamata.</p><a class="btn" href="${esc(link)}" target="_blank" rel="noopener">${ico('mic')}Apri la prova</a></div>` : ''}
${cr && s < TARIFFE.uscita.standard ? '<div class="avviso" role="alert">Crediti insufficienti per far partire chiamate. Chiedi una ricarica.</div>' : ''}
${a.numero ? '' : a.proprietario ? `<div class="avviso" role="alert">Per chiamare serve il numero virtuale: le chiamate escono dal tuo numero. <a href="/a/${esc(a.token)}#numero-sez">Attivalo dalla tua scheda</a>. Intanto puoi scrivere qui le istruzioni.</div>` : '<div class="avviso" role="alert">Manca il numero di telefono dell\'attività: le chiamate escono dal tuo numero, quindi chi ti ha dato questo link deve prima collegarlo.</div>'}
<form method="post" class="card" id="fu" style="margin-bottom:24px" onsubmit="return confermaChiamata(this,event)"><input type="hidden" name="conferma" value=""><input type="hidden" name="nonce" value="${Math.random().toString(36).slice(2)}${Date.now().toString(36)}">
<h2>Chi chiama e cosa dice</h2>
${selettoreHtml({ attivita: attivitaUtente, correnteToken: a.token, tipoCorrente: a.tipo })}
<h2>Cosa deve fare</h2>
${numeriDi(a).length > 1 ? `<label for="daN">Da quale numero chiama</label><span class="aiuto">Chi riceve la chiamata vede questo numero. Il numero americano passa da Twilio, quello italiano da Zadarma.</span><select id="daN" name="da">${numeriDi(a).map((n) => `<option value="${esc(n)}"${(v.da || a.numero) === n ? ' selected' : ''}>${esc(n)} (${n.replace(/[^\d+]/g, '').startsWith('+39') ? 'italiano' : 'americano'})</option>`).join('')}</select>` : ''}
<label for="is">Istruzioni per la chiamata</label><span class="aiuto">Scrivi come lo spiegheresti a un collaboratore: perché chiama, cosa deve ottenere (per esempio fissare un appuntamento), cosa chiedere, cosa fare se la persona non può parlare (proporre di richiamare) e cosa non deve dire. Esempio: "Chiama i clienti che hanno disdetto e proponi un nuovo appuntamento questa settimana."</span><textarea id="is" name="istruzioni" required rows="7" maxlength="20000" placeholder="Chiamo per ricordare l'appuntamento di domani e chiedere se confermano.">${esc(v.istruzioni)}</textarea>
<label for="dq">Domande da fare (facoltative)</label><span class="aiuto">Una per riga, al massimo 20, per esempio "Preferisce mattina o pomeriggio?". Sono le informazioni che l'assistente deve raccogliere e riportarti nell'esito della chiamata. Se lasci vuoto, sceglie da solo le più adatte.</span><textarea id="dq" name="domande" rows="3" maxlength="4000">${esc(v.domande)}</textarea>
<h2 style="margin-top:28px">Dopo la chiamata</h2><span class="aiuto">Se vuoi, a fine chiamata la persona riceve una email con il testo, i link e la firma che scrivi qui. L'indirizzo lo detta lei durante la chiamata.</span>
${campiDopoHtml(v, 'dpu3')}
<div class="due"><div><label for="as">Nome dell'assistente</label><input id="as" name="assistente" maxlength="30" value="${esc(v.assistente)}"></div>
<div><label for="ge">Genere</label><select id="ge" name="genere"><option value="f"${v.genere !== 'm' ? ' selected' : ''}>Donna</option><option value="m"${v.genere === 'm' ? ' selected' : ''}>Uomo</option></select></div></div>
<div class="due"><div><label for="vo">Voce</label><select id="vo" name="voce">${voci}</select></div>
<div><label for="qu">Modello vocale</label><select id="qu" name="qualita"><option value="standard"${v.qualita === 'standard' ? ' selected' : ''}>Economico (${TARIFFE.uscita.standard} crediti al min)</option><option value="alta"${v.qualita === 'alta' ? ' selected' : ''}>Più preciso (${TARIFFE.uscita.alta} crediti al min)</option></select></div></div>
<div class="due"><div><label for="vl">Volume della voce</label><select id="vl" name="volume"><option value="normale"${v.volume === 'normale' ? ' selected' : ''}>Normale</option><option value="alto"${v.volume === 'alto' ? ' selected' : ''}>Alto</option><option value="massimo"${v.volume === 'massimo' ? ' selected' : ''}>Massimo</option></select></div>
<div><label for="am">Rumore intorno</label><select id="am" name="ambiente"><option value="normale"${v.ambiente === 'normale' ? ' selected' : ''}>Ambiente tranquillo</option><option value="rumoroso"${v.ambiente === 'rumoroso' ? ' selected' : ''}>Rumoroso</option><option value="molto"${v.ambiente === 'molto' ? ' selected' : ''}>Molto rumoroso</option></select></div></div>
<label class="spunta" style="display:flex;gap:10px;align-items:flex-start;margin-top:14px${calOk ? '' : ';opacity:.6'}"><input type="checkbox" name="appuntamenti" value="1"${v.appuntamenti && calOk ? ' checked' : ''}${calOk ? '' : ' disabled'} style="width:auto;margin-top:4px"><span>L'assistente può fissare appuntamenti nel tuo calendario${calOk ? '' : ' (collega prima Google Calendar nella scheda)'}</span></label>
<div class="due" style="margin-top:10px"><div><label for="gap">Giorni in cui proporre appuntamenti</label><select id="gap" name="giorniApp"><option value="lunven"${v.giorniApp !== 'lunsab' && v.giorniApp !== 'tutti' ? ' selected' : ''}>Lunedì-venerdì</option><option value="lunsab"${v.giorniApp === 'lunsab' ? ' selected' : ''}>Lunedì-sabato</option><option value="tutti"${v.giorniApp === 'tutti' ? ' selected' : ''}>Tutti i giorni</option></select></div><div><label for="dap">Durata (minuti)</label><input id="dap" name="durataApp" inputmode="numeric" value="${esc(v.durataApp || '30')}"></div></div>
<label for="fap">Orari da proporre</label><span class="aiuto">Gli orari liberi che l'assistente può offrire, per esempio 09:00-13:00, 15:00-20:00. Se lasci vuoto usa quelli del calendario.</span><input id="fap" name="fasce" value="${esc(v.fasce || '')}" placeholder="09:00-13:00, 15:00-18:00">
<p class="sub" style="margin:14px 0 0">Le chiamate escono dal numero dell'attività: <b>${esc(a.numero || 'non collegato')}</b>.</p>

<h2 style="margin-top:28px">Provalo prima</h2>
<div class="azioni" style="justify-content:flex-start;flex-wrap:wrap"><button name="azione" value="browser" class="sec" formnovalidate>${ico('mic')}Prova nel browser</button></div>
<label for="io">Oppure falla squillare sul tuo telefono</label><div class="cod"><input id="io" name="mio" inputmode="tel" value="${esc(v.mio)}" placeholder="+39 3…"><button name="azione" value="mio" class="sec">Chiamami</button></div>

<h2 style="margin-top:28px">Chi chiamare</h2>
<label for="co">Contatti</label><span class="aiuto">Uno per riga (o separati da virgola): nome e numero con prefisso internazionale (+39). Per esempio: Mario Rossi | +39 333 1234567 oppure paolo +39 328 1234567, magda +39 349 1234567. Il nome serve all'assistente per salutare. Al massimo 1000 per elenco. Chiama solo persone che hanno dato il consenso a essere contattate. Le chiamate partono una alla volta, a poco a poco: se sono tante ci mettono ore, e puoi mettere in pausa l'elenco quando vuoi.</span>${contattiFileHtml()}<textarea id="co" name="contatti" rows="6" placeholder="Mario Rossi | +39 333 1234567">${esc(v.contatti)}</textarea>
${a.tipo === 'vendita' ? `<label for="dup">Se un numero è già stato chiamato o è ripetuto</label><span class="aiuto">Prima di partire controllo i numeri già chiamati e i doppioni. Chi ha detto "non interessato" o "non richiamare" non lo richiamo mai. Per gli altri: "Chiedimi" si ferma e ti dice cosa ha trovato, "Salta" li toglie dall'elenco, "Richiama" li chiama comunque.</span><select id="dup" name="dup"><option value="chiedi"${v.dup === 'chiedi' || !v.dup ? ' selected' : ''}>Chiedimi cosa fare</option><option value="salta"${v.dup === 'salta' ? ' selected' : ''}>Salta i già chiamati</option><option value="includi"${v.dup === 'includi' ? ' selected' : ''}>Richiama anche i già chiamati</option></select>` : ''}<label class="spunta" style="display:flex;gap:10px;align-items:flex-start;margin-top:14px"><input type="checkbox" name="consenso" value="1" style="width:auto;margin-top:4px"><span>Confermo che queste persone possono essere chiamate (consenso o rapporto con loro) e che non sono iscritte al Registro delle opposizioni.</span></label>
<div class="azioni" style="margin-top:18px"><button name="azione" value="avvia">${ico('phone')}Avvia le chiamate</button><button name="azione" value="salva_dati" class="sec">Salva i dati</button><button name="azione" value="reset_dati" class="ghost" onclick="return confirm('Azzerare tutti i dati salvati e svuotare il modulo?')">Azzera i dati</button></div>
<p class="sub" style="margin:10px 0 0">Con "Salva i dati" istruzioni, domande, voce e contatti restano nel modulo ogni volta che torni, finché non li cancelli tu o premi "Azzera i dati".</p>
</form>
<div id="live" aria-live="polite"></div>
${elenchiHtml(elenchi)}
<div style="display:flex;align-items:center;gap:12px;margin-bottom:8px"><h2 style="margin:0">Ultime chiamate</h2>${righe.some((r) => !['in_coda', 'in_corso'].includes(r.stato)) ? `<form method="post" style="margin:0 0 0 auto" onsubmit="return confirm('Eliminare tutte le chiamate dall\\'elenco?')"><button name="azione" value="pulisci" class="sec">${ico('trash')}Elimina tutte</button></form>` : ''}</div>
${storico || '<div class="card vuoto">Ancora nessuna chiamata.</div>'}
</div>${LIVE_JS('/a/' + a.token + '/uscita')}${COPIA_JS}${CONFERMA_JS}${messaggioHtml(messaggio)}`);
}

export function paginaAzienda(a, { admin = false, messaggio = '', utente = null, linkReset = '' } = {}) {
  const cal = collegato(a);
  const lista = (t) => Object.entries(TIPI).map(([k, x]) => `<option value="${k}"${k === t ? ' selected' : ''}>${esc(x.etichetta)}</option>`).join('');
  const voci = VOCI.map(([k, n]) => `<option value="${k}"${k === a.voce ? ' selected' : ''}>${esc(n)}</option>`).join('');
  const giorni = NOMI_GIORNI.map(([k, n]) => `<div class="giorno" data-g="${k}" data-v="${esc(fasceTesto(a.orari?.[k]))}" data-n="${n}"><noscript><label>${n}<input name="g${k}" value="${esc(fasceTesto(a.orari?.[k]))}" placeholder="chiuso"></label></noscript></div>`).join('');
  const domande = (a.domande || []).map((d) => `${d.testo} | ${d.obbligatoria ? 'o' : 'f'}`).join('\n');
  const servizi = a.servizi.map((s) => `${s.nome} | ${s.durata} | ${s.prezzo || ''}`).join('\n');
  const prova = `${CONFIG.urlVoce}/test/${a.token}`;
  const passi = [
    { ok: Boolean(a.numero), t: 'Numero di telefono', d: a.numero ? `Le chiamate a ${a.numero} arrivano al tuo assistente.` : a.proprietario ? 'Attiva il numero virtuale qui sotto: senza non si può usare l\'assistente.' : 'Il numero non è ancora collegato. Lo configura chi ti ha dato questo link.' },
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

  return pagina(a.nome, `<div class="app largo">
<div class="top"><span class="marchio"><img src="/favicon.svg" alt="" width="26" height="26">Agente di call</span>${admin ? `<a class="btn sec pic" href="/admin">${ico('back')}Tutte le attività</a>` : ''}</div>
<div id="live" aria-live="polite"></div>
<div class="titolo"><div><h1>${esc(a.nome)}</h1><p class="sub">${esc(TIPI[a.tipo]?.etichetta || '')}</p></div><div class="azioni" style="margin:0">${BTN_TOUR()}<a class="btn sec" id="vai-uscita" href="/a/${esc(a.token)}/uscita">${ico('phone')}Chiamate in uscita</a></div></div>
${admin ? `<div class="card" role="status" style="border-color:var(--ac);margin-bottom:16px;display:flex;gap:12px;flex-wrap:wrap;align-items:center;justify-content:space-between"><span><b>Stai guardando come amministratore.</b> Qui vedi i comandi per i crediti: l'utente non li vede.</span><a class="btn sec" href="?admin=1&vista=utente">Vedi come utente</a></div>` : (a.proprietario && !utente?.email ? '' : '')}<nav class="schede" id="schede" role="tablist" aria-label="Aree della scheda">${[['inizio', 'Inizio', 'home'], ['numero', 'Numero e crediti', 'euro'], ['assistente', 'Il tuo assistente', 'mic'], ['account', 'Account', 'shield']].map(([k, t, ic]) => `<button type="button" role="tab" class="scheda" id="t-${k}" data-scheda="${k}" aria-controls="p-${k}" aria-selected="false" tabindex="-1">${ico(ic)}<span>${t}</span></button>`).join('')}</nav>
<div class="pannello" id="p-inizio" data-pannello="inizio" role="tabpanel" aria-labelledby="t-inizio">${percorsoUtente(a, utente, prova)}${a.proprietario ? '' : `<section class="card" id="sez-inizio"><header><h2>${fatti === passi.length ? 'Tutto pronto' : 'Per iniziare'}</h2><p>${fatti} di ${passi.length} passaggi completati</p><div class="barra"><i style="width:${Math.round((fatti / passi.length) * 100)}%"></i></div></header><ul class="passi">${lisPassi}</ul></section>`}
<section class="card"><header><h2>Prova una chiamata in entrata</h2><p>Parla con lui come farebbe un cliente che ti telefona, anche prima di avere il numero.</p></header>
${a.numero ? `<div class="sub">Numero dell'assistente</div><div class="numero">${esc(a.numero)}</div>` : ''}
<div class="azioni"><a class="btn" id="vai-prova" href="${esc(prova)}" target="_blank" rel="noopener">${ico('mic')}Parla dal browser</a></div>
<p class="sub" style="margin-top:12px">Usa le cuffie e consenti il microfono quando il browser lo chiede.</p></section></div>
<div class="pannello" id="p-numero" data-pannello="numero" role="tabpanel" aria-labelledby="t-numero" hidden><div class="duecol">${sezioneNumero(a, admin)}${sezioneCrediti(a, admin)}</div></div>
<div class="pannello" id="p-assistente" data-pannello="assistente" role="tabpanel" aria-labelledby="t-assistente" hidden>
<div class="shell">
<nav class="vai" id="vai" aria-label="Sezioni della scheda">${[['attivita', 'Attività', Boolean(String(a.tipo === 'personalizzato' ? a.compito : a.info || '').trim()), ''], ['sez-servizi', 'Servizi', a.servizi.length > 0, 'sez-pren'], ['sez-domande', 'Domande', (a.domande || []).length > 0, ''], ['sez-orari', 'Orari', Object.values(a.orari || {}).some((f) => f && f.length), 'sez-pren'], ['sez-assistente', 'Assistente', true, ''], ['calendario', 'Calendario', cal, '']].map(([id, t, ok, c]) => `<a${c ? ` class="${c}"` : ''} href="#${id}"><i class="pt${ok ? ' ok' : ''}"></i>${t}</a>`).join('')}</nav>
<div class="colmain">




${modo('entrata', admin ? '/admin/uscita' : `/a/${esc(a.token)}/uscita`)}
<form method="post" id="modulo">
<section class="card" id="attivita"><header><h2>L'attività</h2><p>Queste informazioni servono all'assistente per rispondere bene.</p></header>
<label for="nome">Nome dell'attività</label><span class="aiuto">Il nome che l'assistente dirà quando risponde: "Buongiorno, sono Giulia, l'assistente di <i>Studio dott. Rossi</i>". Scrivilo come lo pronunceresti a voce, senza sigle.</span><input id="nome" name="nome" value="${esc(a.nome)}" required placeholder="Studio dott. Rossi">
<label for="tipo">Tipo di attività</label><span class="aiuto">Scegli quello che somiglia di più alla tua: imposta lo stile della conversazione, i servizi e gli orari di partenza e le regole (per esempio le urgenze mediche). Cambiandolo, servizi e orari restano come li hai scritti finché non premi "Ripristina". "Personalizzato" serve se l'assistente deve solo spiegare, insegnare o presentare ciò che scrivi tu.</span><select id="tipo" name="tipo">${lista(a.tipo)}</select>
${admin ? `<label for="numero">Numero di telefono</label><input id="numero" name="numero" value="${esc(a.numero)}" placeholder="+39…" inputmode="tel"><label for="numeriExtra">Altri numeri (portano allo stesso assistente)</label><span class="aiuto">Uno per riga, con prefisso. Per toglierne uno cancella la riga e salva.</span><textarea id="numeriExtra" name="numeriExtra" rows="2" placeholder="+1…">${esc((a.numeriExtra || []).join('\n'))}</textarea><label for="fornitore">Fornitore del numero</label><select id="fornitore" name="fornitore"><option value=""${!a.fornitore ? ' selected' : ''}>Automatico (+39 Zadarma, altri Twilio)</option><option value="twilio"${a.fornitore === 'twilio' ? ' selected' : ''}>Twilio</option><option value="zadarma"${a.fornitore === 'zadarma' ? ' selected' : ''}>Zadarma</option></select><span class="aiuto">Numero Twilio: <a href="https://console.twilio.com/us1/develop/phone-numbers/manage/incoming" target="_blank" rel="noopener">apri i tuoi numeri</a> e imposta il webhook (guida nella lista attività). Numero Zadarma: inoltralo a OpenAI dalla scheda del numero. Poi scrivilo qui: puoi assegnarlo anche a chi non l'ha pagato.</span>` : ''}
<label for="info">Informazioni utili</label><span class="aiuto">Tutto ciò che un cliente potrebbe chiedere al telefono: indirizzo e come arrivare, parcheggio, prezzi, metodi di pagamento, cosa portare, regole di disdetta, domande frequenti. Scrivi frasi complete, una cosa per riga. L'assistente risponde solo con quello che scrivi qui: se manca un'informazione, dirà che non la conosce e proporrà di essere richiamati. Non inserire password o dati riservati.</span>
<div class="sug" id="sugInfo" style="margin:0 0 10px"><span class="aiuto">Tocca per aggiungere una voce:</span></div>
<textarea id="info" name="info" placeholder="Es. Siamo in via Roma 10, parcheggio gratuito dietro l'edificio. Accettiamo carte e contanti.">${esc(a.info)}</textarea></section>

<section class="card sez-compito" id="compito"><header><h2>Cosa deve fare l'assistente</h2><p>Scrivi con parole tue cosa deve dire, spiegare o insegnare a chi chiama. Più sei preciso, meglio risponde.</p></header>
<label for="comp">Il suo compito</label><span class="aiuto">Descrivi chi è l'assistente, a chi parla, cosa deve ottenere e cosa non deve mai fare. Per esempio: "Sei un insegnante di chitarra. Insegna i primi tre accordi, uno alla volta, e chiedi a chi chiama di ripeterli." Oppure: "Presenta il nostro corso e rispondi alle domande."</span>
<textarea id="comp" name="compito" style="min-height:220px" maxlength="20000" placeholder="Cosa deve dire o insegnare, in che modo, a chi si rivolge, cosa non deve fare…">${esc(a.compito || '')}</textarea>
<span class="aiuto">Per i contenuti lunghi (lezioni, schede, domande e risposte) usa anche "Informazioni utili" qui sopra: l'assistente usa solo quello che scrivi.</span>
<input type="hidden" name="prenotazioni" value="0"><label class="interr" style="margin-top:14px"><input type="checkbox" id="pren" name="prenotazioni" value="1"${a.prenotazioni === true ? ' checked' : ''}><span class="sw"></span>Può anche prendere appuntamenti</label>
<span class="aiuto">Se lo attivi compaiono servizi, orari e domande ai clienti.</span></section>


${(() => {
  const x = valoriVendita(a.vendita || {}); const mancano = configMancante(x);
  const sel = (n, v, o) => `<select id="${n}" name="${n}">${o.map(([k, t]) => `<option value="${k}"${String(v) === k ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  return `<section class="card sez-vendita" id="sez-vendita"><header><h2>Catalogo e preventivo</h2><p>Cosa vende l'assistente e cosa scrive nel preventivo che manda per email. L'assistente cita solo prezzi e contenuti che scrivi qui, e i totali li calcola il sistema.</p></header>
${mancano.length ? `<p class="avviso" role="status"><b>Prima di mandare preventivi imposta:</b> ${esc(mancano.join(', '))}. Finché manca qualcosa i preventivi restano "da inviare".</p>` : ''}
<p><a class="btn sec pic" id="vai-preventivi" href="/a/${esc(a.token)}/preventivi">${ico('book')}Vedi i preventivi</a></p>
<label for="vdCatalogo">Catalogo: una voce per riga</label><span class="aiuto">Formato: Nome | Descrizione breve | Cosa include (separato da punto e virgola) | Prezzo una tantum in euro | Prezzo ricorrente in euro | annuale o mensile | Note. Lascia vuoto un prezzo se non c'è. Ho messo due esempi che puoi cambiare o cancellare.</span>
<textarea id="vdCatalogo" name="vdCatalogo" rows="8" maxlength="12000" placeholder="Pack Base | Sito vetrina | Sito a pagina unica; Dominio .it | 490 | 199 | annuale | ">${esc(x.catalogoTesto)}</textarea>
<div class="due"><div><label for="vdEmittente">Chi emette il preventivo</label><span class="aiuto">Nome o ragione sociale che compare nel preventivo.</span><input id="vdEmittente" name="vdEmittente" maxlength="120" value="${esc(x.emittente)}"></div>
<div><label for="vdEmail">Email di risposta</label><span class="aiuto">Se il cliente risponde alla email, arriva qui.</span><input id="vdEmail" name="vdEmail" type="email" maxlength="120" value="${esc(x.emailRisposta)}"></div></div>
<div class="due"><div><label for="vdTel">Telefono</label><input id="vdTel" name="vdTel" maxlength="40" value="${esc(x.telefono)}" inputmode="tel"></div>
<div><label for="vdValidita">Validità del preventivo (giorni)</label><input id="vdValidita" name="vdValidita" type="number" min="1" max="365" value="${esc(x.validita)}"></div></div>
<label for="vdSito">Sito vetrina (link)</label><span class="aiuto">Se lo inserisci, l'assistente lo cita in chiamata (in entrata e in uscita) e lo manda nella email insieme al preventivo, anche nel PDF. Esempio: https://www.miosito.it</span><input id="vdSito" name="vdSito" type="url" maxlength="300" inputmode="url" placeholder="https://www.miosito.it" value="${esc(x.sito)}">
<div class="due"><div><label for="vdRegime">Regime IVA sui prezzi</label><span class="aiuto">Scegli tu come sono i prezzi del catalogo: non lo imposto io.</span>${sel('vdRegime', x.regimeIva, [['', 'Da scegliere'], ['esclusa', 'Prezzi IVA esclusa (si aggiunge l\'IVA)'], ['inclusa', 'Prezzi IVA inclusa'], ['nessuna', 'Senza IVA (nessuna aliquota)']])}</div>
<div><label for="vdAliquota">Aliquota IVA (%)</label><span class="aiuto">Serve solo se l'IVA si applica.</span><input id="vdAliquota" name="vdAliquota" inputmode="decimal" maxlength="6" value="${esc(x.aliquota)}"></div></div>
<label for="vdPagamento">Modalità di pagamento</label><span class="aiuto">Testo libero che compare nel preventivo. L'assistente non incassa niente al telefono.</span><textarea id="vdPagamento" name="vdPagamento" rows="3" maxlength="1500">${esc(x.pagamento)}</textarea>
<label for="vdCondizioni">Condizioni</label><span class="aiuto">Testo libero in fondo al preventivo (tempi, rinnovi, recesso…).</span><textarea id="vdCondizioni" name="vdCondizioni" rows="4" maxlength="3000">${esc(x.condizioni)}</textarea>
<div class="due"><div><label for="vdSconto">Sconto massimo (%)</label><span class="aiuto">Con 0 l'assistente non può offrire sconti.</span><input id="vdSconto" name="vdSconto" type="number" min="0" max="100" value="${esc(x.scontoMax)}"></div>
<div><label for="vdFirma">Firma</label><span class="aiuto">In fondo al preventivo.</span><textarea id="vdFirma" name="vdFirma" rows="3" maxlength="600">${esc(x.firma)}</textarea></div></div>
<label style="display:flex;gap:8px;align-items:flex-start;margin:14px 0 0"><input type="checkbox" name="vdTutti" value="1" ${x.tutti === false ? '' : 'checked'} style="margin-top:3px"><span>Nel preventivo mostra anche gli altri pacchetti del catalogo<br><span class="aiuto">Il pacchetto scelto resta in evidenza e gli altri compaiono sotto, ognuno a sé, senza essere sommati.</span></span></label>
<label for="vdStile">Stile di conversazione e tecniche di vendita</label><span class="aiuto">Come parla l'assistente quando vende, in chiamata in entrata e in uscita: empatia, umorismo, domande per capire il bisogno, come gestire i dubbi. Puoi cambiarlo come vuoi.</span><textarea id="vdStile" name="vdStile" rows="12" maxlength="6000">${esc(x.stile)}</textarea>
<input type="hidden" name="vdForm" value="1"></section>`;
})()}

<section class="card sez-pren" id="sez-servizi"><header><h2>Cosa offri</h2><p>Un servizio per riga: nome come lo direbbe il cliente (es. "Taglio donna"), durata in minuti (serve a calcolare gli orari liberi e a non sovrapporre gli appuntamenti) e prezzo in euro, solo il numero. Il prezzo è facoltativo: se lo lasci vuoto l'assistente non lo dice.</p></header>
<div id="servizi"></div><noscript><textarea name="servizi">${esc(servizi)}</textarea></noscript>
<button type="button" class="sec" id="aggServizio">${ico('plus')}Aggiungi servizio</button>
<details class="avanzate"><summary>Impostazioni avanzate</summary>
<div class="due" style="margin-top:8px"><div><label for="cap">Quanti appuntamenti insieme</label><span class="aiuto">Quanti clienti puoi servire nello stesso momento: poltrone, ambulatori, tavoli. Con 1 gli appuntamenti non si sovrappongono mai.</span><input id="cap" type="number" min="1" max="100" name="capacita" value="${a.capacita}"></div>
<div><label for="passo">Un orario ogni (minuti)</label><span class="aiuto">Ogni quanti minuti propone un nuovo orario: con 30 propone 9:00, 9:30, 10:00. Di solito è la durata del servizio più breve.</span><input id="passo" type="number" min="5" max="120" step="5" name="passo" value="${a.passo}"></div></div>
<label for="prea">Preavviso minimo (minuti)</label><span class="aiuto">Quanti minuti prima, al minimo, si può prenotare: 60 significa che alle 10:00 non propone un orario prima delle 11:00. Con 0 accetta anche all'ultimo momento.</span><input id="prea" type="number" min="0" name="preavvisoMin" value="${a.preavvisoMin}">
<label for="fuso">Fuso orario</label><span class="aiuto">Per l'Italia lascia Europe/Rome. Serve a scrivere gli appuntamenti all'ora giusta nel calendario.</span><input id="fuso" name="fuso" value="${esc(a.fuso)}">
<div class="azioni"><button class="sec" name="applicaModello" value="1" onclick="return confirm('Sostituire servizi e orari con quelli di partenza del tipo scelto?')">Ripristina servizi e orari standard</button></div></details></section>

<section class="card" id="sez-domande"><header><h2>Domande ai clienti</h2><p>Cosa deve chiedere l'assistente, per esempio "Ha allergie?" o "Che targa ha l'auto?". Con le prenotazioni le risposte finiscono nell'evento del calendario. Nella formazione le fa all'inizio ("Che livello ha?", "Cosa vuole imparare?") e le usa per adattare le spiegazioni. Fino a 20. Se non ne scrivi, non fa domande aggiuntive.</p></header>
<div id="domande"></div><noscript><textarea name="domande">${esc(domande)}</textarea></noscript>
<button type="button" class="sec" id="aggDomanda">${ico('plus')}Aggiungi domanda</button> <span class="aiuto" id="contaDomande" style="display:inline"></span>
<div class="sug" id="sugDomande"><span class="aiuto">Idee per questo tipo di attività, tocca per aggiungere:</span></div></section>

<section class="card" id="sez-dopo"><header><h2>Dopo la chiamata</h2><p>Se vuoi, a fine chiamata la persona riceve una email con il testo, i link e la firma che scrivi qui. L'assistente chiede l'indirizzo durante la chiamata e lo fa dettare con calma; il testo e i link li scrivi tu, lui non li cambia.</p></header>
${campiDopoHtml(valoriDopo(a.dopo), 'dps')}</section>

<section class="card sez-pren" id="sez-orari"><header><h2>Quando sei aperto</h2><p>L'assistente propone appuntamenti solo in queste fasce. Per un giorno di chiusura lascia vuoto o togli la spunta. Se hai la pausa pranzo, inserisci due fasce (per esempio 9:00-13:00 e 15:00-19:00).</p></header><div class="azioni" style="margin:0 0 4px"><button type="button" class="sec pic" id="copiaLun">Copia il lunedì su martedì-venerdì</button></div>${giorni}</section>

<section class="card" id="sez-assistente"><header><h2>L'assistente</h2><p>Come si presenta e come suona.</p></header>
<div class="due"><div><label for="ass">Nome</label><span class="aiuto">Come si presenta: scegli un nome breve e facile da capire al telefono.</span><input id="ass" name="assistente" value="${esc(a.assistente)}"></div>
<div><label for="gen">Genere</label><select id="gen" name="genere"><option value="f"${a.genere === 'f' ? ' selected' : ''}>Donna</option><option value="m"${a.genere === 'm' ? ' selected' : ''}>Uomo</option></select></div></div>
<label for="voce">Voce</label><select id="voce" name="voce">${voci}</select>
<label for="qual">Modello vocale</label><span class="aiuto">Il "2.1 mini" costa circa 3-4 volte meno al minuto. Il "gpt-realtime" capisce meglio nomi e parole difficili, ma ogni minuto di chiamata costa di più.</span><select id="qual" name="qualita"><option value="standard"${a.qualita !== 'alta' ? ' selected' : ''}>Economico: realtime 2.1 mini</option><option value="alta"${a.qualita === 'alta' ? ' selected' : ''}>Più preciso: gpt-realtime (costa di più)</option></select>
<label for="amb">Rumore intorno a chi chiama</label><span class="aiuto">Se l'assistente si ferma o risponde ai rumori (traffico, televisione, altre persone), scegli un livello più alto. L'assistente non riesce a isolare una sola voce, ma ignora i suoni più deboli. Con "Molto rumoroso" non si lascia più interrompere.</span><select id="amb" name="ambiente"><option value="normale"${(a.ambiente || 'normale') === 'normale' ? ' selected' : ''}>Ambiente tranquillo</option><option value="rumoroso"${a.ambiente === 'rumoroso' ? ' selected' : ''}>Rumoroso</option><option value="molto"${a.ambiente === 'molto' ? ' selected' : ''}>Molto rumoroso (non si interrompe)</option></select>
<label for="vol">Volume della voce</label><span class="aiuto">Se i clienti sentono poco, scegli Alto o Massimo. Un volume troppo alto può rendere la voce meno pulita.</span><select id="vol" name="volume"><option value="normale"${(a.volume || 'normale') === 'normale' ? ' selected' : ''}>Normale</option><option value="alto"${a.volume === 'alto' ? ' selected' : ''}>Alto</option><option value="massimo"${a.volume === 'massimo' ? ' selected' : ''}>Massimo</option></select>
<label for="sal">Frase di saluto</label><span class="aiuto">Facoltativa, la prima frase che sente chi chiama. Se la lasci vuota usa quella standard. Deve dire che è un assistente virtuale (obbligo nell'UE). Esempio: "Buongiorno, sono Giulia, l'assistente virtuale dello Studio Rossi. Come posso aiutarla?"</span><input id="sal" name="saluto" value="${esc(a.saluto)}" placeholder="Buongiorno, sono Giulia, l'assistente virtuale di… Come posso aiutarla?">
<div class="anteprima">Chi chiama sentirà<b id="anteprima"></b></div></section>

<div class="salva"><div><span id="stato">Nessuna modifica da salvare.</span><button>Salva modifiche</button></div></div>
</form>

<section class="card" id="calendario"><header><h2>Google Calendar</h2><p>Dove finiscono gli appuntamenti.</p></header><form method="post">${blocco}</form></section>
</div>
<aside class="anteprima-col" aria-label="Anteprima per i clienti"><div class="tel">
<div><div class="pv-t">Come risponde</div><div class="pv-b" id="pv-saluto"></div></div>
<div class="sez-pren"><div class="pv-t">Servizi</div><ul id="pv-servizi"></ul></div>
<div class="sez-pren"><div class="pv-t">Orari</div><ul id="pv-orari"></ul></div></div>
<p class="aiuto">Anteprima: si aggiorna mentre scrivi.</p></aside>
</div></div>
<div class="pannello" id="p-account" data-pannello="account" role="tabpanel" aria-labelledby="t-account" hidden>${sezioneAccount(utente, admin, linkReset)}</div></div>
<script>
(function(){
var T=[].slice.call(document.querySelectorAll('[data-scheda]')),P=[].slice.call(document.querySelectorAll('[data-pannello]'));
if(!T.length)return;
function mem(){try{return window.sessionStorage}catch(e){return null}}
function vai(k,nota){
  P.forEach(function(p){p.hidden=p.dataset.pannello!==k});
  T.forEach(function(b){var on=b.dataset.scheda===k;b.setAttribute('aria-selected',on?'true':'false');b.tabIndex=on?0:-1});
  var m=mem();if(m&&!nota)try{m.setItem('scheda',k)}catch(e){}
  window.dispatchEvent(new Event('resize'));
}
window.vaiScheda=vai;
T.forEach(function(b,i){
  b.addEventListener('click',function(){vai(b.dataset.scheda);window.scrollTo({top:0})});
  b.addEventListener('keydown',function(e){var n=e.key==='ArrowRight'?i+1:e.key==='ArrowLeft'?i-1:-1;if(n<0||n>=T.length)return;e.preventDefault();T[n].focus();vai(T[n].dataset.scheda)});
});
function daHash(){var h=decodeURIComponent(location.hash.slice(1));if(!h)return false;var e=document.getElementById(h);if(!e)return false;var p=e.closest('[data-pannello]');if(!p)return false;vai(p.dataset.pannello,true);if(e!==p)setTimeout(function(){e.scrollIntoView({behavior:'smooth',block:'start'})},40);return true}
window.addEventListener('hashchange',daHash);
if(!daHash()){var m=mem(),k=m&&m.getItem('scheda');vai(T.some(function(b){return b.dataset.scheda===k})?k:'inizio',true)}
})();
</script>
${LIVE_JS('/a/' + a.token + '/uscita')}${COPIA_JS}${messaggioHtml(messaggio, true)}
<button type="button" class="tour-fab su" data-tour aria-label="Visita guidata">${ico('help')}<span class="et">Visita guidata</span></button>${WA_BTN(true)}
${tour(admin ? 'tour-scheda-admin' : 'tour-utente', admin ? PASSI_SCHEDA_ADMIN : PASSI_UTENTE(admin), !admin && Boolean(a.proprietario))}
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
 cb.onchange=mostra;mostra();g.cb=cb;g.fasce=fasce;g.mostra=mostra;g.leggi=function(){h.value=cb.checked?[].map.call(fasce.children,function(e){return e.children[0].value+'-'+e.children[2].value}).join(', '):''}});
f.addEventListener('submit',function(){
 td.value=[].map.call(dom.children,function(r){var t=r.children[0].value.replace(/\\|/g,'/').trim();return t?t+' | '+r.children[1].value:''}).filter(Boolean).join('\\n');
 ts.value=[].map.call(box.children,function(r){var n=r.children[0].value.replace(/\\|/g,'/').trim(),d=r.children[1].value,pr=r.children[2].value.replace(/\\|/g,'/').trim();return n&&d?n+' | '+d+' | '+pr:''}).filter(Boolean).join('\\n');
 document.querySelectorAll('.giorno').forEach(function(g){g.leggi&&g.leggi()})});
// Tipo personalizzato: mostra il compito, nasconde le sezioni per gli appuntamenti
function tipoVista(){var pers=document.getElementById('tipo').value==='personalizzato',pren=document.getElementById('pren').checked;
 document.querySelectorAll('.sez-compito').forEach(function(e){e.style.display=pers?'':'none'});
 document.querySelectorAll('.sez-vendita').forEach(function(e){e.style.display=document.getElementById('tipo').value==='vendita'?'':'none'});
 document.querySelectorAll('.sez-pren').forEach(function(e){e.style.display=(!pers||pren)?'':'none'})}
document.getElementById('tipo').addEventListener('change',tipoVista);document.getElementById('pren').addEventListener('change',tipoVista);tipoVista();
// Copia gli orari del lunedì sugli altri giorni feriali
document.getElementById('copiaLun').onclick=function(){var gs=[].slice.call(document.querySelectorAll('.giorno'));var lun=gs.filter(function(g){return g.dataset.g==='1'})[0];
 var on=lun.cb.checked,v=[].map.call(lun.fasce.children,function(e){return [e.children[0].value,e.children[2].value]});
 gs.forEach(function(g){if(['2','3','4','5'].indexOf(g.dataset.g)<0)return;g.cb.checked=on;g.fasce.innerHTML='';v.forEach(function(x){fascia(g.fasce,x[0],x[1])});g.mostra()});
 f.dispatchEvent(new Event('change'))};
// Suggerimenti
var sd=document.getElementById('sugDomande');${JSON.stringify(TIPI[a.tipo]?.suggerimenti || [])}.forEach(function(t){var b=document.createElement('button');b.type='button';b.className='sec';b.textContent=t;b.onclick=function(){if(dom.children.length>=20)return;domanda(t,false);f.dispatchEvent(new Event('change'))};sd.appendChild(b)});
var si=document.getElementById('sugInfo');['Indirizzo','Come arrivare','Parcheggio','Pagamenti accettati','Disdette e ritardi','Domande frequenti'].forEach(function(t){var b=document.createElement('button');b.type='button';b.className='sec';b.textContent=t;b.onclick=function(){var x=document.getElementById('info');x.value=(x.value?x.value.replace(/\\s*$/,'')+'\\n':'')+t+': ';x.focus();x.setSelectionRange(x.value.length,x.value.length);f.dispatchEvent(new Event('input'))};si.appendChild(b)});
// Voce attiva nel menu delle sezioni
var voci=[].slice.call(document.querySelectorAll('#vai a'));
if('IntersectionObserver' in window){var ob=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){voci.forEach(function(v){v.classList.toggle('on',v.getAttribute('href')==='#'+e.target.id)})}})},{rootMargin:'-30% 0px -60% 0px'});
 voci.forEach(function(v){var t=document.querySelector(v.getAttribute('href'));if(t)ob.observe(t)})}
// Avviso se esci con modifiche non salvate, e feedback al salvataggio
var sporco=false,invio=false;
f.addEventListener('change',function(){sporco=true});f.addEventListener('input',function(){sporco=true});
f.addEventListener('submit',function(){invio=true;var b=f.querySelector('.salva button');if(b){b.textContent='Salvataggio…';setTimeout(function(){b.disabled=true},0)}});
window.addEventListener('beforeunload',function(e){if(sporco&&!invio){e.preventDefault();e.returnValue=''}});
// Anteprima saluto
function ant(){var s=document.getElementById('sal').value.trim(),n=document.getElementById('nome').value.trim(),a=document.getElementById('ass').value.trim();
 document.getElementById('anteprima').textContent=s||(n+', buongiorno! Sono '+a+', l\\'assistente virtuale. Come posso aiutarla?')}
['sal','nome','ass'].forEach(function(i){document.getElementById(i).addEventListener('input',ant)});ant();
f.addEventListener('input',function(){document.getElementById('stato').textContent='Hai modifiche da salvare.'});
f.addEventListener('change',function(){document.getElementById('stato').textContent='Hai modifiche da salvare.'});
// Anteprima laterale per i clienti
var pvS=document.getElementById('pv-saluto'),pvV=document.getElementById('pv-servizi'),pvO=document.getElementById('pv-orari');
function riga2(ul,a,b){var li=document.createElement('li'),x=document.createElement('span'),y=document.createElement('span');x.textContent=a;y.textContent=b;li.appendChild(x);li.appendChild(y);ul.appendChild(li)}
function pv(){
 var sal=document.getElementById('sal').value.trim(),n=document.getElementById('nome').value.trim(),as=document.getElementById('ass').value.trim();
 pvS.textContent=sal||(n+', buongiorno! Sono '+as+', l\\'assistente virtuale. Come posso aiutarla?');
 pvV.innerHTML='';[].forEach.call(box.children,function(r){var nm=r.children[0].value.trim();if(!nm)return;var d=r.children[1].value,p=r.children[2].value.trim();riga2(pvV,nm,(d?d+' min':'')+(p?' - '+p:''))});
 pvO.innerHTML='';document.querySelectorAll('.giorno').forEach(function(g){if(!g.cb)return;riga2(pvO,g.dataset.n,g.cb.checked?[].map.call(g.fasce.children,function(e){return e.children[0].value+'-'+e.children[2].value}).join(', '):'chiuso')})}
f.addEventListener('input',pv);f.addEventListener('change',pv);pv();
})();
</script>`);
}

// ── Pagine pubbliche (richieste anche da Google per la schermata di consenso) ──
const paginaPubblica = (titolo, corpo, percorso) => pagina(titolo, `<article class="testo">${corpo}</article>`, { pubblica: true, percorso, descrizione: `${titolo} di Agente di call, assistente telefonico con intelligenza artificiale per le attività.` });
const WA_NUMERO = '393282693777';
const WA_LINK = `https://wa.me/${WA_NUMERO}?text=${encodeURIComponent('Sto scrivendo da Agente di call, ho bisogno di assistenza: ')}`;
const WA_ICO = '<svg class="ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.9L2 22l5.25-1.38A9.9 9.9 0 1 0 12.04 2Zm0 18.1a8.2 8.2 0 0 1-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 1 1 7 3.86Zm4.5-6.14c-.25-.12-1.46-.72-1.69-.8-.23-.09-.39-.12-.56.12-.17.25-.64.8-.78.97-.14.17-.29.19-.54.06a6.7 6.7 0 0 1-3.3-2.88c-.25-.43.25-.4.72-1.33.08-.17.04-.31-.02-.43-.06-.12-.56-1.35-.76-1.85-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.23.25-.87.85-.87 2.07s.89 2.4 1.01 2.57c.12.17 1.75 2.67 4.24 3.75 1.58.68 2.2.74 2.99.62.48-.07 1.46-.6 1.67-1.17.2-.58.2-1.07.14-1.17-.06-.1-.23-.17-.48-.29Z"/></svg>';
const WA_BTN = (su) => `<a class="wa-fab${su ? ' su' : ''}" href="${WA_LINK}" target="_blank" rel="noopener" aria-label="Assistenza su WhatsApp">${WA_ICO}<span class="et">Assistenza WhatsApp</span></a>`;
const PIEDE = '<nav class="piede"><a href="/">Home</a><a href="'+WA_LINK+'" target="_blank" rel="noopener">Assistenza WhatsApp</a><a href="/privacy">Privacy</a><a href="/termini">Termini di servizio</a></nav>';

export const paginaHome = () => pagina('Agente di call: l\'assistente telefonico per la tua attività', `
<style>
.h-nav{display:flex;align-items:center;justify-content:space-between;height:64px;max-width:1120px;margin:0 auto;padding:0 16px}
.h-nav .marchio{font-size:1.1rem}.h-nav nav{display:flex;align-items:center;gap:8px}
.h-nav nav a:not(.btn){color:var(--ink);text-decoration:none;font-weight:600;padding:10px 12px;border-radius:var(--rc);transition:background-color .18s}
@media(hover:hover){.h-nav nav a:not(.btn):hover{background:#e6ecf6}}
@media(max-width:560px){.h-nav nav a.h-solo,.h-nav nav button.h-solo{display:none}.h-nav{padding:0 12px}.h-nav .marchio{font-size:1rem;gap:6px}.h-nav nav{gap:6px}.h-nav .btn{padding-left:12px;padding-right:12px}}
.h-w{max-width:1120px;margin:0 auto;padding:0 16px}
.h-hero{display:grid;grid-template-columns:1fr 1fr;gap:56px;align-items:center;min-height:calc(100dvh - 64px);padding:16px 16px 56px}
@media(max-width:920px){.h-hero{grid-template-columns:1fr;gap:32px;min-height:auto;padding:8px 16px 48px}}
.h-hero h1{font-size:clamp(2.2rem,5.2vw,3.5rem);line-height:1.08;letter-spacing:-.03em;font-weight:650;max-width:14ch}
.h-hero .sub{font-size:1.1rem;max-width:34em;margin-top:16px}
.h-hero .azioni{margin-top:28px}
.h-demo{background:var(--sf);border:1px solid var(--ln);border-radius:var(--r);overflow:hidden}
.h-dir{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:12px 12px 0;background:#f6f8fc}.h-dir button{min-height:44px;border-radius:12px;border:1px solid var(--ln);background:var(--sf);color:var(--mu);font-weight:700;display:inline-flex;align-items:center;justify-content:center;gap:8px}.h-dir button[aria-selected=true]{background:var(--ink);border-color:var(--ink);color:#fff}@media(hover:hover){.h-dir button[aria-selected=false]:hover{background:#e6ecf6;color:var(--ink)}}
.h-tabs{display:flex;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:thin;gap:6px;padding:12px;background:#f6f8fc}.h-tab{flex:0 0 auto;white-space:nowrap}
.h-att{display:flex;flex-wrap:wrap;gap:10px;margin:22px 0 0;padding:0;list-style:none}.h-att li{padding:10px 16px;border:1px solid var(--ln);border-radius:999px;background:var(--sf);font-weight:600;font-size:.95rem}
.h-tab{min-height:40px;padding:0 14px;border:1px solid transparent;border-radius:999px;background:transparent;color:var(--mu);font-weight:600;font-size:.92rem}
@media(hover:hover){.h-tab:hover{background:#e6ecf6;color:var(--ink);border-color:transparent}}
.h-tab[aria-selected=true]{background:var(--ac);color:#fff;border-color:var(--ac)}
.h-tag{display:flex;align-items:center;gap:8px;padding:12px 16px 0;color:var(--mu);font-size:.88rem}
.h-tag .ico{width:16px;height:16px}
.h-chat{height:340px;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:10px;scroll-behavior:smooth}
@media(max-width:560px){.h-chat{height:320px}}
.b{max-width:86%;padding:10px 14px;border-radius:16px;line-height:1.45;animation:entra .28s cubic-bezier(.22,1,.36,1)}
.b.a{align-self:flex-start;background:var(--acs);color:#172e6e;border-bottom-left-radius:4px}
.b.c{align-self:flex-end;background:#e9eef7;border-bottom-right-radius:4px}
.b small{display:block;font-size:.76rem;font-weight:600;opacity:.75;margin-bottom:2px;letter-spacing:.04em;text-transform:uppercase}
.pun{align-self:flex-start;display:flex;gap:4px;padding:12px 14px;background:var(--acs);border-radius:16px;border-bottom-left-radius:4px}
.pun i{width:7px;height:7px;border-radius:50%;background:var(--ac);animation:pul 1s infinite ease-in-out}
.pun i:nth-child(2){animation-delay:.15s}.pun i:nth-child(3){animation-delay:.3s}
@keyframes pul{0%,80%,100%{opacity:.25}40%{opacity:1}}
@keyframes entra{from{opacity:0;transform:translateY(8px) scale(.98)}to{opacity:1;transform:none}}
.h-fine{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;min-height:76px;border-top:1px solid var(--ln)}

.h-sl{position:relative}
.h-sl-top{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:20px}
.h-sl-ctl{display:flex;gap:8px;align-items:center}
.h-sl-ctl button{width:44px;height:44px;padding:0;display:inline-flex;align-items:center;justify-content:center}
.h-sl-ctl svg{width:20px;height:20px}
.h-sl-pista{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scroll-behavior:smooth;gap:16px;scrollbar-width:none;-webkit-overflow-scrolling:touch;border-radius:var(--r)}
.h-sl-pista::-webkit-scrollbar{display:none}
.h-sl-s{flex:0 0 100%;scroll-snap-align:start;display:grid;grid-template-columns:1fr 1fr;gap:28px;align-items:center;background:var(--sf);border:1px solid var(--ln);border-radius:var(--r);padding:32px;min-height:300px}
.h-sl-s h3{font-size:1.5rem;line-height:1.2;margin:0 0 10px;letter-spacing:-.01em;text-wrap:balance}
.h-sl-s p{margin:0;color:var(--mu);max-width:44ch}
.h-sl-k{display:inline-block;margin-bottom:12px;padding:4px 12px;border-radius:999px;background:var(--acs);color:var(--ach);font-weight:700;font-size:.82rem}
.h-sl-n{display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:50%;background:var(--acs);color:var(--ach);font-weight:700;margin-bottom:14px}
.h-sl-v{display:grid;gap:10px}
.h-sl-v .b{max-width:92%;padding:10px 14px;border-radius:14px;background:var(--acs);color:var(--ach);font-size:.95rem}
.h-sl-v .b.c{justify-self:end;background:#eef2f9;color:var(--ink)}
.h-sl-v .ev{display:flex;gap:12px;align-items:center;padding:14px;border:1px solid var(--ln);border-left:4px solid var(--ac);border-radius:var(--rc);background:#fff}
.h-sl-v .ev b{display:block}.h-sl-v .ev span{color:var(--mu);font-size:.92rem}
.h-sl-v .ev svg{width:22px;height:22px;color:var(--ac);flex:none}
.h-sl-v .pr{display:flex;justify-content:space-between;gap:12px;padding:12px 14px;border-radius:var(--rc);background:#f6f8fc;border:1px solid var(--ln)}
.h-sl-v .pr b{font-variant-numeric:tabular-nums}
.h-sl-pt{display:flex;gap:8px;justify-content:center;margin-top:16px}
.h-sl-pt button{width:28px;height:28px;padding:0;background:none;border:0;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;border-radius:50%}
.h-sl-pt button i{display:block;width:10px;height:10px;border-radius:99px;background:#b3bfd6;transition:width .25s,background-color .25s}
.h-sl-pt button[aria-selected=true] i{width:28px;background:var(--ac)}
.h-sl-pt button:focus-visible{outline:2px solid var(--ac);outline-offset:1px}
.h-bar{height:3px;background:#e1e8f5;border-radius:99px;margin-top:16px;overflow:hidden}.h-bar i{display:block;height:100%;width:0;background:var(--ac)}
.h-sl.gira .h-bar i{animation:hbar var(--t,5s) linear forwards}
@keyframes hbar{from{width:0}to{width:100%}}
@media(max-width:760px){.h-sl-s{grid-template-columns:1fr;padding:22px;min-height:0;gap:18px}}
.js .rev{opacity:0;transform:translateY(12px);transition:opacity .5s ease,transform .5s cubic-bezier(.22,1,.36,1)}
.js .rev.vis{opacity:1;transform:none}
@media(prefers-reduced-motion:reduce){.js .rev{opacity:1;transform:none;transition:none}.h-sl-pista{scroll-behavior:auto}.h-sl.gira .h-bar i{animation:none}}
.h-ev{display:flex;align-items:center;gap:10px;opacity:0;transform:translateY(6px);transition:opacity .3s,transform .3s}
.h-ev.on{opacity:1;transform:none}
.h-ev .ico{width:22px;height:22px;color:var(--ac);flex:none}
.h-ev b{display:block;line-height:1.25}.h-ev span{color:var(--mu);font-size:.9rem}
.h-sec{padding:72px 0}
.h-sec h2{font-size:clamp(1.6rem,3.2vw,2.2rem);line-height:1.15;letter-spacing:-.025em;font-weight:650;max-width:16ch}
.h-split{display:grid;grid-template-columns:5fr 7fr;gap:56px;align-items:start}
@media(max-width:820px){.h-split{grid-template-columns:1fr;gap:28px}.h-sec{padding:48px 0}}
.h-split>div:first-child p{color:var(--mu);margin:14px 0 0;max-width:30em}
.h-list{display:grid;gap:28px}
.h-r{display:grid;grid-template-columns:44px 1fr;gap:16px;align-items:start}
.h-r .ic{width:44px;height:44px;border-radius:var(--rc);background:var(--acs);color:var(--ach);display:grid;place-items:center}
.h-r h3{margin:0;font-size:1.05rem;font-weight:650;line-height:1.3}.h-r p{margin:4px 0 0;color:var(--mu)}
.h-passi{display:grid;grid-template-columns:repeat(4,1fr);gap:24px;margin-top:32px;counter-reset:p}
@media(max-width:820px){.h-passi{grid-template-columns:1fr 1fr}}
@media(max-width:480px){.h-passi{grid-template-columns:1fr}}
.h-passi div{padding-top:16px;border-top:3px solid var(--ac)}
.h-passi b{display:block;margin-bottom:4px}.h-passi span{color:var(--mu);font-size:.95rem}
.h-cta{background:var(--ac);color:#fff;border-radius:var(--r);padding:40px 28px;display:flex;align-items:center;justify-content:space-between;gap:24px;flex-wrap:wrap}
.h-cta h2{color:#fff;max-width:22ch;font-size:clamp(1.4rem,3vw,1.9rem)}
.h-cta .btn{background:#fff;color:var(--ach);border-color:#fff}
@media(hover:hover){.h-cta .btn:hover{background:#e8effd;border-color:#e8effd}}
.h-g{color:var(--mu);max-width:46em;margin:0 0 0;font-size:.95rem}
.h-prezzi{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:16px;margin-top:28px}
.h-p{margin:0}.h-p-i{width:44px;height:44px;border-radius:var(--rc);background:var(--acs);color:var(--ach);display:grid;place-items:center;margin-bottom:14px}
.h-p h3{margin:0;font-size:1.1rem;font-weight:650}.h-p-v{margin:8px 0 0;font-size:1.1rem}.h-p-v b{font-size:1.9rem;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.h-pk{list-style:none;margin:14px 0 0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:6px 16px;font-size:.93rem}
.h-pk li{display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-top:1px solid var(--ln)}.h-pk li span{color:var(--mu)}
.h-foot{border-top:1px solid var(--ln);padding:28px 0 40px;margin-top:56px}
.h-foot .piede{margin:0 auto;max-width:1120px;padding:0 16px}
.h-faq{max-width:760px;display:grid;gap:8px}.h-faq details{background:var(--sf);border:1px solid var(--ln);border-radius:var(--rc);padding:0 16px}.h-faq summary{cursor:pointer;font-weight:600;padding:14px 0;list-style:none;display:flex;justify-content:space-between;gap:12px}.h-faq summary::after{content:'+';color:var(--ac);font-weight:700}.h-faq details[open] summary::after{content:'−'}.h-faq summary::-webkit-details-marker{display:none}.h-faq p{margin:0 0 14px;color:var(--mu)}
</style>
<header class="h-nav"><span class="marchio"><img src="/favicon.svg" alt="" width="26" height="26">Agente di call</span><nav><a class="h-solo" href="#come">Come funziona</a><a class="h-solo" href="#prezzi">Prezzi</a><a class="h-solo" href="#domande">Domande</a><button type="button" class="ghost pic h-solo" data-tour>${ico('help')}Visita guidata</button><a class="btn sec pic" id="h-acc" href="/accedi">Accedi</a><a class="btn pic" id="h-reg" href="/registrati">Registrati</a></nav></header>
<main>
<section class="h-w h-hero" id="inizio">
<div><h1>Chi chiama trova sempre risposta.</h1>
<p class="sub">Un assistente vocale risponde al telefono della tua attività e può anche chiamare i tuoi clienti: prende appuntamenti nel tuo Google Calendar, risponde alle domande, conferma e ricorda gli appuntamenti.</p>
<div class="azioni"><a class="btn" href="/registrati">Registrati</a><a class="btn sec" href="#demo">Guarda una chiamata</a></div></div>
<div class="h-demo" id="demo" aria-label="Esempio di conversazione">
<div class="h-dir" role="tablist" aria-label="Tipo di chiamata"><button type="button" role="tab" id="d-in" aria-selected="true">${ico('phone')}Chiamate in entrata</button><button type="button" role="tab" id="d-out" aria-selected="false">${ico('arrow')}Chiamate in uscita</button></div>
<div class="h-tabs" id="h-tabs" role="tablist" aria-label="Tipo di attività"></div>
<div class="h-tag">${ico('mic')}<span>Conversazione di esempio con <b id="h-nome"></b></span></div>
<div class="h-chat" id="h-chat" aria-live="polite"></div>
<div class="h-fine"><div class="h-ev" id="h-ev">${ico('calendar')}<div><b></b><span></span></div></div><button type="button" class="sec pic" id="h-rip">Rivedi</button></div>
</div>
</section>

<section class="h-w h-sec h-sl" id="slide" aria-roledescription="carosello" aria-label="Cosa fa l'assistente">
<div class="h-sl-top"><h2 style="max-width:18ch;margin:0">Risponde alle chiamate e chiama i tuoi clienti</h2>
<div class="h-sl-ctl"><button type="button" class="sec" id="sl-ind" aria-label="Slide precedente">${ico('back')}</button><button type="button" class="sec" id="sl-av" aria-label="Slide successiva" style="transform:none">${ico('arrow')}</button><button type="button" class="ghost" id="sl-pausa" aria-pressed="false" aria-label="Metti in pausa le slide">Pausa</button></div></div>
<div class="h-sl-pista" id="sl-pista" tabindex="0" aria-live="off">
<article class="h-sl-s" aria-roledescription="slide" aria-label="1 di 8"><div><span class="h-sl-k">Chiamate in entrata</span><h3>Risponde a ogni chiamata</h3><p>Anche quando sei occupato o chiuso. Si presenta subito come assistente virtuale e parla in italiano, senza fretta.</p></div><div class="h-sl-v"><div class="b">Studio Rossi, buongiorno! Sono Giulia, l&#39;assistente virtuale. Come posso aiutarla?</div><div class="b c">Vorrei sapere gli orari di domani.</div><div class="b">Domani siamo aperti dalle 9 alle 18.</div></div></article>
<article class="h-sl-s" aria-roledescription="slide" aria-label="2 di 8"><div><span class="h-sl-k">Chiamate in entrata</span><h3>Prende gli appuntamenti nel tuo calendario</h3><p>Controlla i tuoi impegni su Google Calendar, propone solo orari liberi e scrive l&#39;appuntamento: niente doppie prenotazioni.</p></div><div class="h-sl-v"><div class="ev">${ico('calendar')}<div><b>Taglio e piega, Maria B.</b><span>Martedì 1 dicembre, 17:30</span></div></div><div class="ev">${ico('calendar')}<div><b>Controllo annuale, Luca V.</b><span>Mercoledì 2 dicembre, 10:00</span></div></div></div></article>
<article class="h-sl-s" aria-roledescription="slide" aria-label="3 di 8"><div><span class="h-sl-k">Chiamate in entrata</span><h3>Dice solo quello che hai scritto tu</h3><p>Indirizzo, prezzi, regole e risposte alle domande frequenti. Per quello che non sa, non inventa: dice che lo farai richiamare.</p></div><div class="h-sl-v"><div class="pr"><span>Taglio uomo</span><b>20 €</b></div><div class="pr"><span>Colore</span><b>da 45 €</b></div><div class="b">Per i trattamenti speciali la richiama il titolare.</div></div></article>
<article class="h-sl-s" aria-roledescription="slide" aria-label="4 di 8"><div><span class="h-sl-k">Chiamate in entrata</span><h3>Funziona per tanti tipi di attività</h3><p>Studio medico, parrucchiere, ristorante, palestra, agenzia immobiliare, call center per la presa appuntamenti e altri: scegli il tuo tipo e parti da servizi e regole già pronti.</p></div><div class="h-sl-v"><div class="pr"><span>Agenzia immobiliare</span><b>Visite</b></div><div class="pr"><span>Palestra</span><b>Prove gratuite</b></div><div class="pr"><span>Call center</span><b>Appuntamenti</b></div></div></article>
<article class="h-sl-s" aria-roledescription="slide" aria-label="5 di 8"><div><span class="h-sl-k">Chiamate in uscita</span><h3>Chiama lui i tuoi clienti</h3><p>Per confermare o ricordare un appuntamento, richiamare chi ha disdetto o fare un sondaggio. Gli dici tu cosa deve ottenere.</p></div><div class="h-sl-v"><div class="b">Buonasera, la chiamo per confermare l&#39;appuntamento di domani alle 17:30. Va ancora bene?</div><div class="b c">Sì, confermo.</div></div></article>
<article class="h-sl-s" aria-roledescription="slide" aria-label="6 di 8"><div><span class="h-sl-k">Chiamate in uscita</span><h3>Fa le domande che scegli tu</h3><p>Fino a 20 domande, nell&#39;ordine giusto. Poi puoi caricare un elenco di contatti: le chiamate partono una alla volta, a qualsiasi ora.</p></div><div class="h-sl-v"><div class="pr"><span>Preferisce mattina o pomeriggio?</span><b>Domanda 1</b></div><div class="pr"><span>Ha un recapito email?</span><b>Domanda 2</b></div><div class="pr"><span>Contatti in elenco</span><b>fino a 50</b></div></div></article>
<article class="h-sl-s" aria-roledescription="slide" aria-label="7 di 8"><div><span class="h-sl-k">Chiamate in uscita</span><h3>Ti riporta l&#39;esito di ogni chiamata</h3><p>Al termine trovi nel registro il riepilogo di cosa ha risposto la persona, la durata e il costo.</p></div><div class="h-sl-v"><div class="ev">${ico('check')}<div><b>Confermato</b><span>Riepilogo salvato nel registro</span></div></div><div class="ev">${ico('phone')}<div><b>Da richiamare</b><span>Preferisce giovedì pomeriggio</span></div></div></div></article>
<article class="h-sl-s" aria-roledescription="slide" aria-label="8 di 8"><div><span class="h-sl-k">Per iniziare</span><h3>Lo provi prima, dal browser</h3><p>Dopo la registrazione parli con il tuo assistente, in entrata e in uscita, anche prima di attivare il numero. Paghi solo i minuti usati.</p></div><div class="h-sl-v"><div class="pr"><span>Numero dedicato</span><b>da ${NUMERI.us.euro} € al mese</b></div><div class="pr"><span>Crediti</span><b>da ${PACCHETTI[0].euro} €</b></div><a class="btn" href="/registrati" style="justify-self:start">Registrati</a></div></article>
</div>
<div class="h-bar" aria-hidden="true"><i id="sl-bar"></i></div>
<div class="h-sl-pt" role="tablist" aria-label="Scegli la slide" id="sl-pt">${[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<button type="button" role="tab" aria-selected="${n === 1}" aria-label="Slide ${n}" data-n="${n - 1}"><i></i></button>`).join('')}</div>
</section>

<section class="h-w h-sec rev" id="attivita" style="padding-top:0"><h2 style="max-width:22ch">Per ogni tipo di attività</h2>
<p class="sub" style="max-width:56ch">Scegli il tipo e parti già con servizi, orari e regole adatti: poi cambi tutto come vuoi. Con "Personalizzato" scrivi tu cosa deve dire o insegnare.</p>
<ul class="h-att">${Object.values(TIPI).map((t) => `<li>${esc(t.etichetta.replace(/ \(.*\)$/, ''))}</li>`).join('')}</ul></section>

<section class="h-w h-sec rev" id="funzioni"><div class="h-split">
<div><h2>Tutto quello che serve a un&#39;attività</h2><p>Lo configuri da solo da un link riservato: orari, servizi, prezzi e domande da fare. Nessun programma da installare.</p></div>
<div class="h-list">
<div class="h-r"><span class="ic">${ico('calendar')}</span><div><h3>Appuntamenti nel tuo Google Calendar</h3><p>Controlla i tuoi impegni, propone solo orari liberi e scrive l&#39;appuntamento senza doppie prenotazioni.</p></div></div>
<div class="h-r"><span class="ic">${ico('help')}</span><div><h3>Fa le domande che vuoi tu</h3><p>Allergie, targa dell&#39;auto, livello di chi vuole imparare: fino a 20 domande, obbligatorie o facoltative.</p></div></div>
<div class="h-r"><span class="ic">${ico('euro')}</span><div><h3>Dice i prezzi che hai scelto</h3><p>Comunica il prezzo solo dei servizi per cui lo hai inserito. Per gli altri non inventa nulla.</p></div></div>
<div class="h-r"><span class="ic">${ico('book')}</span><div><h3>Può anche insegnare</h3><p>Scrivi cosa deve spiegare e lui procede a piccoli passi, con domande e correzioni adatte a chi ascolta.</p></div></div>
<div class="h-r"><span class="ic">${ico('shield')}</span><div><h3>Trasparente con chi chiama</h3><p>Dice subito di essere un assistente virtuale, e parla in italiano in modo naturale e senza fretta.</p></div></div>
</div></div></section>

<section class="h-w h-sec rev" id="come" style="padding-top:0"><h2 style="max-width:20ch">Si parte in pochi minuti</h2>
<div class="h-passi">
<div><b>Registrati</b><span>Con email e password, in un minuto.</span></div>
<div><b>Descrivi la tua attività</b><span>Orari, servizi, prezzi e informazioni utili.</span></div>
<div><b>Provalo dal browser</b><span>Parli con l&#39;assistente come farebbe un cliente.</span></div>
<div><b>Attiva il numero</b><span>Da quel momento risponde alle chiamate dei tuoi clienti.</span></div>
</div></section>

<section class="h-w h-sec rev" id="prezzi" style="padding-top:0"><h2 style="max-width:20ch">Prezzi semplici</h2>
<div class="h-prezzi">
<article class="card h-p"><div class="h-p-i">${ico('phone')}</div><h3>Numero di telefono dedicato</h3><p class="h-p-v"><b>da ${NUMERI.us.euro} €</b> al mese</p><p class="sub">Un numero tutto tuo per l'assistente: americano a ${NUMERI.us.euro} € al mese o italiano a ${NUMERI.it.euro} € al mese. Lo attivi dopo la registrazione e puoi disdire quando vuoi: resta valido fino alla fine del mese già pagato.</p></article>
<article class="card h-p"><div class="h-p-i">${ico('euro')}</div><h3>Crediti, solo quello che usi</h3><p class="h-p-v"><b>da ${PACCHETTI[0].euro} €</b> a pacchetto</p><p class="sub">Si paga al minuto di chiamata. Con ${PACCHETTI[0].euro} € hai ${PACCHETTI[0].crediti} crediti: circa ${Math.floor(PACCHETTI[0].crediti / TARIFFE.entrata.standard)} minuti di chiamate in entrata. Più ricarichi, meno spendi per credito.</p>
<ul class="h-pk">${PACCHETTI.map((x) => `<li><span>${x.euro} €</span><b>${x.crediti} crediti</b></li>`).join('')}</ul></article></div></section>

<section class="h-w h-sec rev" id="domande" style="padding-top:0"><h2 style="max-width:20ch">Domande frequenti</h2>
<div class="h-faq">${FAQ.map(([q, r]) => `<details><summary>${esc(q)}</summary><p>${esc(r)}</p></details>`).join('')}</div></section>

<section class="h-w" style="padding-bottom:8px"><div class="h-cta"><h2>Vuoi provarlo sulla tua attività?</h2><a class="btn" href="/registrati">Registrati</a></div>
<p class="h-g" style="margin-top:28px">Se colleghi il tuo Google Calendar, il servizio legge i tuoi impegni solo per proporre orari liberi e crea gli eventi degli appuntamenti. Non vende né condivide questi dati. Dettagli nell&#39;<a href="/privacy">informativa sulla privacy</a>.</p></section>
</main>
<footer class="h-foot">${PIEDE}</footer>
<button type="button" class="tour-fab" data-tour aria-label="Visita guidata">${ico('help')}<span class="et">Visita guidata</span></button>${WA_BTN(false)}
${tour('tour-home', [
  { t: 'Benvenuto', d: 'Ti mostriamo in pochi passaggi cosa fa Agente di call e come si parte. Puoi usare le frecce della tastiera e chiudere quando vuoi.' },
  { s: '#demo', t: 'Una chiamata di esempio', d: 'Scegli tra chiamate in entrata (risponde lui) e in uscita (chiama lui), poi un esempio e guarda la conversazione. Con "Rivedi" la conversazione riparte da capo.' },
  { s: '#slide', t: 'Le slide', d: 'Le slide mostrano prima le chiamate in entrata (risponde, prende appuntamenti, dice i tuoi prezzi) e poi quelle in uscita (chiama i clienti, fa le domande, ti riporta l\'esito). Con le frecce o i puntini scegli tu, con Pausa le fermi.' },
  { s: '#attivita', t: 'Per ogni attività', d: 'Studi medici, parrucchieri, ristoranti, palestre, agenzie immobiliari, call center e tanti altri: scegli il tuo tipo e parti con servizi e regole già pronti, poi li adatti.' },
  { s: '#funzioni', t: 'Cosa sa fare', d: 'Prende gli appuntamenti nel tuo Google Calendar, fa le domande che scegli tu, dice i prezzi e può anche insegnare.' },
  { s: '#come', t: 'Si parte in pochi minuti', d: 'Ti registri, descrivi la tua attività, provi l\'assistente dal browser e poi attivi il numero per ricevere le chiamate.' },
  { s: '#prezzi', t: 'Quanto costa', d: `Il numero di telefono dedicato costa ${NUMERI.us.euro} € al mese se americano e ${NUMERI.it.euro} € al mese se italiano. Puoi averne più di uno e disdirli quando vuoi. Le chiamate si pagano a minuti con pacchetti di crediti, da ${PACCHETTI[0].euro} €.` },
  { s: '#h-reg', t: 'Crea il tuo account', d: 'Registrati con email e password. Dalla tua area compri il numero e i crediti e configuri il tuo assistente. Se hai già un account, usa Accedi.' },
], true)}
<script>
(function(){
var d=document.documentElement;d.classList.add('js');
var ridotto=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
// comparsa delle sezioni allo scorrimento (se manca IntersectionObserver restano visibili)
var rv=[].slice.call(document.querySelectorAll('.rev'));
if('IntersectionObserver' in window&&!ridotto){var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('vis');io.unobserve(e.target)}})},{threshold:.12});rv.forEach(function(e){io.observe(e)})}else rv.forEach(function(e){e.classList.add('vis')});
// slide in movimento
var pista=document.getElementById('sl-pista');if(!pista)return;
var box=document.getElementById('slide'),sl=[].slice.call(pista.children),pt=[].slice.call(document.querySelectorAll('#sl-pt button')),bar=document.getElementById('sl-bar'),bp=document.getElementById('sl-pausa');
var cur=0,pausa=ridotto,sopra=false,t=null,DUR=6000;
box.style.setProperty('--t',DUR/1000+'s');
function vai(n,manuale){cur=(n+sl.length)%sl.length;pista.scrollTo({left:sl[cur].offsetLeft-pista.offsetLeft,behavior:ridotto?'auto':'smooth'});segna();if(manuale)riavvia()}
function segna(){pt.forEach(function(b,i){b.setAttribute('aria-selected',i===cur?'true':'false')})}
function riavvia(){clearTimeout(t);box.classList.remove('gira');if(pausa||sopra||document.hidden)return;void bar.offsetWidth;box.classList.add('gira');t=setTimeout(function(){vai(cur+1)},DUR)}
document.getElementById('sl-av').onclick=function(){vai(cur+1,true)};
document.getElementById('sl-ind').onclick=function(){vai(cur-1,true)};
pt.forEach(function(b){b.onclick=function(){vai(+b.dataset.n,true)}});
bp.onclick=function(){pausa=!pausa;bp.setAttribute('aria-pressed',pausa?'true':'false');bp.textContent=pausa?'Riprendi':'Pausa';bp.setAttribute('aria-label',pausa?'Riprendi le slide':'Metti in pausa le slide');riavvia()};
if(pausa){bp.setAttribute('aria-pressed','true');bp.textContent='Riprendi'}
box.addEventListener('mouseenter',function(){sopra=true;riavvia()});box.addEventListener('mouseleave',function(){sopra=false;riavvia()});
box.addEventListener('focusin',function(){sopra=true;riavvia()});box.addEventListener('focusout',function(){sopra=false;riavvia()});
document.addEventListener('visibilitychange',riavvia);
pista.addEventListener('keydown',function(e){if(e.key==='ArrowRight'){e.preventDefault();vai(cur+1,true)}else if(e.key==='ArrowLeft'){e.preventDefault();vai(cur-1,true)}});
// scorrimento a mano (swipe): aggiorna il punto attivo
var st=null;pista.addEventListener('scroll',function(){clearTimeout(st);st=setTimeout(function(){var w=sl[0].getBoundingClientRect().width+16,n=Math.round(pista.scrollLeft/w);if(n!==cur&&n>=0&&n<sl.length){cur=n;segna();riavvia()}},90)},{passive:true});
// parte solo quando la sezione si vede
if('IntersectionObserver' in window){new IntersectionObserver(function(es){sopra=!es[0].isIntersecting;riavvia()},{threshold:.35}).observe(box)}else riavvia();
})();
</script>
<script>
(function(){
var D={
parrucchiere:{etichetta:'Parrucchiere',nome:'Salone di esempio',r:[
['a','Salone di esempio, buongiorno! Sono Giulia, l\\'assistente virtuale. Come posso aiutarla?'],
['c','Vorrei tagliare i capelli giovedì.'],
['a','Perfetto. Giovedì ho libero alle dieci e mezza o alle tre. Quale preferisce?'],
['c','Alle dieci e mezza.'],
['a','Ottimo. A che nome?'],
['c','Marta.'],
['a','Segnato, Marta: taglio giovedì alle dieci e mezza. Serve altro?']],
ev:['Taglio - Marta','Giovedì alle 10:30']},
medico:{etichetta:'Studio medico',nome:'Studio di esempio',r:[
['a','Studio di esempio, buongiorno! Sono Giulia, l\\'assistente virtuale. Come posso aiutarla?'],
['c','Devo prenotare una visita di controllo.'],
['a','Certo. Ho posto martedì alle nove e venti o mercoledì alle undici. Cosa preferisce?'],
['c','Martedì.'],
['a','Va bene. A che nome la segno?'],
['c','Luca.'],
['a','Fatto, Luca: visita di controllo martedì alle nove e venti. Le serve altro?']],
ev:['Visita di controllo - Luca','Martedì alle 9:20']},
ristorante:{etichetta:'Ristorante',nome:'Locale di esempio',r:[
['a','Locale di esempio, buonasera! Sono Giulia, l\\'assistente virtuale. Come posso aiutarla?'],
['c','Un tavolo per quattro sabato sera.'],
['a','Sabato ho posto alle otto o alle otto e mezza. Quale preferisce?'],
['c','Alle otto.'],
['a','Perfetto. Ci sono allergie o esigenze particolari?'],
['c','Una persona non può mangiare glutine.'],
['a','Annotato. A che nome prenoto?'],
['c','Rossi.'],
['a','Tavolo per quattro a nome Rossi, sabato alle otto. Vi aspettiamo!']],
ev:['Tavolo per 4 - Rossi','Sabato alle 20:00, senza glutine']},
officina:{etichetta:'Officina',nome:'Officina di esempio',r:[
['a','Officina di esempio, buongiorno! Sono Giulia, l\\'assistente virtuale. Come posso aiutarla?'],
['c','Devo fare il tagliando.'],
['a','Va bene. Che auto ha?'],
['c','Una Panda del 2018.'],
['a','Giovedì mattina ho posto alle otto e mezza. Le va bene?'],
['c','Sì, perfetto.'],
['a','A che nome la segno?'],
['c','Giorgio.'],
['a','Fatto, Giorgio: tagliando della Panda giovedì alle otto e mezza.']],
ev:['Tagliando - Panda 2018','Giovedì alle 8:30']},
palestra:{etichetta:'Palestra',nome:'Palestra di esempio',r:[
['a','Palestra di esempio, buongiorno! Sono Giulia, l\\'assistente virtuale. Come posso aiutarla?'],
['c','Vorrei provare un corso.'],
['a','Volentieri, la prova è gratuita. Ha già esperienza di allenamento?'],
['c','Poca, ho smesso da un anno.'],
['a','Va benissimo. Posso proporle martedì alle diciotto o giovedì alle diciannove.'],
['c','Martedì alle diciotto.'],
['a','Perfetto. A che nome?'],
['c','Chiara.'],
['a','Fatto, Chiara: prova gratuita martedì alle diciotto.']],
ev:['Prova gratuita - Chiara','Martedì alle 18:00']},
estetico:{etichetta:'Centro estetico',nome:'Centro estetico di esempio',r:[
['a','Centro estetico di esempio, buongiorno! Sono Giulia, l\\'assistente virtuale. Come posso aiutarla?'],
['c','Vorrei un massaggio e una manicure.'],
['a','Certo. Per il massaggio ci sono allergie a oli o prodotti?'],
['c','No, nessuna.'],
['a','Bene. Venerdì alle quindici ho posto per entrambi. Va bene?'],
['c','Sì.'],
['a','A che nome la segno?'],
['c','Elena.'],
['a','Fatto, Elena: massaggio e manicure venerdì alle quindici.']],
ev:['Massaggio e manicure - Elena','Venerdì alle 15:00']},
veterinario:{etichetta:'Veterinario',nome:'Studio veterinario di esempio',r:[
['a','Studio veterinario di esempio, buongiorno! Sono Giulia, l\\'assistente virtuale. Come posso aiutarla?'],
['c','Devo fare il vaccino al mio cane.'],
['a','Certo. Come si chiama e di che razza è?'],
['c','Si chiama Birba, è un beagle.'],
['a','Ho posto mercoledì alle diciassette. Le va bene?'],
['c','Sì, perfetto.'],
['a','A che nome la segno?'],
['c','Paolo.'],
['a','Fatto, Paolo: vaccino di Birba mercoledì alle diciassette.']],
ev:['Vaccino - Birba (beagle)','Mercoledì alle 17:00']},
studio:{etichetta:'Studio professionale',nome:'Studio di esempio',r:[
['a','Studio di esempio, buongiorno! Sono Giulia, l\\'assistente virtuale. Come posso aiutarla?'],
['c','Vorrei una consulenza per aprire una partita IVA.'],
['a','Certo. È già nostro cliente?'],
['c','No, è la prima volta.'],
['a','Allora le propongo una prima consulenza: giovedì alle dieci o venerdì alle sedici.'],
['c','Giovedì alle dieci.'],
['a','A che nome e numero la segno?'],
['c','Sara Bianchi, tre tre tre uno due tre quattro cinque sei sette.'],
['a','Fatto, Sara: prima consulenza giovedì alle dieci.']],
ev:['Prima consulenza - Sara Bianchi','Giovedì alle 10:00']},
tecnico:{etichetta:'Tecnico a domicilio',nome:'Idraulico di esempio',r:[
['a','Idraulico di esempio, buongiorno! Sono Giulia, l\\'assistente virtuale. Come posso aiutarla?'],
['c','Mi perde il rubinetto della cucina.'],
['a','Capito. Mi dice l\\'indirizzo dell\\'intervento?'],
['c','Via Roma 10.'],
['a','Posso mandare un tecnico domani mattina alle nove. Va bene?'],
['c','Sì.'],
['a','A che nome e numero la segno?'],
['c','Franco, tre tre tre uno due tre quattro cinque sei sette.'],
['a','Fatto, Franco: domani alle nove in via Roma 10.']],
ev:['Rubinetto cucina - via Roma 10','Domani alle 9:00']},
immobiliare:{etichetta:'Immobiliare',nome:'Agenzia di esempio',r:[
['a','Agenzia di esempio, buongiorno! Sono Giulia, l\\'assistente virtuale. Come posso aiutarla?'],
['c','Chiamo per l\\'appartamento in via Garibaldi.'],
['a','Volentieri. Vuole fissare una visita?'],
['c','Sì, sabato mattina.'],
['a','Sabato ho posto alle dieci o alle undici. Quale preferisce?'],
['c','Alle dieci.'],
['a','A che nome e numero la segno?'],
['c','Davide, tre tre tre uno due tre quattro cinque sei sette.'],
['a','Fatto, Davide: visita in via Garibaldi sabato alle dieci.']],
ev:['Visita via Garibaldi - Davide','Sabato alle 10:00']},
callcenter:{etichetta:'Call center',nome:'Call center di esempio',r:[
['a','Servizio clienti di esempio, buongiorno! Sono Giulia, l\\'assistente virtuale. Come posso aiutarla?'],
['c','Vorrei parlare con un consulente.'],
['a','Certo, le fisso un appuntamento. Qual è il motivo della richiesta?'],
['c','Un preventivo.'],
['a','Ho posto lunedì alle nove e mezza o martedì alle quindici. Quale preferisce?'],
['c','Lunedì.'],
['a','Mi dice nome e numero per le conferme?'],
['c','Anna, tre tre tre uno due tre quattro cinque sei sette.'],
['a','Fatto, Anna: appuntamento lunedì alle nove e mezza.']],
ev:['Preventivo - Anna','Lunedì alle 9:30']},
u_conferma:{etichetta:'Conferma appuntamento',nome:'Salone di esempio (chiama lui)',r:[
['a','Buonasera, sono Giulia, l\\'assistente virtuale del Salone di esempio. La chiamo per confermare l\\'appuntamento di domani alle 17:30. Va ancora bene?'],
['c','Veramente devo spostarlo.'],
['a','Nessun problema. Preferisce giovedì pomeriggio o venerdì mattina?'],
['c','Giovedì pomeriggio.'],
['a','Giovedì alle 16 è libero. Glielo segno?'],
['c','Sì, grazie.'],
['a','Fatto: appuntamento spostato a giovedì alle 16. Buona serata!']],
ev:['Appuntamento spostato','Giovedì alle 16:00, esito nel registro']},
u_promemoria:{etichetta:'Promemoria visita',nome:'Studio di esempio (chiama lui)',r:[
['a','Buongiorno, sono Giulia, l\\'assistente virtuale dello Studio di esempio. La chiamo per ricordarle la visita di lunedì alle nove e venti.'],
['c','Grazie, me n\\'ero dimenticato.'],
['a','Si ricordi di portare la tessera sanitaria. Può confermare la sua presenza?'],
['c','Sì, confermo.'],
['a','Perfetto, la aspettiamo lunedì. Buona giornata!']],
ev:['Presenza confermata','Visita di lunedì, esito nel registro']},
u_disdetta:{etichetta:'Richiamo chi ha disdetto',nome:'Palestra di esempio (chiama lui)',r:[
['a','Buonasera, sono Giulia, l\\'assistente virtuale della Palestra di esempio. Ho visto che ha disdetto la lezione di martedì: vuole fissarne un\\'altra questa settimana?'],
['c','Sì, ma di sera.'],
['a','Giovedì alle diciannove c\\'è posto. Va bene?'],
['c','Perfetto.'],
['a','Fatto: lezione giovedì alle diciannove. A presto!']],
ev:['Nuova lezione fissata','Giovedì alle 19:00']},
u_sondaggio:{etichetta:'Sondaggio clienti',nome:'Ristorante di esempio (chiama lui)',r:[
['a','Buongiorno, sono Giulia, l\\'assistente virtuale del Ristorante di esempio. Posso farle due domande sulla serata di sabato?'],
['c','Certo.'],
['a','Da uno a cinque, che voto dà al servizio?'],
['c','Quattro.'],
['a','E tornerebbe da noi?'],
['c','Sì, volentieri.'],
['a','Grazie mille, buona giornata!']],
ev:['Sondaggio completato','Voto 4/5, tornerebbe. Esito nel registro']},
u_richiamo:{etichetta:'Richiamo contatto',nome:'Agenzia di esempio (chiama lui)',r:[
['a','Buongiorno, sono Giulia, l\\'assistente virtuale dell\\'Agenzia di esempio. Mi aveva chiesto informazioni sull\\'appartamento di via Garibaldi: le va di fissare una visita?'],
['c','Sì, sabato mattina.'],
['a','Sabato ho posto alle dieci o alle undici. Quale preferisce?'],
['c','Alle dieci.'],
['a','Fatto: visita sabato alle dieci. La aspettiamo!']],
ev:['Visita fissata','Sabato alle 10:00, via Garibaldi']},
u_tavolo:{etichetta:'Conferma prenotazione',nome:'Ristorante di esempio (chiama lui)',r:[
['a','Buonasera, sono Giulia, l\\'assistente virtuale del Ristorante di esempio. La chiamo per confermare il tavolo per quattro di sabato alle venti.'],
['c','Confermo, ma saremo in cinque.'],
['a','Nessun problema, modifico per cinque persone. Ci sono allergie da segnalare?'],
['c','No, nessuna.'],
['a','Perfetto, tavolo per cinque sabato alle venti. A presto!']],
ev:['Tavolo per 5 confermato','Sabato alle 20:00, esito nel registro']},
formazione:{etichetta:'Formazione',nome:'Scuola di esempio',r:[
['a','Scuola di chitarra, buonasera! Sono Giulia, l\\'assistente virtuale. Cosa le piacerebbe imparare?'],
['c','I primi accordi.'],
['a','Bene. Ha già una chitarra in mano?'],
['c','Sì, ce l\\'ho qui.'],
['a','Iniziamo da Mi minore, è facile. Metta medio e anulare sul secondo tasto, quinta e quarta corda. Poi suoni tutte le corde.'],
['c','Fatto, suona un po\\' strano.'],
['a','Può darsi che una corda sia schiacciata. Alzi un po\\' le dita e riprovi: come suona adesso?']],
ev:['Lezione a piccoli passi','Con domande e correzioni']}
};
var ORD={in:['parrucchiere','medico','ristorante','officina','palestra','estetico','veterinario','studio','tecnico','immobiliare','callcenter','formazione'],out:['u_conferma','u_promemoria','u_disdetta','u_sondaggio','u_richiamo','u_tavolo']};var dir='in',ordine=ORD.in;
var tabs=document.getElementById('h-tabs'),chat=document.getElementById('h-chat'),ev=document.getElementById('h-ev'),nome=document.getElementById('h-nome'),rip=document.getElementById('h-rip');
var corrente=ordine[0],gettone=0,ridotto=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
function costruisci(){tabs.innerHTML='';ordine.forEach(function(k){var b=document.createElement('button');b.type='button';b.className='h-tab';b.setAttribute('role','tab');b.textContent=D[k].etichetta;b.dataset.k=k;b.onclick=function(){vai(k)};tabs.appendChild(b)})}
function direzione(d){dir=d;ordine=ORD[d];document.getElementById('d-in').setAttribute('aria-selected',d==='in'?'true':'false');document.getElementById('d-out').setAttribute('aria-selected',d==='out'?'true':'false');costruisci();vai(ordine[0])}
document.getElementById('d-in').onclick=function(){direzione('in')};document.getElementById('d-out').onclick=function(){direzione('out')};
costruisci();
function bolla(t,x){var d=document.createElement('div');d.className='b '+t;var s=document.createElement('small');s.textContent=t==='a'?'Assistente':'Cliente';d.appendChild(s);d.appendChild(document.createTextNode(x));chat.appendChild(d);chat.scrollTop=chat.scrollHeight;return d}
function punti(){var d=document.createElement('div');d.className='pun';d.innerHTML='<i></i><i></i><i></i>';chat.appendChild(d);chat.scrollTop=chat.scrollHeight;return d}
function attendi(ms){return new Promise(function(r){setTimeout(r,ms)})}
async function vai(k){
 corrente=k;var mio=++gettone;
 [].forEach.call(tabs.children,function(b){b.setAttribute('aria-selected',b.dataset.k===k?'true':'false')});
 chat.innerHTML='';ev.classList.remove('on');nome.textContent=D[k].nome;
 var r=D[k].r;
 for(var i=0;i<r.length;i++){
  if(mio!==gettone)return;
  if(ridotto){bolla(r[i][0],r[i][1]);continue}
  var p=null;
  if(r[i][0]==='a'){p=punti();await attendi(700)}else{await attendi(900)}
  if(mio!==gettone)return;
  if(p)p.remove();
  bolla(r[i][0],r[i][1]);
 }
 if(mio!==gettone)return;
 await attendi(ridotto?0:500);
 if(mio!==gettone)return;
 ev.querySelector('b').textContent=D[k].ev[0];ev.querySelector('span').textContent=D[k].ev[1];ev.classList.add('on');
}
rip.onclick=function(){vai(corrente)};
vai(corrente);
})();
</script>`, { pubblica: true, percorso: '/', schema: true });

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
<h2>Diritti</h2><p>Puoi chiedere accesso, rettifica o cancellazione dei tuoi dati scrivendo a stramantonio@gmail.com.</p></section>${PIEDE}`, '/privacy');

export const paginaTermini = () => paginaPubblica('Termini di servizio', `
<h1>Termini di servizio</h1>
<section><p>Agente di call fornisce un assistente telefonico virtuale che risponde alle chiamate di un'attività e registra gli appuntamenti. Usando il servizio il titolare dell'attività accetta quanto segue.</p>
<p>Il titolare è responsabile dei contenuti inseriti (orari, servizi, messaggi) e di informare i chiamanti, come previsto dalla legge, che parlano con un assistente virtuale. Il servizio è fornito "così com'è": può contenere errori o interruzioni, e il titolare deve verificare gli appuntamenti nel proprio calendario. Non è adatto a gestire emergenze: per le urgenze mediche i chiamanti sono invitati a contattare il 112.</p>
<p>Il titolare può smettere di usare il servizio e scollegare Google Calendar in qualsiasi momento. Possiamo sospendere il servizio in caso di uso scorretto. Per domande: stramantonio@gmail.com. Il trattamento dei dati è descritto nell'<a href="/privacy">informativa sulla privacy</a>.</p></section>${PIEDE}`, '/termini');
