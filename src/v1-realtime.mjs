// Ponte tra la telefonata (Twilio, μ-law 8 kHz) e il modello realtime di OpenAI, che ascolta
// e risponde a voce da solo. L'audio passa così com'è, senza conversioni.
import WebSocket from 'ws';
import { CONFIG } from './config.mjs';
import { istruzioni, saluto, aperturaChiamata, strumenti } from './persona.mjs';
import { amplifica, guadagnoDi, ambienteDi, modelloDi } from './volume.mjs';
import { controllaDisponibilita, prenota } from './strumenti.mjs';
import { salvaEsito, salvaTrascrizione, trascrizioneLive, nuovaDiretta, recuperaInterrotte, esitoDopo } from './uscita.mjs';
import { nuovoConto, aggiungiUso, registra } from './costi.mjs';
import { salvaEmailCliente, inviaDopoChiamata, emailSpellataDi, emailPulita } from './dopo.mjs';
import { preparaPreventivo, inviaCopia, venditaIniziale } from './vendita.mjs';
import { secondiMassimi, qualitaDa } from './crediti.mjs';
import { aggiorna } from './db.mjs';

// Connessioni a OpenAI aperte in anticipo, mentre il telefono squilla: il saluto è già pronto
// quando il cliente risponde. Chiave = callSid.
const preriscaldate = new Map();

// Una sessione già aperta da fuori (chiamate SIP): gestisciV1 la prende come quelle preriscaldate
export const registraSessione = (callSid, s) => { preriscaldate.set(callSid, s); };

export async function preriscalda(callSid, chiamante, azienda, attesaMassimaMs = 3500) {
  if (!callSid || preriscaldate.has(callSid)) return;
  const s = apriSessione(chiamante, azienda);
  preriscaldate.set(callSid, s);
  setTimeout(() => {
    if (preriscaldate.get(callSid) === s) { preriscaldate.delete(callSid); s.ws.close(); }
  }, 30000);
  await Promise.race([s.salutoPronto, new Promise((r) => setTimeout(r, attesaMassimaMs))]);
}

export function configurazioneSessione(azienda, chiamante) {
  const v = CONFIG.v1;
  const amb = ambienteDi(azienda);
  const modello = modelloDi(azienda, v.modello);
  return {
    type: 'realtime',
    model: modello,
    output_modalities: ['audio'],
    ...(modello.startsWith('gpt-realtime-2') ? { reasoning: { effort: v.ragionamento } } : {}),
    instructions: istruzioni(azienda, { chiamante }),
    audio: {
      input: {
        format: { type: 'audio/pcmu' },
        // Ambiente normale: il modello capisce dal senso della frase quando l'altro ha finito (non interrompe chi esita).
        // Ambiente rumoroso: resta il rilevamento a soglia di silenzio, più robusto con il rumore.
        turn_detection: v.turni === 'semantico' && amb.soglia == null
          ? { type: 'semantic_vad', eagerness: v.prontezza, create_response: true, interrupt_response: amb.interrompi }
          : { type: 'server_vad', threshold: amb.soglia ?? v.soglia, prefix_padding_ms: 400, silence_duration_ms: amb.silenzioMs ?? v.silenzioMs, create_response: true, interrupt_response: amb.interrompi },
        ...(v.rumore !== 'off' ? { noise_reduction: { type: v.rumore } } : {}),
        transcription: { model: 'gpt-4o-transcribe', language: 'it' }, // solo per i log
      },
      output: { format: { type: 'audio/pcmu' }, voice: azienda.voce || 'marin', speed: v.velocita },
    },
    tools: strumenti(azienda),
    tool_choice: 'auto',
  };
}

function apriSessione(chiamante, azienda) {
  const ws = new WebSocket(`wss://api.openai.com/v1/realtime?model=${encodeURIComponent(modelloDi(azienda, CONFIG.v1.modello))}`, {
    headers: { Authorization: `Bearer ${CONFIG.openaiKey}` },
  });
  const s = { ws, azienda, pronta: false, inAttesa: [], eventi: [], tAperta: Date.now() };
  s.salutoPronto = new Promise((r) => {
    const guarda = (d) => { if (String(d).includes('"response.output_audio.delta"')) { ws.off('message', guarda); r(); } };
    ws.on('message', guarda);
    ws.on('close', r);
  });
  ws.on('open', () => {
    ws.send(JSON.stringify({ type: 'session.update', session: configurazioneSessione(azienda, chiamante) }));
    ws.send(JSON.stringify({
      type: 'response.create',
      response: { instructions: aperturaChiamata(azienda) },
    }));
    s.pronta = true;
    for (const m of s.inAttesa) ws.send(m);
    s.inAttesa = [];
  });
  s.ascoltatore = (dati) => s.eventi.push(dati);
  ws.on('message', s.ascoltatore);
  ws.on('error', () => {});
  return s;
}

export function gestisciV1(chiamata, azienda) {
  let sessione = null;
  let ultimoItem = null;
  let inizioRispostaMs = null;
  let primoAudio = true;
  const inviatoMs = new Map(); // millisecondi di audio mandati per ogni risposta: non si può tagliare oltre
  let clienteHaParlato = false; // finché non parla, nessuna chiusura è valida (nemmeno quella del modello)
  let tFineParlato = null;
  let chiudereDopo = false;
  let salutoInCorso = false;
  const risposteConAudio = new Set();
  const turni = [];
  const trascrizione = [];
  const diretta = azienda.uscita || !azienda.id ? null : nuovaDiretta(azienda, chiamata.chiamante, () => chiamata.callSid);
  const aggiornaLive = () => { if (azienda.uscita) trascrizioneLive(azienda.uscita.id, trascrizione.join('\n')); else diretta?.aggiorna(trascrizione.join('\n')); };
  const conto = nuovoConto();
  const operazioni = [];
  const modello = modelloDi(azienda, CONFIG.v1.modello);
  // Con i crediti a tempo: la chiamata si chiude quando finiscono (illimitato = nessun limite)
  const limiteS = secondiMassimi(azienda, azienda.uscita ? 'uscita' : 'entrata', qualitaDa(modello));
  const timerCrediti = Number.isFinite(limiteS) ? setTimeout(() => { chiamata.log('crediti finiti: chiudo la chiamata'); chiamata.riaggancia(); }, Math.max(5, limiteS) * 1000) : null;

  // Guardiano: se la persona non dice nulla per un po' (linea aperta, segreteria muta, telefono lasciato) o la chiamata dura troppo, riattacca
  // così la riga non resta "in corso" per sempre e l'elenco può passare al contatto dopo.
  let ultimaVoceMs = Date.now();
  const SILENZIO_MS = azienda.uscita ? 75000 : 120000, DURATA_MAX_MS = azienda.uscita ? 15 * 60000 : 30 * 60000;
  const guardiano = setInterval(() => {
    if (Date.now() - chiamata.t0 > DURATA_MAX_MS) { chiamata.log('durata massima raggiunta: chiudo la chiamata'); chiamata.riaggancia(); }
    else if (Date.now() - ultimaVoceMs > SILENZIO_MS) { chiamata.log('nessuna voce da troppo tempo: chiudo la chiamata'); chiamata.riaggancia(); }
  }, 10000);

  const invia = (o) => {
    const m = JSON.stringify(o);
    if (sessione?.pronta) sessione.ws.send(m); else sessione?.inAttesa.push(m);
  };

  chiamata.alPartire = () => {
    sessione = preriscaldate.get(chiamata.callSid);
    if (sessione) {
      preriscaldate.delete(chiamata.callSid);
      chiamata.log(`connessione OpenAI preriscaldata (${Date.now() - sessione.tAperta} ms fa)`);
    } else {
      sessione = apriSessione(chiamata.chiamante, azienda);
    }
    sessione.ws.off('message', sessione.ascoltatore);
    sessione.ws.on('message', (d) => evento(JSON.parse(d)));
    for (const d of sessione.eventi) evento(JSON.parse(d));
    sessione.eventi = [];
    sessione.ws.on('close', (c, r) => { chiamata.log('OpenAI chiuso', c, String(r || '')); chiamata.riaggancia(); });
    sessione.ws.on('error', (e) => chiamata.log('errore OpenAI', e.message));
  };

  chiamata.alAudio = (payload) => {
    if (sessione?.pronta) sessione.ws.send(JSON.stringify({ type: 'input_audio_buffer.append', audio: payload }));
  };

  chiamata.allaFine = () => {
    clearTimeout(timerCrediti);
    clearInterval(guardiano);
    sessione?.ws.close();
    if (!chiamata.registrata && chiamata.streamSid) {
      chiamata.registrata = true;
      const prova = String(chiamata.callSid || '').startsWith('CAweb');
      const durataS = (Date.now() - chiamata.t0) / 1000;
      const salva = () => registra({
        azienda: azienda.uscita ? `${azienda.nome} (chiamate in uscita)` : azienda.nome, aziendaId: azienda.uscita ? (azienda.uscita.proprietario || '') : (azienda.id || ''),
        direzione: prova ? 'prova' : azienda.uscita ? 'uscita' : 'entrata',
        numero: azienda.uscita ? chiamata.parametri?.from : chiamata.chiamante,
        modello, durataS, operazioni, conto, callSid: chiamata.callSid, origine: azienda.uscita?.id,
      });
      // prima la email al cliente (se prevista), così compare tra le operazioni del registro
      // se il preventivo è già partito per email, quella è la email principale: niente seconda email "dopo la chiamata" con lo stesso indirizzo
      (chiamata.preventivoInviato ? Promise.resolve() : inviaDopoChiamata(azienda, chiamata, operazioni)).catch((e) => console.error('dopo la chiamata:', e.message)).then(() => {
        const e = esitoDopo(chiamata);
        if (e) { if (azienda.uscita) aggiorna(azienda.uscita.id, e).catch(() => {}); else diretta?.dopo(e); }
      }).finally(salva);
    }
    if (azienda.uscita) salvaTrascrizione(azienda.uscita.id, trascrizione.join('\n'));
    if (chiamata.preventivoId && !chiamata.copiaFatta && (chiamata.copiaFatta = true)) inviaCopia(chiamata.preventivoId, trascrizione.join('\n')).catch((e) => console.error('copia preventivo:', e.message));
    diretta?.fine();
    if (azienda.uscita) setTimeout(() => recuperaInterrotte().catch(() => {}), 3000); // chiude la riga appena Twilio conferma la fine
    if (turni.length) chiamata.log('⏱ ritardi (fine frase → primo audio):', turni.join(', '), 'ms');
  };

  // Mentre la persona detta (email, nome, numeri) il modello aspetta più a lungo dopo ogni pausa, così non la interrompe
  // tra una lettera e l'altra; finita la rilettura torna alla prontezza normale. Solo con i turni semantici.
  let dettatura = false; let finDettatura = null; let rispostaDettatura = null;
  // Durante la dettatura NON si risponde da soli ai silenzi: si risponde solo dopo una pausa lunga o a indirizzo finito
  const rispondiDopo = (ms) => { clearTimeout(rispostaDettatura); rispostaDettatura = setTimeout(() => { if (dettatura) invia({ type: 'response.create' }); }, ms); };
  const attesaDettatura = (si) => {
    if (si === dettatura || CONFIG.v1.turni !== 'semantico' || ambienteDi(azienda).soglia != null) return;
    dettatura = si; clearTimeout(finDettatura); if (!si) clearTimeout(rispostaDettatura);
    try {
      sessione.ws.send(JSON.stringify({ type: 'session.update', session: { type: 'realtime', audio: { input: { turn_detection: { type: 'semantic_vad', eagerness: si ? 'low' : CONFIG.v1.prontezza, create_response: !si, interrupt_response: ambienteDi(azienda).interrompi } } } } }));
      chiamata.log(si ? 'dettatura: attesa più lunga' : 'dettatura finita: attesa normale');
    } catch (err) { chiamata.log('attesa dettatura non cambiata', err.message); }
    if (si) finDettatura = setTimeout(() => attesaDettatura(false), 90000);
  };
  const regolaAttesa = (testo) => {
    if (/(è giusto|è corretto|è esatto|giusto\?|corretto\?|ho inviato|le arriverà|riceverà)/i.test(testo)) attesaDettatura(false);
    else if (/(lettera per lettera|mi detta|può dettare|dettarmi|me lo detti|me la detti|la ascolto)/i.test(testo)) attesaDettatura(true);
  };

  async function evento(e) {
    switch (e.type) {
      case 'input_audio_buffer.speech_started':
        clearTimeout(rispostaDettatura);
        clienteHaParlato = true;
        ultimaVoceMs = Date.now();
        // il cliente parla sopra: smetti subito e taglia la risposta nel punto che ha sentito
        if (ambienteDi(azienda).interrompi && ultimoItem && inizioRispostaMs !== null && chiamata.sta_parlando) {
          const sentitoMs = Math.max(0, Math.min(Math.floor(inviatoMs.get(ultimoItem) ?? Infinity), chiamata.msTwilio - inizioRispostaMs));
          invia({ type: 'conversation.item.truncate', item_id: ultimoItem, content_index: 0, audio_end_ms: sentitoMs });
          chiamata.svuota();
          chiamata.log(`✂ interrotto dopo ${sentitoMs} ms`);
        }
        ultimoItem = null;
        inizioRispostaMs = null;
        break;

      case 'input_audio_buffer.speech_stopped':
        if (dettatura) rispondiDopo(3500);
        ultimaVoceMs = Date.now();
        tFineParlato = Date.now();
        break;

      case 'response.output_audio.delta':
      case 'response.audio.delta':
        risposteConAudio.add(e.response_id);
        if (e.item_id !== ultimoItem) {
          ultimoItem = e.item_id;
          inizioRispostaMs = chiamata.msTwilio;
          if (tFineParlato) { turni.push(Date.now() - tFineParlato); tFineParlato = null; }
          primoAudio = false;
        }
        inviatoMs.set(e.item_id, (inviatoMs.get(e.item_id) || 0) + (e.delta.length * 3) / 4 / 8); // μ-law 8 kHz: 8 byte per ms
        chiamata.inviaAudio(amplifica(e.delta, guadagnoDi(azienda)));
        chiamata.marca();
        break;

      case 'response.output_audio_transcript.done':
      case 'response.audio_transcript.done':
        chiamata.log(`🤖 ${e.transcript}`);
        trascrizione.push(`Assistente: ${e.transcript}`);
        aggiornaLive();
        regolaAttesa(e.transcript || '');
        break;

      case 'conversation.item.input_audio_transcription.failed':
        chiamata.log('trascrizione della persona non riuscita', JSON.stringify(e.error || {}));
        break;

      case 'conversation.item.input_audio_transcription.completed':
        chiamata.log(`👤 ${e.transcript?.trim()}`);
        trascrizione.push(`Persona: ${e.transcript?.trim()}`);
        // indirizzo arrivato in fondo ("…gmail punto com"): si può rispondere subito dopo una breve pausa
        if (dettatura && /(gmail|hotmail|libero|outlook|yahoo|icloud|virgilio|tiscali)[\s.,]*(punto|\.)?[\s,]*(com|it|net|org)[\s.,!?]*$/i.test(e.transcript || '')) rispondiDopo(1500);
        aggiornaLive();
        break;

      case 'response.done': {
        ultimaVoceMs = Date.now();
        const r = e.response;
        aggiungiUso(conto, r?.usage);
        if (r?.status === 'failed') chiamata.log('risposta fallita', r.status_details);
        if (salutoInCorso) {
          salutoInCorso = false;
          await riattaccaDopoAverParlato();
          break;
        }
        for (const c of (r?.output || []).filter((o) => o.type === 'function_call')) await strumento(c, risposteConAudio.has(r.id));
        break;
      }

      case 'error':
        chiamata.log('errore OpenAI', e.error);
        break;
    }
  }

  async function riattaccaDopoAverParlato() {
    if (chiudereDopo) return;
    chiudereDopo = true;
    await chiamata.finitoDiParlare();
    await new Promise((r) => setTimeout(r, 1500));
    chiamata.riaggancia();
  }

  async function strumento(c, haParlato) {
    let argomenti = {};
    try { argomenti = JSON.parse(c.arguments || '{}'); } catch {}
    chiamata.log(`🔧 ${c.name}`, argomenti);

    if (c.name === 'termina_chiamata' && !clienteHaParlato) {
      chiamata.log('⛔ termina_chiamata ignorato: il cliente non ha ancora parlato');
      invia({ type: 'conversation.item.create', item: { type: 'function_call_output', call_id: c.call_id, output: '{"ok":false,"errore":"La chiamata è appena iniziata e la persona non ha ancora parlato: non chiudere. Aspetta che parli."}' } });
      return;
    }
    if (c.name === 'termina_chiamata') {
      operazioni.push({ nome: 'termina_chiamata', ok: true, quando: new Date().toISOString(), dettaglio: '' });
      invia({ type: 'conversation.item.create', item: { type: 'function_call_output', call_id: c.call_id, output: '{"ok":true}' } });
      if (haParlato) return riattaccaDopoAverParlato();
      // vuole chiudere senza aver salutato: prima il saluto, poi si riattacca
      salutoInCorso = true;
      invia({
        type: 'response.create',
        response: {
          tool_choice: 'none',
          instructions: 'Saluta il cliente con UNA sola frase breve e calorosa che usa il suo nome e, se ha prenotato, ricorda giorno e ora. Non dire nient\'altro.',
        },
      });
      return;
    }

    let risultato = { ok: false, errore: 'strumento sconosciuto' };
    try {
      // L'indirizzo dettato con le città si decodifica dal parlato: se il modello ne ha scritto uno diverso, vale quello dettato
      if (argomenti && typeof argomenti.email === 'string' && argomenti.email) {
        const dettata = emailSpellataDi(trascrizione);
        if (dettata && emailPulita(argomenti.email).replace(/[.\-_+]+$/, '') !== dettata) { chiamata.log(`email corretta dalla dettatura: ${argomenti.email} -> ${dettata}`); argomenti.email = dettata; }
      }
      if (c.name === 'salva_esito' && azienda.uscita) { await salvaEsito(azienda.uscita.id, { ...argomenti, quando: new Date().toISOString() }); risultato = { ok: true }; }
      else if (c.name === 'controlla_disponibilita') risultato = await controllaDisponibilita(azienda, argomenti);
      else if (c.name === 'prenota') risultato = await prenota(azienda, argomenti, chiamata);
      else if (c.name === 'salva_email_cliente') risultato = salvaEmailCliente(azienda, argomenti, chiamata);
      else if (c.name === 'prepara_preventivo' && (azienda.uscita ? azienda.vendita : azienda.tipo === 'vendita')) {
        risultato = await preparaPreventivo(azienda, azienda.vendita || venditaIniziale(azienda.nome), argomenti, chiamata, { trascrizione: trascrizione.join('\n'), chiamataId: chiamata.callSid, numero: azienda.uscita ? azienda.uscita.destinatario : chiamata.chiamante });
      }
    } catch (e) {
      chiamata.log('❌ errore strumento', c.name, e.message);
      risultato = { ok: false, errore: 'problema tecnico temporaneo: di\' al cliente che lo faranno richiamare' };
    }
    chiamata.log(`↩ ${c.name}`, risultato);
    operazioni.push({ nome: c.name, ok: risultato.ok !== false, quando: new Date().toISOString(),
      dettaglio: [argomenti.servizio, argomenti.data, argomenti.ora, argomenti.nome, argomenti.esito].filter(Boolean).join(' ').slice(0, 120), ...(risultato.ok === false && risultato.errore ? { errore: String(risultato.errore).slice(0, 120) } : {}) });
    invia({ type: 'conversation.item.create', item: { type: 'function_call_output', call_id: c.call_id, output: JSON.stringify(risultato) } });
    invia({ type: 'response.create' });
  }
}
