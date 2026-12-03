// Le pagine del pannello (amministratore, scheda del cliente, collegamento Google).
// Le usano sia Vercel (api/index.mjs) sia il server voce (voce.mjs).
import { leggiDopo, campiDopoDaValori } from './dopo.mjs';
import { importaStorico, ricalcolaZadarma, csvChiamate, csvOperazioni, csvRiepilogo, csvTutto } from './costi.mjs';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { CONFIG, googleConfigurato } from './config.mjs';
import { elenca, perToken, perId, crea, aggiorna, elimina, elencaUscite, creaUscita, elencaRighe, perRiga } from './db.mjs';
import { fasceDa, leggiContatti, leggiNumero, metti, giàInviata, calendarioUscita, orariDa, creaElenco, elenchiDi, gestisciElenco, preparaElencoVendita } from './uscita.mjs';
import { COPIONI } from './copioni.mjs';
import { leggiVendita, venditaIniziale, preventiviDi, spedisciPreventivo, cambiaStato, csvPreventivi, modificaPreventivo } from './vendita.mjs';
import { collegato } from './google.mjs';
import { nuovaAzienda, TIPI } from './modelli.mjs';
import { assegnaNumero, togliNumero, leggiNumeriExtra } from './numeri.mjs';
import { creaCheckout, accreditaSessione, pagamentiAttivi, creaCheckoutNumero, sincronizzaAbbonamento, sincronizzaSessioneNumero, cambiaDisdetta, cancellaAbbonamento, rimuoviAbbonamento } from './pagamenti.mjs';
import { avvisaAdmin, utenteDa, utentePerId, registraUtente, accedi, cookieSessione, cookieEsci, verificaEmail, richiediReset, utentePerReset, reimposta, creaLinkReset, emailAttiva, inviaEmail, ipDa, limite } from './account.mjs';
import { FILE_MARCHIO } from './marchio.mjs';
import { baseUrl, robotsTxt, sitemapXml, llmsTxt, manifestJson } from './seo.mjs';
import { regola, impostaPiano, bloccoUso, bloccoProva, MOTIVI, aCrediti, saldo, tariffa, NUMERI, numeriDi, abbonamentiDi, abbonamentoAttivo } from './crediti.mjs';
import { paginaLogin, paginaAdmin, paginaAzienda, paginaHome, paginaPrivacy, paginaTermini, paginaUscita, paginaRegistro, paginaDiretta, paginaUscitaUtente, paginaAccesso, paginaPreventivi, paginaPreventivoModifica } from './pannello.mjs';
import { urlAutorizzazione, collega } from './google.mjs';

const firma = (v) => createHmac('sha256', CONFIG.adminPassword + CONFIG.segreto).update(v).digest('hex');
const sessioneAdmin = () => firma('admin');
const uguali = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const SCADE_ADMIN = 'sess=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0';
function èAdmin(req) {
  if (!CONFIG.adminPassword) return false;
  const c = /(?:^|;\s*)sess=([a-f0-9]+)/.exec(req.headers.cookie || '');
  return Boolean(c) && uguali(c[1], sessioneAdmin());
}

export async function corpo(req) {
  // già letto dalla piattaforma: con campi ripetuti (il campo nascosto + la casella) arriva una lista, vale l'ultimo
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return Object.fromEntries(Object.entries(req.body).map(([k, v]) => [k, Array.isArray(v) ? v[v.length - 1] : v]));
  if (typeof req.body === 'string') return Object.fromEntries(new URLSearchParams(req.body));
  let s = '';
  for await (const c of req) { s += c; if (s.length > 400000) throw new Error('richiesta troppo grande'); }
  return Object.fromEntries(new URLSearchParams(s));
}

// "09:00-13:00, 15:00-19:00" → [["09:00","13:00"],["15:00","19:00"]]
export function leggiFasce(testo) {
  const out = [];
  for (const m of String(testo || '').matchAll(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/g)) {
    const [h1, m1, h2, m2] = m.slice(1).map(Number);
    if (h1 < 24 && h2 <= 24 && m1 < 60 && m2 < 60 && h1 * 60 + m1 < h2 * 60 + m2) {
      const p = (n) => String(n).padStart(2, '0');
      out.push([`${p(h1)}:${p(m1)}`, `${p(h2)}:${p(m2)}`]);
    }
  }
  return out;
}

export function leggiServizi(testo) {
  return String(testo || '').split('\n').map((r) => r.trim()).filter(Boolean).map((r) => {
    const [nome, durata, prezzo] = r.split('|').map((x) => x.trim());
    return { nome: nome.slice(0, 80), durata: Math.min(480, Math.max(5, parseInt(durata, 10) || 30)), prezzo: String(prezzo || '').slice(0, 40) };
  }).slice(0, 30);
}

// "testo | o" (obbligatoria) oppure "testo | f" (facoltativa), una per riga, al massimo 20
export function leggiDomande(testo) {
  return String(testo || '').split('\n').map((r) => r.trim()).filter(Boolean).map((r) => {
    const i = r.lastIndexOf('|');
    const t = (i >= 0 ? r.slice(0, i) : r).replace(/\|/g, '/').trim().slice(0, 200);
    return { testo: t, obbligatoria: i < 0 || r.slice(i + 1).trim().toLowerCase() !== 'f' };
  }).filter((d) => d.testo).slice(0, 20);
}

const fusoValido = (f) => { try { new Intl.DateTimeFormat('it', { timeZone: f }); return true; } catch { return false; } };
const intero = (v, min, max, d) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d; };
const taglia = (s, n) => String(s ?? '').trim().slice(0, n);

async function salvaDalForm(a, p, admin) {
  if (p.applicaModello) {
    const base = nuovaAzienda({ nome: a.nome, tipo: p.tipo });
    return aggiorna(a.id, { tipo: base.tipo, servizi: base.servizi, orari: base.orari, capacita: base.capacita, passo: base.passo });
  }
  if (p.scollega) return aggiorna(a.id, { google: null });
  const patch = {};
  if ('nome' in p) {
    const servizi = leggiServizi(p.servizi);
    Object.assign(patch, {
      nome: taglia(p.nome, 80) || a.nome,
      tipo: TIPI[p.tipo] ? p.tipo : a.tipo,
      info: taglia(p.info, 20000),
      compito: 'compito' in p ? taglia(p.compito, 20000) : (a.compito || ''),
      prenotazioni: 'prenotazioni' in p ? p.prenotazioni === '1' : a.prenotazioni === true,
      domande: 'domande' in p ? leggiDomande(p.domande) : (a.domande || []),
      servizi: servizi.length ? servizi : a.servizi,
      capacita: intero(p.capacita, 1, 100, a.capacita),
      passo: intero(p.passo, 5, 120, a.passo),
      preavvisoMin: intero(p.preavvisoMin, 0, 10080, a.preavvisoMin),
      fuso: fusoValido(p.fuso) ? p.fuso : a.fuso,
      assistente: taglia(p.assistente, 30) || a.assistente,
      genere: p.genere === 'm' ? 'm' : 'f',
      voce: ['marin', 'cedar', 'coral', 'shimmer', 'ash', 'echo'].includes(p.voce) ? p.voce : a.voce,
      saluto: taglia(p.saluto, 300),
      qualita: p.qualita === 'alta' ? 'alta' : 'standard',
      ambiente: ['normale', 'rumoroso', 'molto'].includes(p.ambiente) ? p.ambiente : (a.ambiente || 'normale'),
      volume: ['normale', 'alto', 'massimo'].includes(p.volume) ? p.volume : (a.volume || 'normale'),
      orari: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((g) => [g, leggiFasce(p[`g${g}`])])),
    });
    if (admin && 'numero' in p) patch.numero = taglia(p.numero, 20);
    if (admin && 'numeriExtra' in p) patch.numeriExtra = (await leggiNumeriExtra(a, p.numeriExtra)).filter((n) => n !== (patch.numero ?? a.numero));
    if (admin && 'fornitore' in p) patch.fornitore = ['twilio', 'zadarma'].includes(p.fornitore) ? p.fornitore : '';
  }
  if ('vdForm' in p) patch.vendita = leggiVendita(p, a.vendita || {});
  else if (patch.tipo === 'vendita' && !a.vendita) patch.vendita = venditaIniziale(patch.nome || a.nome);
  if ('calendarioId' in p) patch.calendarioId = taglia(p.calendarioId, 200) || 'primary';
  if ('dopoForm' in p) patch.dopo = leggiDopo(p);
  return aggiorna(a.id, patch);
}

const risposta = (res, codice, tipo, testo, extra = {}) => { res.writeHead(codice, { 'Content-Type': tipo, 'Cache-Control': 'no-store', ...extra }); res.end(testo); };
const inDiretta = (righe) => JSON.stringify({ chiamate: righe.filter((r) => r.stato === 'in_corso' && (r.riga === 'diretta' ? Date.now() - (r.ultimoAgg || 0) < 300000 : Date.now() - (Date.parse(r.chiamataIl || r.creataIl) || 0) < 20 * 60000)).map((r) => ({ id: r.id, chi: r.riga === 'diretta' ? `${r.nome || 'Chiamata'}${r.chi ? ` · da ${r.chi}` : ''} (in entrata)` : (r.contatto || r.destinatario || 'Prova'), trascrizione: r.trascrizione || '' })) });
const mandaEmail = async (id, email = '') => fetch(`${CONFIG.urlVoce}/uscita/${CONFIG.segreto}/email?id=${encodeURIComponent(id)}&email=${encodeURIComponent(String(email).slice(0, 160))}`, { method: 'POST', signal: AbortSignal.timeout(20000) }).then((r) => r.text()).catch(() => 'il server delle chiamate non risponde');
const avvisaCoda = () => fetch(`${CONFIG.urlVoce}/uscita/${CONFIG.segreto}/avvia`, { method: 'POST', signal: AbortSignal.timeout(8000) }).then((r) => r.text()).catch(() => 'errore');
const chiudiChiamata = async (id) => fetch(`${CONFIG.urlVoce}/uscita/${CONFIG.segreto}/chiudi?id=${encodeURIComponent(id)}`, { method: 'POST', signal: AbortSignal.timeout(8000) }).then((r) => r.text()).catch(() => 'il server delle chiamate non risponde');
const html = (res, testo, extra) => risposta(res, 200, 'text/html; charset=utf-8', testo, extra);
// Dopo un POST riuscito si torna con un redirect (POST/Redirect/GET): ricaricare la pagina non rimanda il modulo, quindi non riparte nessuna chiamata.
// Ogni modulo ha un codice unico: se una chiamata nata da quel codice esiste già (anche dopo un riavvio o su un'altra istanza) la richiesta è un doppione e non riparte.
const nonceUsato = async (n) => giàInviata(n) || Boolean(n && (await elencaUscite(300)).some((r) => r.nonce === n));
const esitoRiuscito = (req, extra) => req.method === 'POST' && extra.messaggio && !extra.link && !/^(Errore|Richiesta già|Chiamata non avviata)/.test(extra.messaggio);
const vai = (res, dove, extra = {}) => { res.writeHead(303, { Location: dove, 'Cache-Control': 'no-store', ...extra }); res.end(); };
const numeroUsato = (e) => e.codice === '23505' || /già usato/.test(e.message);

// true = richiesta gestita, false = non è una pagina del pannello
export async function gestisciPannello(req, res, url) {
  const percorso = url.pathname;

  // logo, icone e file per motori di ricerca e AI (pubblici)
  if ((req.method === 'GET' || req.method === 'HEAD') && FILE_MARCHIO[percorso]) {
    const [tipo, dati] = FILE_MARCHIO[percorso];
    res.writeHead(200, { 'Content-Type': tipo, 'Cache-Control': 'public, max-age=86400', 'Content-Length': dati.length }); res.end(req.method === 'HEAD' ? undefined : dati); return true;
  }
  if (req.method === 'GET' && ['/robots.txt', '/sitemap.xml', '/llms.txt', '/manifest.webmanifest'].includes(percorso)) {
    const b = baseUrl(req);
    const [tipo, testo] = percorso === '/robots.txt' ? ['text/plain', robotsTxt(b)] : percorso === '/sitemap.xml' ? ['application/xml', sitemapXml(b)] : percorso === '/llms.txt' ? ['text/plain', llmsTxt(b)] : ['application/manifest+json', manifestJson()];
    risposta(res, 200, `${tipo}; charset=utf-8`, testo, { 'Cache-Control': 'public, max-age=3600' }); return true;
  }
  if (req.method === 'GET' && percorso === '/') { risposta(res, 200, 'text/html; charset=utf-8', paginaHome()); return true; }
  if (req.method === 'GET' && percorso === '/privacy') { risposta(res, 200, 'text/html; charset=utf-8', paginaPrivacy()); return true; }
  if (req.method === 'GET' && percorso === '/termini') { risposta(res, 200, 'text/html; charset=utf-8', paginaTermini()); return true; }

  // ── Amministratore ──
  if (percorso === '/admin') {
    if (!CONFIG.adminPassword) { risposta(res, 503, 'text/plain', 'Imposta ADMIN_PASSWORD'); return true; }
    if (req.method === 'POST') {
      const p = await corpo(req);
      if (p.password !== undefined) {
        if (uguali(firma(p.password), firma(CONFIG.adminPassword))) {
          vai(res, '/admin', { 'Set-Cookie': [`sess=${sessioneAdmin()}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000${CONFIG.urlPubblico.startsWith('https') ? '; Secure' : ''}`, cookieEsci()] });
        } else html(res, paginaLogin('Password sbagliata'));
        return true;
      }
      if (!èAdmin(req)) { vai(res, '/admin'); return true; }
      let msg = '';
      try {
        if (p.crea) { await crea({ nome: taglia(p.nome, 80), numero: taglia(p.numero, 20), tipo: p.tipo }); msg = 'Attività creata. Manda al cliente il suo link.'; }
        else if (p.elimina) { await elimina(p.elimina); msg = 'Attività eliminata.'; }
      } catch (e) { msg = numeroUsato(e) ? 'Questo numero è già assegnato a un\'altra attività.' : `Errore: ${e.message}`; }
      html(res, paginaAdmin(await elenca(), msg));
      return true;
    }
    html(res, èAdmin(req) ? paginaAdmin(await elenca()) : paginaLogin());
    return true;
  }

  // ── Diagnosi uscite SIP dirette di OpenAI (solo amministratore, non chiama nessuno) ──
  if (percorso === '/admin/diagnosi' && req.method === 'GET') {
    if (!èAdmin(req)) { vai(res, '/admin'); return true; }
    let out;
    if (url.searchParams.get('prova') === 'zadarma') {
      // prova dell'inoltro: Zadarma chiama l'interno che inoltra a OpenAI, poi un altro interno; non squilla nessun telefono esterno
      try {
        const { richiestaZadarma } = await import('./zadarma.mjs');
        out = { zadarma: await richiestaZadarma('/v1/request/callback/', { from: process.env.ZADARMA_INTERNO || '101', to: url.searchParams.get('a') || '102' }) };
      } catch (e) { out = { errore: e.message }; }
      risposta(res, 200, 'application/json; charset=utf-8', JSON.stringify(out));
      return true;
    }
    try {
      const r = await fetch('https://api.openai.com/v1/live/sessions', { method: 'POST', headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY || ''}`, 'Content-Type': 'application/json' }, body: '{}' });
      out = { stato: r.status, risposta: (await r.text()).slice(0, 400) };
    } catch (e) { out = { errore: e.message }; }
    risposta(res, 200, 'application/json; charset=utf-8', JSON.stringify(out));
    return true;
  }

  // ── Registro e costi (solo amministratore) ──
  if (percorso === '/admin/registro' && req.method === 'POST') {
    if (!èAdmin(req)) { vai(res, '/admin'); return true; }
    const p = await corpo(req);
    let n = 0;
    try {
      const righe = await elencaRighe('registro', 5000);
      const daTogliere = p.azione === 'elimina' ? righe.filter((r) => r.id === taglia(p.id, 30)) : p.azione === 'pulisci' ? righe : [];
      const uscite = new Map((await elencaUscite(500)).map((u) => [u.id, u]));
      for (const r of daTogliere) {
        if (r.origine && uscite.has(r.origine)) await aggiorna(r.origine, { fuoriRegistro: true }); // non va reimportata
        await elimina(r.id); n++;
      }
    } catch (e) { console.error('registro:', e.message); }
    vai(res, `/admin/registro?tolte=${n}`);
    return true;
  }
  if (req.method === 'POST' && percorso === '/admin/diretta') {
    if (!èAdmin(req)) { vai(res, '/admin'); return true; }
    const p = await corpo(req);
    if (p.azione === 'invia_email') { const rr = await perId(taglia(p.id, 30)); const esito = rr ? await mandaEmail(rr.id, p.email) : 'chiamata non trovata'; vai(res, `/admin/diretta?msg=${encodeURIComponent(esito === 'ok' ? 'Email inviata.' : `Errore: ${esito}`)}`); return true; }
    // si cancellano solo righe di chiamata già concluse; quelle in corso o in coda restano
    const righe = p.azione === 'elimina' ? [await perId(taglia(p.id, 30))] : [...(await elencaUscite(300)), ...(await elencaRighe('diretta', 100))];
    let n = 0;
    for (const r of righe) if (r && ['uscita', 'diretta'].includes(r.riga) && !['in_corso', 'in_coda'].includes(r.stato)) { await elimina(r.id).catch(() => {}); n++; }
    vai(res, '/admin/diretta'); return true;
  }
  if (req.method === 'GET' && percorso === '/admin/diretta') {
    if (!èAdmin(req)) { vai(res, '/admin'); return true; }
    html(res, paginaDiretta([...(await elencaUscite(100)), ...(await elencaRighe('diretta', 100))], { messaggio: url.searchParams.get('msg') || '' }));
    return true;
  }
  if (req.method === 'GET' && percorso === '/admin/registro') {
    if (!èAdmin(req)) { vai(res, '/admin'); return true; }
    await importaStorico().catch((e) => console.error('storico:', e.message));
    await ricalcolaZadarma().catch((e) => console.error('ricalcolo Zadarma:', e.message));
    html(res, paginaRegistro(await elencaRighe('registro', 300), url.searchParams.get('tolte') ? `Eliminate ${url.searchParams.get('tolte')} righe dal registro.` : '', await perRiga('zadarma_vero').catch(() => null)));
    return true;
  }
  const mc = percorso.match(/^\/admin\/registro\/(chiamate|operazioni|riepilogo|tutto)\.csv$/);
  if (req.method === 'GET' && mc) {
    if (!èAdmin(req)) { vai(res, '/admin'); return true; }
    await importaStorico().catch(() => {});
    await ricalcolaZadarma().catch(() => {});
    const righe = await elencaRighe('registro', 5000);
    const testo = mc[1] === 'tutto' ? csvTutto(righe, await elencaUscite(500)) : { chiamate: csvChiamate, operazioni: csvOperazioni, riepilogo: csvRiepilogo }[mc[1]](righe);
    risposta(res, 200, 'text/csv; charset=utf-8', testo, { 'Content-Disposition': `attachment; filename="registro-${mc[1]}-${new Date().toISOString().slice(0, 10)}.csv"` });
    return true;
  }

  // ── Chiamate in uscita (solo amministratore) ──
  if (percorso === '/admin/uscita') {
    if (!èAdmin(req)) { vai(res, '/admin'); return true; }
    if (req.method === 'GET' && url.searchParams.get('collega')) {
      const cal = await calendarioUscita(true);
      if (!googleConfigurato()) { risposta(res, 503, 'text/plain; charset=utf-8', 'Google non è configurato'); return true; }
      vai(res, urlAutorizzazione(cal.token)); return true;
    }
    const mostra = async (extra = {}) => {
      let twilio = true;
      try { const j = await (await fetch(`${CONFIG.urlVoce}/salute`, { signal: AbortSignal.timeout(4000) })).json(); twilio = j.twilio !== false; } catch {}
      const q = url.searchParams;
      const cal0 = await calendarioUscita();
      if (esitoRiuscito(req, extra)) {
        if (extra.valori) { const c = await calendarioUscita(true); await aggiorna(c.id, { bozzaUscita: extra.valori }).catch(() => {}); }
        vai(res, `${percorso}?msg=${encodeURIComponent(extra.messaggio)}`); return;
      }
      html(res, paginaUscita((await elencaUscite()).filter((r) => !r.proprietario), { twilio, elenchi: await elenchiDi(''), attivitaAdmin: (await elenca()).map((x) => ({ id: x.id, nome: x.nome, numero: x.numero, tipo: x.tipo, assistente: x.assistente, voce: x.voce })), calendario: cal0, valori: cal0?.bozzaUscita || {}, messaggio: q.get('msg') || q.get('ok') ? 'Google Calendar collegato.' : q.get('errore') ? 'Errore: collegamento di Google non riuscito, riprova.' : '', ...extra }));
    };
    if (req.method === 'GET' && url.searchParams.get('live')) { risposta(res, 200, 'application/json; charset=utf-8', inDiretta([...(await elencaUscite(300)), ...(await elencaRighe('diretta', 50))]), { 'Cache-Control': 'no-store' }); return true; }
    if (req.method !== 'POST') { await mostra(); return true; }
    const p = await corpo(req);
    // Cancellare chiamate dallo storico: solo righe di chiamata, mai attività; quelle in coda o in corso restano
    if (p.azione === 'riaggancia') { risposta(res, 200, 'text/plain; charset=utf-8', await chiudiChiamata(taglia(p.id, 30))); return true; }
    if (p.azione === 'invia_email') { const rr = await perId(taglia(p.id, 30)); const esito = rr && rr.riga === 'uscita' && !rr.proprietario ? await mandaEmail(rr.id, p.email) : 'chiamata non trovata'; await mostra({ messaggio: esito === 'ok' ? 'Email inviata.' : `Errore: ${esito}` }); return true; }
    if (/^elenco_/.test(p.azione || '')) { const m = await gestisciElenco(taglia(p.id, 30), p.azione.slice(7), ''); if (p.azione === 'elenco_riprendi') await avvisaCoda(); await mostra({ messaggio: m }); return true; }
    if (p.azione === 'elimina' || p.azione === 'pulisci') {
      let n = 0;
      try {
        const righe = p.azione === 'elimina' ? [await perId(taglia(p.id, 30))] : await elencaUscite(200);
        for (const r of righe) if (r && r.riga === 'uscita' && !r.proprietario && !['in_coda', 'in_corso'].includes(r.stato)) { await elimina(r.id); n++; }
      } catch (e) { await mostra({ messaggio: `Errore: ${e.message}` }); return true; }
      await mostra({ messaggio: n ? (n === 1 ? 'Chiamata eliminata.' : `${n} chiamate eliminate.`) : 'Niente da eliminare: le chiamate in coda o in corso non si cancellano.' });
      return true;
    }
    if (p.azione === 'salva_calendario' || p.azione === 'scollega_calendario') {
      const cal = await calendarioUscita(true);
      try {
        if (p.azione === 'scollega_calendario') await aggiorna(cal.id, { google: null });
        else {
          const fasce = leggiFasce(p.fasce);
          if (!fasce.length) { await mostra({ messaggio: 'Errore: scrivi gli orari così: 09:00-13:00, 15:00-18:00.' }); return true; }
          const giorni = ['lunven', 'lunsab', 'tutti'].includes(p.giorni) ? p.giorni : 'lunven';
          await aggiorna(cal.id, { servizi: [{ nome: taglia(p.servizio, 60) || 'Appuntamento', durata: intero(p.durata, 5, 240, 30), prezzo: '' }], orari: orariDa(giorni, fasce), giorniApp: giorni, passo: intero(p.durata, 5, 240, 30), calendarioId: taglia(p.calendarioId, 200) || 'primary' });
        }
      } catch (e) { await mostra({ messaggio: `Errore: ${e.message}` }); return true; }
      await mostra({ messaggio: p.azione === 'scollega_calendario' ? 'Google Calendar scollegato.' : 'Impostazioni salvate.' });
      return true;
    }
    const valori = { mittente: taglia(p.mittente, 80), istruzioni: taglia(p.istruzioni, 20000), assistente: taglia(p.assistente, 30) || 'Giulia', genere: p.genere === 'm' ? 'm' : 'f', voce: taglia(p.voce, 20) || 'marin', qualita: p.qualita === 'standard' ? 'standard' : 'alta', volume: ['alto', 'massimo'].includes(p.volume) ? p.volume : 'normale', ambiente: ['rumoroso', 'molto'].includes(p.ambiente) ? p.ambiente : 'normale', appuntamenti: p.appuntamenti === '1' ? '1' : '', domande: String(p.domande || '').slice(0, 4000), da: taglia(p.da, 25), fornitore: ['twilio', 'zadarma'].includes(p.fornitore) ? p.fornitore : '', mio: taglia(p.mio, 25), contatti: String(p.contatti || '').slice(0, 100000), giorniApp: ['lunven', 'lunsab', 'tutti'].includes(p.giorniApp) ? p.giorniApp : 'lunven', fasce: taglia(p.fasce, 200), durataApp: String(intero(p.durataApp, 5, 240, 30)), ...campiDopoDaValori(p) };
    if (p.azione === 'salva_dati' || p.azione === 'reset_dati') {
      try { const cal = await calendarioUscita(true); await aggiorna(cal.id, { bozzaUscita: p.azione === 'salva_dati' ? valori : null }); } catch (e) { await mostra({ valori, messaggio: `Errore: ${e.message}` }); return true; }
      await mostra(p.azione === 'salva_dati' ? { valori, messaggio: 'Dati salvati: restano qui finché non li azzeri.' } : { valori: {}, messaggio: 'Dati azzerati.' });
      return true;
    }
    if (valori.appuntamenti && valori.fasce && !fasceDa(valori.fasce).length && p.azione !== 'browser') { await mostra({ valori, messaggio: 'Errore: scrivi gli orari da proporre così: 09:00-13:00, 15:00-18:00.' }); return true; }
    const comune = { nonce: p.nonce || '', domande: leggiDomande(valori.domande), mittente: valori.mittente, istruzioni: valori.istruzioni, assistente: valori.assistente, genere: valori.genere, voce: valori.voce, qualita: valori.qualita, volume: valori.volume, ambiente: valori.ambiente, da: leggiNumero(valori.da), fornitore: valori.fornitore || '', dopo: leggiDopo(valori) };
    if (!valori.mittente || !valori.istruzioni) { await mostra({ valori, messaggio: 'Errore: scrivi a nome di chi chiami e le istruzioni.' }); return true; }
    if (valori.appuntamenti) {
      const cal = await calendarioUscita();
      if (!cal || !collegato(cal)) { await mostra({ valori, messaggio: 'Errore: collega prima Google Calendar per poter fissare appuntamenti.' }); return true; }
      comune.agenda = cal.id;
      Object.assign(comune, { giorniApp: valori.giorniApp, fasce: valori.fasce, durataApp: valori.durataApp });
    }
    const avvisa = () => fetch(`${CONFIG.urlVoce}/uscita/${CONFIG.segreto}/avvia`, { method: 'POST', signal: AbortSignal.timeout(8000) }).then((r) => r.text()).catch(() => 'errore');
    try {
      if (p.azione === 'browser') {
        const r = await creaUscita({ ...comune, contatto: '', destinatario: '', stato: 'prova_browser', prova: true, creataIl: new Date().toISOString() });
        await mostra({ valori, link: `${CONFIG.urlVoce}/provauscita/${r.token}` });
        return true;
      }
      if (!comune.da) { await mostra({ valori, messaggio: 'Errore: inserisci il numero da cui chiamare, con il prefisso (+39…).' }); return true; }
      if (p.azione === 'mio') {
        if (p.conferma !== '1') { await mostra({ valori, messaggio: 'Chiamata non avviata: serve la tua conferma. Premi di nuovo il pulsante e conferma.' }); return true; }
        if (await nonceUsato(p.nonce)) { await mostra({ valori, messaggio: 'Richiesta già inviata: non l\'ho ripetuta.' }); return true; }
        const numero = leggiNumero(valori.mio);
        if (!numero) { await mostra({ valori, messaggio: 'Errore: inserisci il tuo numero con il prefisso (+39…).' }); return true; }
        if (numero === comune.da) { await mostra({ valori, messaggio: 'Errore: il numero da cui chiama deve essere il numero Twilio, diverso dal tuo cellulare.' }); return true; }
        await metti([{ nome: '', numero }], { ...comune, prova: true });
        const esito = await avvisa();
        await mostra({ valori, messaggio: /avviata|già/.test(esito) ? 'Sto chiamando il tuo telefono: rispondi tra pochi secondi.' : `Errore: non riesco ad avviare la chiamata (${esito}).` });
        return true;
      }
      if (p.azione === 'avvia') {
        if (p.conferma !== '1') { await mostra({ valori, messaggio: 'Chiamata non avviata: serve la tua conferma. Premi di nuovo il pulsante e conferma.' }); return true; }
        if (await nonceUsato(p.nonce)) { await mostra({ valori, messaggio: 'Richiesta già inviata: non l\'ho ripetuta.' }); return true; }
        const { ok, scartati } = leggiContatti(p.contatti);
        if (p.consenso !== '1') { await mostra({ valori, messaggio: 'Errore: spunta la conferma sul consenso delle persone da chiamare.' }); return true; }
        if (!ok.length) { await mostra({ valori, messaggio: 'Errore: nessun numero valido nell\'elenco.' }); return true; }
        await creaElenco(ok, comune, taglia(p.nomeElenco, 80));
        const esito = await avvisa();
        await mostra({ valori, messaggio: /avviata|già/.test(esito) ? `Elenco di ${ok.length} contatti avviato: le chiamate partono una alla volta${scartati.length ? `, ${scartati.length} righe scartate perché senza numero valido` : ''}.` : `Errore: elenco salvato ma chiamate non avviate (${esito}).` });
        return true;
      }
    } catch (e) { await mostra({ valori, messaggio: `Errore: ${e.message}` }); return true; }
    await mostra({ valori });
    return true;
  }

  // ── Account degli utenti: registrazione, accesso, recupero password ──
  if (percorso === '/registrati') {
    if (req.method !== 'POST') { html(res, paginaAccesso('registrati')); return true; }
    const p = await corpo(req);
    const valori = { nome: taglia(p.nome, 80), email: taglia(p.email, 120) };
    try {
      if (!limite(`reg:${ipDa(req)}`, 5, 3600000)) throw new Error('troppe registrazioni da questa connessione, riprova più tardi');
      if (p.consenso !== '1') throw new Error('devi accettare i Termini e la Privacy');
      if (p.password !== p.password2) throw new Error('le due password non coincidono');
      const { utente, verificaRichiesta } = await registraUtente({ email: p.email, password: p.password, nomeAttivita: p.nome });
      await avvisaAdmin('Nuova registrazione', `Si è registrato un nuovo utente.\n\nAttività: ${valori.nome || '(senza nome)'}\nEmail: ${utente.email}\nData: ${new Date().toLocaleString('it-IT', { timeZone: 'Europe/Rome' })}\n\nPannello admin: ${process.env.URL_PUBBLICO || ''}/admin`).catch(() => {});
      if (verificaRichiesta) html(res, paginaAccesso('avviso', { titolo: 'Controlla la tua email', testo: `Ti abbiamo scritto a ${utente.email}: apri il link per confermare l'indirizzo e attivare l'account.` }));
      else vai(res, `/a/${utente.attivitaToken}`, { 'Set-Cookie': [cookieSessione(utente), SCADE_ADMIN] });
    } catch (e) { html(res, paginaAccesso('registrati', { errore: e.message.charAt(0).toUpperCase() + e.message.slice(1), valori })); }
    return true;
  }
  if (percorso === '/accedi') {
    const gia = await utenteDa(req);
    if (gia?.attivitaToken && req.method !== 'POST') { vai(res, `/a/${gia.attivitaToken}`); return true; }
    if (req.method !== 'POST') { html(res, paginaAccesso('accedi')); return true; }
    const p = await corpo(req);
    try {
      const u = await accedi(p.email, p.password, ipDa(req));
      vai(res, `/a/${u.attivitaToken}`, { 'Set-Cookie': [cookieSessione(u), SCADE_ADMIN] });
    } catch (e) { html(res, paginaAccesso('accedi', { errore: e.message.charAt(0).toUpperCase() + e.message.slice(1), valori: { email: taglia(p.email, 120) } })); }
    return true;
  }
  if (percorso === '/esci') { vai(res, '/', { 'Set-Cookie': [cookieEsci(), SCADE_ADMIN] }); return true; }
  if (percorso === '/password-dimenticata') {
    if (req.method !== 'POST') { html(res, paginaAccesso('dimenticata', { emailAttiva: emailAttiva() })); return true; }
    const p = await corpo(req);
    try {
      const attiva = await richiediReset(p.email, ipDa(req));
      html(res, paginaAccesso('dimenticata', { emailAttiva: attiva, ok: attiva ? 'Se l\'email è registrata, ti abbiamo mandato il link. Controlla anche lo spam.' : '' }));
    } catch (e) { html(res, paginaAccesso('dimenticata', { emailAttiva: emailAttiva(), errore: e.message.charAt(0).toUpperCase() + e.message.slice(1) })); }
    return true;
  }
  const mr = /^\/reimposta\/([a-f0-9]+)$/.exec(percorso);
  if (mr) {
    if (!(await utentePerReset(mr[1]))) { html(res, paginaAccesso('avviso', { titolo: 'Link non valido', testo: 'Il link è scaduto o già usato. Chiedine uno nuovo dalla pagina di recupero.' })); return true; }
    if (req.method !== 'POST') { html(res, paginaAccesso('reimposta', { token: mr[1] })); return true; }
    const p = await corpo(req);
    try {
      if (p.password !== p.password2) throw new Error('le due password non coincidono');
      await reimposta(mr[1], p.password);
      html(res, paginaAccesso('avviso', { titolo: 'Password cambiata', testo: 'Ora puoi accedere con la nuova password.' }));
    } catch (e) { html(res, paginaAccesso('reimposta', { token: mr[1], errore: e.message.charAt(0).toUpperCase() + e.message.slice(1) })); }
    return true;
  }
  const mv = /^\/verifica\/([a-f0-9]+)$/.exec(percorso);
  if (mv && req.method === 'GET') {
    const u = await verificaEmail(mv[1]);
    html(res, u ? paginaAccesso('avviso', { titolo: 'Email confermata', testo: 'Il tuo account è attivo: ora puoi accedere.' }) : paginaAccesso('avviso', { titolo: 'Link non valido', testo: 'Il link è scaduto o già usato. Prova ad accedere: ti mandiamo un nuovo link.' }));
    return true;
  }

  // ── Pagamenti Stripe: webhook (rete di sicurezza) e acquisto ──
  if (req.method === 'POST' && percorso === '/stripe/webhook') {
    try {
      const raw = await corpo(req).catch(() => ({}));
      // Il corpo può arrivare già letto come testo JSON: si legge solo l'id della sessione e si verifica tutto direttamente su Stripe
      const ev = typeof req.body === 'object' && req.body && !Buffer.isBuffer(req.body) && req.body.data ? req.body : (() => { try { return JSON.parse(Object.keys(raw)[0] || '{}'); } catch { return {}; } })();
      const o = ev.data?.object || {};
      if (pagamentiAttivi()) {
        if (['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(ev.type)) { await accreditaSessione(o.id); await sincronizzaSessioneNumero(o.id); }
        else if (String(ev.type).startsWith('customer.subscription.')) await sincronizzaAbbonamento(o.id);
        else if (['invoice.paid', 'invoice.payment_failed'].includes(ev.type) && o.subscription) await sincronizzaAbbonamento(o.subscription);
      }
    } catch (e) { console.error('webhook stripe:', e.message); }
    risposta(res, 200, 'text/plain', 'ok');
    return true;
  }
  const mn = /^\/a\/([a-f0-9]+)\/numero$/.exec(percorso);
  if (mn && req.method === 'POST') {
    const a = await perToken(mn[1]);
    if (!a || a.riga || !a.proprietario) { risposta(res, 404, 'text/plain', 'Pagina non trovata'); return true; }
    const u = await utenteDa(req);
    if (u?.id !== a.proprietario) { vai(res, '/accedi'); return true; }
    try {
      if (!pagamentiAttivi()) throw new Error('i pagamenti non sono ancora attivi');
      const p = await corpo(req);
      // si possono comprare altri numeri quando si vuole: ognuno ha il suo abbonamento
      if (p.azione === 'acquista') { vai(res, await creaCheckoutNumero(a, u.email, NUMERI[p.tipo] ? p.tipo : 'it')); return true; }
      if (p.azione === 'disdici' || p.azione === 'riattiva') { await cambiaDisdetta(a, p.sub, p.azione === 'disdici'); vai(res, `/a/${a.token}?numero=${p.azione}`); return true; }
      if (p.azione === 'cancella') { await cancellaAbbonamento(a, p.sub); vai(res, `/a/${a.token}?numero=cancella`); return true; }
      if (p.azione === 'rilascia') { // numero dato dall'amministratore (senza abbonamento attivo): l'utente può rinunciarci
        const n = taglia(p.numero, 20);
        if (abbonamentiDi(a).some((s) => abbonamentoAttivo(s) && s.numero === n)) throw new Error('questo numero ha un abbonamento attivo: disdicilo o cancellalo');
        await togliNumero(a, n); vai(res, `/a/${a.token}?numero=rilasciato`); return true;
      }
      if (p.azione === 'rimuovi') { await rimuoviAbbonamento(a, p.sub); vai(res, `/a/${a.token}?numero=rimosso`); return true; }
      throw new Error('azione non valida');
    } catch (e) { html(res, paginaAzienda(a, { admin: false, utente: u, messaggio: `Errore: ${e.message}` })); }
    return true;
  }
  const mq = /^\/a\/([a-f0-9]+)\/acquista$/.exec(percorso);
  if (mq && req.method === 'POST') {
    const a = await perToken(mq[1]);
    if (!a || a.riga) { risposta(res, 404, 'text/plain', 'Pagina non trovata'); return true; }
    const u = await utenteDa(req);
    if (a.proprietario ? u?.id !== a.proprietario : false) { vai(res, '/accedi'); return true; }
    try {
      if (!pagamentiAttivi()) throw new Error('i pagamenti non sono ancora attivi');
      const p = await corpo(req);
      vai(res, await creaCheckout(a, Number(p.pacchetto), u?.email));
    } catch (e) { html(res, paginaAzienda(a, { admin: false, utente: a.proprietario ? await utentePerId(a.proprietario) : null, messaggio: `Errore: ${e.message}` })); }
    return true;
  }

  // ── Chiamate in uscita dell'attività: /a/<token>/uscita ──
  const mu = /^\/a\/([a-f0-9]+)\/uscita$/.exec(percorso);
  if (mu) {
    const a0 = await perToken(mu[1]);
    if (!a0 || a0.riga) { risposta(res, 404, 'text/plain', 'Pagina non trovata'); return true; }
    if (a0.proprietario && !èAdmin(req) && (await utenteDa(req))?.id !== a0.proprietario) { vai(res, '/accedi'); return true; }
    const mostra = async (extra = {}) => {
      const a = await perToken(mu[1]);
      if (esitoRiuscito(req, extra)) {
        if (extra.valori) await aggiorna(a.id, { bozzaUscita: extra.valori }).catch(() => {});
        vai(res, `${percorso}?msg=${encodeURIComponent(extra.messaggio)}`); return;
      }
      html(res, paginaUscitaUtente(a, (await elencaUscite(300)).filter((r) => r.proprietario === a.id), { elenchi: await elenchiDi(a.id), attivitaUtente: a.proprietario ? (await elenca()).filter((x) => x.proprietario === a.proprietario).map((x) => ({ token: x.token, nome: x.nome, numero: x.numero })) : [{ token: a.token, nome: a.nome, numero: a.numero }], valori: a.bozzaUscita || {}, messaggio: url.searchParams.get('msg') || '', ...extra }));
    };
    if (req.method === 'GET' && url.searchParams.get('live')) { risposta(res, 200, 'application/json; charset=utf-8', inDiretta([...(await elencaUscite(300)), ...(await elencaRighe('diretta', 50))].filter((r) => r.proprietario === a0.id)), { 'Cache-Control': 'no-store' }); return true; }
    if (req.method !== 'POST') { await mostra(); return true; }
    const p = await corpo(req);
    if (p.azione === 'riaggancia') { const rr = await perId(taglia(p.id, 30)); risposta(res, 200, 'text/plain; charset=utf-8', rr && rr.proprietario === a0.id ? await chiudiChiamata(rr.id) : 'chiamata non trovata'); return true; }
    if (p.azione === 'invia_email') { const rr = await perId(taglia(p.id, 30)); const esito = rr && rr.riga === 'uscita' && rr.proprietario === a0.id ? await mandaEmail(rr.id, p.email) : 'chiamata non trovata'; await mostra({ messaggio: esito === 'ok' ? 'Email inviata.' : `Errore: ${esito}` }); return true; }
    if (/^elenco_/.test(p.azione || '')) { const m = await gestisciElenco(taglia(p.id, 30), p.azione.slice(7), a0.id); if (p.azione === 'elenco_riprendi') await avvisaCoda(); await mostra({ messaggio: m }); return true; }
    if (p.azione === 'elimina' || p.azione === 'pulisci') {
      let n = 0;
      const righe = p.azione === 'elimina' ? [await perId(taglia(p.id, 30))] : await elencaUscite(300);
      for (const r of righe) if (r && r.riga === 'uscita' && r.proprietario === a0.id && !['in_coda', 'in_corso'].includes(r.stato)) { await elimina(r.id); n++; }
      await mostra({ messaggio: n ? (n === 1 ? 'Chiamata eliminata.' : `${n} chiamate eliminate.`) : 'Niente da eliminare: le chiamate in coda o in corso restano.' });
      return true;
    }
    const a = a0;
    const valori = { istruzioni: taglia(p.istruzioni, 20000), domande: String(p.domande || '').slice(0, 4000), assistente: taglia(p.assistente, 30) || 'Giulia', genere: p.genere === 'm' ? 'm' : 'f', voce: taglia(p.voce, 20) || 'marin', qualita: p.qualita === 'alta' ? 'alta' : 'standard', volume: ['alto', 'massimo'].includes(p.volume) ? p.volume : 'normale', ambiente: ['rumoroso', 'molto'].includes(p.ambiente) ? p.ambiente : 'normale', appuntamenti: p.appuntamenti === '1' && collegato(a) ? '1' : '', mio: taglia(p.mio, 25), da: numeriDi(a0).includes(taglia(p.da, 20)) ? taglia(p.da, 20) : '', contatti: String(p.contatti || '').slice(0, 100000), giorniApp: ['lunven', 'lunsab', 'tutti'].includes(p.giorniApp) ? p.giorniApp : 'lunven', fasce: taglia(p.fasce, 200), durataApp: String(intero(p.durataApp, 5, 240, 30)), dup: ['salta', 'includi'].includes(p.dup) ? p.dup : 'chiedi', ...campiDopoDaValori(p) };
    if (p.azione === 'salva_dati' || p.azione === 'reset_dati') {
      try { await aggiorna(a.id, { bozzaUscita: p.azione === 'salva_dati' ? valori : null }); } catch (e) { await mostra({ valori, messaggio: `Errore: ${e.message}` }); return true; }
      await mostra(p.azione === 'salva_dati' ? { valori, messaggio: 'Dati salvati: restano qui finché non li azzeri.' } : { valori: {}, messaggio: 'Dati azzerati.' });
      return true;
    }
    if (valori.appuntamenti && valori.fasce && !fasceDa(valori.fasce).length && p.azione !== 'browser') { await mostra({ valori, messaggio: 'Errore: scrivi gli orari da proporre così: 09:00-13:00, 15:00-18:00.' }); return true; }
    const comune = { nonce: p.nonce || '', proprietario: a.id, mittente: a.nome, istruzioni: valori.istruzioni, domande: leggiDomande(valori.domande), assistente: valori.assistente, genere: valori.genere, voce: valori.voce, qualita: valori.qualita, volume: valori.volume, ambiente: valori.ambiente, da: leggiNumero(valori.da || a.numero), dopo: leggiDopo(valori) };
    if (valori.appuntamenti) { comune.agenda = a.id; Object.assign(comune, { giorniApp: valori.giorniApp, fasce: valori.fasce, durataApp: valori.durataApp }); }
    if (a.tipo === 'vendita') { // attività di vendita: catalogo, preventivo e (se c'è il calendario) appuntamento con il titolare
      comune.vendita = a.id;
      if (!comune.agenda && collegato(a)) comune.agenda = a.id;
      if (!comune.istruzioni) comune.istruzioni = COPIONI.vendita.istruzioni;
    }
    if (!comune.istruzioni) { await mostra({ valori, messaggio: 'Errore: scrivi le istruzioni per la chiamata.' }); return true; }
    // la prova nel browser non usa il numero: bastano i crediti; per le chiamate vere serve anche il numero
    const blocco = p.azione === 'browser' ? bloccoProva(a, 'uscita', valori.qualita) : bloccoUso(a, 'uscita', valori.qualita);
    if (blocco) { await mostra({ valori, messaggio: `Errore: ${MOTIVI[blocco]}` }); return true; }
    const avvisa = () => fetch(`${CONFIG.urlVoce}/uscita/${CONFIG.segreto}/avvia`, { method: 'POST', signal: AbortSignal.timeout(8000) }).then((r) => r.text()).catch(() => 'errore');
    try {
      if (p.azione === 'browser') {
        const r = await creaUscita({ ...comune, contatto: '', destinatario: '', stato: 'prova_browser', prova: true, creataIl: new Date().toISOString() });
        await mostra({ valori, link: `${CONFIG.urlVoce}/provauscita/${r.token}` });
        return true;
      }
      if (!comune.da) { await mostra({ valori, messaggio: 'Errore: l\'attività non ha ancora un numero di telefono collegato.' }); return true; }
      if (p.azione === 'mio') {
        if (p.conferma !== '1') { await mostra({ valori, messaggio: 'Chiamata non avviata: serve la tua conferma. Premi di nuovo il pulsante e conferma.' }); return true; }
        if (await nonceUsato(p.nonce)) { await mostra({ valori, messaggio: 'Richiesta già inviata: non l\'ho ripetuta.' }); return true; }
        const numero = leggiNumero(valori.mio);
        if (!numero) { await mostra({ valori, messaggio: 'Errore: inserisci il tuo numero con il prefisso (+39…).' }); return true; }
        if (numero === comune.da) { await mostra({ valori, messaggio: 'Errore: il tuo cellulare deve essere diverso dal numero dell\'attività.' }); return true; }
        await metti([{ nome: '', numero }], { ...comune, prova: true });
        const esito = await avvisa();
        await mostra({ valori, messaggio: /avviata|già/.test(esito) ? 'Sto chiamando il tuo telefono: rispondi tra pochi secondi.' : `Errore: non riesco ad avviare la chiamata (${esito}).` });
        return true;
      }
      if (p.azione === 'avvia') {
        if (p.conferma !== '1') { await mostra({ valori, messaggio: 'Chiamata non avviata: serve la tua conferma. Premi di nuovo il pulsante e conferma.' }); return true; }
        if (await nonceUsato(p.nonce)) { await mostra({ valori, messaggio: 'Richiesta già inviata: non l\'ho ripetuta.' }); return true; }
        const { ok, scartati, doppi } = leggiContatti(p.contatti);
        if (p.consenso !== '1') { await mostra({ valori, messaggio: 'Errore: spunta la conferma sul consenso delle persone da chiamare.' }); return true; }
        if (!ok.length) { await mostra({ valori, messaggio: 'Errore: nessun numero valido nell\'elenco.' }); return true; }
        let daChiamare = ok, nota = '';
        if (a.tipo === 'vendita') { // controllo doppioni e già chiamati prima di partire
          const prep = await preparaElencoVendita(ok, doppi, a.id, valori.dup);
          if (prep.ferma) { await mostra({ valori, messaggio: prep.messaggio }); return true; }
          daChiamare = prep.daChiamare; nota = prep.messaggio;
          if (!daChiamare.length) { await mostra({ valori, messaggio: `Errore: nessun numero da chiamare.${nota}` }); return true; }
        }
        await creaElenco(daChiamare, comune, taglia(p.nomeElenco, 80));
        const esito = await avvisa();
        await mostra({ valori, messaggio: /avviata|già/.test(esito) ? `Elenco di ${daChiamare.length} contatti avviato: le chiamate partono una alla volta${scartati.length ? `, ${scartati.length} righe scartate perché senza numero valido` : ''}.${nota}` : `Errore: elenco salvato ma chiamate non avviate (${esito}).` });
        return true;
      }
    } catch (e) { await mostra({ valori, messaggio: `Errore: ${e.message}` }); return true; }
    await mostra({ valori });
    return true;
  }

  // ── Preventivi (tipo Vendita): l'amministratore li vede tutti, l'utente solo quelli delle sue attività ──
  const azionePreventivi = async (p, filtro, tuttiOk) => {
    const id = taglia(p.id, 40);
    if (p.azione === 'reinvia') {
      const r = await perId(id);
      if (!r || r.riga !== 'preventivo' || (!tuttiOk && r.attivita !== filtro.attivita)) return 'Errore: preventivo non trovato';
      // la posta sta sul server delle chiamate: se il pannello gira altrove (Vercel) si passa da lì
      const e = emailAttiva() ? await spedisciPreventivo(id, { force: true }) : await fetch(`${CONFIG.urlVoce}/preventivi/${CONFIG.segreto}/reinvia?id=${encodeURIComponent(id)}`, { method: 'POST', signal: AbortSignal.timeout(25000) }).then(async (x) => { const t = await x.text(); return t === 'ok' ? { ok: true } : { ok: false, errore: t.slice(0, 120) }; }).catch(() => ({ ok: false, errore: 'il server delle chiamate non risponde' }));
      return e.ok ? 'Preventivo inviato.' : `Errore: invio non riuscito (${e.errore})`;
    }
    if (p.azione === 'stato') {
      const e = await cambiaStato(id, p.stato, { attivita: filtro.attivita, tutti: tuttiOk });
      return e === 'ok' ? 'Stato aggiornato.' : `Errore: ${e}`;
    }
    return '';
  };
  // Apertura e modifica di un preventivo (amministratore o proprietario)
  const mpm = /^\/(admin|a\/([a-f0-9]+))\/preventivi\/(prev-\d{4}-\d+)$/.exec(percorso);
  if (mpm) {
    const admin = mpm[1] === 'admin';
    let a = null;
    if (admin) { if (!èAdmin(req)) { vai(res, '/admin'); return true; } }
    else {
      a = await perToken(mpm[2]);
      if (!a || a.riga) { risposta(res, 404, 'text/plain', 'Pagina non trovata'); return true; }
      if (a.proprietario && !èAdmin(req) && (await utenteDa(req))?.id !== a.proprietario) { vai(res, '/accedi'); return true; }
    }
    const base = admin ? '/admin/preventivi' : `/a/${a.token}/preventivi`;
    const filtro = { attivita: a?.id || '', tutti: admin };
    const r0 = await perId(mpm[3]);
    if (!r0 || r0.riga !== 'preventivo' || (!admin && r0.attivita !== a.id)) { risposta(res, 404, 'text/plain', 'Preventivo non trovato'); return true; }
    let msg = url.searchParams.get('msg') || '';
    if (req.method === 'POST') {
      const p = await corpo(req);
      const m = await modificaPreventivo(r0.id, p, filtro);
      if (m.errore) msg = `Errore: ${m.errore}`;
      else if (p.azione === 'salva_invia') {
        const e = emailAttiva() ? await spedisciPreventivo(r0.id, { force: true }) : await fetch(`${CONFIG.urlVoce}/preventivi/${CONFIG.segreto}/reinvia?id=${encodeURIComponent(r0.id)}`, { method: 'POST', signal: AbortSignal.timeout(25000) }).then(async (x) => { const t = await x.text(); return t === 'ok' ? { ok: true } : { ok: false, errore: t.slice(0, 120) }; }).catch(() => ({ ok: false, errore: 'il server delle chiamate non risponde' }));
        msg = e.ok ? 'Salvato e inviato.' : `Errore: salvato, ma invio non riuscito (${e.errore})`;
      } else msg = 'Salvato.';
      if (!msg.startsWith('Errore')) { vai(res, `${base}/${r0.id}?msg=${encodeURIComponent(msg)}`); return true; }
    }
    html(res, paginaPreventivoModifica(await perId(r0.id), base, { admin, messaggio: msg }));
    return true;
  }

  if (percorso === '/admin/preventivi.csv' && req.method === 'GET') {
    if (!èAdmin(req)) { vai(res, '/admin'); return true; }
    risposta(res, 200, 'text/csv; charset=utf-8', csvPreventivi(await preventiviDi({ tutti: true })), { 'Content-Disposition': `attachment; filename="preventivi-${new Date().toISOString().slice(0, 10)}.csv"` });
    return true;
  }
  if (percorso === '/admin/preventivi') {
    if (!èAdmin(req)) { vai(res, '/admin'); return true; }
    let msg = url.searchParams.get('msg') || '';
    if (req.method === 'POST') { const p = await corpo(req); msg = await azionePreventivi(p, {}, true); if (msg && !msg.startsWith('Errore')) { vai(res, `/admin/preventivi?msg=${encodeURIComponent(msg)}`); return true; } }
    html(res, paginaPreventivi(null, await preventiviDi({ tutti: true }), { admin: true, messaggio: msg }));
    return true;
  }
  const mpv = /^\/a\/([a-f0-9]+)\/preventivi(\.csv)?$/.exec(percorso);
  if (mpv) {
    const a = await perToken(mpv[1]);
    if (!a || a.riga) { risposta(res, 404, 'text/plain', 'Pagina non trovata'); return true; }
    const admin = èAdmin(req);
    if (a.proprietario && !admin && (await utenteDa(req))?.id !== a.proprietario) { vai(res, '/accedi'); return true; }
    if (mpv[2]) {
      risposta(res, 200, 'text/csv; charset=utf-8', csvPreventivi(await preventiviDi({ attivita: a.id })), { 'Content-Disposition': `attachment; filename="preventivi-${new Date().toISOString().slice(0, 10)}.csv"` });
      return true;
    }
    let msg = url.searchParams.get('msg') || '';
    if (req.method === 'POST') { const p = await corpo(req); msg = await azionePreventivi(p, { attivita: a.id }, false); if (msg && !msg.startsWith('Errore')) { vai(res, `/a/${a.token}/preventivi?msg=${encodeURIComponent(msg)}`); return true; } }
    html(res, paginaPreventivi(a, await preventiviDi({ attivita: a.id }), { admin: false, messaggio: msg }));
    return true;
  }

  // ── Scheda del cliente: /a/<token> ──
  const m = /^\/a\/([a-f0-9]+)$/.exec(percorso);
  if (m) {
    let a = await perToken(m[1]);
    if (!a || a.riga) { risposta(res, 404, 'text/plain', 'Pagina non trovata'); return true; }
    // chi è entrato con il proprio account vede la scheda da utente anche se nello stesso browser c'è l'accesso da amministratore
    const sessioneUtente = a.proprietario ? await utenteDa(req) : null;
    const èProprietario = Boolean(sessioneUtente && sessioneUtente.id === a.proprietario);
    const vistaUtente = url.searchParams.get('vista') === 'utente';
    // la scheda di un utente registrato si apre da amministratore solo dall'elenco admin (?admin=1): un link diretto è sempre la vista utente
    const admin = èAdmin(req) && !èProprietario && !vistaUtente && (!a.proprietario || url.searchParams.get('admin') === '1');
    if (a.proprietario && !admin && !èProprietario && !(vistaUtente && èAdmin(req) && url.searchParams.get('admin') === '1')) { vai(res, '/accedi'); return true; }
    const utente = a.proprietario ? await utentePerId(a.proprietario) : null;
    if (req.method === 'POST') {
      let nuova = a; let msg = 'Salvato.';
      const p = await corpo(req);
      if (p.azione === 'crediti') {
        if (!admin) { risposta(res, 403, 'text/plain; charset=utf-8', 'Solo l\'amministratore'); return true; }
        try {
          if (p.op === 'illimitato') { nuova = await impostaPiano(a.id, 'illimitato'); msg = 'Attività resa illimitata.'; }
          else if (p.op === 'crediti') { nuova = await impostaPiano(a.id, 'crediti'); msg = 'Ora usa i crediti: saldo a zero, aggiungine.'; }
          else { const n = Math.abs(Math.trunc(Number(String(p.crediti).replace(/\D/g, '')) || 0)); nuova = await regola(a.id, p.op === 'togli' ? -n : n, taglia(p.nota, 80)); msg = p.op === 'togli' ? `Tolti ${n} crediti.` : `Aggiunti ${n} crediti.`; }
        } catch (e) { msg = `Errore: ${e.message}`; }
        html(res, paginaAzienda(nuova || a, { admin, messaggio: msg, utente }));
        return true;
      }
      if (['admin_numero', 'admin_togli', 'admin_disdici', 'admin_riattiva', 'admin_cancella'].includes(p.azione)) {
        if (!admin) { risposta(res, 403, 'text/plain; charset=utf-8', 'Solo l\'amministratore'); return true; }
        try {
          if (p.azione === 'admin_numero') { nuova = await assegnaNumero(a, p.sub, p.numero); msg = 'Numero collegato all\'abbonamento.'; }
          else if (p.azione === 'admin_togli') { nuova = await togliNumero(a, p.numero); msg = 'Numero tolto.'; }
          else if (p.azione === 'admin_cancella') { nuova = await cancellaAbbonamento(a, p.sub); msg = 'Abbonamento cancellato subito.'; }
          else { nuova = await cambiaDisdetta(a, p.sub, p.azione === 'admin_disdici'); msg = p.azione === 'admin_disdici' ? 'Abbonamento disdetto: resta attivo fino a fine periodo.' : 'Disdetta annullata.'; }
        } catch (e) { msg = `Errore: ${e.message}`; }
        html(res, paginaAzienda(nuova || a, { admin, messaggio: msg, utente }));
        return true;
      }
      if (p.azione === 'resetlink') {
        if (!admin || !utente) { risposta(res, 403, 'text/plain; charset=utf-8', 'Solo l\'amministratore'); return true; }
        html(res, paginaAzienda(a, { admin, utente, linkReset: await creaLinkReset(utente), messaggio: 'Link creato.' }));
        return true;
      }
      try {
        nuova = (await salvaDalForm(a, p, admin)) || a;
        // numero appena assegnato a un utente registrato: gli scrivo che è pronto
        if (admin && utente?.email && nuova.numero && nuova.numero !== a.numero && !emailAttiva()) msg = 'Salvato. La posta non è configurata: avvisa l\'utente a mano.';
        else if (admin && utente?.email && nuova.numero && nuova.numero !== a.numero) {
          await inviaEmail(utente.email, 'Il tuo numero è attivo', `Ciao,\n\nil tuo numero di telefono è pronto: ${nuova.numero}\n\nOra puoi usare il tuo assistente. Prima prova a parlargli dal browser e controlla le informazioni sulla tua attività, poi comunica il numero ai tuoi clienti.\n\nLa tua area: ${CONFIG.urlPubblico}/a/${nuova.token}`).then(() => { msg = 'Salvato. Ho inviato all\'utente l\'email: il numero è attivo.'; }).catch((e) => { console.error('email numero attivo:', e.message); msg = `Salvato, ma l'email all'utente non è partita: ${e.message}`; });
        }
      } catch (e) { msg = numeroUsato(e) ? 'Questo numero è già assegnato a un\'altra attività.' : `Errore: ${e.message}`; }
      html(res, paginaAzienda(nuova, { admin, messaggio: msg, utente }));
      return true;
    }
    const q = url.searchParams;
    let pag = '';
    if (q.get('pagato') && q.get('sid')) {
      try { const n = await accreditaSessione(q.get('sid')); pag = n ? `Pagamento ricevuto: ${n} crediti aggiunti.` : 'Pagamento ricevuto: i crediti sono già nel tuo saldo.'; } catch (e) { pag = 'Pagamento ricevuto: i crediti arrivano tra pochi istanti, ricarica la pagina.'; }
      a = await perToken(m[1]) || a;
    } else if (q.get('numero') === 'ok' && q.get('sid')) {
      try { await sincronizzaSessioneNumero(q.get('sid')); pag = 'Pagamento ricevuto: stiamo attivando il tuo numero.'; } catch { pag = 'Pagamento ricevuto: il numero risulterà attivo tra pochi istanti, ricarica la pagina.'; }
      a = await perToken(m[1]) || a;
    } else if (q.get('numero') === 'disdici') pag = 'Disdetta registrata: il numero resta attivo fino alla fine del periodo già pagato.';
    else if (q.get('numero') === 'riattiva') pag = 'Abbonamento riattivato.';
    else if (q.get('numero') === 'cancella') pag = 'Abbonamento cancellato: il numero non è più attivo.';
    else if (q.get('numero') === 'rilasciato') pag = 'Numero rilasciato.';
    else if (q.get('numero') === 'rimosso') pag = 'Abbonamento tolto dall\'elenco.';
    else if (q.get('annullato')) pag = 'Pagamento annullato: non è stato addebitato nulla.';
    html(res, paginaAzienda(a, { admin, utente, messaggio: pag || (q.get('ok') ? 'Google Calendar collegato.' : q.get('errore') ? 'Collegamento non riuscito, riprova.' : '') }));
    return true;
  }

  // ── Google Calendar ──
  if (req.method === 'GET' && percorso === '/google/collega') {
    const a = await perToken(url.searchParams.get('t'));
    if (!a || !googleConfigurato()) { risposta(res, 404, 'text/plain', 'Non disponibile'); return true; }
    vai(res, urlAutorizzazione(a.token));
    return true;
  }
  if (req.method === 'GET' && percorso === '/google/callback') {
    const a = await perToken(url.searchParams.get('state'));
    if (!a) { risposta(res, 400, 'text/plain', 'Richiesta non valida'); return true; }
    const dopo = a.riga === 'calendario_uscita' ? '/admin/uscita' : `/a/${a.token}`;
    if (!url.searchParams.get('code')) { vai(res, `${dopo}?errore=1`); return true; }
    try { await collega(a, url.searchParams.get('code')); } catch (e) { console.error(e.message); vai(res, `${dopo}?errore=1`); return true; }
    vai(res, `${dopo}?ok=1`);
    return true;
  }

  return false;
}
