import { existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RADICE = join(dirname(fileURLToPath(import.meta.url)), '..');
const env = join(RADICE, '.env');
if (existsSync(env)) process.loadEnvFile(env);

export const DATI = process.env.CARTELLA_DATI || (process.env.VERCEL ? '/tmp/dati' : join(RADICE, 'dati'));
try { mkdirSync(DATI, { recursive: true }); } catch {}

const numero = (v, d) => (v === undefined || v === '' ? d : Number(v));

export const CONFIG = {
  porta: numero(process.env.PORTA || process.env.PORT, 5050),
  urlPubblico: (process.env.URL_PUBBLICO || '').replace(/\/$/, ''),
  // dove risponde il server delle chiamate (se diverso dal pannello): serve solo a mostrare il webhook Twilio
  urlVoce: (process.env.URL_SERVER_VOCE || process.env.URL_PUBBLICO || '').replace(/\/$/, ''),
  segreto: process.env.SEGRETO || 'locale',
  adminPassword: process.env.ADMIN_PASSWORD || '',
  openaiKey: process.env.OPENAI_API_KEY,
  v1: {
    modello: process.env.V1_MODELLO || 'gpt-realtime',
    ragionamento: process.env.V1_RAGIONAMENTO || 'minimal', // solo modelli 2.x
    velocita: numero(process.env.V1_VELOCITA, 0.95),
    turni: process.env.V1_TURNI || 'semantico', // 'semantico' = capisce da solo quando la persona ha finito; 'server' = solo silenzio (variabile su Railway per tornare indietro)
    prontezza: process.env.V1_PRONTEZZA || 'medium', // semantico: low, medium, high, auto
    silenzioMs: numero(process.env.V1_SILENZIO_MS, 600),
    soglia: numero(process.env.V1_SOGLIA, 0.6),
    rumore: process.env.V1_RUMORE || 'near_field',
  },
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  },
};

export const googleConfigurato = () => Boolean(CONFIG.google.clientId && CONFIG.google.clientSecret && CONFIG.urlPubblico);
