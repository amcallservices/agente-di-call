// SEO, AEO e AI: dati strutturati, robots.txt, sitemap.xml, llms.txt e manifest. Solo le pagine pubbliche si indicizzano.
import { CONFIG } from './config.mjs';
import { PACCHETTI, NUMERI, TARIFFE } from './crediti.mjs';

export const NOME_SITO = 'Agente di call';
export const DESCRIZIONE = 'Assistente vocale con intelligenza artificiale per studi medici, parrucchieri, ristoranti, officine, palestre, agenzie immobiliari, call center e altre attività: risponde alle chiamate in entrata, fa chiamate in uscita ai tuoi clienti, prende gli appuntamenti su Google Calendar e parla in italiano.';
export const PAGINE_PUBBLICHE = ['/', '/registrati', '/privacy', '/termini'];

export const baseUrl = (req) => CONFIG.urlPubblico || (req?.headers?.host ? `https://${req.headers.host}` : '');

const minuti = Math.floor(PACCHETTI[0].crediti / TARIFFE.entrata.standard);

// Le stesse domande compaiono nella pagina e nei dati strutturati: devono coincidere
export const FAQ = [
  ['Che cos\'è Agente di call?', 'È un assistente telefonico con intelligenza artificiale per le piccole attività. Risponde alle chiamate dei clienti, dà le informazioni che hai scritto tu (orari, prezzi, indirizzo) e prende gli appuntamenti nel tuo Google Calendar.'],
  ['Per quali attività va bene?', 'Studi medici, parrucchieri, centri estetici, ristoranti, officine, palestre, veterinari, studi professionali, tecnici a domicilio, agenzie immobiliari, call center per la presa appuntamenti e centri di formazione. Con il tipo "personalizzato" puoi descrivere tu cosa deve dire o insegnare l\'assistente.'],
  ['Il cliente capisce di parlare con un\'intelligenza artificiale?', 'Sì. L\'assistente si presenta subito come assistente virtuale e parla in italiano in modo naturale.'],
  ['Quanto costa?', `Servono un numero di telefono dedicato (americano ${NUMERI.us.euro} € al mese o italiano ${NUMERI.it.euro} € al mese) e i crediti, che compri a pacchetti da ${PACCHETTI[0].euro} € (${PACCHETTI[0].crediti} crediti, circa ${minuti} minuti di chiamata in entrata). I crediti si consumano solo quando l'assistente parla.`],
  ['Posso provarlo prima di attivare il numero?', 'Sì. Dopo la registrazione e l\'acquisto dei crediti puoi parlare con il tuo assistente dal browser, come farebbe un cliente, anche prima di avere il numero.'],
  ['Come prende gli appuntamenti?', 'Collegando il tuo Google Calendar. L\'assistente legge i tuoi impegni solo per proporre gli orari liberi e crea l\'evento quando il cliente conferma.'],
  ['Fa chiamate in entrata e in uscita?', 'Sì, entrambe. In entrata risponde ai clienti che chiamano il tuo numero. In uscita chiama lui: conferma o ricorda un appuntamento, richiama chi ha disdetto, fa un sondaggio. Scegli tu le istruzioni e le domande, poi nel registro trovi l\'esito di ogni chiamata. Anche le chiamate in uscita si provano dal browser.'],
  ['Come ricevo assistenza?', 'Scrivici su WhatsApp al +39 328 269 3777 dal pulsante "Assistenza WhatsApp" presente nel sito.'],
];

export function datiStrutturati(base) {
  const u = (p) => `${base}${p}`;
  return [
    { '@context': 'https://schema.org', '@type': 'Organization', name: NOME_SITO, url: u('/'), logo: u('/icon-512.png') },
    { '@context': 'https://schema.org', '@type': 'WebSite', name: NOME_SITO, url: u('/'), inLanguage: 'it-IT' },
    {
      '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: NOME_SITO, url: u('/'), description: DESCRIZIONE,
      applicationCategory: 'BusinessApplication', operatingSystem: 'Web', inLanguage: 'it-IT',
      offers: [
        { '@type': 'Offer', name: 'Numero di telefono americano (al mese)', price: String(NUMERI.us.euro), priceCurrency: 'EUR' },
        { '@type': 'Offer', name: 'Numero di telefono italiano (al mese)', price: String(NUMERI.it.euro), priceCurrency: 'EUR' },
        { '@type': 'Offer', name: `Pacchetto di ${PACCHETTI[0].crediti} crediti`, price: String(PACCHETTI[0].euro), priceCurrency: 'EUR' },
      ],
    },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ];
}

const AI_BOT = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Google-Extended', 'Applebot-Extended', 'CCBot'];
const PRIVATE = ['/admin', '/a/', '/test/', '/provauscita/', '/accedi', '/esci', '/verifica', '/reset', '/api/', '/twilio/', '/stripe/'];

export const robotsTxt = (base) => {
  const regole = PRIVATE.map((p) => `Disallow: ${p}`).join('\n');
  const aperti = AI_BOT.map((b) => `User-agent: ${b}\nAllow: /\n${regole}\n`).join('\n');
  return `User-agent: *\nAllow: /\n${regole}\n\n${aperti}\nSitemap: ${base}/sitemap.xml\n`;
};

export const sitemapXml = (base) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${PAGINE_PUBBLICHE.map((p) => `  <url><loc>${base}${p}</loc><changefreq>${p === '/' ? 'weekly' : 'monthly'}</changefreq><priority>${p === '/' ? '1.0' : '0.5'}</priority></url>`).join('\n')}\n</urlset>\n`;

export const llmsTxt = (base) => `# ${NOME_SITO}

> ${DESCRIZIONE}

Agente di call è un servizio italiano per piccole attività. Un assistente vocale risponde al telefono, dice subito di essere un assistente virtuale, risponde con le informazioni scritte dal titolare e prende gli appuntamenti nel Google Calendar dell'attività.

## Pagine
- [Home](${base}/): cosa fa, come funziona, prezzi e domande frequenti
- [Registrazione](${base}/registrati): crea l'account e prova l'assistente dal browser
- [Privacy](${base}/privacy): trattamento dei dati
- [Termini di servizio](${base}/termini): condizioni del servizio

## Prezzi
- Numero di telefono dedicato: americano ${NUMERI.us.euro} € al mese, italiano ${NUMERI.it.euro} € al mese
- Crediti a pacchetti, da ${PACCHETTI[0].euro} € (${PACCHETTI[0].crediti} crediti); si consumano al minuto solo durante le chiamate

## Domande frequenti
${FAQ.map(([q, a]) => `### ${q}\n${a}`).join('\n\n')}
`;

export const manifestJson = () => JSON.stringify({
  name: NOME_SITO, short_name: NOME_SITO, description: DESCRIZIONE, lang: 'it', start_url: '/', display: 'browser',
  background_color: '#f4f7fc', theme_color: '#1d4ed8',
  icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }],
});
