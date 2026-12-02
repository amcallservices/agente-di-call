// Generatore PDF minimale, senza dipendenze: testo, linee e rettangoli su pagine A4 (Helvetica, codifica WinAnsi).
// Basta per un preventivo: l'impaginazione la decide chi lo usa.

const LARG = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
const SPECIALI = { '€': 0x80, '‚': 0x82, '„': 0x84, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97 };

const codice = (c) => {
  const n = c.codePointAt(0);
  if (SPECIALI[c]) return SPECIALI[c];
  if (n === 9 || n === 0xa0) return 32;
  if (n >= 32 && n <= 126) return n;
  if (n >= 160 && n <= 255) return n;
  return 63; // "?"
};
const larghezzaCar = (c) => {
  const n = codice(c);
  if (n >= 32 && n <= 126) return LARG[n - 32];
  if (n === 0x80) return 556;
  const base = c.normalize('NFD')[0];
  const b = base.codePointAt(0);
  return b >= 32 && b <= 126 ? LARG[b - 32] : 556;
};

// larghezza in punti del testo alla dimensione indicata
export const larghezza = (testo, size = 10, grassetto = false) => [...String(testo)].reduce((t, c) => t + larghezzaCar(c), 0) * size / 1000 * (grassetto ? 1.07 : 1);

// spezza il testo in righe che stanno nella larghezza data
export function aCapo(testo, max, size = 10, grassetto = false) {
  const righe = [];
  for (const para of String(testo ?? '').split(/\r?\n/)) {
    let riga = '';
    for (const parola of para.split(/\s+/).filter(Boolean)) {
      const prova = riga ? `${riga} ${parola}` : parola;
      if (riga && larghezza(prova, size, grassetto) > max) { righe.push(riga); riga = parola; } else riga = prova;
    }
    righe.push(riga);
  }
  return righe;
}

const esc = (s) => [...String(s)].map((c) => { const n = codice(c); const ch = String.fromCharCode(n); return ch === '(' || ch === ')' || ch === '\\' ? `\\${ch}` : ch; }).join('');
const num = (n) => (Math.round(n * 100) / 100).toString();

export class Pdf {
  constructor({ larghezza: w = 595.28, altezza: h = 841.89 } = {}) { this.w = w; this.h = h; this.pagine = []; this.nuovaPagina(); }
  nuovaPagina() { this.cur = []; this.pagine.push(this.cur); return this; }
  // y misurata dall'alto della pagina
  testo(x, y, s, { size = 10, grassetto = false, allinea = 'sinistra', colore = [0, 0, 0] } = {}) {
    const t = String(s ?? '');
    if (!t) return this;
    const w = larghezza(t, size, grassetto);
    const px = allinea === 'destra' ? x - w : allinea === 'centro' ? x - w / 2 : x;
    this.cur.push(`BT /${grassetto ? 'F2' : 'F1'} ${num(size)} Tf ${colore.map(num).join(' ')} rg ${num(px)} ${num(this.h - y)} Td (${esc(t)}) Tj ET`);
    return this;
  }
  linea(x1, y1, x2, y2, { spessore = 0.6, colore = [0.75, 0.75, 0.75] } = {}) {
    this.cur.push(`${colore.map(num).join(' ')} RG ${num(spessore)} w ${num(x1)} ${num(this.h - y1)} m ${num(x2)} ${num(this.h - y2)} l S`);
    return this;
  }
  rettangolo(x, y, w, h, colore = [0.95, 0.95, 0.95]) {
    this.cur.push(`${colore.map(num).join(' ')} rg ${num(x)} ${num(this.h - y - h)} ${num(w)} ${num(h)} re f`);
    return this;
  }
  // restituisce un Buffer con il PDF
  buffer() {
    const oggetti = []; // stringhe latin1
    const aggiungi = (s) => { oggetti.push(s); return oggetti.length; };
    aggiungi('<< /Type /Catalog /Pages 2 0 R >>'); // 1
    aggiungi(''); // 2: segnaposto, si riempie dopo
    const f1 = aggiungi('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'); // 3
    const f2 = aggiungi('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'); // 4
    const idPagine = [];
    for (const p of this.pagine) {
      const flusso = p.join('\n');
      const c = aggiungi(`<< /Length ${Buffer.byteLength(flusso, 'latin1')} >>\nstream\n${flusso}\nendstream`);
      const pg = aggiungi(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(this.w)} ${num(this.h)}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${c} 0 R >>`);
      idPagine.push(pg);
    }
    oggetti[1] = `<< /Type /Pages /Kids [${idPagine.map((i) => `${i} 0 R`).join(' ')}] /Count ${idPagine.length} >>`;
    let out = '%PDF-1.4\n';
    const pos = [];
    oggetti.forEach((o, i) => { pos.push(Buffer.byteLength(out, 'latin1')); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = Buffer.byteLength(out, 'latin1');
    out += `xref\n0 ${oggetti.length + 1}\n0000000000 65535 f \n${pos.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${oggetti.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return Buffer.from(out, 'latin1');
  }
}
