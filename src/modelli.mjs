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
