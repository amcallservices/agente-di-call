// Prove senza telefono né chiavi: fusi orari, calcolo degli orari liberi, prompt.
import assert from 'node:assert/strict';

// Nei test la rilettura dell'email è già avvenuta: lo strumento invia solo l'indirizzo che ha fatto rileggere
const prepV = async (a, v, args, ch, ctx) => { const V = await import('../src/vendita.mjs'); const { emailPulita } = await import('../src/dopo.mjs'); if (ch && args.email_riconfermata === true && ch.emailLetta === undefined) ch.emailLetta = emailPulita(args.email).replace(/[.\-_+]+$/, ''); return V.preparaPreventivo(a, v, args, ch, ctx); };
import { rmSync } from 'node:fs';
rmSync('/tmp/prove-receptionist', { recursive: true, force: true }); // ogni prova parte da un archivio vuoto
process.env.CARTELLA_DATI = '/tmp/prove-receptionist';
const { localeAUtc, giornoSettimana, dataParlata, oggiIso } = await import('../src/tempo.mjs');
const { calcolaSlot, scegliSlot } = await import('../src/slot.mjs');
const { nuovaAzienda } = await import('../src/modelli.mjs');
const { istruzioni, strumenti, saluto } = await import('../src/persona.mjs');

// fuso: dicembre = UTC+1, luglio = UTC+2 (e il cambio ora legale non rompe nulla)
assert.equal(localeAUtc(2026, 12, 4, 9, 0, 'Europe/Rome').toISOString(), '2026-12-04T08:00:00.000Z');
assert.equal(localeAUtc(2026, 7, 4, 9, 0, 'Europe/Rome').toISOString(), '2026-07-04T07:00:00.000Z');
assert.equal(localeAUtc(2026, 3, 29, 10, 0, 'Europe/Rome').toISOString(), '2026-03-29T08:00:00.000Z');
assert.equal(giornoSettimana('2026-12-04'), 5);
assert.equal(dataParlata('2026-12-04'), 'venerdì 4 dicembre');

// parrucchiere: capacità 2, 30 minuti, dalle 9 alle 13
const a = nuovaAzienda({ nome: 'Salone Prova', tipo: 'parrucchiere' });
const adesso = new Date('2026-12-03T10:00:00Z');
const giorno = '2026-12-04';
const ev = (h, m, durMin) => { const i = localeAUtc(2026, 12, 4, h, m, a.fuso); return { inizio: i, fine: new Date(i.getTime() + durMin * 60000) }; };

let slot = calcolaSlot({ azienda: a, data: giorno, durata: 30, adesso });
assert.equal(slot[0].ora, '09:00');
assert.ok(slot.some((s) => s.ora === '12:30'), 'ultimo slot del mattino 12:30');
assert.ok(!slot.some((s) => s.ora === '13:00'), 'non si sfora la chiusura');
assert.ok(!slot.some((s) => s.ora === '13:30'), 'pausa pranzo');
assert.ok(slot.some((s) => s.ora === '14:30'));

// un evento a 09:00: capacità 2 → ancora libero; due eventi → occupato
slot = calcolaSlot({ azienda: a, data: giorno, durata: 30, eventi: [ev(9, 0, 30)], adesso });
assert.equal(slot[0].ora, '09:00');
slot = calcolaSlot({ azienda: a, data: giorno, durata: 30, eventi: [ev(9, 0, 30), ev(9, 0, 60)], adesso });
assert.equal(slot[0].ora, '09:30', 'alle 09:00 e 09:15 si sovrappongono due eventi, alle 09:30 solo uno');

// evento che si sovrappone parzialmente (09:15-09:45) con capacità 1
const b = { ...a, capacita: 1 };
slot = calcolaSlot({ azienda: b, data: giorno, durata: 30, eventi: [ev(9, 15, 30)], adesso });
assert.ok(!slot.some((s) => ['09:00', '09:15', '09:30'].includes(s.ora)));
assert.ok(slot.some((s) => s.ora === '09:45'));

// giorno chiuso (domenica) e tutto il giorno occupato
assert.equal(calcolaSlot({ azienda: a, data: '2026-12-06', durata: 30, adesso }).length, 0);
assert.equal(calcolaSlot({ azienda: a, data: giorno, durata: 30, eventi: [{ tuttoIlGiorno: true, inizio: new Date(), fine: new Date() }], adesso }).length, 0);

// preavviso: adesso = 08:30 locale di quel giorno, preavviso 60 → niente prima delle 09:30
const quasi = localeAUtc(2026, 12, 4, 8, 30, a.fuso);
slot = calcolaSlot({ azienda: a, data: giorno, durata: 30, adesso: quasi });
assert.equal(slot[0].ora, '09:30');

// scelta degli orari da proporre
const tutti = calcolaSlot({ azienda: a, data: giorno, durata: 30, adesso });
assert.ok(scegliSlot(tutti).length <= 5);
const vicini = scegliSlot(tutti, '15:00');
assert.ok(vicini.includes('15:00') && vicini.length === 4);

// prompt e strumenti per ogni tipo
for (const tipo of ['generico', 'medico', 'parrucchiere', 'ristorante', 'officina']) {
  const x = nuovaAzienda({ nome: 'Prova', tipo });
  const p = istruzioni(x, { chiamante: '+393331234567' });
  assert.ok(p.includes('controlla_disponibilita') && p.includes('Prova'));
  assert.equal(strumenti(x).length, 3);
  assert.ok(saluto(x).includes('assistente virtuale'));
}
assert.ok(istruzioni(nuovaAzienda({ nome: 'X', tipo: 'medico' })).includes('112'));
assert.ok(istruzioni(nuovaAzienda({ nome: 'X', tipo: 'ristorante' })).includes('persone'));
console.log('✅ tutte le prove passate; oggi per Roma è', oggiIso('Europe/Rome'));

// ── Domande ai clienti ──
{
  const { leggiDomande } = await import('../src/rotte-pannello.mjs');
  const { istruzioni, strumenti } = await import('../src/persona.mjs');
  const d = leggiDomande('Ha allergie? | o\nTavolo fuori? | f\n\nSenza tipo');
  assert.deepEqual(d, [{ testo: 'Ha allergie?', obbligatoria: true }, { testo: 'Tavolo fuori?', obbligatoria: false }, { testo: 'Senza tipo', obbligatoria: true }]);
  assert.equal(leggiDomande(Array.from({ length: 30 }, (_, i) => `d${i}`).join('\n')).length, 20);
  assert.equal(leggiDomande('').length, 0);
  const { nuovaAzienda } = await import('../src/modelli.mjs');
  const a = nuovaAzienda({ nome: 'X', tipo: 'ristorante' });
  assert.ok(!istruzioni(a).includes('Domande da fare'), 'senza domande nessuna sezione');
  assert.ok(istruzioni({ ...a, domande: d }).includes('Ha allergie?'));
  const t = strumenti({ ...a, domande: d }).find((x) => x.name === 'prenota');
  assert.ok(t.parameters.properties.risposte);
  assert.ok(!strumenti(a).find((x) => x.name === 'prenota').parameters.properties.risposte);
  console.log('✅ domande ok');
}

// ── Prezzi dei servizi ──
{
  const { leggiServizi } = await import('../src/rotte-pannello.mjs');
  const { istruzioni } = await import('../src/persona.mjs');
  const { nuovaAzienda } = await import('../src/modelli.mjs');
  const s = leggiServizi('Taglio | 30 | 25\nColore | 90\nMenu | 60 | da 30');
  assert.deepEqual(s.map((x) => x.prezzo), ['25', '', 'da 30']);
  const r = nuovaAzienda({ nome: 'R', tipo: 'ristorante' });
  const t = istruzioni({ ...r, servizi: [{ nome: 'Tavolo', durata: 90, prezzo: '35' }] });
  assert.ok(t.includes('prezzo 35 € a persona') && t.includes('# Prezzi'));
  assert.ok(!istruzioni(r).includes('# Prezzi'));
  console.log('✅ prezzi ok');
}

// ── Tipo personalizzato ──
{
  const { nuovaAzienda, conPrenotazioni } = await import('../src/modelli.mjs');
  const { istruzioni, strumenti } = await import('../src/persona.mjs');
  const a = { ...nuovaAzienda({ nome: 'Scuola di chitarra', tipo: 'personalizzato' }), compito: 'Insegna i primi tre accordi di chitarra.' };
  assert.equal(conPrenotazioni(a), false);
  const p = istruzioni(a);
  assert.ok(p.includes('Insegna i primi tre accordi') && p.includes('termina_chiamata'));
  assert.ok(!p.includes('controlla_disponibilita') && !p.includes('Orari di apertura') && !p.includes('Disponibilità'));
  assert.deepEqual(strumenti(a).map((t) => t.name), ['termina_chiamata']);
  const b = { ...a, prenotazioni: true };
  assert.equal(strumenti(b).length, 3);
  assert.ok(istruzioni(b).includes('controlla_disponibilita') && istruzioni(b).includes('Insegna i primi tre'));
  console.log('✅ personalizzato ok');
}

// ── Formazione e chiusura prematura ──
{
  const { nuovaAzienda } = await import('../src/modelli.mjs');
  const { istruzioni } = await import('../src/persona.mjs');
  const a = { ...nuovaAzienda({ nome: 'Scuola', tipo: 'personalizzato' }), compito: 'Insegna latino', domande: [{ testo: 'Che livello ha?', obbligatoria: true }] };
  const t = istruzioni(a);
  assert.ok(t.includes('domanda aperta') && t.includes('# Domande iniziali') && t.includes('Che livello ha?') && t.includes('Non chiudere mai nei primi scambi'));
  assert.ok(!istruzioni({ ...a, domande: [] }).includes('# Domande iniziali'));
  console.log('✅ formazione ok');
}

// ── Campo ripetuto dal form (casella "prenotazioni") ──
{
  const { corpo } = await import('../src/rotte-pannello.mjs');
  const b = await corpo({ body: { prenotazioni: ['0', '1'], nome: 'X' } });
  assert.equal(b.prenotazioni, '1');
  assert.equal(b.nome, 'X');
  assert.equal((await corpo({ body: 'prenotazioni=0&prenotazioni=1' })).prenotazioni, '1');
  console.log('✅ campi ripetuti ok');
}

// ── Volume della voce ──
{
  const { amplifica, guadagnoDi } = await import('../src/volume.mjs');
  const campione = Buffer.from(Array.from({ length: 160 }, (_, i) => 0xff & (0x80 | ((i * 7) % 0x7f)))); // μ-law qualsiasi
  const b64 = campione.toString('base64');
  assert.equal(amplifica(b64, 1), b64);
  const su = Buffer.from(amplifica(b64, 2.6), 'base64');
  assert.equal(su.length, campione.length);
  // un tono basso diventa più forte: confronto tra le ampiezze decodificate
  const quieto = Buffer.from([0xf0, 0x70, 0xf0, 0x70]).toString('base64'); // ampiezza piccola
  const piu = Buffer.from(amplifica(quieto, 2.6), 'base64');
  const picco = (buf) => Math.max(...[...buf].map((x) => { const u = ~x & 0xff; const t = (((u & 0x0f) << 3) + 0x84) << ((u & 0x70) >> 4); return Math.abs(u & 0x80 ? 0x84 - t : t - 0x84); }));
  assert.ok(picco(piu) > picco(Buffer.from(quieto, 'base64')) * 1.5);
  assert.equal(guadagnoDi({ volume: 'alto' }), 1.8);
  assert.equal(guadagnoDi({}), 1);
  console.log('✅ volume ok');
}

// ── Ambiente rumoroso ──
{
  const { ambienteDi } = await import('../src/volume.mjs');
  assert.equal(ambienteDi({}).interrompi, true);
  assert.equal(ambienteDi({ ambiente: 'rumoroso' }).soglia, 0.8);
  assert.equal(ambienteDi({ ambiente: 'molto' }).interrompi, false);
  console.log('✅ ambiente ok');
}

// ── Qualità e nomi ──
{
  const { modelloDi } = await import('../src/volume.mjs');
  const { nuovaAzienda } = await import('../src/modelli.mjs');
  const { istruzioni } = await import('../src/persona.mjs');
  assert.equal(modelloDi({ qualita: 'alta' }, 'mini'), 'gpt-realtime');
  assert.equal(modelloDi({}, 'mini'), 'mini');
  assert.ok(istruzioni(nuovaAzienda({ nome: 'X', tipo: 'medico' })).includes('lettera per lettera'));
  console.log('✅ qualità ok');
}

// ── Chiamate in uscita ──
{
  const u = await import('../src/uscita.mjs');
  const { istruzioni, strumenti, saluto } = await import('../src/persona.mjs');
  assert.equal(u.leggiNumero('333 1234567'), '+393331234567');
  assert.equal(u.leggiNumero('0039 02 1234567'), '+39021234567');
  assert.equal(u.leggiNumero('abc'), '');
  const c = u.leggiContatti('Mario Rossi | +39 333 1234567\n3391234567\nsbagliato | 12');
  assert.equal(c.ok.length, 2); assert.equal(c.scartati.length, 1); assert.equal(c.ok[0].nome, 'Mario Rossi');
  const a = u.aziendaUscita({ id: 'x', mittente: 'Studio Rossi', contatto: 'Mario', istruzioni: 'Chiedi se conferma domani.' });
  { const { aperturaChiamata } = await import('../src/persona.mjs'); assert.ok(saluto(a).includes('assistente virtuale') && saluto(a).includes('Studio Rossi')); const ap = aperturaChiamata(a); assert.ok(ap.includes('Studio Rossi') && ap.includes('motivo concreto') && ap.includes('Mario') && ap.indexOf('motivo concreto') < ap.indexOf('Mario')); assert.match(istruzioni(a), /TACI e ascolta/); assert.match(istruzioni(a), /Pazienza mentre la persona detta/); }
  assert.ok(istruzioni(a).includes('Chiedi se conferma domani.'));
  assert.deepEqual(strumenti(a).map((t) => t.name), ['salva_esito', 'termina_chiamata']);
  const { paginaUscita } = await import('../src/pannello.mjs');
  const h = paginaUscita([{ id: '1', contatto: 'M', stato: 'finita', esito: { esito: 'completata', riepilogo: 'ok', risposte: [{ domanda: 'd', risposta: 'r' }] } }]);
  assert.ok(h.includes('Chiamate in uscita') && h.includes('Completata'));
  [...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].forEach((m) => new Function(m[1]));
  console.log('✅ uscita ok');
}

// ── Uscita con appuntamenti ──
{
  const u = await import('../src/uscita.mjs');
  const { istruzioni, strumenti } = await import('../src/persona.mjs');
  const ag = { id: 'ag1', fuso: 'Europe/Rome', servizi: [{ nome: 'Visita', durata: 30, prezzo: '50' }], orari: { 1: [['09:00', '12:00']] } };
  const a = u.aziendaUscita({ id: 'x', mittente: 'Studio', istruzioni: 'Richiama i pazienti.' }, ag);
  assert.equal(a.id, 'ag1');
  assert.deepEqual(strumenti(a).map((t) => t.name), ['controlla_disponibilita', 'prenota', 'salva_esito', 'termina_chiamata']);
  const t = istruzioni(a);
  assert.ok(t.includes('Fissare appuntamenti') && t.includes('Visita') && t.includes('lunedì: dalle 09:00 alle 12:00'));
  const b = u.aziendaUscita({ id: 'y', mittente: 'Studio', istruzioni: 'x' });
  assert.deepEqual(strumenti(b).map((x) => x.name), ['salva_esito', 'termina_chiamata']);
  assert.ok(!istruzioni(b).includes('Fissare appuntamenti'));
  console.log('✅ uscita con appuntamenti ok');
}

// ── Domande in uscita ──
{
  const u = await import('../src/uscita.mjs');
  const { istruzioni } = await import('../src/persona.mjs');
  const senza = istruzioni(u.aziendaUscita({ id: 'x', mittente: 'S', istruzioni: 'Sondaggio.' }));
  assert.ok(senza.includes('scegli tu quelle più utili') && senza.includes('Durata e ritmo'));
  const con = istruzioni(u.aziendaUscita({ id: 'x', mittente: 'S', istruzioni: 'Sondaggio.', domande: [{ testo: 'Quanti anni hai?', obbligatoria: true }] }));
  assert.ok(con.includes('- Quanti anni hai?') && !con.includes('scegli tu quelle'));
  console.log('✅ domande uscita ok');
}

// ── Recapiti nella prenotazione ──
{
  const { prenota } = await import('../src/strumenti.mjs');
  const { strumenti, istruzioni } = await import('../src/persona.mjs');
  const { nuovaAzienda } = await import('../src/modelli.mjs');
  const a = nuovaAzienda({ nome: 'X', tipo: 'medico' });
  const log = () => {};
  const base = { servizio: a.servizi[0].nome, data: '2030-01-07', ora: '10:00', nome: 'Mario' };
  assert.equal((await prenota(a, base, { log })).ok, false);
  assert.match((await prenota(a, { ...base, telefono: '12' }, { log })).errore, /recapito telefonico/);
  assert.match((await prenota(a, { ...base, telefono: '3331234567', email: 'non valida' }, { log })).errore, /email/);
  const t = strumenti(a).find((x) => x.name === 'prenota');
  assert.ok(t.parameters.required.includes('telefono') && t.parameters.properties.email);
  assert.ok(istruzioni(a).includes('recapito telefonico') && istruzioni(a).includes('chiocciola'));
  console.log('✅ recapiti ok');
}

// ── Costi e registro ──
{
  const c = await import('../src/costi.mjs');
  const conto = c.nuovoConto();
  c.aggiungiUso(conto, { input_token_details: { text_tokens: 1000, audio_tokens: 2000, cached_tokens_details: { text_tokens: 400, audio_tokens: 0 } }, output_token_details: { text_tokens: 50, audio_tokens: 1000 } });
  assert.deepEqual(conto, { tIn: 600, tInC: 400, aIn: 2000, aInC: 0, tOut: 50, aOut: 1000 });
  const mini = c.costoOpenAI('gpt-realtime-2.1-mini', conto);
  assert.ok(Math.abs(mini - (600 * 0.6 + 400 * 0.06 + 50 * 2.4 + 2000 * 10 + 1000 * 20) / 1e6) < 1e-12);
  assert.ok(c.costoOpenAI('gpt-realtime', conto) > mini);
  assert.equal(c.costoTwilio('entrata', '+390212345', 61), 2 * 0.004);
  assert.equal(c.costoTwilio('uscita', '+393331234567', 30), 0.0476);
  assert.equal(c.costoTwilio('prova', '', 100), 0);
  const { paginaRegistro } = await import('../src/pannello.mjs');
  const h = paginaRegistro([{ quando: new Date().toISOString(), azienda: 'A', direzione: 'entrata', durataS: 75, modello: 'm', costo: 0.05, costoOpenAI: 0.04, costoTwilio: 0.01, operazioni: [{ nome: 'prenota', ok: true, dettaglio: 'Visita' }], uso: conto }]);
  assert.ok(h.includes('Registro e costi') && h.includes('Prenotazione') && h.includes('1:15'));
  [...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].forEach((m) => new Function(m[1]));
  console.log('✅ costi ok');
}

// ── CSV e storico ──
{
  const c = await import('../src/costi.mjs');
  const righe = [{ quando: '2026-11-29T10:00:00Z', azienda: 'A;"x"', direzione: 'entrata', numero: '+39021', modello: 'm', durataS: 90, costoOpenAI: 0.0123, costoTwilio: 0.008, costo: 0.0203, operazioni: [{ nome: 'prenota', ok: true, dettaglio: '=cmd', quando: '2026-11-29T10:01:00Z' }], uso: { aIn: 5 } }];
  const t = c.csvChiamate(righe);
  assert.ok(t.startsWith('﻿data_ora;attivita') && t.includes('"A;""x"""') && t.includes('0,0123') && t.includes('90;1,5;'));
  assert.ok(c.csvOperazioni(righe).includes("'=cmd"));
  assert.ok(c.csvRiepilogo(righe).split('\r\n')[1].startsWith('2026-11-29;'));
  const { creaUscita, elencaRighe } = await import('../src/db.mjs');
  const u = await creaUscita({ nome: 'Mario', contatto: 'X', destinatario: '+393331234567', stato: 'finita', durataS: 120, creataIl: '2026-11-20T10:00:00Z', chiamataIl: '2026-11-20T10:00:00Z', esito: { esito: 'completata' } });
  assert.equal(await c.importaStorico(), 1);
  assert.equal(await c.importaStorico(), 0);
  const r = (await elencaRighe('registro', 50)).find((x) => x.origine === u.id);
  assert.ok(r && r.stimato && r.durataS === 120 && r.costoTwilio > 0 && r.operazioni.length === 1);
  console.log('✅ csv e storico ok');
}

// ── Zadarma: al secondo, righe passate ricalcolate una volta sola, canone nel Registro ──
{
  const c = await import('../src/costi.mjs');
  const { creaUscita, elencaRighe, elimina } = await import('../src/db.mjs');
  const { paginaRegistro } = await import('../src/pannello.mjs');
  const prima = { e: process.env.ZADARMA_USD_MIN_ENTRATA, u: process.env.ZADARMA_USD_MIN_USCITA };
  process.env.ZADARMA_USD_MIN_ENTRATA = '0'; process.env.ZADARMA_USD_MIN_USCITA = '0.036';
  assert.ok(Math.abs(c.costoZadarma('uscita', 30) - 0.018) < 1e-12);
  assert.equal(c.costoZadarma('entrata', 90), 0);
  const vecchia = await creaUscita({ riga: 'registro', quando: '2026-12-01T10:00:00Z', azienda: 'Z', direzione: 'uscita', durataS: 100, fornitore: 'zadarma', costoOpenAI: 0.1, costoTwilio: 0, costoZadarma: 0, costo: 0.1 });
  const u = await creaUscita({ destinatario: '+393331234567', sid: 'zadarma-x', stato: 'finita', durataS: 60, creataIl: '2026-12-01T10:00:00Z' });
  const comeTwilio = await creaUscita({ riga: 'registro', origine: u.id, quando: '2026-12-01T11:00:00Z', azienda: 'Z', direzione: 'uscita', durataS: 60, costoOpenAI: 0.2, costoTwilio: 0.0476, costo: 0.2476 });
  await c.ricalcolaZadarma();
  const righe = await elencaRighe('registro', 500);
  const a = righe.find((r) => r.id === vecchia.id), b = righe.find((r) => r.id === comeTwilio.id);
  assert.ok(Math.abs(a.costoZadarma - 0.06) < 1e-12 && Math.abs(a.costo - 0.16) < 1e-12);
  assert.ok(b.costoTwilio === 0 && Math.abs(b.costo - 0.236) < 1e-12);
  assert.equal(await c.ricalcolaZadarma(), 0);
  assert.ok(paginaRegistro([a]).includes('Canone fisso'));
  for (const r of [a, b, u]) await elimina(r.id);
  for (const [k, v] of [['ZADARMA_USD_MIN_ENTRATA', prima.e], ['ZADARMA_USD_MIN_USCITA', prima.u]]) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  console.log('✅ costi Zadarma ok');
}

// ── Zadarma: spesa vera dalle statistiche ──
{
  const { aggiornaSpeseZadarma } = await import('../src/zadarma-spese.mjs');
  const { perRiga, elimina } = await import('../src/db.mjs');
  const { paginaRegistro } = await import('../src/pannello.mjs');
  const vera = globalThis.fetch, prima = { k: process.env.ZADARMA_KEY, s: process.env.ZADARMA_SECRET };
  process.env.ZADARMA_KEY = 'k'; process.env.ZADARMA_SECRET = 's';
  const stats = [{ id: '1', callstart: '2026-12-03 19:46:42', to: 393331234567, billseconds: 10, billcost: 0.0055, currency: 'EUR', disposition: 'answered' }, { id: '2', callstart: '2026-12-03 19:49:07', to: 393331234567, billseconds: 11, billcost: 0.006, currency: 'EUR', disposition: 'answered' }];
  globalThis.fetch = async (url) => ({ ok: true, json: async () => (String(url).includes('balance') ? { status: 'success', balance: 4.37, currency: 'EUR' } : { status: 'success', stats }) });
  assert.equal(await aggiornaSpeseZadarma(), true);
  assert.equal(await aggiornaSpeseZadarma(), true); // la seconda volta non raddoppia
  globalThis.fetch = vera;
  for (const [n, v] of [['ZADARMA_KEY', prima.k], ['ZADARMA_SECRET', prima.s]]) if (v === undefined) delete process.env[n]; else process.env[n] = v;
  const z = await perRiga('zadarma_vero');
  assert.equal(z.chiamate.length, 2);
  const h = paginaRegistro([], '', z);
  assert.ok(h.includes('0,0115 €') && h.includes('21 secondi') && h.includes('4,3700 €'));
  await elimina(z.id);
  console.log('✅ spesa vera Zadarma ok');
}

// ── Crediti ──
{
  const k = await import('../src/crediti.mjs');
  assert.equal(k.costoCrediti('entrata', 'standard', 80), 7); // 80 s a 5 crediti/min = 6,67 -> 7
  assert.equal(k.costoCrediti('entrata', 'standard', 60), 5);
  assert.equal(k.costoCrediti('uscita', 'alta', 30), 5);
  assert.equal(k.costoCrediti('prova', 'alta', 60), 8); // prove come entrata
  assert.equal(k.secondiMassimi({ piano: 'illimitato' }, 'entrata', 'standard'), Infinity);
  assert.equal(k.secondiMassimi({}, 'entrata', 'standard'), Infinity);
  assert.equal(k.secondiMassimi({ piano: 'crediti', crediti: 10 }, 'entrata', 'standard'), 120);
  assert.ok(k.puòChiamare({}, 'uscita', 'alta') && !k.puòChiamare({ piano: 'crediti', crediti: 4 }, 'entrata', 'standard') && k.puòChiamare({ piano: 'crediti', crediti: 5 }, 'entrata', 'standard'));
  const { crea } = await import('../src/db.mjs');
  const a = await crea({ nome: 'Cliente crediti', numero: '+39021110001', tipo: 'personalizzato' });
  assert.equal(a.piano, 'crediti'); assert.equal(a.crediti, 0);
  let b = await k.regola(a.id, 100, 'Pacchetto');
  assert.equal(b.crediti, 100); assert.equal(b.movimenti.length, 1);
  b = await k.regola(a.id, -30);
  assert.equal(b.crediti, 70);
  b = await k.regola(a.id, -500);
  assert.equal(b.crediti, 0);
  await k.regola(a.id, 100);
  assert.equal(await k.addebita(a.id, 'entrata', 'standard', 125), 11); // 125 s = 10,4 -> 11
  const { perId } = await import('../src/db.mjs');
  const c = await perId(a.id);
  assert.equal(c.crediti, 89); assert.deepEqual(c.contatori, { chiamate: 1, secondi: 125, crediti: 11 });
  await k.impostaPiano(a.id, 'illimitato');
  assert.equal(await k.addebita(a.id, 'entrata', 'standard', 60), 0);
  assert.equal((await perId(a.id)).contatori.chiamate, 2);
  const { paginaAzienda, paginaUscitaUtente, paginaAdmin } = await import('../src/pannello.mjs');
  const pagine = [paginaAzienda(await perId(a.id), { admin: true }), paginaAzienda({ ...c, piano: 'crediti' }), paginaUscitaUtente({ ...c, token: 'tk' }, []), paginaAdmin([c])];
  for (const h of pagine) [...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].forEach((m) => new Function(m[1]));
  assert.ok(pagine[0].includes('Gestione crediti') && !pagine[1].includes('Gestione crediti') && pagine[1].includes('10550') && pagine[2].includes('crediti al minuto'));
  console.log('✅ crediti ok');
}

// ── Storico senza durata: si stima dalla trascrizione; eliminazione senza reimportazione; CSV unico ──
{
  const c = await import('../src/costi.mjs');
  const { creaUscita, aggiorna, elencaRighe, perId, elimina } = await import('../src/db.mjs');
  const testo = Array.from({ length: 300 }, () => 'parola').join(' '); // 300 parole = 120 s
  const u = await creaUscita({ nome: 'Antonino', contatto: 'Z', destinatario: '', stato: 'finita', durataS: 0, creataIl: '2026-11-20T10:00:00Z', chiamataIl: '2026-11-20T10:00:00Z', trascrizione: testo, qualita: 'alta', esito: { esito: 'rifiuta', risposte: [{ domanda: 'D', risposta: 'R' }] } });
  assert.equal(await c.importaStorico(), 1);
  let r = (await elencaRighe('registro', 100)).find((x) => x.origine === u.id);
  assert.equal(r.durataS, 120); assert.equal(r.direzione, 'prova'); assert.ok(r.costoOpenAI > 0 && r.stimato);
  const t = c.csvTutto([r], [await perId(u.id)]);
  assert.ok(t.includes('rifiuta') && t.includes('D: R') && t.split('\r\n')[0].includes('trascrizione'));
  // eliminata dal registro: non torna
  await aggiorna(u.id, { fuoriRegistro: true }); await elimina(r.id);
  assert.equal(await c.importaStorico(), 0);
  console.log('✅ storico stimato ok');
}

// ── Account ──
{
  const k = await import('../src/account.mjs');
  assert.equal(k.validaEmail(' Mario@Test.IT '), 'mario@test.it');
  assert.equal(k.validaEmail('senza-chiocciola'), ''); assert.equal(k.validaEmail('a@b'), ''); assert.equal(k.validaEmail('a b@c.it'), '');
  assert.equal(k.validaPassword('corta'), ''); assert.ok(k.validaPassword('abcdefgh'));
  const h = k.creaHash('segreta123');
  assert.ok(k.controllaHash('segreta123', h) && !k.controllaHash('sbagliata', h) && !k.controllaHash('x', 'rotto'));
  assert.notEqual(k.creaHash('segreta123'), h); // sale diverso
  const { utente } = await k.registraUtente({ email: 'Prova@Esempio.it', password: 'password1', nomeAttivita: 'Studio Prova' });
  assert.equal(utente.email, 'prova@esempio.it'); assert.ok(utente.attivitaToken);
  await assert.rejects(k.registraUtente({ email: 'prova@esempio.it', password: 'password1', nomeAttivita: 'Altro' }), /già registrata/);
  await assert.rejects(k.accedi('prova@esempio.it', 'sbagliata', 'ip-test'), /sbagliate/);
  const u = await k.accedi('prova@esempio.it', 'password1', 'ip-test');
  const cookie = k.cookieSessione(u).split(';')[0];
  assert.equal((await k.utenteDa({ headers: { cookie } }))?.id, u.id);
  assert.equal(await k.utenteDa({ headers: { cookie: cookie.slice(0, -2) + '00' } }), null);
  const link = await k.creaLinkReset(u); const tok = link.split('/').pop();
  await k.reimposta(tok, 'nuovapass9');
  await assert.rejects(k.reimposta(tok, 'ancora12345'), /non è più valido/);
  assert.equal(await k.utenteDa({ headers: { cookie } }), null); // la vecchia sessione decade
  assert.ok(await k.accedi('prova@esempio.it', 'nuovapass9', 'ip-test'));
  console.log('✅ account ok');
}

// ── Pagamenti Stripe (con Stripe finto) ──
{
  process.env.STRIPE_SECRET_KEY = 'sk_test_finta';
  const { creaCheckout, accreditaSessione, pagamentiAttivi } = await import('../src/pagamenti.mjs');
  const { crea, perId } = await import('../src/db.mjs');
  assert.ok(pagamentiAttivi());
  const a = await crea({ nome: 'Cliente Stripe', numero: '', tipo: 'personalizzato' });
  const sessioni = { cs_ok: { payment_status: 'paid', currency: 'eur', amount_total: 2500, metadata: { attivita: a.id, crediti: '255', euro: '25' }, customer_details: { email: 'x@y.it' } },
    cs_troppo_poco: { payment_status: 'paid', currency: 'eur', amount_total: 100, metadata: { attivita: a.id, crediti: '10550', euro: '1000' } },
    cs_doppia: { payment_status: 'paid', currency: 'eur', amount_total: 1000, metadata: { attivita: a.id, crediti: '100', euro: '10' } },
    cs_non_pagata: { payment_status: 'unpaid', currency: 'eur', amount_total: 2500, metadata: { attivita: a.id, crediti: '255', euro: '25' } } };
  const chiamate = [];
  const vero = globalThis.fetch;
  globalThis.fetch = async (url, o = {}) => {
    chiamate.push([String(url), o.method || 'GET', String(o.body || '')]);
    const m = /checkout\/sessions\/(cs_\w+)$/.exec(String(url));
    if (o.method === 'POST') return { ok: true, json: async () => ({ url: 'https://checkout.stripe.com/c/pay/cs_finta' }) };
    return m && sessioni[m[1]] ? { ok: true, json: async () => sessioni[m[1]] } : { ok: false, status: 404, json: async () => ({ error: { message: 'no' } }) };
  };
  try {
    const url = await creaCheckout({ ...a, token: 'tk' }, 1, 'x@y.it');
    assert.equal(url, 'https://checkout.stripe.com/c/pay/cs_finta');
    const corpo = new URLSearchParams(chiamate[0][2]);
    assert.equal(corpo.get('line_items[0][price_data][unit_amount]'), '2500'); assert.equal(corpo.get('metadata[crediti]'), '255'); assert.ok(corpo.get('success_url').includes('{CHECKOUT_SESSION_ID}'));
    assert.equal(await accreditaSessione('cs_non_pagata'), 0);
    assert.equal(await accreditaSessione('cs_troppo_poco'), 0); // importo diverso dal listino
    assert.equal(await accreditaSessione('cs_ok'), 255);
    assert.equal(await accreditaSessione('cs_ok'), 0); // una volta sola
    assert.equal(await accreditaSessione('../x'), 0);
    assert.equal((await perId(a.id)).crediti, 255);
    // ritorno dell'utente e webhook insieme: accredita una volta sola
    const insieme = await Promise.all([accreditaSessione('cs_doppia'), accreditaSessione('cs_doppia'), accreditaSessione('cs_doppia')]);
    assert.equal(insieme.reduce((x, y) => x + y, 0), 100);
    assert.equal((await perId(a.id)).crediti, 355);
    await assert.rejects(creaCheckout(a, 99), /non valido/);
  } finally { globalThis.fetch = vero; delete process.env.STRIPE_SECRET_KEY; }
  console.log('✅ stripe ok');
}

// ── Numero virtuale in abbonamento ──
{
  process.env.STRIPE_SECRET_KEY = 'sk_test_finta';
  const k = await import('../src/crediti.mjs');
  const pg = await import('../src/pagamenti.mjs');
  const { crea, aggiorna, perId } = await import('../src/db.mjs');
  const a = await crea({ nome: 'Utente Numero', numero: '', tipo: 'personalizzato' });
  await aggiorna(a.id, { proprietario: 'u1', crediti: 500 });
  let x = await perId(a.id);
  assert.equal(k.statoNumero(x).codice, 'nessuno'); assert.equal(k.bloccoUso(x, 'entrata', 'standard'), 'numero');
  assert.equal(k.statoNumero({ nome: 'legacy' }).codice, 'manuale'); assert.equal(k.bloccoUso({ nome: 'legacy' }, 'entrata', 'standard'), ''); // chi non si è registrato da solo non cambia
  let sub = { id: 'sub_1', status: 'active', cancel_at_period_end: false, current_period_end: 1900000000, metadata: { tipo: 'numero', attivita: a.id }, items: { data: [{ price: { unit_amount: 5000, currency: 'eur', recurring: { interval: 'month' } } }] } };
  const chiamate = [];
  const vero = globalThis.fetch;
  globalThis.fetch = async (url, o = {}) => {
    chiamate.push([String(url), o.method || 'GET', String(o.body || '')]);
    if (/subscriptions\/sub_1$/.test(String(url)) && o.method === 'POST') { sub = { ...sub, cancel_at_period_end: new URLSearchParams(o.body).get('cancel_at_period_end') === 'true' }; return { ok: true, json: async () => sub }; }
    if (/subscriptions\/sub_1$/.test(String(url))) return { ok: true, json: async () => sub };
    if (/subscriptions\/sub_falso$/.test(String(url))) return { ok: true, json: async () => ({ ...sub, id: 'sub_falso', items: { data: [{ price: { unit_amount: 100, currency: 'eur', recurring: { interval: 'month' } } }] } }) };
    if (/checkout\/sessions\/cs_sub$/.test(String(url))) return { ok: true, json: async () => ({ mode: 'subscription', payment_status: 'paid', subscription: 'sub_1' }) };
    if (o.method === 'POST') return { ok: true, json: async () => ({ url: 'https://checkout.stripe.com/c/pay/cs_num' }) };
    return { ok: false, status: 404, json: async () => ({ error: { message: 'no' } }) };
  };
  try {
    assert.equal(await pg.creaCheckoutNumero(a, 'x@y.it'), 'https://checkout.stripe.com/c/pay/cs_num');
    const c = new URLSearchParams(chiamate[0][2]);
    assert.equal(c.get('mode'), 'subscription'); assert.equal(c.get('line_items[0][price_data][unit_amount]'), '5000'); assert.equal(c.get('line_items[0][price_data][recurring][interval]'), 'month'); assert.equal(c.get('subscription_data[metadata][attivita]'), a.id);
    await pg.creaCheckoutNumero(a, 'x@y.it', 'us'); const cu = new URLSearchParams(chiamate[chiamate.length - 1][2]); assert.equal(cu.get('line_items[0][price_data][unit_amount]'), '1000'); assert.equal(cu.get('metadata[numeroTipo]'), 'us'); assert.equal(cu.get('subscription_data[metadata][numeroTipo]'), 'us');
    await assert.rejects(() => pg.creaCheckoutNumero(a, 'x@y.it', 'xx'));
    assert.equal(await pg.sincronizzaAbbonamento('sub_falso'), null); // importo diverso: non è il nostro prodotto
    assert.equal(await pg.sincronizzaAbbonamento('../x'), null);
    await pg.sincronizzaSessioneNumero('cs_sub');
    x = await perId(a.id);
    assert.equal(k.statoNumero(x).codice, 'da_attivare'); assert.equal(k.bloccoUso(x, 'entrata', 'standard'), 'attivazione');
    await aggiorna(a.id, { numero: '+39021999000' });
    x = await perId(a.id);
    assert.equal(k.statoNumero(x).codice, 'attivo'); assert.equal(k.bloccoUso(x, 'entrata', 'standard'), '');
    assert.equal(k.bloccoUso({ ...x, crediti: 1 }, 'entrata', 'standard'), 'crediti');
    x = await pg.cambiaDisdetta(x, 'sub_1', true);
    assert.equal(k.statoNumero(x).codice, 'disdetto'); assert.equal(k.bloccoUso(x, 'entrata', 'standard'), ''); // resta attivo fino a fine periodo
    x = await pg.cambiaDisdetta(x, 'sub_1', false);
    assert.equal(k.statoNumero(x).codice, 'attivo');
    sub = { ...sub, status: 'canceled' };
    x = await pg.sincronizzaAbbonamento('sub_1');
    assert.equal(k.statoNumero(x).codice, 'da_rilasciare'); assert.equal(k.bloccoUso(x, 'entrata', 'standard'), 'numero');
  } finally { globalThis.fetch = vero; delete process.env.STRIPE_SECRET_KEY; }
  const { paginaAzienda, paginaAdmin } = await import('../src/pannello.mjs');
  const u = await perId(a.id);
  for (const h of [paginaAzienda(u, {}), paginaAzienda(u, { admin: true }), paginaAdmin([u])]) [...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].forEach((m) => new Function(m[1]));
  assert.ok(paginaAdmin([u]).includes('da rilasciare') || paginaAdmin([u]).includes('Numeri da rilasciare'));
  console.log('✅ numero virtuale ok');
}

// ── Utente e amministratore nello stesso browser: la scheda dell'utente resta quella da utente ──
{
  process.env.STRIPE_SECRET_KEY = 'sk_test_finta'; process.env.ADMIN_PASSWORD = 'adminpw-di-prova';
  const { createServer } = await import('node:http');
  const { CONFIG } = await import('../src/config.mjs'); CONFIG.adminPassword = 'adminpw-di-prova';
  const { gestisciPannello } = await import('../src/rotte-pannello.mjs');
  const k = await import('../src/account.mjs');
  const { utente } = await k.registraUtente({ email: 'cliente.browser@esempio.it', password: 'password1', nomeAttivita: 'Cliente Browser' });
  const srv = createServer((req, res) => { gestisciPannello(req, res, new URL(req.url, 'http://x')).then((r) => { if (!r) { res.writeHead(404); res.end('no'); } }).catch((e) => { res.writeHead(500); res.end(e.message); }); });
  await new Promise((r) => srv.listen(0, r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const chiedi = (p, o = {}) => fetch(base + p, { redirect: 'manual', ...o });
  const lista = (r) => r.headers.getSetCookie().map((c) => c.split(';')[0]);
  const ra = await chiedi('/admin', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'password=adminpw-di-prova' });
  const cookieAdmin = lista(ra).find((c) => c.startsWith('sess=') && c.length > 8);
  assert.ok(cookieAdmin);
  const cookieUtente = k.cookieSessione(utente).split(';')[0];
  const scheda = `/a/${utente.attivitaToken}`;
  // solo utente
  let h = await (await chiedi(scheda, { headers: { cookie: cookieUtente } })).text();
  assert.ok(/name="pacchetto"/.test(h) && /Numero italiano a 50 € al mese/.test(h) && /Numero americano a 10 € al mese/.test(h) && !/Gestione crediti/.test(h) && !/Aggiungi crediti/.test(h));
  // utente con anche il cookie dell'amministratore nello stesso browser: vale l'utente
  h = await (await chiedi(scheda, { headers: { cookie: `${cookieAdmin}; ${cookieUtente}` } })).text();
  assert.ok(/name="pacchetto"/.test(h) && /Numero italiano a 50 € al mese/.test(h) && /Numero americano a 10 € al mese/.test(h) && !/Gestione crediti/.test(h) && !/Aggiungi crediti/.test(h));
  // con i due cookie non può aggiungersi crediti
  const post = await chiedi(scheda, { method: 'POST', headers: { cookie: `${cookieAdmin}; ${cookieUtente}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'azione=crediti&op=aggiungi&crediti=500' });
  assert.equal(post.status, 403);
  // il solo amministratore vede tutto
  h = await (await chiedi(scheda + '?admin=1', { headers: { cookie: cookieAdmin } })).text();
  assert.ok(/Gestione crediti/.test(h));
  // il link diretto senza ?admin=1, anche con il cookie admin, non è mai la vista admin
  const rd = await chiedi(scheda, { headers: { cookie: cookieAdmin } });
  assert.equal(rd.status, 303);
  // con i due cookie e ?admin=1 vale comunque l'utente
  h = await (await chiedi(scheda + '?admin=1', { headers: { cookie: `${cookieAdmin}; ${cookieUtente}` } })).text();
  assert.ok(!/Gestione crediti/.test(h));
  // l'accesso dell'utente toglie il cookie dell'amministratore
  const rl = await chiedi('/accedi', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'email=cliente.browser%40esempio.it&password=password1' });
  assert.ok(rl.headers.getSetCookie().some((c) => c.startsWith('sess=;')));
  // senza accesso non si vede la scheda
  assert.equal((await chiedi(scheda)).status, 303);
  srv.close(); delete process.env.STRIPE_SECRET_KEY; CONFIG.adminPassword = '';
  console.log('✅ utente e amministratore nello stesso browser ok');
}

// Interfaccia: home senza accesso admin, tour presenti
{
  const { paginaHome, paginaAzienda } = await import('../src/pannello.mjs');
  const h = paginaHome();
  assert.ok(!/Accesso amministratore|\/admin/.test(h.replace(/<script[\s\S]*?<\/script>/g, '')), 'home senza link admin');
  assert.ok(!h.includes('Richiedi una prova') && h.includes('href="/registrati"'));
  assert.ok(h.includes('data-tour') && h.includes('preparaTour'));
  assert.ok(h.includes('https://wa.me/393282693777?text=Sto%20scrivendo%20da%20Agente%20di%20call') && h.includes('Chiamate in uscita') && h.includes('Chiamate in entrata'), 'home: WhatsApp e slide entrata/uscita');
  assert.equal((h.match(/class="h-sl-s"/g) || []).length, 8);
  const { crea: creaAz } = await import('../src/db.mjs');
  const az = await creaAz({ nome: 'T', numero: '', tipo: 'personalizzato' }); az.proprietario = 'u1';
  const u = paginaAzienda(az, { admin: false, utente: { email: 'a@b.it', verificata: true } });
  assert.ok(u.includes('id="sez-inizio"') && u.includes('tour-utente') && u.includes('id="numero-sez"'));
  console.log('ok interfaccia');
}

// Prova dal browser: bastano i crediti, il numero serve solo per le chiamate vere
{
  const { bloccoUso, bloccoProva } = await import('../src/crediti.mjs');
  const a = { proprietario: 'u1', piano: 'crediti', crediti: 100, numero: '' };
  assert.equal(bloccoProva(a, 'entrata', 'standard'), '');
  assert.notEqual(bloccoUso(a, 'entrata', 'standard'), '');
  assert.equal(bloccoProva({ ...a, crediti: 0 }, 'entrata', 'standard'), 'crediti');
  console.log('ok prova senza numero');
}

// Logo, SEO, AEO e AI
{
  const { createServer } = await import('node:http');
  const { CONFIG } = await import('../src/config.mjs'); CONFIG.urlPubblico = 'https://esempio.it';
  const { gestisciPannello } = await import('../src/rotte-pannello.mjs');
  const srv = createServer((req, res) => { gestisciPannello(req, res, new URL(req.url, 'http://x')).then((r) => { if (!r) { res.writeHead(404); res.end('no'); } }).catch(() => { res.writeHead(500); res.end(); }); });
  await new Promise((r) => srv.listen(0, r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const get = (p) => fetch(base + p);
  for (const [p, tipo] of [['/favicon.svg', 'image/svg+xml'], ['/favicon.ico', 'image/x-icon'], ['/apple-touch-icon.png', 'image/png'], ['/og.png', 'image/png'], ['/icon-512.png', 'image/png'], ['/logo.svg', 'image/svg+xml']]) {
    const r = await get(p); assert.equal(r.status, 200, p); assert.ok((r.headers.get('content-type') || '').startsWith(tipo), p); assert.ok((await r.arrayBuffer()).byteLength > 200, p);
  }
  const png = Buffer.from(await (await get('/og.png')).arrayBuffer()); assert.equal(png.subarray(1, 4).toString(), 'PNG');
  const robots = await (await get('/robots.txt')).text();
  assert.ok(robots.includes('Sitemap: https://esempio.it/sitemap.xml') && robots.includes('Disallow: /admin') && robots.includes('Disallow: /a/') && /User-agent: GPTBot\nAllow: \//.test(robots) && robots.includes('ClaudeBot'));
  const mappa = await (await get('/sitemap.xml')).text();
  assert.ok(mappa.includes('<loc>https://esempio.it/</loc>') && mappa.includes('/registrati') && !mappa.includes('/admin') && !mappa.includes('/a/'));
  const llms = await (await get('/llms.txt')).text();
  assert.ok(llms.startsWith('# Agente di call') && llms.includes('https://esempio.it/registrati') && llms.includes('50 €'));
  assert.ok(JSON.parse(await (await get('/manifest.webmanifest')).text()).icons.length === 2);
  // home: indicizzabile, dati strutturati coerenti con le domande visibili
  const h = await (await get('/')).text();
  assert.ok(h.includes('rel="canonical" href="https://esempio.it/"') && h.includes('property="og:image"') && h.includes('name="description"') && h.includes('rel="icon"') && h.includes('index,follow'));
  const ld = [...h.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const faq = ld.find((o) => o['@type'] === 'FAQPage'); assert.ok(faq && faq.mainEntity.length >= 5);
  for (const q of faq.mainEntity) assert.ok(h.includes(`<summary>${q.name.replace(/'/g, '&#39;')}</summary>`), q.name);
  assert.ok(ld.some((o) => o['@type'] === 'SoftwareApplication') && ld.some((o) => o['@type'] === 'Organization'));
  assert.ok(h.split('<h1').length === 2, 'un solo h1');
  // pagine private: mai indicizzate
  const { paginaLogin, paginaAdmin } = await import('../src/pannello.mjs');
  assert.ok(paginaLogin().includes('noindex') && paginaAdmin([]).includes('noindex'));
  const reg = await (await get('/registrati')).text(); assert.ok(reg.includes('index,follow') && reg.includes('canonical'));
  const acc = await (await get('/accedi')).text(); assert.ok(acc.includes('noindex'));
  srv.close(); CONFIG.urlPubblico = '';
  console.log('✅ logo, SEO e AI ok');
}

// ── Dopo la chiamata: email al cliente con testo, link e firma scritti dal titolare ──
{
  const { leggiLink, leggiDopo, costruisciEmail, salvaEmailCliente, inviaDopoChiamata, campiDopoHtml } = await import('../src/dopo.mjs');
  // link: solo http/https, "testo | indirizzo" oppure indirizzo solo; il resto si scarta
  const l = leggiLink('Prenota online | https://esempio.it/prenota\nhttps://esempio.it/prezzi\njavascript:alert(1)\nCiao | ftp://x.it\nnon un link');
  assert.deepEqual(l, [{ t: 'Prenota online', u: 'https://esempio.it/prenota' }, { t: 'https://esempio.it/prezzi', u: 'https://esempio.it/prezzi' }]);
  assert.equal(leggiLink(Array.from({ length: 30 }, (_, i) => `https://e.it/${i}`).join('\n')).length, 10);
  const d = leggiDopo({ dopoEmail: '1', dopoOggetto: 'Da {attivita}', dopoTesto: 'Ciao {nome},\n\nEcco le informazioni <b>utili</b>.', dopoLink: 'Prenota | https://esempio.it/p', dopoFirma: 'Studio Rossi\nTel. 06 123' });
  assert.equal(d.email, true);
  // la mail la costruisce il server: testo, link e firma esattamente come scritti, HTML con i link cliccabili e senza tag iniettati
  const m = costruisciEmail(d, { nome: 'Mario', attivita: 'Studio Rossi' });
  assert.equal(m.oggetto, 'Da Studio Rossi');
  assert.ok(m.testo.startsWith('Ciao Mario,') && m.testo.includes('Prenota: https://esempio.it/p') && m.testo.trim().endsWith('Tel. 06 123'));
  assert.ok(m.html.includes('<a href="https://esempio.it/p">Prenota</a>') && m.html.includes('&lt;b&gt;utili&lt;/b&gt;') && !m.html.includes('<b>utili'));
  assert.ok(costruisciEmail({ ...d, testo: 'Ciao {nome},' }, { nome: '', attivita: 'X' }).testo.startsWith('Ciao,')); // senza nome niente spazio vuoto
  // email dettata a voce: "chiocciola" e "punto" vengono capiti, un indirizzo sbagliato si rifiuta
  const call = {};
  const az = { nome: 'Studio Rossi', dopo: d };
  assert.equal(salvaEmailCliente(az, { email: 'mario chiocciola esempio punto it', nome: 'Mario' }, call).ok, true);
  assert.equal(call.emailCliente, 'mario@esempio.it');
  assert.equal(salvaEmailCliente(az, { email: 'mario@' }, {}).ok, false);
  assert.equal(salvaEmailCliente({ nome: 'X' }, { email: 'a@b.it' }, {}).ok, false); // attività senza email dopo la chiamata
  const rif = {}; assert.equal(salvaEmailCliente(az, { rifiuta: true }, rif).ok, true); assert.ok(rif.emailRifiutata && !rif.emailCliente);
  // senza posta configurata la chiamata non si rompe e l'errore resta nel registro
  delete process.env.RESEND_API_KEY; delete process.env.SMTP_URL;
  const ops = []; await inviaDopoChiamata(az, { emailCliente: 'mario@esempio.it' }, ops);
  assert.equal(ops.length, 1); assert.equal(ops[0].nome, 'email_cliente'); assert.equal(ops[0].ok, false);
  const ops2 = []; await inviaDopoChiamata(az, {}, ops2); assert.equal(ops2.length, 0); // nessuna email data: niente da inviare
  // prompt e strumenti: compaiono solo se attivato
  const base = nuovaAzienda({ nome: 'Studio Rossi', tipo: 'generico' });
  assert.ok(!istruzioni(base).includes('Email dopo la chiamata') && !strumenti(base).some((t) => t.name === 'salva_email_cliente'));
  assert.ok(istruzioni(base).includes('non puoi mandare email')); // senza l'opzione l'assistente non promette email
  const conDopo = { ...base, dopo: d };
  assert.ok(istruzioni(conDopo).includes('salva_email_cliente') && istruzioni(conDopo).includes('non scrivere, non leggere'));
  assert.ok(istruzioni(conDopo).includes('entra in sintonia') && istruzioni(conDopo).includes('spiega in due o tre frasi') && istruzioni(conDopo).includes('Solo dopo aver salvato l\'email'));
  assert.ok(strumenti(conDopo).some((t) => t.name === 'salva_email_cliente'));
  assert.ok(campiDopoHtml({ dopoLink: 'A | https://a.it' }).includes('name="dopoLink"'));
  // dettatura a voce: "at" e "punto" solo se sono parole a sé, i nomi restano intatti; la rilettura è fatta dal codice
  const { emailPulita, leggiEmail } = await import('../src/dopo.mjs');
  assert.equal(emailPulita('mattia chiocciola gmail punto com'), 'mattia@gmail.com');
  assert.equal(emailPulita('astevisitechiocciolagmail.com'), 'astevisite@gmail.com');
  assert.equal(emailPulita('puntoni at libero punto it'), 'puntoni@libero.it');
  assert.equal(emailPulita('a-s-v-i-s-i-t-e-@gmail.com'), 'asvisite@gmail.com');
  assert.equal(emailPulita('Ancona, Savona, Torino, Empoli, Venezia, Imola, Savona, Imola, Torino, Empoli chiocciola gmail.com'), 'astevisite@gmail.com');
  assert.equal(emailPulita('roma chiocciola gmail punto com'), 'roma@gmail.com');
  assert.equal(emailPulita('anna-maria@gmail.com'), 'anna-maria@gmail.com');
  assert.equal(emailPulita('mario punto rossi chiocciola gmail punto com'), 'mario.rossi@gmail.com');
  assert.equal(emailPulita('mario trattino rossi chiocciola libero punto it'), 'mario-rossi@libero.it');
  assert.equal(emailPulita('mario trattino basso rossi chiocciola gmail punto com'), 'mario_rossi@gmail.com');
  assert.equal(emailPulita('m come Milano, a come Ancona, r come Roma, i come Imola, o come Otranto chiocciola gmail punto com'), 'mario@gmail.com');
  assert.equal(emailPulita('a come Ancona doppia t come Torino chiocciola gmail punto com'), 'att@gmail.com');
  assert.equal(emailPulita('Milano Ancona Roma punto Roma Imola Otranto chiocciola gmail.com'), 'mar.rio@gmail.com');
  assert.equal(emailPulita('mattia due t chiocciola gmail punto com'), 'mattiatt@gmail.com');
  assert.equal(leggiEmail('mattia@gmail.com'), 'm, a, doppia t, i, a, chiocciola, gmail, punto, com');
  assert.equal(emailPulita('rossi più studio chiocciola gmail punto com'), 'rossi+studio@gmail.com');
  assert.equal(leggiEmail('astevisite@gmail.com'), 'a, s, t, e, v, i, s, i, t, e, chiocciola, gmail, punto, com');
  assert.equal(leggiEmail('anna_85@x.it'), 'a, doppia n, a, trattino basso, otto, cinque, chiocciola, x, punto, it');
  const ris = salvaEmailCliente(az, { email: 'mattia chiocciola gmail punto com' }, {});
  assert.equal(ris.rileggi_alla_persona, 'm, a, doppia t, i, a, chiocciola, gmail, punto, com');
  assert.ok(istruzioni({ ...nuovaAzienda({ nome: 'S', tipo: 'generico' }), dopo: d }).includes('rileggi_alla_persona'));
  console.log('✅ dopo la chiamata ok');
}

// ── Pulsante "Invia email" nella trascrizione ──
{
  const { creaUscita, perId, aggiorna } = await import('../src/db.mjs');
  const { rimandaEmail, esitoDopo } = await import('../src/uscita.mjs');
  const { paginaDiretta, paginaUscita } = await import('../src/pannello.mjs');
  delete process.env.RESEND_API_KEY; delete process.env.SMTP_URL;
  assert.equal(esitoDopo({}), null);
  const e = esitoDopo({ emailCliente: 'm@esempio.it', nomeCliente: 'Mario', dopoEsito: { ok: false, errore: 'x' } });
  assert.equal(e.emailInviata, false); assert.equal(e.emailErrore, 'x');
  const r = await creaUscita({ riga: 'uscita', mittente: 'Studio Rossi', stato: 'finita', chiamataIl: new Date().toISOString(), trascrizione: 'Assistente: Buongiorno\nPersona: Ciao', dopo: { email: true, testo: 'Ciao {nome}', link: [], firma: '' }, ...e });
  // due salvataggi quasi insieme non si sovrascrivono
  await Promise.all([aggiorna(r.id, { a: 1 }), aggiorna(r.id, { b: 2 }), aggiorna(r.id, { emailQuando: 'q' })]);
  const x = await perId(r.id); assert.ok(x.a === 1 && x.b === 2 && x.emailQuando === 'q' && x.emailCliente === 'm@esempio.it');
  // senza posta configurata il rinvio dice perché non è partita; senza email dettata o con chiamata inesistente rifiuta
  assert.match(await rimandaEmail(r.id), /email non inviata: email non configurata/);
  assert.equal((await perId(r.id)).emailInviata, false);
  assert.equal(await rimandaEmail('nonesiste'), 'chiamata non trovata');
  // chiamata senza email dettata: serve scriverla a mano; indirizzi sbagliati rifiutati; "chiocciola" e "punto" capiti
  const senza = await creaUscita({ riga: 'uscita', stato: 'finita', trascrizione: 'Persona: Ciao' });
  assert.match(await rimandaEmail(senza.id), /scrivi l'indirizzo/);
  assert.match(await rimandaEmail(senza.id, 'non-una-email'), /non è valido/);
  assert.match(await rimandaEmail(senza.id, 'mario chiocciola esempio punto it'), /email non inviata: email non configurata/);
  assert.equal((await perId(senza.id)).emailCliente, 'mario@esempio.it');
  // il pulsante compare sotto ogni trascrizione finita, con il campo dell'indirizzo
  const rr = await perId(r.id), ss = await creaUscita({ riga: 'uscita', stato: 'finita', trascrizione: 'Persona: Ciao' }).then((x) => perId(x.id));
  const h1 = paginaDiretta([rr, ss]); assert.equal((h1.match(/name="azione" value="invia_email"/g) || []).length, 2); assert.ok(!/<button[^>]*name="azione" value="invia_email"/.test(h1)); // l'azione sta in un campo nascosto: il pulsante si disattiva e non verrebbe inviato assert.ok(h1.includes('m@esempio.it') && h1.includes('Invia email') && h1.includes('name="email"'));
  assert.ok(h1.includes('Nessuna email dettata'));
  assert.ok(paginaUscita([rr], {}).includes('value="invia_email"'));
  assert.ok(paginaDiretta([{ ...rr, emailInviata: true }]).includes('Rimanda email'));
  assert.ok(!paginaDiretta([{ ...rr, stato: 'in_corso' }]).includes('invia_email'));
  console.log('✅ pulsante invio email ok');
}

// ── Posta via Brevo (HTTPS) ──
{
  const { inviaEmail, emailAttiva } = await import('../src/account.mjs');
  delete process.env.RESEND_API_KEY; delete process.env.SMTP_URL; delete process.env.EMAIL_DA; delete process.env.BREVO_API_KEY;
  assert.equal(emailAttiva(), false);
  process.env.BREVO_API_KEY = 'k'; process.env.EMAIL_DA = 'Agente di Call <amcall.services@gmail.com>';
  assert.equal(emailAttiva(), true);
  const orig = globalThis.fetch; let ch;
  globalThis.fetch = async (u, o) => { ch = { u, o, b: JSON.parse(o.body) }; return { ok: true, status: 201 }; };
  await inviaEmail('mario@esempio.it', 'Oggetto', 'Testo', { html: '<p>Ciao</p>', replyTo: 'tit@esempio.it' });
  assert.equal(ch.u, 'https://api.brevo.com/v3/smtp/email'); assert.equal(ch.o.headers['api-key'], 'k');
  assert.deepEqual(ch.b.sender, { name: 'Agente di Call', email: 'amcall.services@gmail.com' }); assert.deepEqual(ch.b.to, [{ email: 'mario@esempio.it' }]);
  assert.equal(ch.b.htmlContent, '<p>Ciao</p>'); assert.deepEqual(ch.b.replyTo, { email: 'tit@esempio.it' });
  globalThis.fetch = async () => ({ ok: false, status: 400, text: async () => '{"message":"sender not valid"}' });
  await assert.rejects(inviaEmail('a@b.it', 'o', 't'), /400.*sender not valid/);
  globalThis.fetch = orig; delete process.env.BREVO_API_KEY; delete process.env.EMAIL_DA;
  console.log('✅ posta Brevo ok');
}

// ── Il rinvio usa il testo e i link più recenti salvati nel pannello ──
{
  const { creaUscita, aggiorna } = await import('../src/db.mjs');
  const { rimandaEmail } = await import('../src/uscita.mjs');
  const dopoVecchio = { email: true, testo: 'Ciao', link: [{ t: 'Vecchio', u: 'https://vecchio.it' }], firma: '', oggetto: '' };
  const catturato = [];
  process.env.BREVO_API_KEY = 'k'; process.env.EMAIL_DA = 'Prova <prova@esempio.it>';
  const orig = globalThis.fetch; globalThis.fetch = async (u, o) => { catturato.push(JSON.parse(o.body)); return { ok: true, status: 201 }; };
  const u = await creaUscita({ riga: 'utente', email: 'tit@esempio.it', hash: 'x' });
  const r = await creaUscita({ riga: 'uscita', proprietario: u.id, mittente: 'Studio', stato: 'finita', trascrizione: 'Persona: ciao', dopo: dopoVecchio });
  assert.equal(await rimandaEmail(r.id, 'a@esempio.it'), 'ok');
  assert.ok(catturato.at(-1).textContent.includes('https://vecchio.it'));
  // il titolare cambia il link e salva i dati del modulo: il rinvio usa quello nuovo
  await aggiorna(u.id, { bozzaUscita: { dopoEmail: '1', dopoTesto: 'Ciao', dopoLink: 'Nuovo | https://nuovo.it' } });
  assert.equal(await rimandaEmail(r.id, 'a@esempio.it'), 'ok');
  const t = catturato.at(-1).textContent; assert.ok(t.includes('https://nuovo.it') && !t.includes('vecchio.it'));
  globalThis.fetch = orig; delete process.env.BREVO_API_KEY; delete process.env.EMAIL_DA;
  console.log('✅ rinvio con testo aggiornato ok');
}

// ── Calendario: controllo disponibilità e prenotazione funzionano anche con l'email dopo la chiamata attiva ──
{
  const { controllaDisponibilita, prenota } = await import('../src/strumenti.mjs');
  const { nuovaAzienda } = await import('../src/modelli.mjs');
  for (const dopo of [null, { email: true, testo: 'Ciao', link: [], firma: '' }]) {
    const a = { ...nuovaAzienda({ nome: 'X', tipo: 'medico' }), ...(dopo ? { dopo } : {}) };
    const r = await controllaDisponibilita(a, { servizio: a.servizi[0].nome, data: '2030-01-07' });
    assert.equal(r.ok, true, JSON.stringify(r));
    const chiamata = { log: () => {}, chiamante: '+393331234567' };
    await prenota(a, { servizio: a.servizi[0].nome, data: '2030-01-07', ora: '10:00', nome: 'Mario', telefono: '3331234567', email: 'mario chiocciola esempio punto it' }, chiamata).catch(() => {});
    assert.equal(chiamata.emailCliente, dopo ? 'mario@esempio.it' : undefined);
  }
  // email già salvata all'inizio della chiamata: la prenotazione non la richiede
  const b = { ...nuovaAzienda({ nome: 'X', tipo: 'medico' }), dopo: { email: true, testo: '', link: [], firma: '' } };
  const c2 = { log: () => {}, chiamante: '+393331234567', emailCliente: 'gia@esempio.it' };
  const r2 = await prenota(b, { servizio: b.servizi[0].nome, data: '2030-01-07', ora: '10:00', nome: 'Mario', telefono: '3331234567' }, c2).catch((e) => ({ errore: e.message }));
  assert.ok(!/manca l'email/.test(r2.errore || ''), r2.errore);
  console.log('✅ calendario con email dopo la chiamata ok');
}

// ── Contatti da file (CSV/Excel) ed elenchi chiamati a poco a poco ──
{
  const f = await import('../src/contatti-file.mjs');
  const u = await import('../src/uscita.mjs');
  const { aggiorna, creaUscita, elencaRighe, perId } = await import('../src/db.mjs');
  const enc = (s) => new TextEncoder().encode(s);
  let r = await f.contattiDaFile('a.csv', enc('Nome;Telefono\r\n"Rossi, Mario";333 1234567\r\nAnna;+39 328 7654321\r\n;\r\n'));
  assert.equal(r.n, 2); assert.equal(r.testo, 'Rossi Mario | 333 1234567\nAnna | +39 328 7654321');
  r = await f.contattiDaFile('b.csv', enc('Cognome,Nome,Cellulare\nBianchi,Luca,393491234567\nNeri,Paola,\n'));
  assert.equal(r.testo, 'Luca Bianchi | 393491234567');
  assert.equal(u.leggiContatti(r.testo).ok[0].numero, '+393491234567');
  r = await f.contattiDaFile('c.csv', enc('paolo,+39 328 1234567\nmagda,+39 349 1234567\n'));
  assert.equal(r.n, 2);
  await assert.rejects(() => f.contattiDaFile('vecchio.xls', enc('x')), /\.xlsx/);
  assert.equal(f.contattiDaRighe([['x', 'y']]).n, 0);

  // Excel vero: un .xlsx minimo (zip senza compressione) con testi condivisi e un numero scritto come numero
  const crc = (b) => { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } let x = 0xffffffff; for (const v of b) x = t[(x ^ v) & 255] ^ (x >>> 8); return (x ^ 0xffffffff) >>> 0; };
  const zip = (files) => {
    const parti = [], centrale = []; let off = 0;
    for (const [nome, testo] of Object.entries(files)) {
      const n = enc(nome), d = enc(testo), h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint32(14, crc(d), true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, n.length, true);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint32(16, crc(d), true); c.setUint32(20, d.length, true); c.setUint32(24, d.length, true); c.setUint16(28, n.length, true); c.setUint32(42, off, true);
      parti.push(new Uint8Array(h.buffer), n, d); centrale.push(new Uint8Array(c.buffer), n); off += 30 + n.length + d.length;
    }
    const cd = Buffer.concat(centrale.map((x) => Buffer.from(x))), fine = new DataView(new ArrayBuffer(22));
    fine.setUint32(0, 0x06054b50, true); fine.setUint16(8, Object.keys(files).length, true); fine.setUint16(10, Object.keys(files).length, true); fine.setUint32(12, cd.length, true); fine.setUint32(16, off, true);
    return new Uint8Array(Buffer.concat([...parti.map((x) => Buffer.from(x)), cd, Buffer.from(fine.buffer)]));
  };
  const xlsx = zip({
    'xl/sharedStrings.xml': '<sst><si><t>Nome</t></si><si><t>Telefono</t></si><si><t>Mario &amp; Co</t></si></sst>',
    'xl/worksheets/sheet1.xml': '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row><row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2"><v>3331234567</v></c></row></sheetData></worksheet>',
  });
  r = await f.contattiDaFile('x.xlsx', xlsx);
  assert.equal(r.testo, 'Mario & Co | 3331234567');

  // elenco: una persona alla volta, le altre aspettano; a fine chiamata parte la successiva
  const el = await u.creaElenco(u.leggiContatti('Anna | 3331111111\nBruno | 3332222222\nCarla | 3333333333').ok, { proprietario: '', mittente: 'Studio', istruzioni: 'x', da: '+10000000000', qualita: 'standard' }, 'Prova');
  assert.equal(await u.avanzaElenchi(), 1);
  let e = await perId(el.id);
  assert.deepEqual(e.contatti.map((c) => c.stato), ['in_coda', 'da_chiamare', 'da_chiamare']);
  assert.equal(await u.avanzaElenchi(), 0, 'finché la prima è in coda non parte la seconda');
  await aggiorna(e.contatti[0].rigaId, { stato: 'finita' });
  assert.equal(await u.avanzaElenchi(), 1);
  e = await perId(el.id);
  assert.deepEqual(e.contatti.map((c) => c.stato), ['finita', 'in_coda', 'da_chiamare']);
  assert.equal((await perId(e.contatti[1].rigaId)).destinatario, '+393332222222');
  assert.equal((await perId(e.contatti[1].rigaId)).elenco, el.id);
  // pausa: non parte nessuno
  assert.ok(/pausa/.test(await u.gestisciElenco(el.id, 'pausa', '')));
  await aggiorna(e.contatti[1].rigaId, { stato: 'senza_risposta' });
  assert.equal(await u.avanzaElenchi(), 0);
  assert.equal((await perId(el.id)).stato, 'in_pausa');
  // un altro proprietario non può toccarlo
  assert.equal(await u.gestisciElenco(el.id, 'elimina', 'altro'), 'elenco non trovato');
  await u.gestisciElenco(el.id, 'riprendi', '');
  assert.equal(await u.avanzaElenchi(), 1);
  e = await perId(el.id);
  await aggiorna(e.contatti[2].rigaId, { stato: 'finita' });
  await u.avanzaElenchi();
  e = await perId(el.id);
  assert.equal(e.stato, 'finito');
  assert.deepEqual(u.riepilogoElenco(e), { totale: 3, fatti: 3, risposto: 2, senzaRisposta: 1, nonRiuscite: 0, inCoda: 0, daChiamare: 0 });
  { const { leggiNumero } = await import('../src/uscita.mjs');
    assert.equal(leggiNumero('393396985292'), '+393396985292'); assert.equal(leggiNumero('41763947192'), '+41763947192'); assert.equal(leggiNumero('0212345678'), ''); }
  // pagine: elenchi, caricamento file, selettore attività e copione per tipo
  const { paginaUscita, paginaUscitaUtente } = await import('../src/pannello.mjs');
  const { COPIONI } = await import('../src/copioni.mjs');
  const { TIPI } = await import('../src/modelli.mjs');
  for (const k of Object.keys(TIPI)) assert.ok(COPIONI[k]?.istruzioni && COPIONI[k].domande.length, `copione per ${k}`);
  const elX = { id: 'e1', nome: 'clienti.xlsx', stato: 'attivo', motivo: '', contatti: [{ stato: 'finita' }, { stato: 'in_coda' }, { stato: 'da_chiamare' }] };
  const hA = paginaUscita([], { elenchi: [elX], attivitaAdmin: [{ id: 'z1', nome: 'Salone <Rosa>', numero: '+39021234567', tipo: 'parrucchiere', assistente: 'Giulia', voce: 'marin' }] });
  assert.ok(hA.includes('Elenchi di contatti') && hA.includes('clienti.xlsx') && hA.includes('1 chiamate su 3') && hA.includes('id="cf"') && hA.includes('Copione consigliato'));
  assert.ok(hA.includes('Salone &lt;Rosa&gt;') && !hA.includes('Salone <Rosa>'));
  [...hA.matchAll(/<script>([\s\S]*?)<\/script>/g)].forEach((m) => new Function(m[1]));
  const az = { id: 'a1', token: 'aa11', nome: 'Studio', tipo: 'medico', proprietario: 'u1', numero: '+39021111111', servizi: [], orari: {} };
  const hU = paginaUscitaUtente(az, [], { elenchi: [{ ...elX, stato: 'in_pausa', motivo: 'Crediti finiti' }], attivitaUtente: [{ token: 'aa11', nome: 'Studio', numero: '+39021111111' }, { token: 'bb22', nome: 'Altra', numero: '' }] });
  assert.ok(hU.includes('Riprendi') && hU.includes('Crediti finiti') && hU.includes('/a/bb22/uscita') && hU.includes('Studio medico'));
  [...hU.matchAll(/<script>([\s\S]*?)<\/script>/g)].forEach((m) => new Function(m[1]));
  console.log('✅ contatti da file ed elenchi ok');
}

// ── Chiamate SIP (Zadarma → OpenAI): firma del webhook e numeri nelle intestazioni ──
{
  const { createHmac } = await import('node:crypto');
  const { firmaValida, numeroDaSip } = await import('../src/sip-openai.mjs');
  const segreto = 'whsec_' + Buffer.from('chiave-di-prova-1234567890').toString('base64');
  const corpo = '{"id":"evt_1","type":"realtime.call.incoming","data":{"call_id":"rtc_1"}}', ts = String(Math.floor(Date.now() / 1000)), id = 'msg_1';
  const firma = createHmac('sha256', Buffer.from(segreto.slice(6), 'base64')).update(`${id}.${ts}.${corpo}`).digest('base64');
  const h = { 'webhook-id': id, 'webhook-timestamp': ts, 'webhook-signature': `v1,${firma}` };
  assert.ok(firmaValida(h, corpo, segreto));
  assert.ok(firmaValida({ ...h, 'webhook-signature': `v1,AAAA v1,${firma}` }, corpo, segreto), 'più firme: basta una');
  assert.ok(!firmaValida(h, corpo + ' ', segreto), 'corpo cambiato');
  assert.ok(!firmaValida({ ...h, 'webhook-signature': 'v1,AAAA' }, corpo, segreto), 'firma sbagliata');
  assert.ok(!firmaValida(h, corpo, ''), 'senza segreto si rifiuta tutto');
  assert.ok(!firmaValida(h, corpo, segreto, Date.now() + 10 * 60000), 'troppo vecchio');
  assert.deepEqual(numeroDaSip('<sip:+390575123456@sip.zadarma.com>;tag=1'), ['+390575123456']);
  assert.deepEqual(numeroDaSip('"0575 123456" <sip:0575123456@x>'), ['+390575123456']);
  assert.deepEqual(numeroDaSip('sip:390575123456@x'), ['+390575123456']);
  assert.deepEqual(numeroDaSip('sip:3331234567@x'), ['+393331234567']);
  assert.deepEqual(numeroDaSip('sip:proj_abc123@sip.api.openai.com'), []);
  console.log('✅ chiamate SIP: firma webhook e numeri ok');
}

// ── Due numeri (americano Twilio 10 €, italiano Zadarma 50 €) e fornitore ──
{
  const { NUMERI, fornitoreDi, tipoNumero, statoNumero } = await import('../src/crediti.mjs');
  assert.equal(NUMERI.us.euro, 10); assert.equal(NUMERI.it.euro, 50);
  assert.equal(fornitoreDi('+39 0575 123456'), 'zadarma'); assert.equal(fornitoreDi('+12244458963'), 'twilio'); assert.equal(fornitoreDi(''), 'twilio');
  assert.equal(fornitoreDi('+390575123456', 'twilio'), 'twilio', 'la scelta dell\'amministratore vale più del prefisso');
  assert.equal(fornitoreDi('+12244458963', 'zadarma'), 'zadarma'); assert.equal(fornitoreDi('+12244458963', 'boh'), 'twilio');
  assert.equal(tipoNumero({ abbonamento: { tipo: 'us' } }), 'us'); assert.equal(tipoNumero({ abbonamento: {} }), 'it');
  const paga = (tipo) => ({ proprietario: 'u1', abbonamento: { stato: 'active', tipo, fine: Date.now() + 1e9 } });
  assert.match(statoNumero(paga('us')).testo, /da attivare su Twilio/); assert.match(statoNumero(paga('it')).testo, /da attivare su Zadarma/);
  assert.equal(statoNumero({ proprietario: 'u1', numero: '+390575123456' }).codice, 'assegnato', 'l\'amministratore può assegnare il numero senza pagamento');
  console.log('✅ numeri americano e italiano, fornitore ok')
{
  // più numeri nella stessa attività, ognuno col suo abbonamento
  const k = await import('../src/crediti.mjs'), nm = await import('../src/numeri.mjs'), pg = await import('../src/pagamenti.mjs');
  const { crea, aggiorna, perId, perNumero } = await import('../src/db.mjs');
  process.env.STRIPE_SECRET_KEY = 'sk_test_finta';
  const a = await crea({ nome: 'Multi', numero: '', tipo: 'personalizzato' });
  await aggiorna(a.id, { proprietario: 'u9', abbonamenti: [{ id: 'sub_a', tipo: 'it', stato: 'active', fine: Date.now() + 1e9 }, { id: 'sub_b', tipo: 'us', stato: 'active', fine: Date.now() + 2e9 }] });
  let x = await perId(a.id);
  assert.equal(k.statoNumero(x).codice, 'da_attivare');
  x = await nm.assegnaNumero(x, 'sub_a', '+39 0575 111222'); x = await nm.assegnaNumero(x, 'sub_b', '+12244458963');
  assert.deepEqual(k.numeriDi(x), ['+390575111222', '+12244458963']);
  assert.equal((await perNumero('+12244458963')).id, a.id, 'il numero aggiuntivo porta alla stessa attività');
  assert.equal(k.statoNumero(x).codice, 'attivo'); assert.equal(k.bloccoUso({ ...x, crediti: 500 }, 'entrata', 'standard'), '');
  const altra = await crea({ nome: 'Altra', numero: '', tipo: 'personalizzato' });
  await assert.rejects(() => nm.assegnaNumero({ ...altra, abbonamenti: [{ id: 'sub_z', stato: 'active' }] }, 'sub_z', '+12244458963'), /già assegnato/);
  // cancellazione immediata del secondo abbonamento: Stripe lo chiude, il suo numero si toglie
  const vero = globalThis.fetch; let canc = false;
  globalThis.fetch = async (url, o = {}) => {
    if (/subscriptions\/sub_b$/.test(String(url)) && o.method === 'DELETE') { canc = true; return { ok: true, json: async () => ({}) }; }
    if (/subscriptions\/sub_b$/.test(String(url))) return { ok: true, json: async () => ({ id: 'sub_b', status: canc ? 'canceled' : 'active', cancel_at_period_end: false, current_period_end: 1900000000, metadata: { tipo: 'numero', numeroTipo: 'us', attivita: a.id }, items: { data: [{ price: { unit_amount: 1000, currency: 'eur', recurring: { interval: 'month' } } }] } }) };
    return { ok: false, status: 404, json: async () => ({ error: { message: 'no' } }) };
  };
  try { x = await pg.cancellaAbbonamento(x, 'sub_b'); } finally { globalThis.fetch = vero; delete process.env.STRIPE_SECRET_KEY; }
  assert.ok(canc); assert.deepEqual(k.numeriDi(x), ['+390575111222']); assert.equal(await perNumero('+12244458963'), undefined);
  // l'amministratore toglie l'altro numero
  x = await nm.togliNumero(x, '+390575111222'); assert.deepEqual(k.numeriDi(x), []);
  await assert.rejects(() => nm.leggiNumeriExtra(x, '+12'), /non è un numero valido/);
  console.log('✅ più numeri per attività ok');
}
;
}

// ── Tipo "Vendita": catalogo, calcoli, preventivo, email, doppioni ──
{
  const V = await import('../src/vendita.mjs');
  const { crea, perId, creaUscita } = await import('../src/db.mjs');
  const { nuovaAzienda: nuova } = await import('../src/modelli.mjs');
  const U = await import('../src/uscita.mjs');

  // importi e catalogo
  assert.equal(V.leggiImporto('€ 490,00'), 49000); assert.equal(V.leggiImporto('1.490,5'), 149050); assert.equal(V.leggiImporto('490'), 49000); assert.equal(V.leggiImporto('abc'), 0);
  const cat = V.leggiCatalogo('Pack Base | Sito | Uno; Due | 490 | 199 | annuale | nota\nPack Plus | Più | Tutto | 790 | 249 | mensile\nPack Base | Doppio nome | | 10 | | |');
  assert.deepEqual(cat.map((x) => x.id), ['pack-base', 'pack-plus', 'pack-base-2']);
  assert.equal(cat[0].unaTantum, 49000); assert.equal(cat[0].ricorrente, 19900); assert.equal(cat[1].periodo, 'mensile'); assert.equal(cat[2].ricorrente, 0); assert.equal(cat[2].periodo, '');
  assert.deepEqual(V.leggiCatalogo(V.catalogoInTesto(cat)).map((x) => [x.nome, x.unaTantum, x.ricorrente, x.periodo]), cat.map((x) => [x.nome, x.unaTantum, x.ricorrente, x.periodo]));

  // IVA: tre regimi, tutto in centesimi
  const base = V.catalogoEsempio();
  assert.deepEqual(base.map((x) => [x.unaTantum, x.ricorrente]), [[49000, 19900], [79000, 24900]]);
  let c = V.calcola({ regimeIva: 'esclusa', aliquota: 22 }, [base[0]]);
  assert.deepEqual(c.totali.unaTantum, { imponibile: 49000, iva: 10780, totale: 59780 });
  assert.deepEqual(c.totali.ricorrenti, [{ periodo: 'annuale', imponibile: 19900, iva: 4378, totale: 24278 }]);
  c = V.calcola({ regimeIva: 'inclusa', aliquota: 22 }, [base[0], base[1]]);
  assert.equal(c.totali.unaTantum.totale, 128000); assert.equal(c.totali.unaTantum.imponibile + c.totali.unaTantum.iva, 128000);
  c = V.calcola({ regimeIva: 'nessuna', aliquota: '' }, [base[1]]); assert.deepEqual(c.totali.unaTantum, { imponibile: 79000, iva: 0, totale: 79000 });
  c = V.calcola({ regimeIva: 'nessuna' }, [base[0]], 10); assert.equal(c.righe[0].unaTantum, 44100);

  // impostazioni incomplete: regime IVA non assunto
  const v0 = V.venditaIniziale('Studio Web');
  assert.equal(v0.regimeIva, ''); assert.ok(V.configMancante(v0).some((m) => /regime IVA/.test(m)));
  const vOk = { ...v0, emailRisposta: 'info@studioweb.it', regimeIva: 'esclusa', aliquota: 22, pagamento: 'Bonifico a 30 giorni', condizioni: 'Rinnovo annuale automatico', firma: 'Antonino', scontoMax: 0 };
  assert.deepEqual(V.configMancante(vOk), []);

  // persona: saluto, istruzioni, strumenti
  const att = await crea({ nome: 'Studio Web', numero: '+390575000111', tipo: 'vendita' });
  assert.ok(att.vendita && att.vendita.catalogo.length === 2, 'il tipo vendita parte con gli esempi');
  const att2 = { ...att, vendita: vOk };
  assert.match(saluto(att2), /^Salve, sono l'assistente virtuale di Studio Web, come posso aiutarla\?/);
  const ist = istruzioni(att2);
  assert.match(ist, /490,00/); assert.match(ist, /199,00/); assert.match(ist, /Non puoi fare sconti/); assert.match(ist, /prepara_preventivo/); assert.match(ist, /Non puoi fissare appuntamenti/);
  assert.ok(strumenti(att2).some((t) => t.name === 'prepara_preventivo')); assert.ok(!strumenti(att2).some((t) => t.name === 'prenota'), 'senza calendario niente appuntamenti');
  assert.ok(!strumenti(nuova({ nome: 'X', tipo: 'parrucchiere' })).some((t) => t.name === 'prepara_preventivo'), 'gli altri tipi non cambiano');
  assert.ok(!strumenti({ ...nuova({ nome: 'X', tipo: 'parrucchiere' }), vendita: vOk }).some((t) => t.name === 'prepara_preventivo'), 'una vendita lasciata nei dati non conta se il tipo è cambiato');
  assert.match(istruzioni({ ...att2, vendita: { ...vOk, scontoMax: 10 } }), /mai oltre il 10%/);

  // preventivo: strumento con posta simulata
  process.env.BREVO_API_KEY = 'k'; process.env.EMAIL_DA = 'Agente di Call <amcall.services@gmail.com>'; process.env.EMAIL_ADMIN = 'admin@esempio.it';
  const orig = globalThis.fetch; const inviate = [];
  globalThis.fetch = async (u, o) => { inviate.push(JSON.parse(o.body)); return { ok: true, status: 201 }; };
  const chiamata = () => ({ log() {}, callSid: 'CAtest1', chiamante: '+393331112233' });
  const richiesta = { nome: 'Mario Rossi', azienda: 'Parrucchieri Rossi', email: 'mario chiocciola gmail punto com', voci: ['pack-base'], consenso_esplicito: true, email_riconfermata: true };
  let ch = chiamata();
  assert.match((await prepV(att2, vOk, { ...richiesta, consenso_esplicito: false }, ch)).errore, /consenso/);
  assert.match((await prepV(att2, vOk, { ...richiesta, email_riconfermata: false }, ch)).errore, /lettera per lettera/);
  assert.match((await prepV(att2, vOk, { ...richiesta, voci: [] }, ch)).errore, /almeno una voce/);
  assert.match((await prepV(att2, vOk, { ...richiesta, voci: ['inventata'] }, ch)).errore, /non è nel catalogo/);
  assert.match((await prepV(att2, vOk, { ...richiesta, sconto_percentuale: 5 }, ch)).errore, /non puoi offrire sconti/);
  assert.match((await prepV(att2, vOk, { ...richiesta, email: 'mario@' }, ch)).errore, /email/);
  assert.equal(inviate.length, 0, 'senza consenso, email confermata e voci valide non parte nulla');
  const r1 = await prepV(att2, vOk, richiesta, ch, { numero: '+393331112233', chiamataId: 'CAtest1' });
  const anno = new Date().getFullYear();
  assert.equal(r1.ok, true); assert.equal(r1.inviato, true); assert.equal(r1.numero_preventivo, `PREV-${anno}-0001`); assert.equal(r1.email_registrata, 'mario@gmail.com');
  assert.match(r1.importi_da_dire, /cinquecentonovantasette euro e ottanta centesimi una tantum più IVA, più duecentoquarantadue euro e settantotto centesimi all'anno più IVA/);
  assert.equal(inviate.length, 1); const m = inviate[0];
  assert.deepEqual(m.to, [{ email: 'mario@gmail.com' }]); assert.deepEqual(m.replyTo, { email: 'info@studioweb.it' });
  assert.match(m.htmlContent, /<table/); assert.match(m.htmlContent, /Pack Base/); assert.match(m.htmlContent, /490,00/); assert.match(m.htmlContent, /Bonifico a 30 giorni/); assert.match(m.textContent, /PREVENTIVO PREV-/);
  assert.equal(m.attachment.length, 1); assert.equal(m.attachment[0].name, `PREV-${anno}-0001.pdf`);
  const pdf = Buffer.from(m.attachment[0].content, 'base64'); assert.equal(pdf.subarray(0, 5).toString(), '%PDF-'); assert.match(pdf.subarray(-6).toString(), /%%EOF/);
  const sx = Number(/startxref\n(\d+)/.exec(pdf.toString('latin1'))[1]); assert.equal(pdf.subarray(sx, sx + 4).toString(), 'xref', 'tabella xref valida');
  assert.equal(ch.preventivoInviato, true);
  // una sola volta per chiamata, anche se il modello riprova
  assert.match((await prepV(att2, vOk, richiesta, ch)).errore, /già stato preparato/); assert.equal(inviate.length, 1);
  // salvato: prezzi uguali al catalogo, stato inviato, numero crescente
  let p = await perId(`prev-${anno}-0001`);
  assert.equal(p.stato, 'inviato'); assert.equal(p.voci[0].unaTantum, vOk.catalogo[0].unaTantum); assert.equal(p.voci[0].ricorrente, vOk.catalogo[0].ricorrente);
  assert.equal(p.attivita, att.id); assert.equal(p.cliente.cellulare, '+393331112233');
  // tutti i pacchetti nel preventivo: lo scelto in evidenza, gli altri a parte e non sommati
  assert.equal(p.alternative.length, 1); assert.equal(p.alternative[0].nome, 'Pack Plus');
  assert.match(m.htmlContent, /Pacchetto scelto/); assert.match(m.htmlContent, /Altre opzioni/); assert.match(m.htmlContent, /Pack Plus/); assert.match(m.htmlContent, /963,80/);
  assert.match(m.textContent, /ALTRE OPZIONI/); assert.match(m.textContent, /Pack Plus: 963,80 € una tantum \+ 303,78 € all'anno/);
  assert.doesNotMatch(V.testoPreventivo({ ...p, alternative: [] }), /ALTRE OPZIONI|PACCHETTO SCELTO/);
  assert.equal(V.pdfPreventivo(p).subarray(0, 5).toString(), '%PDF-'); assert.ok(V.pdfPreventivo(p).length > V.pdfPreventivo({ ...p, alternative: [] }).length, 'il PDF contiene anche le altre opzioni');
  assert.equal(p.totali.unaTantum.totale, 59780, 'il totale resta quello del pacchetto scelto');
  // nessun doppio invio automatico, reinvio esplicito sì
  assert.deepEqual(await V.spedisciPreventivo(p.id), { ok: true, giaInviato: true }); assert.equal(inviate.length, 1);
  assert.equal((await V.spedisciPreventivo(p.id, { force: true })).ok, true); assert.equal(inviate.length, 2);
  // copia per amministratore con trascrizione: una volta sola
  assert.equal(await V.inviaCopia(p.id, 'Assistente: Salve\nPersona: Buongiorno'), true); assert.equal(await V.inviaCopia(p.id, 'altro'), false);
  assert.equal(inviate.length, 3); assert.deepEqual(inviate[2].to, [{ email: 'admin@esempio.it' }]); assert.match(inviate[2].textContent, /Trascrizione/); assert.match(inviate[2].textContent, /Persona: Buongiorno/);
  assert.match((await perId(p.id)).trascrizione, /Buongiorno/);
  // secondo preventivo: numero successivo; sconto non oltre il massimo
  const vSc = { ...vOk, scontoMax: 10 };
  assert.match((await prepV({ ...att2, vendita: vSc }, vSc, { ...richiesta, sconto_percentuale: 15 }, chiamata())).errore, /massimo è 10%/);
  const r2 = await prepV({ ...att2, vendita: vSc }, vSc, { ...richiesta, voci: ['pack-plus'], sconto_percentuale: 10, appuntamento: 'giovedì 4 dicembre alle 10:30' }, chiamata());
  assert.equal(r2.numero_preventivo, `PREV-${anno}-0002`);
  p = await perId(`prev-${anno}-0002`); assert.equal(p.voci[0].unaTantum, 71100); assert.equal(p.voci[0].listinoUnaTantum, 79000); assert.match(inviate.at(-1).htmlContent, /giovedì 4 dicembre alle 10:30/);
  // impostazioni incomplete: salvato "da inviare", niente email, poi si completa e si reinvia
  const prima = inviate.length;
  const r3 = await prepV({ ...att2, vendita: v0 }, v0, richiesta, chiamata());
  assert.equal(r3.ok, true); assert.equal(r3.inviato, false); assert.equal(inviate.length, prima, 'senza regime IVA non parte nulla');
  p = await perId(`prev-${anno}-0003`); assert.equal(p.stato, 'da_inviare'); assert.match(p.erroreInvio, /regime IVA/);
  // email non funzionante: resta "da inviare"
  globalThis.fetch = async () => ({ ok: false, status: 500, text: async () => 'errore' });
  const r4 = await prepV(att2, vOk, richiesta, chiamata());
  assert.equal(r4.inviato, false); assert.equal((await perId(`prev-${anno}-0004`)).stato, 'da_inviare'); assert.match((await perId(`prev-${anno}-0004`)).erroreInvio, /500/);
  globalThis.fetch = async (u, o) => { inviate.push(JSON.parse(o.body)); return { ok: true, status: 201 }; };
  assert.equal((await V.spedisciPreventivo(`prev-${anno}-0004`, { force: true })).ok, true); assert.equal((await perId(`prev-${anno}-0004`)).stato, 'inviato');
  // stati e scadenza
  assert.equal(await V.cambiaStato(`prev-${anno}-0004`, 'accettato', { attivita: att.id }), 'ok'); assert.equal((await perId(`prev-${anno}-0004`)).stato, 'accettato');
  assert.match(await V.cambiaStato(`prev-${anno}-0004`, 'rifiutato', { attivita: 'altra' }), /non trovato/, 'un utente non tocca i preventivi degli altri');
  assert.equal(V.statoEffettivo({ stato: 'inviato', scade: new Date(Date.now() - 3 * 86400000).toISOString() }), 'scaduto');
  assert.equal((await V.preventiviDi({ attivita: att.id })).length, 4); assert.equal((await V.preventiviDi({ attivita: 'altra' })).length, 0);
  const csv = V.csvPreventivi(await V.preventiviDi({ tutti: true })); assert.match(csv, /PREV-\d{4}-0001/); assert.match(csv, /Studio Web/);
  globalThis.fetch = orig; delete process.env.BREVO_API_KEY; delete process.env.EMAIL_DA; delete process.env.EMAIL_ADMIN;

  // doppioni negli elenchi in uscita
  const prop = att.id;
  const riga = (numero, esito, stato = 'finita') => creaUscita({ riga: 'uscita', proprietario: prop, destinatario: numero, stato, esito: esito ? { esito } : {}, creataIl: new Date().toISOString() });
  await riga('+393400000001', 'rifiuta'); await riga('+393400000002', 'non_chiamare'); await riga('+393400000003', 'completata'); await riga('+393400000004', 'da_richiamare');
  const { leggiContatti } = U;
  const l = leggiContatti('A | +393400000001\nB | +393400000002\nC | +393400000003\nD | +393400000004\nE | +393400000005\nE bis | +39 340 0000005');
  assert.deepEqual(l.doppi, ['+393400000005']); assert.equal(l.ok.length, 5);
  let pr = await U.preparaElencoVendita(l.ok, l.doppi, prop, 'chiedi');
  assert.equal(pr.ferma, true); assert.match(pr.messaggio, /2 da non richiamare|già chiamati/);
  pr = await U.preparaElencoVendita(l.ok, l.doppi, prop, 'salta'); assert.deepEqual(pr.daChiamare.map((x) => x.numero), ['+393400000005']);
  pr = await U.preparaElencoVendita(l.ok, l.doppi, prop, 'includi'); assert.deepEqual(pr.daChiamare.map((x) => x.numero), ['+393400000003', '+393400000004', '+393400000005'], 'mai i non interessati / da non richiamare');
  pr = await U.preparaElencoVendita([{ nome: '', numero: '+393400000009' }], [], prop, 'chiedi'); assert.equal(pr.ferma, false); assert.equal(pr.daChiamare.length, 1);

  // uscita: l'attività di vendita porta catalogo e strumento nella chiamata
  const aU = U.aziendaUscita({ id: 'u1', mittente: 'Studio Web', istruzioni: 'x', proprietario: att.id, vendita: att.id }, null);
  aU.vendita = vOk; aU.uscita.attivitaVendita = att.id;
  assert.ok(strumenti(aU).some((t) => t.name === 'prepara_preventivo')); assert.match(istruzioni(aU), /490,00/); assert.match(istruzioni(aU), /trenta secondi/);
  assert.ok(!strumenti(U.aziendaUscita({ id: 'u2', mittente: 'X', istruzioni: 'x' }, null)).some((t) => t.name === 'prepara_preventivo'), 'uscite normali invariate');
  console.log('✅ vendita: catalogo, preventivi, email, doppioni ok');
}

// ── Vendita: pagine del pannello, accessi e azioni ──
{
  process.env.ADMIN_PASSWORD = 'adminpw-di-prova';
  const { createServer } = await import('node:http');
  const { CONFIG } = await import('../src/config.mjs'); CONFIG.adminPassword = 'adminpw-di-prova';
  const { gestisciPannello } = await import('../src/rotte-pannello.mjs');
  const k = await import('../src/account.mjs');
  const { perId, aggiorna, creaUscita, elencaRighe, perToken } = await import('../src/db.mjs');
  const V = await import('../src/vendita.mjs');
  const { paginaAzienda, paginaUscitaUtente } = await import('../src/pannello.mjs');
  const { utente } = await k.registraUtente({ email: 'venditore@esempio.it', password: 'password1', nomeAttivita: 'Web Studio' });
  const { utente: altro } = await k.registraUtente({ email: 'altro.venditore@esempio.it', password: 'password1', nomeAttivita: 'Altra Attività' });
  const srv = createServer((req, res) => { gestisciPannello(req, res, new URL(req.url, 'http://x')).then((r) => { if (!r) { res.writeHead(404); res.end('no'); } }).catch((e) => { res.writeHead(500); res.end(e.message); }); });
  await new Promise((r) => srv.listen(0, r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const chiedi = (p, o = {}) => fetch(base + p, { redirect: 'manual', ...o });
  const form = (o) => new URLSearchParams(o).toString();
  const H = (c) => ({ cookie: c, 'Content-Type': 'application/x-www-form-urlencoded' });
  const cU = k.cookieSessione(utente).split(';')[0], cA = k.cookieSessione(altro).split(';')[0];
  const ra = await chiedi('/admin', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'password=adminpw-di-prova' });
  const cAdmin = ra.headers.getSetCookie().map((c) => c.split(';')[0]).find((c) => c.startsWith('sess=') && c.length > 8);
  const scheda = `/a/${utente.attivitaToken}`;
  const att = await perToken(utente.attivitaToken);
  // si passa al tipo Vendita dalla scheda e si salvano catalogo e impostazioni
  const sv = await chiedi(scheda, { method: 'POST', headers: H(cU), body: form({ nome: 'Web Studio', tipo: 'vendita', info: 'Siti per attività locali', vdForm: '1', vdCatalogo: 'Pack Base | Sito vetrina | Pagina unica; SEO locale | 490 | 199 | annuale', vdEmittente: 'Web Studio di Antonino', vdEmail: 'info@webstudio.it', vdRegime: 'esclusa', vdAliquota: '22', vdValidita: '15', vdSconto: '0', vdPagamento: 'Bonifico', vdCondizioni: 'Rinnovo annuale', vdFirma: 'Antonino' }) });
  assert.ok([200, 303].includes(sv.status), `salvataggio scheda: ${sv.status}`);
  const a1 = await perId(att.id);
  assert.equal(a1.tipo, 'vendita'); assert.equal(a1.vendita.regimeIva, 'esclusa'); assert.equal(a1.vendita.aliquota, 22); assert.equal(a1.vendita.validita, 15); assert.equal(a1.vendita.catalogo.length, 1); assert.equal(a1.vendita.catalogo[0].unaTantum, 49000);
  assert.deepEqual(V.configMancante(a1.vendita), []);
  // la scheda mostra il catalogo e il link ai preventivi; gli script non hanno errori di sintassi
  let h = await (await chiedi(scheda, { headers: { cookie: cU } })).text();
  assert.ok(h.includes('id="sez-vendita"') && h.includes('Pack Base | Sito vetrina') && h.includes(`href="${scheda}/preventivi"`));
  [...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].forEach((m) => new Function(m[1]));
  // un preventivo di prova
  process.env.BREVO_API_KEY = 'k'; process.env.EMAIL_DA = 'Agente <amcall.services@gmail.com>';
  const orig = globalThis.fetch; const inviate = [];
  globalThis.fetch = async (u, o) => { if (String(u).includes('brevo')) { inviate.push(JSON.parse(o.body)); return { ok: true, status: 201 }; } return orig(u, o); };
  const r = await prepV(a1, a1.vendita, { nome: 'Luca Bianchi', email: 'luca@esempio.it', voci: ['pack-base'], consenso_esplicito: true, email_riconfermata: true }, { log() {} }, { numero: '+393339990000' });
  assert.equal(r.inviato, true); assert.equal(inviate.length, 1);
  // elenco: l'utente vede il suo, l'altro utente no, l'admin vede tutti
  h = await (await chiedi(`${scheda}/preventivi`, { headers: { cookie: cU } })).text();
  assert.ok(h.includes(r.numero_preventivo) && h.includes('Luca Bianchi') && h.includes('Inviato') && h.includes('Reinvia') && h.includes('Segna accettato'));
  assert.equal((await chiedi(`${scheda}/preventivi`, { headers: { cookie: cA } })).status, 303, 'un altro utente non vede i preventivi');
  assert.equal((await chiedi(`${scheda}/preventivi`)).status, 303);
  assert.equal((await chiedi(`${scheda}/preventivi.csv`, { headers: { cookie: cA } })).status, 303);
  const csvU = await (await chiedi(`${scheda}/preventivi.csv`, { headers: { cookie: cU } })).text(); assert.match(csvU, /Luca Bianchi/);
  h = await (await chiedi('/admin/preventivi', { headers: { cookie: cAdmin } })).text(); assert.ok(h.includes(r.numero_preventivo) && h.includes('Web Studio'));
  assert.equal((await chiedi('/admin/preventivi', { headers: { cookie: cU } })).status, 303, 'la pagina admin non è dell\'utente');
  assert.equal((await chiedi('/admin/preventivi.csv')).status, 303);
  assert.match(await (await chiedi('/admin/preventivi.csv', { headers: { cookie: cAdmin } })).text(), /Luca Bianchi/);
  // azioni: segna accettato, reinvia; l'altro utente non può agire sul preventivo
  const id = r.numero_preventivo.toLowerCase();
  const pp = (c, corpo) => chiedi(`${scheda}/preventivi`, { method: 'POST', headers: H(c), body: form(corpo) });
  assert.equal((await pp(cA, { azione: 'stato', id, stato: 'accettato' })).status, 303);
  assert.notEqual((await perId(id)).stato, 'accettato');
  await pp(cU, { azione: 'stato', id, stato: 'accettato' }); assert.equal((await perId(id)).stato, 'accettato');
  const n = inviate.length; await pp(cU, { azione: 'reinvia', id }); assert.equal(inviate.length, n + 1); assert.equal((await perId(id)).stato, 'accettato', 'il reinvio non cancella l\'accettazione');
  // pagina delle chiamate in uscita di una vendita: scelta sui doppioni, elenco con controllo
  const a2 = await perId(att.id);
  const pag = paginaUscitaUtente({ ...a2, numero: '+390575000999', crediti: 5000, piano: 'crediti' }, [], {});
  assert.ok(pag.includes('name="dup"') && pag.includes('Salta i già chiamati')); [...pag.matchAll(/<script>([\s\S]*?)<\/script>/g)].forEach((m) => new Function(m[1]));
  assert.ok(!paginaUscitaUtente({ ...a2, tipo: 'parrucchiere' }, [], {}).includes('name="dup"'), 'altri tipi senza scelta doppioni');
  await aggiorna(att.id, { numero: '+390575000999', piano: 'illimitato', abbonamenti: [{ id: 'sub_v', tipo: 'it', stato: 'active', fine: Date.now() + 1e9 }], numeri: undefined });
  await creaUscita({ riga: 'uscita', proprietario: att.id, destinatario: '+393401110001', stato: 'finita', esito: { esito: 'rifiuta' }, creataIl: new Date().toISOString() });
  await creaUscita({ riga: 'uscita', proprietario: att.id, destinatario: '+393401110002', stato: 'finita', esito: { esito: 'completata' }, creataIl: new Date().toISOString() });
  const avvia = (extra = {}) => chiedi(`${scheda}/uscita`, { method: 'POST', headers: H(cU), body: form({ azione: 'avvia', conferma: '1', consenso: '1', nonce: `n${Math.random()}`, assistente: 'Giulia', contatti: 'Uno | +393401110001\nDue | +393401110002\nTre | +393401110003', ...extra }) });
  let ris = await (await avvia()).text();
  assert.equal((await elencaRighe('elenco', 50)).filter((e) => e.proprietario === att.id).length, 0, 'con doppioni da decidere non parte nessun elenco');
  assert.match(ris, /già chiamati|elenco non avviato/);
  await avvia({ dup: 'salta' });
  let el = (await elencaRighe('elenco', 50)).filter((e) => e.proprietario === att.id);
  assert.equal(el.length, 1); assert.deepEqual(el[0].contatti.map((c) => c.numero), ['+393401110003']); assert.equal(el[0].comune.vendita, att.id);
  assert.match(el[0].comune.istruzioni, /catalogo/, 'istruzioni di partenza se il campo è vuoto');
  globalThis.fetch = orig; srv.close(); delete process.env.BREVO_API_KEY; delete process.env.EMAIL_DA; CONFIG.adminPassword = '';
  console.log('✅ vendita: pannello, accessi, azioni ed elenchi ok');
}

// ── Vendita: invio forzato con dati mancanti e modifica del preventivo ──
{
  const V = await import('../src/vendita.mjs');
  const { perId } = await import('../src/db.mjs');
  const { paginaPreventivoModifica } = await import('../src/pannello.mjs');
  process.env.BREVO_API_KEY = 'k'; process.env.EMAIL_DA = 'Agente <amcall.services@gmail.com>';
  const orig = globalThis.fetch; const inviate = [];
  globalThis.fetch = async (u, o) => { inviate.push(JSON.parse(o.body)); return { ok: true, status: 201 }; };
  const v0 = V.venditaIniziale('Senza IVA'); // nessun regime, nessuna email di risposta
  const att = { id: 'att-x', nome: 'Senza IVA', tipo: 'vendita', vendita: v0 };
  const r = await prepV(att, v0, { nome: 'Mario Rossi', email: 'mario@esempio.it', voci: ['pack-base'], consenso_esplicito: true, email_riconfermata: true }, { log() {} }, {});
  assert.equal(r.inviato, false); assert.equal(inviate.length, 0);
  const id = r.numero_preventivo.toLowerCase();
  // si apre, si modifica (nome, prezzo, IVA) e si invia lo stesso
  const m = await V.modificaPreventivo(id, { cNome: 'Mario Rossi Srl', cEmail: 'mario@esempio.it', cCell: '333', voci: 'Sito su misura | Descrizione | A; B | 600 | 100 | mensile', regime: 'esclusa', aliquota: '22', scade: '2027-02-01', note: 'Nota', eNome: 'Io' }, { attivita: 'att-x' });
  assert.equal(m.ok, true);
  const p = await perId(id);
  assert.equal(p.cliente.nome, 'Mario Rossi Srl'); assert.equal(p.totali.unaTantum.totale, 73200); assert.equal(p.totali.ricorrenti[0].totale, 12200); assert.equal(p.iva.regime, 'esclusa'); assert.match(p.scade, /^2027-02-01/);
  assert.match((await V.modificaPreventivo(id, { cNome: 'x', cEmail: 'sbagliata', voci: 'A | | | 1' }, { tutti: true })).errore, /email|nome/);
  assert.match((await V.modificaPreventivo(id, { cNome: 'Mario', cEmail: 'a@b.it', voci: 'A | | | 1' }, { attivita: 'altra' })).errore, /non trovato/);
  assert.match(paginaPreventivoModifica(p, '/admin/preventivi', { admin: true }), /Salva e invia/);
  assert.equal((await V.spedisciPreventivo(id, { force: true })).ok, true); assert.equal(inviate.length, 1);
  assert.match(inviate[0].htmlContent, /Sito su misura/); assert.equal((await perId(id)).stato, 'inviato');
  // senza regime IVA il testo lo dice e non inventa un'imposta
  const r2 = await prepV(att, v0, { nome: 'Anna Verdi', email: 'anna@esempio.it', voci: ['pack-base'], consenso_esplicito: true, email_riconfermata: true }, { log() {} }, {});
  await V.spedisciPreventivo(r2.numero_preventivo.toLowerCase(), { force: true });
  assert.match(inviate[1].textContent, /IVA non specificata/); assert.doesNotMatch(inviate[1].textContent, /\+ IVA/);
  globalThis.fetch = orig; delete process.env.BREVO_API_KEY; delete process.env.EMAIL_DA;
  console.log('✅ vendita: invio forzato e modifica ok');
}

{
  // Sito vetrina: validato, citato in chiamata (entrata e uscita) e nel preventivo (testo, html)
  const V = await import('../src/vendita.mjs');
  assert.equal(V.leggiSito('www.miosito.it'), 'https://www.miosito.it');
  assert.equal(V.leggiSito('https://miosito.it/vetrina'), 'https://miosito.it/vetrina');
  assert.equal(V.leggiSito('javascript:alert(1)'), ''); assert.equal(V.leggiSito('pippo'), ''); assert.equal(V.leggiSito(''), '');
  const v = V.leggiVendita({ vdSito: 'miosito.it', vdEmittente: 'X' });
  assert.equal(v.sito, 'https://miosito.it');
  const a = nuovaAzienda({ nome: 'Web', tipo: 'vendita' }); a.vendita = { ...V.venditaIniziale('Web'), sito: 'https://miosito.it' };
  assert.match(istruzioni(a), /Sito vetrina: https:\/\/miosito\.it/);
  const p = { num: 'P1', data: new Date().toISOString(), scade: new Date().toISOString(), cliente: { nome: 'A', email: 'a@b.it' }, voci: [], totali: { unaTantum: { totale: 0 }, ricorrenti: [] }, iva: {}, emittente: { emittente: 'Web', sito: 'https://miosito.it' } };
  assert.match(V.testoPreventivo(p), /Il nostro sito: https:\/\/miosito\.it/); assert.match(V.htmlPreventivo(p), /href="https:\/\/miosito\.it"/);
  console.log('✅ vendita: sito vetrina ok');
}

{
  // Il nome generico non basta per preparare il preventivo
  const V = await import('../src/vendita.mjs');
  const r = await prepV({ nome: 'X', tipo: 'vendita', vendita: V.venditaIniziale('X') }, V.venditaIniziale('X'), { nome: 'Cliente', email: 'a@b.it', voci: ['pack-base'], consenso_esplicito: true, email_riconfermata: true }, {}, {});
  assert.equal(r.ok, false); assert.match(r.errore, /nome e cognome/);
  console.log('✅ vendita: nome generico rifiutato');
}

{
  // Dettatura "I di Imola": decodificata dal parlato e usata al posto dell'indirizzo scritto dal modello
  const { emailPulita, emailSpellataDi } = await import('../src/dopo.mjs');
  const det = 'I di Imola, S di Savona, A di Ancona, B di Bologna, E di Empoli, L di Livorno, S di Savona, P di Palermo, R di Roma, I di Imola, N di Napoli, G di Genova, 98@gmail.com.';
  assert.equal(emailPulita(det).replace(/\.$/, ''), 'isabelspring98@gmail.com');
  assert.equal(emailSpellataDi(['Persona: Sì', `Persona: ${det}`]), 'isabelspring98@gmail.com');
  assert.equal(emailSpellataDi([`Persona: ${det}`, 'Persona: no, è isabel-spring98@gmail.com']), 'isabel-spring98@gmail.com'); // una correzione successiva scritta per intero vince sulla dettatura
  assert.equal(emailPulita('mario di roma'), 'mariodiroma');
  const { istruzioni, aperturaChiamata } = await import('../src/persona.mjs');
  const { aziendaUscita } = await import('../src/uscita.mjs');
  const a = aziendaUscita({ id: 'y', mittente: 'Software House 3D', contatto: '', istruzioni: 'Proponi siti 3D.' });
  assert.match(aperturaChiamata(a), /mai \"un'azienda\"/); assert.ok(istruzioni(a).length > 500);
  console.log('✅ dettatura con "di" e apertura in uscita ok');
}

{
  const V = await import('../src/vendita.mjs'); const { emailPulita, emailSpellataDi, leggiEmailCitta } = await import('../src/dopo.mjs');
  assert.equal(V.numeroInLettere(1490), 'millequattrocentonovanta'); assert.equal(V.numeroInLettere(329), 'trecentoventinove'); assert.equal(V.euroParlato(79000), 'settecentonovanta euro');
  const det = 'T di Torino, E di Empoli, R di Roma, E di Empoli, S di Savona, A di Ancona, G di Genova, O di Otranto, L di Livorno, D di Domodossola e Y di Y 98@gmail.com.';
  assert.equal(emailSpellataDi([`Persona: ${det}`]), 'teresagoldy98@gmail.com');
  assert.match(leggiEmailCitta('teresagoldy98@gmail.com'), /^T di Torino, E di Empoli, R di Roma/);
  assert.match(V.catalogoParlato({ catalogo: V.venditaIniziale('X').catalogo }), /a voce: "quattrocentonovanta euro"/);
  console.log('✅ prezzi a parole, dettatura "Y di Y", rilettura con città');
}

{
  const { emailSpellataDi } = await import('../src/dopo.mjs');
  assert.equal(emailSpellataDi(['Persona: Torino, Empoli, Roma, Empoli, Savona, Ancona, Genova, Otranto, Livorno, Domodossola, y98@gmail.com.']), 'teresagoldy98@gmail.com');
  assert.equal(emailSpellataDi(['Persona: la mia mail è anna punto rossi chiocciola gmail punto com']), '');
  console.log('✅ dettatura con sole città decodificata');
}

{
  const { emailSpellataDi } = await import('../src/dopo.mjs');
  const b = 'T di Torino, E di Empoli, R di Roma, E di Empoli, S di Savona, A di Ancona, G di Genova, O di Otranto, L di Livorno, D di Domodossola, ';
  for (const fine of ['Y di ypsilon, 98 chiocciola gmail punto com', 'Y come ipsilon 98@gmail.com', 'ipsilon 98@gmail.com']) assert.equal(emailSpellataDi([`Persona: ${b}${fine}`]), 'teresagoldy98@gmail.com');
  assert.equal(emailSpellataDi(['Persona: A di Ancona, N di Napoli, N di Napoli, A di Ancona, K di kappa, J di jolly, W di doppia vu, X di ics, Y di ipsilon chiocciola gmail punto com']), 'annakjwxy@gmail.com');
  console.log('✅ dettatura: Y di ipsilon, K di kappa, W di doppia vu, X di ics');
}

{
  const V = await import('../src/vendita.mjs');
  const att = { nome: 'X', tipo: 'vendita', vendita: V.venditaIniziale('X') }; const ch = { log() {} };
  const base = { nome: 'Anna Rossi', voci: ['pack-base'], consenso_esplicito: true, email_riconfermata: true };
  // confermata senza che sia stata riletta: si rilegge
  let r = await V.preparaPreventivo(att, att.vendita, { ...base, email: 'teresagoldy98@gmail.com' }, ch, {});
  assert.equal(r.ok, false); assert.match(r.rileggi_alla_persona, /^T di Torino/);
  // il modello cambia indirizzo dopo la rilettura: non parte, si rilegge quello nuovo
  r = await V.preparaPreventivo(att, att.vendita, { ...base, email: 'teresagoldi98@gmail.com' }, ch, {});
  assert.equal(r.ok, false); assert.match(r.rileggi_alla_persona, /D di Domodossola, I di Imola/);
  console.log('✅ parte solo l\'indirizzo riletto alla persona');
}

{
  const { emailSpellataDi } = await import('../src/dopo.mjs');
  const D = 'Persona: Allora, T di Torino, E di Empoli, R di Roma, E di Empoli, S di Savona, A di Ancona, G di Genova, O di Otranto, L di Livorno, I di Domodossola, Y98@gmail.com';
  assert.equal(emailSpellataDi([D]), 'teresagoldy98@gmail.com', 'parole iniziali scartate e città che vince sulla lettera trascritta male');
  assert.equal(emailSpellataDi([D, "Persona: No, non hai capito. L'email è teresagoldy98@gmail.com."]), 'teresagoldy98@gmail.com');
  assert.equal(emailSpellataDi(['Persona: Ecco, Torino, Empoli, Roma, Empoli, Savona, Ancona, Genova, Otranto, Livorno, Domodossola, y98@gmail.com']), 'teresagoldy98@gmail.com');
  console.log('✅ dettatura reale: parole iniziali, lettera sbagliata, email intera');
}

{
  const { emailSpellataDi } = await import('../src/dopo.mjs');
  assert.equal(emailSpellataDi(['Persona: Allora, T di Torino, E di Empoli, R di Roma, E di Empoli, S di Savona, A di Ancona, G di Genova, O di Otranto, L di Livorno, Domodossola, y98@gmail.com.']), 'teresagoldy98@gmail.com');
  console.log('✅ città detta da sola dentro la dettatura');
}
