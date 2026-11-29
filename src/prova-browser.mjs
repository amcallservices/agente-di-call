// Pagina per parlare con l'assistente dal browser (microfono e altoparlanti), senza telefono.
// Parla lo stesso protocollo di Twilio Media Streams (μ-law 8 kHz), così il server è lo stesso della chiamata vera.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const paginaProvaBrowser = (azienda, token, { base = '/test/', intro = '' } = {}) => `<!doctype html><html lang="it"><head><meta charset="utf-8"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="icon" href="/favicon.ico" sizes="any"><meta name="theme-color" content="#1d4ed8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Prova ${esc(azienda.nome)}</title>
<style>body{font:16px/1.5 system-ui,sans-serif;background:#f4f7fc;color:#0f1f3d;margin:0;padding:16px}main{max-width:560px;margin:0 auto}
section{background:#fff;border-radius:12px;padding:16px;margin:0 0 14px;box-shadow:0 1px 3px #0001}
button{background:#1d4ed8;color:#fff;border:0;border-radius:8px;padding:12px 18px;font:inherit;font-weight:600;cursor:pointer;margin-right:8px}
button.no{background:#b3261e}button:disabled{opacity:.5}#st{font-weight:600;margin-top:10px}small{color:#4f5d78}</style></head><body><main>
<h1>${esc(azienda.nome)}</h1>
<section><p>${intro || 'Prova l\'assistente parlando con il microfono del computer, come se fossi un cliente che telefona.'} <b>Usa le cuffie</b>, altrimenti l'assistente sente se stesso.</p>
<button id="avvia">Parla con l'assistente</button><button id="chiudi" class="no" disabled>Chiudi la chiamata</button>
<div id="st">Pronto.</div></section>
<section><small>È la stessa intelligenza della chiamata vera (istruzioni, orari, Google Calendar). Una prenotazione fatta qui finisce davvero nel calendario collegato.</small></section>
<script>
const TOKEN = ${JSON.stringify(token)}; const BASE = ${JSON.stringify(base)};
const st = (t) => { document.getElementById('st').textContent = t; };
// μ-law
const mu = (x) => { const B = 0x84, C = 32635; let s = x < 0 ? 0x80 : 0; if (x < 0) x = -x; if (x > C) x = C; x += B;
  let e = 7; for (let m = 0x4000; (x & m) === 0 && e > 0; e--, m >>= 1); return ~(s | (e << 4) | ((x >> (e + 3)) & 0x0f)) & 0xff; };
const MU = new Int16Array(256); for (let i = 0; i < 256; i++) { const u = ~i & 0xff; const t = (((u & 0x0f) << 3) + 0x84) << ((u & 0x70) >> 4); MU[i] = (u & 0x80) ? (0x84 - t) : (t - 0x84); }
let wl, ping, ws, ctx, stream, proc, src, prossimo = 0, riprodotti = [], timers = [], attivo = false;
const b64 = (u8) => { let s = ''; for (const b of u8) s += String.fromCharCode(b); return btoa(s); };
function ferma(msg) {
  attivo = false; clearInterval(ping); try { wl && wl.release(); } catch {} timers.forEach(clearTimeout); timers = []; riprodotti.forEach((n) => { try { n.stop(); } catch {} }); riprodotti = [];
  try { proc && proc.disconnect(); src && src.disconnect(); } catch {} stream && stream.getTracks().forEach((t) => t.stop());
  try { ws && ws.readyState < 2 && ws.close(); } catch {} try { ctx && ctx.close(); } catch {}
  document.getElementById('avvia').disabled = false; document.getElementById('chiudi').disabled = true; st(msg || 'Chiamata terminata.');
}
function riproduci(payload) {
  const u8 = Uint8Array.from(atob(payload), (c) => c.charCodeAt(0)); const n8 = u8.length;
  const rapporto = ctx.sampleRate / 8000, n = Math.round(n8 * rapporto), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) { const p = i / rapporto, a = Math.floor(p), f = p - a, x0 = MU[u8[a]], x1 = MU[u8[Math.min(a + 1, n8 - 1)]]; d[i] = (x0 + (x1 - x0) * f) / 32768; }
  const s = ctx.createBufferSource(); s.buffer = buf; s.connect(ctx.destination);
  prossimo = Math.max(prossimo, ctx.currentTime + 0.05); s.start(prossimo); prossimo += buf.duration;
  riprodotti.push(s); s.onended = () => { riprodotti = riprodotti.filter((x) => x !== s); };
}
document.getElementById('avvia').onclick = async () => {
  document.getElementById('avvia').disabled = true; st('Mi collego…');
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    const r = await fetch(BASE + TOKEN + '/avvia', { method: 'POST' }); if (!r.ok) { let m = ''; try { m = (await r.json()).errore || ''; } catch (e) {} const x = new Error(m || 'Impossibile avviare (' + r.status + ')'); x.chiaro = Boolean(m); throw x; }
    const { gettone, callSid, numero } = await r.json();
    ctx = new (window.AudioContext || window.webkitAudioContext)(); await ctx.resume(); prossimo = 0; attivo = true;
    try { if (navigator.wakeLock) wl = await navigator.wakeLock.request('screen'); } catch {} // schermo acceso: se si spegne il telefono sospende il microfono
    ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/media/' + gettone);
    ws.onopen = () => {
      ws.send(JSON.stringify({ event: 'start', start: { streamSid: 'MZ' + callSid, callSid, customParameters: { from: '+390000000000', to: numero } } }));
      ping = setInterval(() => { if (ws.readyState === 1) ws.send(JSON.stringify({ event: 'ping' })); }, 15000);
      src = ctx.createMediaStreamSource(stream); proc = ctx.createScriptProcessor(2048, 1, 1);
      const rapporto = ctx.sampleRate / 8000; let t0 = Date.now(), resto = [];
      proc.onaudioprocess = (e) => {
        if (!attivo || ws.readyState !== 1) return; const inp = e.inputBuffer.getChannelData(0), out = new Uint8Array(Math.floor(inp.length / rapporto));
        for (let i = 0; i < out.length; i++) { const da = Math.floor(i * rapporto), fino = Math.min(inp.length, Math.floor((i + 1) * rapporto)); let somma = 0; for (let k = da; k < fino; k++) somma += inp[k]; const x = fino > da ? somma / (fino - da) : inp[da]; out[i] = mu(Math.max(-1, Math.min(1, x)) * 32767); } // media dei campioni: evita il fruscio che peggiora le consonanti
        ws.send(JSON.stringify({ event: 'media', media: { payload: b64(out), timestamp: String(Date.now() - t0) } }));
      };
      src.connect(proc); proc.connect(ctx.destination); // ctx.destination solo per far girare il processore: nessun eco, l'uscita è muta
      document.getElementById('chiudi').disabled = false; st('In chiamata: parla pure.');
    };
    ws.onmessage = (ev) => { let m; try { m = JSON.parse(ev.data); } catch { return; }
      if (m.event === 'media') riproduci(m.media.payload);
      else if (m.event === 'mark') { const ritardo = Math.max(0, (prossimo - ctx.currentTime) * 1000); timers.push(setTimeout(() => { if (ws.readyState === 1) ws.send(JSON.stringify({ event: 'mark', mark: { name: m.mark.name } })); }, ritardo)); }
      else if (m.event === 'clear') { timers.forEach(clearTimeout); timers = []; riprodotti.forEach((n) => { try { n.stop(); } catch {} }); riprodotti = []; prossimo = 0; } };
    ws.onclose = () => { if (attivo) setTimeout(() => ferma('Chiamata terminata dall\\'assistente.'), Math.max(0, (prossimo - (ctx ? ctx.currentTime : 0)) * 1000) + 300); };
    ws.onerror = () => ferma('Errore di collegamento.');
  } catch (e) { ferma(e.chiaro ? e.message : 'Non riesco ad avviare: ' + (e.message || e) + '. Consenti il microfono nel browser.'); }
};
document.addEventListener('visibilitychange', () => { if (!document.hidden && attivo) { try { ctx && ctx.resume(); } catch {} try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then((x) => { wl = x; }); } catch {} } });
document.getElementById('chiudi').onclick = () => { try { ws.send(JSON.stringify({ event: 'stop' })); } catch {} ferma(); };
</script></main></body></html>`;
