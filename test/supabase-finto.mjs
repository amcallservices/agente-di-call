// Prova senza Supabase vero: un finto PostgREST + il pannello servito come su Vercel (rewrite ?__p=).
import http from 'node:http';
import assert from 'node:assert/strict';
import { once } from 'node:events';

const righe = [];
const finto = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  let corpo = ''; for await (const c of req) corpo += c;
  const intest = req.headers.apikey === 'sb_secret_finta' && !req.headers.authorization;
  if (!intest || u.pathname !== '/rest/v1/aziende') { res.writeHead(401); return res.end('{"message":"no"}'); }
  const filtro = (r) => [...u.searchParams].every(([k, v]) => !v.startsWith('eq.') || String(r[k]) === decodeURIComponent(v.slice(3)));
  const out = (c, o) => { res.writeHead(c, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
  if (req.method === 'GET') return out(200, righe.filter(filtro));
  if (req.method === 'POST') {
    const r = JSON.parse(corpo);
    if (r.numero && righe.some((x) => x.numero === r.numero)) return out(409, { code: '23505', message: 'duplicate key' });
    righe.push(r); return out(201, [r]);
  }
  if (req.method === 'PATCH') { const t = righe.filter(filtro); t.forEach((r) => Object.assign(r, JSON.parse(corpo))); return out(200, t); }
  if (req.method === 'DELETE') { for (const r of righe.filter(filtro)) righe.splice(righe.indexOf(r), 1); return out(204, []); }
});
finto.listen(0); await once(finto, 'listening');

Object.assign(process.env, { SUPABASE_URL: `http://127.0.0.1:${finto.address().port}`, SUPABASE_SECRET_KEY: 'sb_secret_finta', ADMIN_PASSWORD: 'pw', SEGRETO: 'sg', URL_PUBBLICO: 'https://pannello.test', CARTELLA_DATI: '/tmp/prova-sb', VERCEL: '1' });
const { default: handler } = await import('../api/index.mjs');

// come Vercel: ogni percorso viene riscritto in /api/index?__p=<percorso>
const app = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const p = u.pathname.slice(1); u.searchParams.set('__p', p);
  req.url = `/api/index?${u.searchParams}`;
  handler(req, res);
});
app.listen(0); await once(app, 'listening');
const base = `http://127.0.0.1:${app.address().port}`;
const post = (p, corpo, cookie) => fetch(base + p, { method: 'POST', redirect: 'manual', headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...(cookie ? { cookie } : {}) }, body: new URLSearchParams(corpo) });

assert.equal((await fetch(base + '/admin')).status, 200);
const login = await post('/admin', { password: 'pw' });
assert.equal(login.status, 303);
assert.match(login.headers.get('set-cookie'), /Secure/);
const cookie = login.headers.get('set-cookie').split(';')[0];
assert.equal((await post('/admin', { password: 'no' })).status, 200);

let r = await post('/admin', { crea: '1', nome: 'Salone Prova', tipo: 'parrucchiere', numero: '+39 02 1234 5678' }, cookie);
assert.equal(righe.length, 1); assert.equal(righe[0].numero, '+390212345678');
assert.ok(!('token' in righe[0].dati), 'token e id stanno nelle colonne, non in dati');
r = await post('/admin', { crea: '1', nome: 'Doppione', tipo: 'generico', numero: '+390212345678' }, cookie);
assert.match(await r.text(), /già assegnato/); assert.equal(righe.length, 1);

const token = righe[0].token;
let t = await (await fetch(`${base}/a/${token}`)).text();
assert.match(t, /Salone Prova/);
r = await post(`/a/${token}`, { nome: 'Salone Bello', tipo: 'parrucchiere', servizi: 'Taglio | 40\nPiega | 30', capacita: '3', passo: '15', preavvisoMin: '30', fuso: 'Europe/Rome', assistente: 'Marta', genere: 'f', voce: 'coral', saluto: '', info: 'Via Roma 1', g1: '09:00-13:00', g2: '' });
assert.match(await r.text(), /Salvato/);
assert.equal(righe[0].dati.nome, 'Salone Bello'); assert.equal(righe[0].dati.servizi.length, 2); assert.deepEqual(righe[0].dati.orari[2], []);
assert.equal((await fetch(`${base}/a/${'0'.repeat(36)}`)).status, 404);

// query string del callback Google conservata attraverso il rewrite
const cb = await fetch(`${base}/google/callback?state=${token}&error=access_denied`, { redirect: 'manual' });
assert.equal(cb.status, 303); assert.equal(cb.headers.get('location'), `/a/${token}?errore=1`);

// senza login non si cancella
await post('/admin', { elimina: righe[0].id });
assert.equal(righe.length, 1);
await post('/admin', { elimina: righe[0].id }, cookie);
assert.equal(righe.length, 0);
console.log('✅ pannello + Supabase (finto) + ingresso Vercel: tutto ok');
process.exit(0);
