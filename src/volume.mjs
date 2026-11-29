// Alza il volume della voce dell'assistente sull'audio μ-law (G.711) che va a Twilio.
// OpenAI non ha un parametro di volume: si moltiplica il segnale e si comprime dolcemente i picchi, per non distorcere.
export const GUADAGNI = { normale: 1, alto: 1.8, massimo: 2.6 };
export const guadagnoDi = (a) => GUADAGNI[a?.volume] || 1;

const DECODIFICA = new Int16Array(256);
for (let i = 0; i < 256; i++) {
  const u = ~i & 0xff;
  const t = (((u & 0x0f) << 3) + 0x84) << ((u & 0x70) >> 4);
  DECODIFICA[i] = u & 0x80 ? 0x84 - t : t - 0x84;
}

function codifica(v) {
  let s = v < 0 ? 0x80 : 0;
  if (v < 0) v = -v;
  if (v > 32635) v = 32635;
  v += 0x84;
  let e = 7;
  for (let m = 0x4000; (v & m) === 0 && e > 0; e--, m >>= 1);
  return ~(s | (e << 4) | ((v >> (e + 3)) & 0x0f)) & 0xff;
}

export function amplifica(base64, guadagno) {
  if (!guadagno || guadagno === 1) return base64;
  const dentro = Buffer.from(base64, 'base64');
  const fuori = Buffer.allocUnsafe(dentro.length);
  for (let i = 0; i < dentro.length; i++) {
    const x = DECODIFICA[dentro[i]] * guadagno;
    fuori[i] = codifica(Math.round(Math.tanh(x / 32768) * 32768));
  }
  return fuori.toString('base64');
}

// Sensibilità ai rumori: OpenAI non sa isolare una voce sola, ma si può chiedere un parlato più forte
// per considerarlo voce (soglia), più silenzio prima di rispondere e, nel caso peggiore, niente interruzioni.
export const AMBIENTI = {
  normale: { soglia: null, silenzioMs: null, interrompi: true },
  rumoroso: { soglia: 0.8, silenzioMs: 450, interrompi: true },
  molto: { soglia: 0.9, silenzioMs: 550, interrompi: false },
};
export const ambienteDi = (a) => AMBIENTI[a?.ambiente] || AMBIENTI.normale;

// Qualità di comprensione: "alta" usa il modello completo (capisce meglio nomi e parole difficili, costa di più).
export const MODELLO_ALTA = 'gpt-realtime';
export const modelloDi = (a, predefinito) => (a?.qualita === 'alta' ? MODELLO_ALTA : predefinito);
export const MODELLO_ECONOMICO = 'gpt-realtime-2.1-mini'; // quello di Railway (V1_MODELLO) se non cambiato
