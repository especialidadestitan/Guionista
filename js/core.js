/* Núcleo: elementos del guion, paginado, importar y exportar. Sin DOM (salvo DOMParser en FDX). */
(function (G) {
  // x = columna desde el margen izquierdo (10 caracteres = 1 pulgada), w = ancho, sb = líneas antes
  const TYPES = {
    scene: { l: 'Escena', c: 's', x: 0, w: 60, sb: 2, up: 1, fdx: 'Scene Heading' },
    action: { l: 'Acción', c: 'a', x: 0, w: 60, sb: 1, fdx: 'Action' },
    character: { l: 'Personaje', c: 'c', x: 20, w: 37, sb: 1, up: 1, fdx: 'Character' },
    paren: { l: 'Acotación', c: 'p', x: 15, w: 25, sb: 0, fdx: 'Parenthetical' },
    dialogue: { l: 'Diálogo', c: 'd', x: 10, w: 35, sb: 0, fdx: 'Dialogue' },
    transition: { l: 'Transición', c: 't', x: 0, w: 60, sb: 1, up: 1, right: 1, fdx: 'Transition' },
    shot: { l: 'Plano', c: 'h', x: 0, w: 60, sb: 1, up: 1, fdx: 'Shot' },
    act: { l: 'Acto', c: 'k', x: 0, w: 60, sb: 2, up: 1, center: 1, fdx: 'New Act' }
  };
  const BY_CODE = {}, BY_FDX = {};
  for (const k in TYPES) { BY_CODE[TYPES[k].c] = k; BY_FDX[TYPES[k].fdx] = k; }
  Object.assign(BY_FDX, { 'End of Act': 'act', 'General': 'action', 'Cast List': 'action', 'Lyrics': 'dialogue' });
  const PAPER = {
    carta: { l: 'Carta (8.5 × 11 in)', w: 816, h: 1056, pw: 612, ph: 792, lines: 54 },
    a4: { l: 'A4', w: 794, h: 1123, pw: 595.28, ph: 841.89, lines: 58 }
  };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const up = s => s.toLocaleUpperCase('es');
  const show = b => TYPES[b.t].up ? up(b.x) : b.x;

  /* ---------- corte de línea ---------- */
  const isL = c => /[\p{L}]/u.test(c || ''), isS = c => c === ' ';
  function canBreak(t, i) { // ¿se puede cortar antes de t[i]?
    const p = t[i - 1], c = t[i];
    if (isS(c)) return false;
    if (isS(p)) return true;
    if (p === '-') return isL(c) || c === '-';
    if (p === '—' || p === '–') return c !== p && /[\p{L}\p{N}¿¡(«“"]/u.test(c);
    if (p === '…') return isL(c);
    if (c === '—') return p !== '—' && !/[¿¡(«“]/.test(p);
    return false;
  }
  function wrap(t, w) { // → [[inicio, fin], ...] con fin sin espacios colgantes
    const out = []; let s = 0, last = 0;
    if (!t) return [[0, 0]];
    for (let i = 1; i <= t.length; i++) {
      if (i < t.length && !canBreak(t, i)) continue;
      // segmento [last, i)
      let e = i; while (e > last && isS(t[e - 1])) e--;
      if (e - s > w) {
        if (last > s) { out.push([s, last]); s = last; }
        while (e - s > w) { out.push([s, s + w]); s += w; }
      }
      last = i;
    }
    out.push([s, t.length]);
    return out;
  }
  const cache = new WeakMap();
  function linesOf(b) {
    let l = cache.get(b);
    if (!l) { l = wrap(show(b), TYPES[b.t].w); cache.set(b, l); }
    return l;
  }

  /* ---------- paginado ---------- */
  const speech = t => t === 'dialogue' || t === 'paren';
  function cueBase(x) { return up(x).replace(/\s*\(.*$/, '').trim(); }
  function layout(bl, o) {
    const L = PAPER[o.paper || 'carta'].lines;
    let y = 0, pg = 0, cue = '';
    const brk = new Map(), pos = [], ends = [], n = i => linesOf(bl[i]).length;
    const minDlg = i => !bl[i] ? 0 : (n(i) <= 3 ? n(i) + (bl[i + 1] && speech(bl[i + 1].t) ? 1 : 0) : 3);
    const add = (i, k, more, cont) => {
      if (!brk.has(i)) brk.set(i, []);
      brk.get(i).push({ k, y, pg, more: more ? cue : '', cont: cont ? cue : '' });
      pg++; y = cont ? 1 : 0;
    };
    const need = i => { // líneas mínimas que deben caber juntas desde el bloque i
      const b = bl[i], nx = bl[i + 1]; if (!b) return 0;
      if (b.t === 'character') {
        let k = n(i), j = i + 1;
        while (bl[j] && bl[j].t === 'paren') k += n(j++);
        if (bl[j] && bl[j].t === 'dialogue') k += minDlg(j);
        return k;
      }
      if (b.t === 'scene' || b.t === 'shot' || b.t === 'act') return n(i) + (nx && nx.t !== 'act' ? TYPES[nx.t].sb + (nx.t === 'action' && n(i + 1) > 3 ? 2 : need(i + 1)) : 0);
      return n(i);
    };
    for (let i = 0; i < bl.length; i++) {
      const b = bl[i], T = TYPES[b.t]; let ln = n(i), sb = y ? T.sb : 0;
      if (b.t === 'character') cue = cueBase(b.x);
      if (b.t === 'act' && o.actBreak && y && !/^\s*(FIN|FINAL)\b/i.test(b.x)) { add(i, 0); sb = 0; }
      const prev = bl[i - 1], inSp = speech(b.t) && prev && (speech(prev.t) || prev.t === 'character');
      if (b.t === 'action' || b.t === 'dialogue') {
        let done = 0; const reserve = b.t === 'dialogue' && bl[i + 1] && speech(bl[i + 1].t) ? 1 : 0;
        const mk = b.t === 'dialogue' ? 1 : 0;
        let start = null;
        while (true) {
          const rest = ln - done, av = L - y - sb;
          if (rest + reserve <= av) { if (start === null) start = [pg, y + sb]; y += sb + rest; break; }
          const k = Math.min(av - mk, rest - 2);
          if (k >= 2 && rest >= 4) { if (start === null) start = [pg, y + sb]; y += sb + k; done += k; add(i, done, mk && inSp, mk && inSp); }
          else if (y > 0 && !(y === 1 && !done && brk.has(i))) { const sp = done === 0 && inSp && prev.t !== 'character'; add(i, done, sp && y < L, sp); }
          else { if (start === null) start = [pg, y + sb]; y += sb + rest; break; }
          sb = 0;
        }
        pos.push(start);
      } else {
        let want = need(i);
        if (b.t === 'paren' && bl[i + 1] && bl[i + 1].t === 'dialogue') want = ln + minDlg(i + 1);
        if (y && y + sb + want > L && want <= L) { const sp = b.t === 'paren' && inSp && prev.t !== 'character'; add(i, 0, sp && y < L, sp); sb = 0; }
        pos.push([pg, y + sb]); y += sb + ln;
      }
      ends.push([pg, y]);
    }
    return { L, brk, pos, ends, pages: pg + 1, end: [pg, y] };
  }
  function scenes(bl, lay) {
    const r = [];
    bl.forEach((b, i) => { if (b.t === 'scene') r.push({ i, b, end: bl.length }); });
    r.forEach((s, j) => {
      s.n = j + 1; if (r[j + 1]) s.end = r[j + 1].i;
      // un encabezado de acto pertenece a la escena que sigue
      while (s.end - 1 > s.i && bl[s.end - 1].t === 'act' && r[j + 1]) s.end--;
      if (lay) {
        const abs = p => p[0] * lay.L + p[1];
        const to = abs(lay.ends[s.end - 1]);
        s.page = lay.pos[s.i][0] + 1; s.eighths = Math.max(1, Math.round((to - abs(lay.pos[s.i])) / lay.L * 8));
      }
    });
    return r;
  }
  const eighths = n => { const w = Math.floor(n / 8), r = n % 8; return (w ? w + (r ? ' ' : '') : '') + (r ? r + '/8' : ''); };
  function splitHead(x) {
    const m = up(x).match(/^\s*(INT\.?\s*\/\s*EXT\.?|EXT\.?\s*\/\s*INT\.?|I\/E\.?|INT\.?|EXT\.?)\s+(.*)$/) || [0, '', up(x)];
    const parts = m[2].split(/\s+[-–—]\s+/); const time = parts.length > 1 ? parts.pop() : '';
    return { ie: m[1], loc: parts.join(' - ').trim(), time: time.trim() };
  }
  function stats(bl, lay) {
    const chars = {}, locs = {}, sc = scenes(bl, lay); let cue = '', si = -1, words = 0;
    bl.forEach(b => {
      if (b.x) words += b.x.trim().split(/\s+/).filter(Boolean).length;
      if (b.t === 'scene') { si++; cue = ''; const l = splitHead(b.x).loc; if (l) locs[l] = (locs[l] || 0) + 1; }
      else if (b.t === 'character') { cue = cueBase(b.x); if (cue) { const c = chars[cue] || (chars[cue] = { d: 0, w: 0, s: [] }); c.d++; if (si >= 0 && !c.s.includes(si + 1)) c.s.push(si + 1); } }
      else if (b.t === 'dialogue' && cue && chars[cue]) chars[cue].w += b.x.trim().split(/\s+/).filter(Boolean).length;
    });
    return { pages: bl.some(b => b.x) ? lay.pages : 0, scenes: sc.length, words, chars, locs };
  }

  /* ---------- guardar compacto ---------- */
  const pack = bl => bl.map(b => b.m && Object.keys(b.m).length ? [TYPES[b.t].c, b.x, b.id || '', b.m] : b.id ? [TYPES[b.t].c, b.x, b.id] : [TYPES[b.t].c, b.x]);
  const unpack = a => (a || []).map(r => mk(BY_CODE[r[0]] || 'action', String(r[1] ?? ''), r[2], r[3]));
  function mk(t, x, id, m) { const b = { t, x: x || '' }; if (t === 'scene') b.id = id || uid(); if (m) b.m = m; return b; }

  /* ---------- Fountain / texto ---------- */
  const reScene = /^(INT|EXT|I\/E|INT\.?\s*\/\s*EXT|EXT\.?\s*\/\s*INT)[.\s]/i;
  const reTrans = /^(CORTE A|CORTE DIRECTO A|DISOLVENCIA A|DISUELVE A|FUNDE A|FUNDIDO A|FUNDIDO A NEGRO|FUNDIDO DE NEGRO|FUNDE A NEGRO|ENCADENA A|CUT TO|SMASH CUT TO|MATCH CUT TO|DISSOLVE TO|FADE OUT|FADE IN|FADE TO BLACK)\s*[:.]$/i;
  const reAct = /^(ACTO|FIN DEL? ACTO|TEASER|PRIMER ACTO|SEGUNDO ACTO|TERCER ACTO|CUARTO ACTO|QUINTO ACTO|TAG|ACT|END OF ACT|COLD OPEN|ESCENA PRE-?CRÉDITOS|FIN DEL (TEASER|TAG|CAPÍTULO))(\s+[\p{L}\d]+)?$/iu;
  function parse(src) {
    let s = String(src).replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').replace(/\t/g, '    ').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\[\[[\s\S]*?\]\]/g, '');
    let ls = s.split('\n'); const meta = {};
    if (/^(title|t[ií]tulo|credit|author|autor|source|draft date|contact)\s*:/i.test(ls[0] || '')) {
      let key = '';
      while (ls.length && ls[0].trim()) {
        const l = ls.shift(), m = l.match(/^([^\s:][^:]*):\s*(.*)$/);
        if (m) { key = m[1].toLowerCase(); meta[key] = m[2]; } else meta[key] = ((meta[key] || '') + '\n' + l.trim()).trim();
      }
    }
    const out = []; let blank = true, dlg = false;
    const clean = x => x.replace(/\\([*_])/g, '\u0001$1').replace(/(\*{1,3}|_)(?=\S)(.+?)(?<=\S)\1/g, '$2').replace(/\u0001/g, '').trim();
    ls.forEach((raw, i) => {
      const l = raw.trim();
      if (!l) { blank = true; dlg = false; return; }
      const next = (ls[i + 1] || '').trim(); let t = 'action', x = l;
      const upper = l === up(l) && /\p{Lu}/u.test(l), was = blank; blank = false;
      if (/^={3,}$/.test(l) || /^=\s/.test(l) || /^#/.test(l)) { if (/^#/.test(l) && reAct.test(l.replace(/^#+\s*/, ''))) out.push(mk('act', l.replace(/^#+\s*/, ''))); blank = true; return; }
      if (dlg) { t = /^\(/.test(l) ? 'paren' : 'dialogue'; }
      else if (/^\.[^.]/.test(l)) { t = 'scene'; x = l.slice(1).replace(/\s*#[^#]+#$/, ''); }
      else if (/^!/.test(l)) x = l.slice(1);
      else if (/^@/.test(l)) { t = 'character'; x = l.slice(1); dlg = true; }
      else if (/^>.*<$/.test(l)) { x = l.slice(1, -1).trim(); t = reAct.test(clean(x)) ? 'act' : 'action'; }
      else if (/^>/.test(l)) { t = 'transition'; x = l.slice(1); }
      else if (reScene.test(l)) { t = 'scene'; x = l.replace(/\s*#[^#]+#$/, ''); }
      else if (reAct.test(l) && upper) t = 'act';
      else if (reTrans.test(l) || (was && upper && !next && /(\sTO| A):$/.test(l))) t = 'transition';
      else if (was && upper && next && l.length < 42 && !/[.!?:]$/.test(l.replace(/\(.*\)$/, '').trim())) { t = 'character'; x = l.replace(/\s*\^$/, ''); dlg = true; }
      x = clean(x);
      const p = out[out.length - 1];
      if (t === 'dialogue' && p && p.t === 'dialogue') p.x += ' ' + x; else out.push(mk(t, x));
    });
    return { blocks: out, meta };
  }
  function fountain(bl, meta) {
    let s = '';
    if (meta) { s = `Title: ${meta.title || ''}\nCredit: Escrito por\nAuthor: ${meta.author || ''}\nDraft date: ${meta.draft || ''}\n\n`; }
    bl.forEach((b, i) => {
      const x = show(b).trim(); if (!x) return;
      const nl = b.t === 'dialogue' || b.t === 'paren' ? '' : '\n';
      if (b.t === 'scene') s += nl + (reScene.test(x) ? x : '.' + x);
      else if (b.t === 'action' || b.t === 'shot') s += nl + ((reScene.test(x) || reTrans.test(x) || /^[.@!>#=(]/.test(x) || (x === up(x) && /\p{Lu}/u.test(x))) ? '!' + x : x);
      else if (b.t === 'character') s += nl + (/[.!?:]$/.test(x.replace(/\(.*\)$/, '').trim()) || x.length > 41 ? '@' + x : x);
      else if (b.t === 'transition') s += nl + '> ' + x;
      else if (b.t === 'act') s += nl + '> ' + x + ' <';
      else s += x;
      s += '\n';
    });
    return s;
  }

  /* ---------- Final Draft (.fdx) ---------- */
  const xe = s => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function fdx(bl, o) {
    let n = 0; const base = o.numBase || 0;
    const p = (t, x, at) => `    <Paragraph Type="${t}"${at || ''}>\n      <Text>${xe(x)}</Text>\n    </Paragraph>\n`;
    const body = bl.filter(b => b.x.trim()).map(b => {
      let t = TYPES[b.t].fdx; if (b.t === 'act' && /^\s*FIN/i.test(b.x)) t = 'End of Act';
      return p(t, show(b), b.t === 'scene' && o.num ? ` Number="${base + ++n}"` : '');
    }).join('');
    const c = x => p('Action', x, ' Alignment="Center"');
    const tp = [...Array(14).fill(c('')), c(up(o.title || '')), c(''), c(o.sub || ''), c(''), c(o.credit || 'Escrito por'), c(''), c(o.author || ''), c(''), c(o.draft || '')].join('');
    return `<?xml version="1.0" encoding="UTF-8" standalone="no" ?>\n<FinalDraft DocumentType="Script" Template="No" Version="1">\n  <Content>\n${body}  </Content>\n  <TitlePage>\n  <Content>\n${tp}  </Content>\n  </TitlePage>\n</FinalDraft>\n`;
  }
  function parseFdx(src) {
    const d = new DOMParser().parseFromString(src, 'application/xml');
    const c = d.querySelector('FinalDraft > Content'); if (!c) throw new Error('El archivo no es un guion de Final Draft.');
    const out = [];
    const kids = (el, tag) => [...el.children].filter(e => e.tagName === tag);
    const walk = el => kids(el, 'Paragraph').forEach(p => {
      const dual = kids(p, 'DualDialogue')[0]; if (dual) return walk(dual);
      const x = kids(p, 'Text').map(t => t.textContent).join('').replace(/\s*\n\s*/g, ' ').trim(); if (!x) return;
      const b = mk(BY_FDX[p.getAttribute('Type')] || 'action', x);
      if (b.t === 'scene') { const sp = kids(p, 'SceneProperties')[0], sm = sp && kids(sp, 'Summary')[0]; if (sm && sm.textContent.trim()) b.m = { syn: sm.textContent.trim().replace(/\s+/g, ' ') }; }
      out.push(b);
    });
    walk(c); return { blocks: out, meta: {} };
  }

  /* ---------- PDF ---------- */
  const W1252 = { '€': 128, '‚': 130, 'ƒ': 131, '„': 132, '…': 133, '†': 134, '‡': 135, 'ˆ': 136, '‰': 137, 'Š': 138, '‹': 139, 'Œ': 140, 'Ž': 142, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '˜': 152, '™': 153, 'š': 154, '›': 155, 'œ': 156, 'ž': 158, 'Ÿ': 159 };
  const enc = s => [...s.normalize('NFC')].map(c => { const k = W1252[c] || c.charCodeAt(0); return k > 255 || (k > 126 && k < 160 && !W1252[c]) ? '?' : (c === '(' || c === ')' || c === '\\' ? '\\' : '') + String.fromCharCode(k); }).join('');
  // docs: [{blocks, title:{title,sub,credit,author,contact,draft}|null, header}]
  function pdf(docs, o) {
    const P = PAPER[o.paper || 'carta'], pages = [], LM = 108, CW = 7.2;
    const T = (x, y, s, f) => s ? `BT /F${f || 1} 12 Tf 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${enc(s)}) Tj ET\n` : '';
    const mid = LM + 30 * CW;
    const C = (y, s, f) => T(mid - s.length * CW / 2, y, s, f);
    docs.forEach(d => {
      if (d.title) {
        const t = d.title; let s = '', y = P.ph - 260;
        wrap(up(t.title || 'Sin título'), 50).forEach(([a, b]) => { const l = up(t.title || 'Sin título').slice(a, b).trim(); s += C(y, l, 2); y -= 12; });
        y -= 12; if (t.sub) { wrap(t.sub, 50).forEach(([a, b]) => { s += C(y, t.sub.slice(a, b).trim()); y -= 12; }); } y -= 24;
        if (t.author) { s += C(y, t.credit || 'Escrito por'); y -= 24; t.author.split('\n').forEach(a => { s += C(y, a.trim()); y -= 12; }); }
        const cl = (t.contact || '').split('\n'); cl.forEach((l, i) => { s += T(LM, 72 + (cl.length - 1 - i) * 12, l.trim()); });
        if (t.draft) s += T(LM + 60 * CW - t.draft.length * CW, 72, t.draft);
        pages.push(s);
      }
      const bl = d.blocks, lay = layout(bl, o), pg = Array.from({ length: lay.pages }, () => '');
      const Y = l => P.ph - 72 - 10 - l * 12; let n = 0;
      for (let p = 1; p < lay.pages; p++) { const s = (p + 1) + '.'; pg[p] += T(LM + 60 * CW - s.length * CW, P.ph - 46, s); if (d.header) pg[p] += T(LM, P.ph - 46, d.header.slice(0, 50)); }
      bl.forEach((b, i) => {
        const T0 = TYPES[b.t], txt = show(b), ls = linesOf(b), br = lay.brk.get(i) || [];
        let [p, y] = lay.pos[i];
        br.forEach(k => { if (k.more) pg[k.pg] += T(LM + 20 * CW, Y(k.y), o.more); if (k.cont) pg[k.pg + 1] += T(LM + 20 * CW, Y(0), k.cont + ' ' + o.cont); });
        ls.forEach(([a, e], j) => {
          const k = br.find(z => z.k === j && j > 0); if (k) { p = k.pg + 1; y = k.cont ? 1 : 0; }
          const s = txt.slice(a, e).trimEnd(), f = b.t === 'scene' && o.bold ? 2 : 1;
          const x = LM + CW * (T0.right ? 60 - s.length : T0.center ? (60 - s.length) / 2 : T0.x);
          pg[p] += T(x, Y(y), s, f);
          if (T0.center && s) pg[p] += `0.6 w ${x.toFixed(2)} ${(Y(y) - 2).toFixed(2)} m ${(x + s.length * CW).toFixed(2)} ${(Y(y) - 2).toFixed(2)} l S\n`;
          if (b.t === 'scene' && j === 0 && o.num) { const q = String((d.numBase || 0) + ++n); pg[p] += T(LM - 40, Y(y), q, f) + T(LM + 61.5 * CW, Y(y), q, f); }
          y++;
        });
      });
      pages.push(...pg);
    });
    const obj = ['<< /Type /Catalog /Pages 2 0 R >>', '', '<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>'];
    const kids = [];
    pages.forEach(s => { obj.push(`<< /Length ${s.length} >>\nstream\n${s}\nendstream`); obj.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${P.pw} ${P.ph}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${obj.length} 0 R >>`); kids.push(obj.length + ' 0 R'); });
    obj[1] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`;
    let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'; const off = [];
    obj.forEach((s, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${s}\nendobj\n`; });
    const xr = out.length;
    out += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n` + off.map(v => String(v).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${obj.length + 1} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF`;
    const u = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) u[i] = out.charCodeAt(i) & 255;
    return u;
  }

  /* ---------- ZIP sin compresión ---------- */
  function zip(files) {
    const te = new TextEncoder(), tab = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
    const crc = u => { let c = ~0; for (const b of u) c = tab[(c ^ b) & 255] ^ (c >>> 8); return ~c >>> 0; };
    const parts = [], cen = []; let off = 0;
    files.forEach(f => {
      const nm = te.encode(f.name), dt = typeof f.data === 'string' ? te.encode(f.data) : f.data, c = crc(dt);
      const h = (sig, extra) => { const v = new DataView(new ArrayBuffer(extra ? 46 : 30)); v.setUint32(0, sig, true); let p = 4; if (extra) { v.setUint16(p, 20, true); p += 2; } v.setUint16(p, 20, true); v.setUint16(p + 2, 0x800, true); v.setUint16(p + 8, 0x21, true); v.setUint32(p + 10, c, true); v.setUint32(p + 14, dt.length, true); v.setUint32(p + 18, dt.length, true); v.setUint16(p + 22, nm.length, true); if (extra) v.setUint32(42, off, true); return new Uint8Array(v.buffer); };
      cen.push(h(0x02014b50, 1), nm); parts.push(h(0x04034b50), nm, dt); off += 30 + nm.length + dt.length;
    });
    const cl = cen.reduce((a, b) => a + b.length, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cl, true); e.setUint32(16, off, true);
    const all = [...parts, ...cen, new Uint8Array(e.buffer)], r = new Uint8Array(all.reduce((a, b) => a + b.length, 0)); let q = 0;
    all.forEach(a => { r.set(a, q); q += a.length; }); return r;
  }

  G.Core = { canBreak, TYPES, PAPER, uid, up, show, wrap, linesOf, layout, scenes, eighths, splitHead, stats, pack, unpack, mk, parse, fountain, fdx, parseFdx, pdf, zip, cueBase, reScene, reTrans, reAct };
})(typeof window !== 'undefined' ? window : globalThis);
