// Archivio delle attività (un file JSON). Per molte attività si può passare a un database
// mantenendo le stesse funzioni.
import { readFileSync, writeFileSync, existsSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { DATI } from './config.mjs';
import { nuovaAzienda } from './modelli.mjs';

const file = join(DATI, 'aziende.json');
let aziende = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];

function salva() {
  const tmp = file + '.tmp';
  writeFileSync(tmp, JSON.stringify(aziende, null, 2), { mode: 0o600 });
  renameSync(tmp, file);
}

export const normalizza = (n) => String(n || '').replace(/[^\d+]/g, '');
export const elenca = () => aziende;
export const perId = (id) => aziende.find((a) => a.id === id);
export const perToken = (t) => (t ? aziende.find((a) => a.token === t) : undefined);
export const perNumero = (n) => {
  const x = normalizza(n);
  return x ? aziende.find((a) => a.numero && normalizza(a.numero) === x) : undefined;
};

export function crea({ nome, numero, tipo }) {
  const a = nuovaAzienda({ nome, numero, tipo });
  a.id = randomBytes(6).toString('hex');
  a.token = randomBytes(18).toString('hex');
  aziende.push(a);
  salva();
  return a;
}

export function aggiorna(id, patch) {
  const a = perId(id);
  if (!a) return null;
  Object.assign(a, patch);
  salva();
  return a;
}

export function elimina(id) {
  aziende = aziende.filter((a) => a.id !== id);
  salva();
}
