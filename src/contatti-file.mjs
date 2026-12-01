// Lettura dei file di contatti (CSV ed Excel .xlsx). Le funzioni sono autonome (nessun import) perché la stessa
// identica copia gira nel browser, nella pagina delle chiamate in uscita: il file non esce dal computer finché non si preme "Avvia".
// Risultato: righe "Nome | numero" da mettere nel campo Contatti.

export function righeDaCsv(testo) {
  let t = String(testo || '').replace(/^﻿/, '');
  const prima = t.split(/\r?\n/).find((r) => r.trim()) || '';
  const sep = [';', '\t', ','].map((s) => [s, prima.split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
  const righe = [];
  let riga = [], cella = '', tra = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (tra) {
      if (c === '"' && t[i + 1] === '"') { cella += '"'; i++; } else if (c === '"') tra = false; else cella += c;
    } else if (c === '"') tra = true;
    else if (c === sep) { riga.push(cella); cella = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      riga.push(cella); cella = '';
      if (riga.some((x) => x.trim())) righe.push(riga);
      riga = [];
    } else cella += c;
  }
  riga.push(cella);
  if (riga.some((x) => x.trim())) righe.push(riga);
  return righe.map((r) => r.map((x) => x.trim()));
}

// Righe di celle → testo "Nome | numero" (una persona per riga). Capisce da solo quale colonna è il telefono e quali sono i nomi.
export function contattiDaRighe(righe) {
  const FONE = /^\+?\d[\d\s.\-()\/]{6,}\d$/;
  const èTel = (x) => FONE.test(String(x || '').trim());
  const righeOk = (righe || []).filter((r) => r && r.some((x) => String(x || '').trim()));
  if (!righeOk.length) return { testo: '', n: 0 };
  const prima = righeOk[0].map((x) => String(x || '').trim());
  const conIntestazione = prima.some((x) => /^(nome|name|cognome|surname|telefono|tel|cellulare|cell|numero|phone|mobile|ragione sociale|azienda|contatto)/i.test(x)) && !prima.some(èTel);
  const dati = conIntestazione ? righeOk.slice(1) : righeOk;
  const colonne = Math.max(...righeOk.map((r) => r.length));
  let colTel = -1;
  if (conIntestazione) colTel = prima.findIndex((x) => /telefon|cellul|numero|phone|mobile|^tel|^cell/i.test(x));
  if (colTel < 0) {
    let migliore = 0;
    for (let c = 0; c < colonne; c++) {
      const n = dati.filter((r) => èTel(r[c])).length;
      if (n > migliore) { migliore = n; colTel = c; }
    }
  }
  if (colTel < 0) return { testo: '', n: 0 };
  let colNome = [];
  if (conIntestazione) {
    colNome = prima.map((x, i) => (/nome|name|cognome|surname|ragione|azienda|contatto/i.test(x) && i !== colTel ? i : -1)).filter((i) => i >= 0);
    // "Nome" prima di "Cognome" anche se nel file sono in ordine inverso
    colNome.sort((a, b) => (/cognome|surname/i.test(prima[a]) ? 1 : 0) - (/cognome|surname/i.test(prima[b]) ? 1 : 0));
  }
  if (!colNome.length) {
    const prima1 = dati.find((r) => r.some((x, i) => i !== colTel && String(x || '').trim() && !èTel(x) && !/^[\d.,\s-]+$/.test(String(x))));
    const i1 = prima1 ? prima1.findIndex((x, i) => i !== colTel && String(x || '').trim() && !èTel(x) && !/^[\d.,\s-]+$/.test(String(x))) : -1;
    if (i1 >= 0) colNome = [i1];
  }
  const linee = [];
  for (const r of dati) {
    const tel = String(r[colTel] || '').trim();
    if (!tel) continue;
    const nome = colNome.map((i) => String(r[i] || '').trim()).filter(Boolean).join(' ').replace(/[|,;]/g, ' ').replace(/\s+/g, ' ').trim();
    linee.push(nome ? `${nome} | ${tel}` : tel);
  }
  return { testo: linee.join('\n'), n: linee.length };
}

// ── Excel .xlsx: un archivio zip con XML dentro. Si legge il primo foglio. ──
export async function righeDaXlsx(buffer) {
  const b = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let fine = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { fine = i; break; }
  if (fine < 0) throw new Error('il file non è un Excel .xlsx valido');
  const quanti = dv.getUint16(fine + 10, true);
  let p = dv.getUint32(fine + 16, true);
  const voci = {};
  const dec = new TextDecoder();
  for (let k = 0; k < quanti; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const metodo = dv.getUint16(p + 10, true), dimC = dv.getUint32(p + 20, true);
    const lenN = dv.getUint16(p + 28, true), lenE = dv.getUint16(p + 30, true), lenC = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    voci[dec.decode(b.subarray(p + 46, p + 46 + lenN))] = { metodo, dimC, off };
    p += 46 + lenN + lenE + lenC;
  }
  const leggi = async (nome) => {
    const v = voci[nome];
    if (!v) return '';
    const lenN = dv.getUint16(v.off + 26, true), lenE = dv.getUint16(v.off + 28, true);
    const dati = b.subarray(v.off + 30 + lenN + lenE, v.off + 30 + lenN + lenE + v.dimC);
    if (v.metodo === 0) return dec.decode(dati);
    const flusso = new Blob([dati]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return dec.decode(new Uint8Array(await new Response(flusso).arrayBuffer()));
  };
  const xml = (s) => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&amp;/g, '&');
  const testoDi = (s) => [...String(s).matchAll(/<(?:[A-Za-z0-9]+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:[A-Za-z0-9]+:)?t>/g)].map((m) => xml(m[1])).join('');
  const condivise = [...(await leggi('xl/sharedStrings.xml')).matchAll(/<(?:[A-Za-z0-9]+:)?si(?:\s[^>]*)?>([\s\S]*?)<\/(?:[A-Za-z0-9]+:)?si>/g)].map((m) => testoDi(m[1]));
  const foglio = Object.keys(voci).filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort((a, c) => parseInt(a.match(/(\d+)\.xml/)[1], 10) - parseInt(c.match(/(\d+)\.xml/)[1], 10))[0];
  if (!foglio) throw new Error('nel file Excel non trovo nessun foglio');
  const dati = await leggi(foglio);
  const colonna = (rif) => { let n = 0; for (const ch of rif.replace(/\d/g, '')) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
  const righe = [];
  for (const rm of dati.matchAll(/<(?:[A-Za-z0-9]+:)?row(?:\s[^>]*)?>([\s\S]*?)<\/(?:[A-Za-z0-9]+:)?row>/g)) {
    const riga = [];
    for (const cm of rm[1].matchAll(/<(?:[A-Za-z0-9]+:)?c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:[A-Za-z0-9]+:)?c>)/g)) {
      const attr = cm[1], corpo = cm[2] || '';
      const rif = (/r="([A-Z]+\d+)"/.exec(attr) || [])[1];
      const tipo = (/t="(\w+)"/.exec(attr) || [])[1];
      let val = '';
      if (tipo === 's') val = condivise[Number((/<(?:[A-Za-z0-9]+:)?v>([\s\S]*?)<\/(?:[A-Za-z0-9]+:)?v>/.exec(corpo) || [])[1])] || '';
      else if (tipo === 'inlineStr') val = testoDi(corpo);
      else { val = xml((/<(?:[A-Za-z0-9]+:)?v>([\s\S]*?)<\/(?:[A-Za-z0-9]+:)?v>/.exec(corpo) || [])[1] || ''); if (/^-?\d+(\.\d+)?[eE]\+?\d+$/.test(val)) val = Number(val).toFixed(0); }
      const i = rif ? colonna(rif) : riga.length;
      while (riga.length < i) riga.push('');
      riga[i] = String(val).trim();
    }
    righe.push(riga);
  }
  return righe;
}

// Punto d'ingresso unico: dal file (nome e contenuto) al testo dei contatti
export async function contattiDaFile(nome, buffer) {
  const n = String(nome || '').toLowerCase();
  let righe;
  if (/\.xlsx$/.test(n) || /\.xlsm$/.test(n)) righe = await righeDaXlsx(buffer);
  else if (/\.xls$/.test(n)) throw new Error('il formato Excel vecchio (.xls) non si legge: salvalo come .xlsx oppure come CSV');
  else righe = righeDaCsv(new TextDecoder('utf-8').decode(buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)));
  return contattiDaRighe(righe);
}
