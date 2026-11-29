// Ingresso del pannello su Vercel. vercel.json manda ogni percorso qui, con il percorso originale in __p.
import { gestisciPannello } from '../src/rotte-pannello.mjs';

export default async function handler(req, res) {
  try {
    const u = new URL(req.url, 'http://x');
    const p = u.searchParams.get('__p');
    if (p !== null) { u.searchParams.delete('__p'); u.pathname = '/' + p.replace(/^\/+/, ''); }
    if (!(await gestisciPannello(req, res, u))) { res.statusCode = 404; res.end('Non trovato\n' + JSON.stringify({ url: req.url, h: Object.fromEntries(Object.entries(req.headers).filter(([k]) => /x-vercel|x-now|x-matched|x-forwarded-(host|uri)|x-original/i.test(k))) })); }
  } catch (e) {
    console.error(e);
    res.statusCode = 500;
    res.end('Errore');
  }
}
