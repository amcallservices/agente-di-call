import { venditaIniziale } from './vendita.mjs';

// Modelli di partenza per tipo di attività: servizi, durate e regole di conversazione.
// Il gestore poi cambia tutto dal pannello.

const FERIALE_PIENO = [['09:00', '13:00'], ['15:00', '19:00']];
const orari = (feriali, sabato = [], domenica = []) => ({ 0: domenica, 1: feriali, 2: feriali, 3: feriali, 4: feriali, 5: feriali, 6: sabato });

export const TIPI = {
  personalizzato: {
    etichetta: 'Personalizzato (conversazione, formazione, altro)',
    suggerimenti: ['Che livello ha?', 'Cosa vuole imparare?', 'Ha già esperienza?', 'Quanto tempo ha a disposizione?'],
    parola: 'appuntamento',
    capacita: 1,
    passo: 15,
    servizi: [{ nome: 'Appuntamento', durata: 30 }],
    orari: orari(FERIALE_PIENO),
    regole: '',
  },
  generico: {
    etichetta: 'Attività generica',
    suggerimenti: ['Come ha conosciuto la nostra attività?', 'Ha richieste particolari?', 'È la prima volta che viene da noi?'],
    esempioPrezzo: '40',
    parola: 'appuntamento',
    capacita: 1,
    passo: 15,
    servizi: [{ nome: 'Appuntamento', durata: 30 }],
    orari: orari(FERIALE_PIENO),
    regole: '',
  },
  vendita: {
    etichetta: 'Vendita (proporre servizi o prodotti, con preventivo per email)',
    suggerimenti: ['Di cosa si occupa la sua attività?', 'Ha già un sito o una soluzione simile?', 'Cosa vorrebbe ottenere?'],
    parola: 'appuntamento',
    capacita: 1,
    passo: 15,
    servizi: [{ nome: 'Chiamata con il titolare', durata: 30 }],
    orari: orari(FERIALE_PIENO),
    regole: '',
  },
  callcenter: {
    etichetta: 'Call center (presa appuntamenti per conto di un\'azienda)',
    suggerimenti: ['Qual è il motivo della richiesta?', 'Preferisce essere richiamato o venire di persona?', 'Qual è il suo numero per le conferme?', 'Ha un recapito email?', 'In che fascia oraria è più comodo?'],
    parola: 'appuntamento',
    capacita: 3,
    passo: 15,
    servizi: [{ nome: 'Consulenza', durata: 30 }, { nome: 'Appuntamento con un operatore', durata: 20 }],
    orari: orari([['09:00', '13:00'], ['14:00', '18:00']]),
    regole: `- Rispondi a nome dell'azienda indicata nelle informazioni e il tuo compito principale è fissare appuntamenti: capisci cosa serve, scegli il servizio giusto e proponi gli orari liberi.
- Raccogli sempre nome e cognome, numero di telefono per le conferme e il motivo della richiesta, e scrivili nelle note.
- Se la persona vuole parlare con un operatore subito o la richiesta esce da ciò che sai, prendi nome, numero e motivo e di' che verrà richiamata nel più breve tempo possibile.
- Non prometti prezzi, sconti o tempi che non sono nelle informazioni.`,
  },
  immobiliare: {
    etichetta: 'Agenzia immobiliare',
    suggerimenti: ['Cerca in affitto o in acquisto?', 'In quale zona?', 'Che budget ha a disposizione?', 'Quante camere cerca?', 'Qual è il riferimento dell\'annuncio?'],
    parola: 'appuntamento',
    capacita: 3,
    passo: 30,
    servizi: [{ nome: 'Visita a un immobile', durata: 45 }, { nome: 'Consulenza in agenzia', durata: 30 }, { nome: 'Valutazione del tuo immobile', durata: 60 }],
    orari: orari([['09:00', '13:00'], ['15:00', '19:00']], [['09:30', '13:00']]),
    regole: `- Capisci subito se la persona vuole visitare un immobile, cercare casa, vendere o affittare il suo: scegli il servizio giusto.
- Se chiede di un annuncio, chiedi il riferimento o la via e scrivilo nelle note. Descrivi gli immobili solo con ciò che è scritto nelle informazioni.
- Raccogli nome, cognome, numero di telefono e, per chi cerca, zona, budget e se è affitto o acquisto, e scrivili nelle note.
- Non prometti prezzi, trattative, disponibilità di un immobile o valutazioni: di' che ne parlerà l'agente durante l'appuntamento.`,
  },
  palestra: {
    etichetta: 'Palestra / centro fitness / personal trainer',
    suggerimenti: ['Ha già esperienza di allenamento?', 'Qual è il suo obiettivo?', 'Preferisce la mattina o la sera?', 'Ha qualche limitazione fisica da segnalare?'],
    esempioPrezzo: '10',
    parola: 'prenotazione',
    capacita: 10,
    passo: 30,
    servizi: [{ nome: 'Prova gratuita', durata: 60 }, { nome: 'Lezione con personal trainer', durata: 60 }, { nome: 'Consulenza iscrizione', durata: 30 }],
    orari: orari([['07:00', '21:00']], [['09:00', '13:00']]),
    regole: `- Se la persona non è ancora iscritta proponi la prova gratuita o la consulenza di iscrizione, se sono tra i servizi.
- Non dai consigli di allenamento, di dieta o di salute: se te li chiedono di' che ne parlerà l'istruttore.
- Se segnala una limitazione fisica o un problema di salute scrivilo nelle note, senza chiedere dettagli.`,
  },
  estetico: {
    etichetta: 'Centro estetico / spa / massaggi',
    suggerimenti: ['È la prima volta che viene da noi?', 'Ha allergie a prodotti o oli?', 'Preferisce un\'operatrice in particolare?', 'È un regalo?'],
    esempioPrezzo: '50',
    parola: 'appuntamento',
    capacita: 2,
    passo: 15,
    servizi: [{ nome: 'Pulizia del viso', durata: 60 }, { nome: 'Massaggio rilassante', durata: 50 }, { nome: 'Manicure', durata: 45 }, { nome: 'Epilazione', durata: 45 }],
    orari: orari([['09:30', '13:00'], ['14:30', '19:30']], [['09:30', '17:00']]),
    regole: `- Se il cliente elenca più trattamenti, scegli il servizio che li comprende meglio o prenota il più lungo e scrivi il resto nelle note.
- Chiedi di eventuali allergie solo per massaggi e trattamenti sul corpo e scrivile nelle note.
- Non dai consigli medici o dermatologici: di' che ne parlerà l'estetista durante il trattamento.`,
  },
  veterinario: {
    etichetta: 'Studio veterinario',
    suggerimenti: ['Che animale è e di che razza?', 'Come si chiama e quanti anni ha?', 'È già stato da noi?', 'Qual è il motivo della visita?'],
    esempioPrezzo: '50',
    parola: 'visita',
    capacita: 1,
    passo: 15,
    servizi: [{ nome: 'Visita', durata: 30 }, { nome: 'Vaccino', durata: 20 }, { nome: 'Controllo', durata: 20 }],
    orari: orari([['09:00', '12:30'], ['15:00', '19:00']], [['09:00', '12:00']]),
    regole: `- Chiedi sempre che animale è, il nome e il motivo della visita in poche parole, e scrivili nelle note.
- Non dai mai diagnosi né consigli su farmaci o cure: di' che ne parlerà il veterinario.
- Se descrive un'emergenza (avvelenamento, incidente, difficoltà a respirare, convulsioni, forte sanguinamento, animale che non reagisce), interrompi il resto e digli di andare subito allo studio o al pronto soccorso veterinario più vicino. Non fissare appuntamenti in quel caso.`,
  },
  studio: {
    etichetta: 'Studio professionale (commercialista, avvocato, notaio, consulente)',
    suggerimenti: ['È già nostro cliente?', 'Di cosa ha bisogno, in poche parole?', 'Preferisce incontrarci in studio o in videochiamata?', 'Ha una scadenza urgente?'],
    esempioPrezzo: '100',
    parola: 'appuntamento',
    capacita: 1,
    passo: 30,
    servizi: [{ nome: 'Prima consulenza', durata: 45 }, { nome: 'Appuntamento per clienti', durata: 30 }],
    orari: orari([['09:00', '13:00'], ['15:00', '18:30']]),
    regole: `- Del motivo basta una frase breve: non chiedere dettagli riservati e non dare consigli legali, fiscali o professionali. Di' che ne parlerà il professionista nell'incontro.
- Distingui chi è già cliente da chi chiama per la prima volta e scegli il servizio di conseguenza.
- Se la persona segnala una scadenza imminente, scrivilo chiaramente nelle note.`,
  },
  tecnico: {
    etichetta: 'Tecnico a domicilio (idraulico, elettricista, caldaista)',
    suggerimenti: ['Qual è l\'indirizzo dell\'intervento?', 'Cosa non funziona, in poche parole?', 'È urgente?', 'Come si chiama e qual è il suo numero?'],
    esempioPrezzo: 'da 60',
    parola: 'intervento',
    capacita: 2,
    passo: 60,
    servizi: [{ nome: 'Sopralluogo e preventivo', durata: 60 }, { nome: 'Intervento di riparazione', durata: 120 }, { nome: 'Manutenzione', durata: 60 }],
    orari: orari([['08:00', '12:00'], ['14:00', '18:00']], [['08:00', '12:00']]),
    regole: `- Chiedi sempre indirizzo completo, cosa non funziona e un numero per essere richiamati, e scrivili nelle note.
- Se descrive un pericolo (odore di gas, scintille, allagamento in corso, fumo), interrompi il resto: digli di chiudere gas, acqua o corrente se può farlo in sicurezza, di allontanarsi e di chiamare subito il 112 o i vigili del fuoco. Non fissare appuntamenti in quel caso.
- Non dai prezzi se non sono scritti nei servizi, e non dai istruzioni per ripararsi da soli: di' che ne parlerà il tecnico.`,
  },
  medico: {
    etichetta: 'Studio medico / dentistico',
    suggerimenti: ['È la prima volta che viene nel nostro studio?', 'Preferisce la mattina o il pomeriggio?', 'Ha un recapito email per le comunicazioni?'],
    esempioPrezzo: '80',
    parola: 'visita',
    capacita: 1,
    passo: 15,
    servizi: [{ nome: 'Prima visita', durata: 40 }, { nome: 'Visita di controllo', durata: 20 }],
    orari: orari([['09:00', '13:00'], ['15:00', '18:30']], [['09:00', '12:00']]),
    regole: `- Non dai mai consigli medici, diagnosi o indicazioni su farmaci: se te li chiedono di' con gentilezza che ne parlerà il dottore durante la visita.
- Se il cliente descrive un'emergenza (dolore forte al petto, difficoltà a respirare, svenimento, forte emorragia, incidente), interrompi il resto e digli di chiamare subito il 112. Non fissare appuntamenti in quel caso.
- Del motivo della visita basta una parola o due, non chiedere dettagli sanitari.
- Se è un controllo o una prima visita lo chiedi per scegliere il servizio giusto.`,
  },
  parrucchiere: {
    etichetta: 'Parrucchiere / barbiere / estetista',
    suggerimenti: ['Ha una preferenza per l\'operatore?', 'È la prima volta che viene da noi?', 'Desidera un trattamento particolare?'],
    esempioPrezzo: '25',
    parola: 'appuntamento',
    capacita: 2,
    passo: 15,
    servizi: [{ nome: 'Taglio', durata: 30 }, { nome: 'Piega', durata: 30 }, { nome: 'Colore', durata: 90 }, { nome: 'Taglio e piega', durata: 60 }],
    orari: orari([['09:00', '13:00'], ['14:30', '19:00']], [['09:00', '17:00']]),
    regole: `- Se il cliente elenca più trattamenti, scegli tu il servizio che li comprende meglio o, se non c'è, prenota il più lungo e scrivi il resto nelle note.
- Chiedi se ha una preferenza per un operatore solo se il cliente la nomina: in quel caso scrivila nelle note.`,
  },
  ristorante: {
    etichetta: 'Ristorante / locale',
    suggerimenti: ['Ci sono allergie o intolleranze?', 'Preferisce un tavolo interno o esterno?', 'Serve un seggiolone?', 'È una ricorrenza speciale?'],
    esempioPrezzo: '35',
    unitaPrezzo: ' a persona',
    parola: 'prenotazione',
    capacita: 8,
    passo: 30,
    servizi: [{ nome: 'Tavolo', durata: 90 }],
    orari: orari([['19:00', '22:00']], [['12:30', '14:00'], ['19:00', '22:30']], [['12:30', '14:30']]),
    regole: `- È una prenotazione di un tavolo, non un appuntamento: per ogni prenotazione devi sempre sapere per quante persone (parametro persone).
- Chiedi sempre se ci sono allergie o esigenze particolari, intolleranze, seggiolone o passeggino, e scrivile nelle note.
- Se il gruppo è molto numeroso (oltre dieci persone) prendi nome e numero e di' che ti richiama il titolare per confermare.`,
  },
  officina: {
    etichetta: 'Officina / carrozzeria',
    suggerimenti: ['Che marca, modello e anno ha l\'auto?', 'Qual è la targa?', 'Cosa non funziona o cosa va fatto?', 'Serve un\'auto sostitutiva?'],
    esempioPrezzo: 'da 120',
    parola: 'appuntamento',
    capacita: 2,
    passo: 30,
    servizi: [{ nome: 'Tagliando', durata: 120 }, { nome: 'Controllo e diagnosi', durata: 60 }, { nome: 'Cambio gomme', durata: 60 }],
    orari: orari([['08:00', '12:30'], ['14:00', '18:00']], [['08:00', '12:00']]),
    regole: `- Chiedi sempre marca, modello e anno dell'auto e cosa c'è da fare, e scrivili nelle note.
- Dai un prezzo solo se è scritto nell'elenco dei servizi, e dillo come indicativo. Per tutto il resto e per i tempi di lavorazione di' che glieli dicono in officina vedendo la macchina.`,
  },
};

// Gli altri tipi prendono sempre appuntamenti; "personalizzato" solo se il gestore lo attiva.
export const conPrenotazioni = (a) => a.tipo !== 'personalizzato' || a.prenotazioni === true;

export function nuovaAzienda({ nome, numero = '', tipo = 'generico' }) {
  const t = TIPI[tipo] || TIPI.generico;
  return {
    nome: nome || 'La mia attività',
    numero,
    tipo: TIPI[tipo] ? tipo : 'generico',
    assistente: 'Giulia',
    genere: 'f',
    voce: 'marin',
    volume: 'normale',
    ambiente: 'normale',
    qualita: 'standard',
    saluto: '',
    fuso: 'Europe/Rome',
    orari: structuredClone(t.orari),
    servizi: structuredClone(t.servizi),
    capacita: t.capacita,
    passo: t.passo,
    preavvisoMin: 60,
    info: '',
    compito: '', // solo per il tipo personalizzato: cosa deve dire, spiegare o insegnare
    prenotazioni: false, // solo per il tipo personalizzato
    ...(tipo === 'vendita' ? { vendita: venditaIniziale(nome || '') } : {}), // solo per il tipo vendita: catalogo e dati del preventivo
    domande: [], // vuoto = l'assistente non fa domande aggiuntive
    google: null,
    calendarioId: 'primary',
    creata: new Date().toISOString(),
  };
}

export const VOCI = [
  ['marin', 'Marin (donna, naturale)'],
  ['cedar', 'Cedar (uomo, naturale)'],
  ['coral', 'Coral (donna, calda)'],
  ['shimmer', 'Shimmer (donna, chiara)'],
  ['ash', 'Ash (uomo, pacato)'],
  ['echo', 'Echo (uomo, deciso)'],
];
