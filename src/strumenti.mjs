// Cosa fanno gli strumenti che il receptionist usa durante la chiamata.
import { appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { DATI } from './config.mjs';
import { dataValida, dataParlata } from './tempo.mjs';
import { calcolaSlot, scegliSlot } from './slot.mjs';
import { collegato, eventiDelGiorno, creaEvento } from './google.mjs';
import { inviaEmail } from './account.mjs';

function trovaServizio(a, nome) {
  const n = String(nome || '').toLowerCase().trim();
  return a.servizi.find((s) => s.nome.toLowerCase() === n)
    || a.servizi.find((s) => n && (s.nome.toLowerCase().includes(n) || n.includes(s.nome.toLowerCase())))
    || (a.servizi.length === 1 ? a.servizi[0] : null);
}

async function slotDelGiorno(a, servizio, data) {
  // senza calendario collegato si va solo sugli orari di apertura (il pannello lo segnala)
  const eventi = collegato(a) ? await eventiDelGiorno(a, data) : [];
  return calcolaSlot({ azienda: a, data, durata: servizio.durata, eventi });
}

export async function controllaDisponibilita(a, args) {
  if (!dataValida(args.data)) return { ok: false, errore: 'data non valida: serve il formato AAAA-MM-GG' };
  const s = trovaServizio(a, args.servizio);
  if (!s) return { ok: false, errore: 'servizio non trovato', servizi: a.servizi.map((x) => x.nome) };
  const slot = await slotDelGiorno(a, s, args.data);
  if (!slot.length) return { ok: true, giorno: dataParlata(args.data), orari_liberi: [], nota: 'nessun orario libero quel giorno (chiuso o pieno)' };
  return { ok: true, giorno: dataParlata(args.data), servizio: s.nome, orari_liberi: scegliSlot(slot, args.ora_preferita) };
}

const righeRisposte = (r) => (Array.isArray(r) ? r : []).slice(0, 20)
  .map((x) => (x && x.domanda ? `${String(x.domanda).slice(0, 200)}: ${String(x.risposta ?? 'non ha risposto').slice(0, 300)}` : '')).filter(Boolean);

const emailPulita = (e) => String(e || '').toLowerCase().replace(/\s*(chiocciola|at)\s*/g, '@').replace(/\s*punto\s*/g, '.').replace(/\s+/g, '').slice(0, 120);
const telefonoPulito = (t) => String(t || '').replace(/[^\d+]/g, '').slice(0, 20);

// numeri inventati dal modello (+390000000000, 1111111111, 1234567890…) non valgono come recapito
const telefonoFinto = (t) => { const c = t.replace(/\D/g, '').replace(/^(39|0039)/, ''); return /^(\d)\1{5,}$/.test(c) || /0{6,}/.test(c) || /1234567890|123456789|0123456789/.test(c); };

export async function prenota(a, args, chiamata) {
  const chiamato = telefonoPulito(a.uscita?.destinatario); // in uscita il numero chiamato è già noto
  let telefono = telefonoPulito(args.telefono);
  const valido = (t) => t.replace(/\D/g, '').length >= 6 && !telefonoFinto(t);
  if (!valido(telefono)) {
    // l'appuntamento va sempre in calendario: se il numero detto non vale, uso quello reale della chiamata
    const reale = [chiamato, telefonoPulito(chiamata.chiamante)].find(valido);
    if (reale && (args.telefono_uguale_a_questo || chiamata.telefonoChiesto)) telefono = reale;
    else if (reale && !telefono) telefono = reale;
    else { chiamata.telefonoChiesto = true; return { ok: false, errore: 'il numero detto non è valido o manca: non inventarlo mai. Chiedi il recapito telefonico vero, fallo ripetere a gruppi di cifre e richiama prenota' }; }
  }
  const email = emailPulita(args.email || chiamata.emailCliente); // se l'ha già detta all'inizio della chiamata non la richiede
  if (!email && !args.email_rifiutata && !chiamata.emailChiesta) { chiamata.emailChiesta = true; return { ok: false, errore: 'manca l\'email: chiedila alla persona (falla dettare, di\' tu "chiocciola" e "punto", ripetila per conferma) e richiama prenota. Se non vuole darla, richiama prenota con email_rifiutata=true' }; }
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, errore: 'l\'email non sembra valida: chiedi di dirla di nuovo lettera per lettera, oppure se preferisce non darla, e richiama prenota' };
  if (email && a.dopo?.email) { chiamata.emailCliente = email; chiamata.nomeCliente ||= String(args.nome || '').trim().slice(0, 60); } // la stessa email serve per la mail dopo la chiamata
  if (!dataValida(args.data)) return { ok: false, errore: 'data non valida: serve il formato AAAA-MM-GG' };
  const s = trovaServizio(a, args.servizio);
  if (!s) return { ok: false, errore: 'servizio non trovato', servizi: a.servizi.map((x) => x.nome) };
  const ora = String(args.ora || '').padStart(5, '0');
  const slot = await slotDelGiorno(a, s, args.data); // ricontrollo: nel frattempo potrebbe essersi occupato
  const scelto = slot.find((x) => x.ora === ora);
  if (!scelto) return { ok: false, errore: 'orario non più disponibile', orari_liberi: scegliSlot(slot, ora) };

  const persone = args.persone ? ` (${args.persone} pers.)` : '';
  const titolo = `${s.nome} - ${args.nome}${persone}`;
  const descrizione = [`Cliente: ${args.nome}`, `Telefono: ${telefono}`, chiamato && chiamato !== telefono ? `Numero chiamato: ${chiamato}` : '', email ? `Email: ${email}` : 'Email: non indicata', chiamata.chiamante && telefonoPulito(chiamata.chiamante) !== telefono ? `Chiamava da: ${chiamata.chiamante}` : '', args.persone ? `Persone: ${args.persone}` : '', args.note ? `Note: ${args.note}` : '', ...righeRisposte(args.risposte), 'Prenotato dal receptionist AI']
    .filter(Boolean).join('\n');

  appendFileSync(join(DATI, 'appuntamenti.jsonl'), JSON.stringify({ azienda: a.id, ...args, telefono, email, chiamato_da: chiamata.chiamante, quando: new Date().toISOString() }) + '\n');
  if (!collegato(a)) {
    chiamata.log('⚠️ calendario non collegato: appuntamento salvato solo nel file locale');
    return { ok: true, riepilogo: `${titolo}, ${dataParlata(args.data)} alle ${ora}` };
  }
  let invitoInviato = false;
  try {
    const ev = await creaEvento(a, { titolo, descrizione, inizio: scelto.inizio, fine: scelto.fine, invitato: email });
    invitoInviato = Boolean(ev?.invitoInviato);
  } catch (e) {
    chiamata.log('❌ errore Google Calendar', e.message);
    return { ok: false, errore: 'non sono riuscito a registrarlo: di\' al cliente che lo faranno richiamare per confermare' };
  }
  let mailInviata = false;
  if (email) {
    try {
      await inviaEmail(email, `Conferma appuntamento: ${s.nome}`, `Ciao ${args.nome},\n\nti confermiamo l'appuntamento "${s.nome}" per ${dataParlata(args.data)} alle ${ora}${a.nome ? ` con ${a.nome}` : ''}.\n${args.note ? `\nNote: ${args.note}\n` : ''}\nSe devi spostarlo o annullarlo rispondi a questa email o richiamaci.`);
      mailInviata = true;
    } catch (e) { chiamata.log('✉️ email di conferma non inviata', e.message); }
  }
  chiamata.log('📅 prenotato', titolo, args.data, ora, invitoInviato ? '(invito inviato)' : '');
  return { ok: true, riepilogo: `${titolo}, ${dataParlata(args.data)} alle ${ora}`, ora_registrata: ora, telefono_registrato: telefono, email_registrata: email || 'nessuna', ...(email ? { invito_email: invitoInviato || mailInviata ? 'inviato: di\' al cliente che riceverà una email di conferma' : 'non inviato: non promettere l\'email, l\'appuntamento è comunque registrato' } : {}) };
}
