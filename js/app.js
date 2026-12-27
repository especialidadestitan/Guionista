{
const $ = s => document.querySelector(s), main = $('#main'), dlg = $('#dlg');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), { uid, up, TYPES } = Core;
const COL = ['azul', 'rosa', 'amarillo', 'verde', 'oro', 'salmon'], CN = { azul: 'Azul', rosa: 'Rosa', amarillo: 'Amarillo', verde: 'Verde', oro: 'Oro', salmon: 'Salmón' };
const TIMES = ['DÍA', 'NOCHE', 'AMANECER', 'ATARDECER', 'MAÑANA', 'TARDE', 'CONTINUO', 'MÁS TARDE', 'MOMENTOS DESPUÉS', 'FLASHBACK'];
const TRANS = ['CORTE A:', 'CORTE DIRECTO A:', 'DISOLVENCIA A:', 'FUNDIDO A NEGRO.', 'FUNDIDO DE NEGRO.', 'ENCADENA A:', 'FADE IN:', 'FADE OUT.', 'CUT TO:', 'SMASH CUT TO:', 'MATCH CUT TO:'];
const ACTS = ['TEASER', 'FIN DEL TEASER', ...['UNO', 'DOS', 'TRES', 'CUATRO', 'CINCO'].flatMap(n => ['ACTO ' + n, 'FIN DEL ACTO ' + n]), 'TAG', 'FIN DEL CAPÍTULO'];
const STATUS = ['Idea', 'Escaleta', 'Primer borrador', 'Reescritura', 'Versión final'];
const ls = { get: k => { try { return JSON.parse(localStorage.getItem('gp:' + k)); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('gp:' + k, JSON.stringify(v)); } catch (e) {} } };

/* ================= estado ================= */
let projects = new Map(), pid = null, items = new Map(), view = 'proyecto', epId = null, stopItems = null, ready = false, stale = false;
let ui = Object.assign({ nav: innerWidth > 1100, sub: false, zoom: 0 }, ls.get('ui'), innerWidth > 920 ? {} : { nav: false, sub: false });
const P = () => projects.get(pid) || {}, film = () => P().type === 'pelicula', base = () => 'projects/' + pid;
const list = (k, f) => [...items.values()].filter(x => x.k === k && (!f || f(x))).sort((a, b) => (a.o ?? a.n ?? 0) - (b.o ?? b.n ?? 0) || (a.id < b.id ? -1 : 1));
const seasons = () => list('season'), eps = s => list('ep', e => !s || e.season === s);
const allEps = () => seasons().flatMap(s => eps(s.id)), it = id => items.get(id);
const strip = o => { const { id, ...r } = o; return r; };
const store = o => { items.set(o.id, o); Store.put(base() + '/items/' + o.id, strip(o)); return o; };
const add = (k, o, id) => store({ ...o, k, id: id || uid() });
function setp(o, path, v) { const n = JSON.parse(JSON.stringify(o)), ks = path.split('.'); let c = n; ks.slice(0, -1).forEach((k, i) => { if (c[k] == null) c[k] = /^\d+$/.test(ks[i + 1]) ? [] : {}; c = c[k]; }); c[ks[ks.length - 1]] = v; return n; }
function patch(id, path, v) { if (id === '@p') { const n = setp(P(), path, v); projects.set(pid, n); Store.put(base(), strip(n)); top(); return; } const o = it(id); if (o) store(setp(o, path, v)); }
function del(id, name) { const o = it(id); if (!o) return; items.delete(id); Store.put(base() + '/items/' + id, null); toast((name || 'Elemento') + ' eliminado', 'Deshacer', () => { store(o); render(); }); }
const code = e => { if (!e) return ''; if (film()) return 'Película'; const s = it(e.season); return 'T' + (s ? s.n : 1) + 'E' + e.n; };
const cname = id => { const c = it(id); return c ? c.name || 'Sin nombre' : ''; };
const cueOf = c => up(c.cue || (c.name || '').split(' ')[0] || '');
const curEp = () => it(epId) && it(epId).k === 'ep' ? it(epId) : allEps()[0];
const fmt = e => { const f = P().fmt || {}; return { paper: f.paper || 'carta', num: f.num && f.num !== 'no', numBase: f.num === 'ep' && e ? e.n * 100 : 0, bold: f.bold !== false, actBreak: f.act !== false, more: f.lang === 'en' ? '(MORE)' : '(MÁS)', cont: f.lang === 'en' ? "(CONT'D)" : '(CONT.)', header: e && f.head ? (P().title || '') + (film() ? '' : ' ' + code(e)) : '' }; };

/* ================= utilidades de interfaz ================= */
let tt; function toast(m, b, f) { const t = $('#toast'); t.textContent = m; if (b) { const x = document.createElement('button'); x.textContent = b; x.onclick = () => { t.hidden = true; f(); }; t.append(x); } t.hidden = false; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, b ? 8000 : 4000); }
let onclose = null;
function open(title, body, foot, close) { onclose = null; if (dlg.open) dlg.close(); dlg.innerHTML = `<div class="dh"><h2>${esc(title)}</h2><button class="btn sm" data-a="close">Cerrar</button></div><div class="db">${body}</div>${foot ? `<div class="df">${foot}</div>` : ''}`; dlg.setAttribute('aria-label', title); dlg.showModal(); dlg.scrollTop = 0; setTimeout(() => onclose = close || null); }
dlg.addEventListener('close', () => { const f = onclose; onclose = null; f && f(); });
dlg.addEventListener('pointerdown', e => { if (e.target === dlg) { const r = dlg.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close(); } });
const ask = (t, b, ok) => new Promise(y => { open(t, `<p>${esc(b)}</p>`, `<button class="btn" data-a="close">Cancelar</button><button class="btn go" id="okb">${esc(ok)}</button>`, () => y(false)); $('#okb').onclick = () => { onclose = null; dlg.close(); y(true); }; });
const opt = (a, v) => a.map(o => { const [x, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(x)}"${x === (v ?? '') ? ' selected' : ''}>${esc(l)}</option>`; }).join('');
const img = (id, alt) => { const s = id && Store.src(id); return s ? `<img src="${esc(s)}" alt="${esc(alt || '')}" loading="lazy">` : ''; };
const hd = (t, p, r) => `<div class="hd"><div><h1>${t}</h1>${p ? `<p>${p}</p>` : ''}</div><div class="row">${r || ''}</div></div>`;
const epSel = a => film() ? '' : `<select data-a2="ep" id="epsel" aria-label="Capítulo">${opt(allEps().map(e => [e.id, code(e) + ' ' + (e.title || 'Sin título')]), curEp() && curEp().id)}</select>`;
const top = () => { $('#btnsave').hidden = !pid; $('#btnproj').textContent = P().title || (pid ? 'Sin título' : 'Sala de guion'); };
Store.onstate = s => { const e = $('#save'); e.className = s === 'err' ? 'err' : ''; e.textContent = !pid && s !== 'err' ? '' : s === 'err' ? Store.err : s === 'busy' ? 'Guardando…' : Store.mode === 'db' ? 'Guardado' : window.STANDALONE ? 'Guardado en este equipo' : 'Guardado en este navegador'; };

/* campos de formulario */
const charOpts = self => list('char', c => c.id !== self).map(c => [c.id, c.name || 'Sin nombre']);
function field(o, [f, label, type, arg]) {
  const v = f.split('.').reduce((a, k) => a == null ? a : a[k], o), at = `data-i="${o.id || '@p'}" data-f="${f}" id="f-${o.id || 'p'}-${f.replace(/\W/g, '-')}"`;
  if (type === 'photo') return `<div class="f"><span>${label}</span><div class="row">${v ? img(v, label).replace('<img', '<img class="pic"') : '<div class="pic"></div>'}<button type="button" class="btn sm" data-a="photo" data-v="${o.id}">${v ? 'Cambiar' : 'Subir imagen'}</button>${v ? `<button type="button" class="btn sm bad" data-a="nophoto" data-v="${o.id}">Quitar</button>` : ''}</div></div>`;
  if (type === 'multi') { const op = arg(o); return `<fieldset class="f wide"><legend>${label}</legend><div class="chips">${op.map(([x, l]) => `<button type="button" class="chip" aria-pressed="${(v || []).includes(x)}" data-a="chip" data-i="${o.id}" data-f="${f}" data-v="${x}">${esc(l)}</button>`).join('') || '<span class="mut">Todavía no hay opciones para elegir.</span>'}</div></fieldset>`; }
  if (type === 'cols') return `<fieldset class="f wide"><legend>${label}</legend><div class="row">${(v || []).map((c, i) => `<input type="color" value="${esc(c)}" data-i="${o.id}" data-f="${f}.${i}" aria-label="Color ${i + 1}">`).join('')}<button type="button" class="btn sm" data-a="addcol" data-v="${o.id}">Añadir color</button>${(v || []).length ? `<button type="button" class="btn sm" data-a="popcol" data-v="${o.id}">Quitar último</button>` : ''}</div></fieldset>`;
  if (type === 'rels') return `<fieldset class="f wide"><legend>${label}</legend>${(v || []).map((r, i) => `<div class="row" style="flex-wrap:nowrap"><select data-i="${o.id}" data-f="${f}.${i}.to" aria-label="Personaje">${opt([['', 'Elegir personaje'], ...charOpts(o.id)], r.to)}</select><input data-i="${o.id}" data-f="${f}.${i}.l" value="${esc(r.l)}" placeholder="Rivales, amantes, jefe…" aria-label="Vínculo"><button type="button" class="btn sm" data-a="delrel" data-i="${o.id}" data-v="${i}">Quitar</button></div>`).join('')}<div><button type="button" class="btn sm" data-a="addrel" data-v="${o.id}">Añadir vínculo</button></div></fieldset>`;
  if (type === 'sel') return `<label class="f"><span>${label}</span><select ${at}>${opt(typeof arg === 'function' ? arg(o) : arg, v)}</select></label>`;
  if (type === 'area') return `<label class="f wide"><span>${label}</span><textarea ${at} rows="${arg || 2}">${esc(v)}</textarea></label>`;
  return `<label class="f"><span>${label}</span><input ${at} value="${esc(v)}" autocomplete="off"${arg ? ` placeholder="${esc(arg)}"` : ''}></label>`;
}
const epOpts = () => allEps().map(e => [e.id, film() ? 'Película' : code(e)]);
const F = {
  char: { t: 'Personaje', f: [['name', 'Nombre completo'], ['cue', 'Nombre en el guion', 'text', 'ELENA'], ['role', 'Función', 'sel', ['Protagonista', 'Antagonista', 'Principal', 'Secundario', 'Episódico', 'Mencionado']], ['age', 'Edad'], ['job', 'Ocupación'], ['actor', 'Reparto (actor o referencia)'], ['photo', 'Imagen', 'photo'], ['line', 'En una línea', 'area'], ['want', 'Qué quiere (deseo)', 'area'], ['need', 'Qué necesita', 'area'], ['wound', 'Herida o fantasma', 'area'], ['flaw', 'Defecto', 'area'], ['arc', 'Arco en la temporada', 'area'], ['look', 'Aspecto físico', 'area'], ['voice', 'Voz y forma de hablar', 'area'], ['back', 'Historia previa', 'area', 4], ['secret', 'Secreto', 'area'], ['parents', 'Madre y padre', 'multi', o => charOpts(o.id)], ['partners', 'Pareja (actual o anterior)', 'multi', o => charOpts(o.id)], ['rel', 'Otros vínculos', 'rels']] },
  look: { t: 'Vestuario', f: [['name', 'Nombre del look'], ['char', 'Personaje', 'sel', () => [['', 'Sin asignar'], ...charOpts()]], ['photo', 'Imagen', 'photo'], ['cols', 'Paleta', 'cols'], ['desc', 'Prendas y accesorios', 'area', 3], ['why', 'Qué dice del personaje', 'area'], ['eps', 'Capítulos', 'multi', epOpts], ['scenes', 'Escenas'], ['cost', 'Origen (compra, renta, confección)'], ['cont', 'Continuidad', 'area']] },
  loc: { t: 'Locación', f: [['name', 'Nombre en el guion', 'text', 'CASA DE ELENA, COCINA'], ['ie', 'Tipo', 'sel', ['INT.', 'EXT.', 'INT./EXT.']], ['photo', 'Imagen', 'photo'], ['real', 'Lugar real o foro'], ['addr', 'Dirección'], ['contact', 'Contacto'], ['permit', 'Permiso', 'sel', ['Sin gestionar', 'En trámite', 'Aprobado', 'No requiere']], ['desc', 'Descripción', 'area', 3], ['mood', 'Qué cuenta el espacio', 'area'], ['light', 'Luz', 'area'], ['sound', 'Sonido', 'area'], ['needs', 'Necesidades de producción (energía, accesos, estacionamiento)', 'area']] },
  beat: { t: 'Escena de la escaleta', f: [['title', 'Título'], ['act', 'Bloque', 'sel', o => actsOf(o.ep).map((a, i) => [i, a.name])], ['ie', 'Int. / Ext.', 'sel', ['INT.', 'EXT.', 'INT./EXT.']], ['loc', 'Locación'], ['time', 'Momento'], ['plot', 'Trama', 'sel', o => [['', 'Sin trama'], ...list('plot', p => p.season === (it(o.ep) || {}).season).map(p => [p.id, p.name])]], ['desc', 'Qué pasa', 'area', 4], ['turn', 'Qué cambia (valor de entrada y salida)', 'area'], ['chars', 'Personajes', 'multi', () => charOpts()]] },
  ep: { t: 'Capítulo', f: [['title', 'Título'], ['n', 'Número', 'num'], ['status', 'Estado', 'sel', STATUS], ['writer', 'Guionista'], ['logline', 'Logline', 'area'], ['syn', 'Sinopsis', 'area', 5], ['cold', 'Gancho inicial', 'area'], ['cliff', 'Cliffhanger', 'area']] },
  mb: { t: 'Elemento del moodboard', f: [['txt', 'Texto', 'area', 3]] }
};
function openItem(id) {
  const o = it(id); if (!o) return; const S = F[o.k], was = o.k === 'char' ? cueOf(o) : '';
  const fs = o.k === 'ep' && film() ? S.f.filter(f => !['n', 'cliff'].includes(f[0])) : o.k === 'mb' ? [...S.f, ...(o.type === 'note' ? [['bg', 'Color', 'sel', COL.map(c => [c, CN[c]])]] : o.type === 'col' ? [['col', 'Color', 'color']] : [])] : S.f;
  const y = dlg.open && dlg.dataset.id === id ? dlg.scrollTop : 0;
  open(S.t, `<div class="form">${fs.map(f => f[2] === 'color' ? `<label class="f"><span>Color</span><input type="color" data-i="${id}" data-f="col" value="${esc(o.col)}"></label>` : field(o, f)).join('')}</div>`, `<button class="btn bad" data-a="delitem" data-v="${id}">Eliminar</button><button class="btn go" data-a="close">Listo</button>`, () => {
    render(); const c = it(id); if (c && c.k === 'char' && was && cueOf(c) && cueOf(c) !== was && allEps().some(e => e.stat && e.stat.chars && e.stat.chars[was])) toast(`${was} ya habla en el guion.`, `Cambiar a ${cueOf(c)}`, () => renameCue(was, cueOf(c)));
  });
  dlg.dataset.id = id; dlg.scrollTop = y;
}

/* ================= guiones ================= */
const scr = new Map(), watchers = new Map(), eds = {}; let statT = {};
const sp = id => base() + '/scripts/' + id;
function need(id) { // observa un guion y lo mantiene en memoria
  if (scr.has(id)) return scr.get(id);
  if (!watchers.has(id)) {
    watchers.set(id, null);
    const stop = Store.watchDoc(sp(id), (o, sure) => {
      if (!o && !sure) return; if (!watchers.has(id)) return;
      const j = JSON.stringify(o ? o.b : []), cur = scr.get(id);
      if (cur && JSON.stringify(Core.pack(cur)) === j) return;
      if (cur && !o) return;
      const bl = Core.unpack(o && o.b); scr.set(id, bl);
      const ed = Object.values(eds).find(e => e.id === id);
      if (ed) { const f = document.activeElement === ed.ed, l = ed.last; ed.load(bl, true); if (f && l) { ed.last = { a: { i: Math.min(l.a.i, ed.blocks.length - 1), o: l.a.o }, b: { i: Math.min(l.b.i, ed.blocks.length - 1), o: l.b.o } }; ed.focus(); } side(); ideas(); } else render();
    }, () => { main.innerHTML = '<p class="load">No se pudo abrir el guion. Recarga la página.</p>'; });
    if (watchers.has(id)) watchers.set(id, stop);
  }
  return null;
}
function drop(keep) { watchers.forEach((s, id) => { if (!keep.includes(id)) { s && s(); watchers.delete(id); if (!Store.busy(sp(id))) scr.delete(id); } }); }
async function read(id) { return scr.get(id) || Core.unpack((await Store.get(sp(id)) || {}).b); }
function write(id, bl) { const u = Date.now(); scr.set(id, bl); Store.put(sp(id), () => ({ b: Core.pack(bl), u })); }
function restat(id, bl) { const e = it(id); if (!e || e.k !== 'ep') return; const s = Core.stats(bl, Core.layout(bl, fmt(e))); if (JSON.stringify(s) !== JSON.stringify(e.stat)) store({ ...e, stat: s }); }
async function renameCue(a, b) {
  let n = 0;
  for (const id of [...allEps().map(e => e.id), 'sub']) {
    const bl = await read(id); let ch = 0;
    const nb = bl.map(x => x.t === 'character' && Core.cueBase(x.x) === a ? (ch++, { ...x, x: b + up(x.x).trim().slice(a.length) }) : x);
    if (ch) { n += ch; write(id, nb); restat(id, nb); const ed = Object.values(eds).find(e => e.id === id); if (ed) ed.load(nb, true); }
  }
  toast(`${n} intervenciones cambiadas a ${b}`);
}
function suggest(b, i, ed) {
  const x = up(b.x), out = [], bl = ed.blocks, uniq = a => [...new Set(a.filter(Boolean))];
  if (b.t === 'scene') {
    const m = x.match(/^(INT\.\/EXT\.|INT\.|EXT\.)\s(.*)$/);
    if (!m) return ['INT. ', 'EXT. ', 'INT./EXT. '].filter(s => s.startsWith(x)).map(s => ({ x: s, more: 1 }));
    const d = m[2].lastIndexOf(' - ');
    if (d >= 0) { const q = m[2].slice(d + 3), h = m[1] + ' ' + m[2].slice(0, d) + ' - ', r = TIMES.filter(t => t.startsWith(q)); return r.includes(q) ? [] : r.map(t => ({ x: h + t, l: t })); }
    const locs = uniq([...list('loc').map(l => up(l.name || '')), ...bl.filter((q, j) => q.t === 'scene' && j !== i).map(q => Core.splitHead(q.x).loc), ...allEps().flatMap(e => Object.keys(e.stat && e.stat.locs || {}))]);
    return locs.filter(l => l.includes(m[2].trim())).sort((p, q) => q.startsWith(m[2]) - p.startsWith(m[2])).map(l => ({ x: `${m[1]} ${l} - `, l, more: 1 }));
  }
  if (b.t === 'character') {
    if (x.includes('(')) { const q = x.slice(x.indexOf('(')); return ['(V.O.)', '(O.S.)', '(FUERA DE CAMPO)', '(AL TELÉFONO)'].filter(e => e.startsWith(q) && e !== q).map(e => ({ x: x.slice(0, x.indexOf('(')) + e, l: e })); }
    const rec = []; for (let j = i - 1; j >= 0 && bl[j].t !== 'scene'; j--) if (bl[j].t === 'character') rec.push(Core.cueBase(bl[j].x));
    const r = uniq(rec), ord = r.length > 1 ? [r[1], r[0], ...r.slice(2)] : r;
    const all = uniq([...ord, ...list('char').map(cueOf), ...bl.filter((q, j) => q.t === 'character' && j !== i).map(q => Core.cueBase(q.x))]);
    return all.includes(x) ? [] : all.filter(n => n.startsWith(x)).map(n => ({ x: n }));
  }
  const L = b.t === 'transition' ? TRANS : b.t === 'act' ? ACTS : []; return L.includes(x) ? [] : L.filter(t => t.startsWith(x)).map(t => ({ x: t }));
}
const E = () => eds.focus && eds[eds.focus] || eds.main;
function mkEd(key, host, id) {
  const e = () => id === 'sub' ? curEp() : it(id);
  const ed = eds[key] = new Editor(host, { label: key === 'sub' ? 'Subguion' : 'Guion', fmt: () => { const f = fmt(e()); return id === 'sub' ? { ...f, header: '', num: false } : f; }, suggest,
    onchange(d) { write(id, d.blocks.slice()); clearTimeout(statT[id]); statT[id] = setTimeout(() => { if (id !== 'sub' && items.has(id)) restat(id, d.blocks); }, 1500); clearTimeout(ed.nt); ed.nt = setTimeout(() => key === 'sub' ? ideas() : side(), 250); stat(); },
    onsel() { if (eds.focus !== key && document.activeElement === ed.ed) eds.focus = key; stat(); if (key === 'main') { clearTimeout(ed.st); ed.st = setTimeout(() => { const s = curScene(ed); if ((s && s.b.id) !== ed.csid) side(); }, 120); } } });
  ed.id = id; ed.load(scr.get(id)); host.classList.toggle('bold', fmt(e()).bold); if (key === 'main') ed.zoom(ui.zoom || 0); return ed;
}
const curScene = ed => { const s = ed.scenes(); if (!ed.last) return s[0]; return s.filter(x => x.i <= ed.last.b.i).pop() || s[0]; };
function stat() {
  const ed = E(), el = $('#stat'); if (!ed || !el) return; const b = ed.last && ed.blocks[ed.last.b.i], pg = ed.last && ed.lay.pos[ed.last.b.i] ? ed.lay.pos[ed.last.b.i][0] + 1 : 1;
  const tx = [`Página <b>${pg}</b> de <b>${ed.lay.pages}</b>`, `Unos <b>${ed.lay.pages}</b> min`, `Escenas: <b>${ed.scenes().length}</b>`, 'Tab cambia de elemento, Enter avanza, Alt+1 a Alt+8 elige'].map(s => `<span>${s}</span>`).join(''); if (el._t !== tx) { el._t = tx; el.innerHTML = tx; }
  const s = $('#tsel'); if (s && b && s.value !== b.t && document.activeElement !== s) s.value = b.t;
}
function side() {
  const ed = eds.main, el = $('#side'); if (!ed || !el || el.hidden) return; if (el.contains(document.activeElement) && document.activeElement.matches('textarea')) return;
  const cur = curScene(ed); ed.csid = cur && cur.b.id; const y = el.scrollTop, sc = ed.scenes(); let h = '';
  ed.blocks.forEach((b, i) => {
    if (b.t === 'act' && !/^\s*FIN/i.test(b.x) && b.x) h += `<div class="actl">${esc(up(b.x))}</div>`;
    if (b.t !== 'scene') return; const s = sc.find(q => q.i === i), on = s.b.id === ed.csid, m = b.m || {}, sh = Core.splitHead(b.x);
    h += `<button class="sc ${m.col ? 'c-' + m.col : ''}" draggable="true" data-a="goscene" data-v="${b.id}"${on ? ' aria-current="true"' : ''}><b>${s.n}. ${esc(sh.loc || 'Escena sin título')}</b><small>${esc([sh.ie, sh.time].filter(Boolean).join(' '))}${sh.ie || sh.time ? ', ' : ''}p. ${s.page}, ${Core.eighths(s.eighths)}</small>${!on && m.syn ? `<small>${esc(m.syn)}</small>` : ''}</button>`;
    if (on) h += `<div class="scx"><div class="dots" role="group" aria-label="Color de la escena"><button data-a="scol" data-v="" aria-pressed="${!m.col}" aria-label="Sin color"></button>${COL.map(c => `<button class="c-${c}" data-a="scol" data-v="${c}" aria-pressed="${m.col === c}" aria-label="${CN[c]}"></button>`).join('')}</div><textarea id="syn" rows="2" placeholder="Sinopsis y notas de la escena (no se imprimen)" aria-label="Sinopsis de la escena">${esc(m.syn)}</textarea><div class="row"><button class="btn sm" data-a="smove" data-v="-1">Subir</button><button class="btn sm" data-a="smove" data-v="1">Bajar</button><button class="btn sm" data-a="tosub">Al subguion</button></div></div>`;
  });
  el.innerHTML = h || '<p class="mut" style="padding:10px">Las escenas aparecerán aquí cuando escribas un encabezado.</p>'; el.scrollTop = y;
}
function ideas() {
  const ed = eds.sub, el = $('#ideas'); if (!ed || !el || el.contains(document.activeElement) && document.activeElement.tagName === 'SELECT') return;
  const sc = ed.scenes().filter(s => s.b.x.trim());
  el.innerHTML = `<div class="row"><h3 style="flex:1">Subguion: ideas para después</h3><button class="btn sm" data-a="newidea">Nueva idea</button><button class="btn sm" data-a="tsub">Ocultar</button></div>` + (sc.map(s => `<div class="idea"><button data-a="goidea" data-v="${s.b.id}" title="${esc(up(s.b.x))}">${esc(Core.splitHead(s.b.x).loc || up(s.b.x))}</button><select data-a2="ideato" data-v="${s.b.id}" aria-label="Destino de la idea">${opt([['', 'Sin destino'], ...epOpts()], s.b.m && s.b.m.to)}</select><button class="btn sm" data-a="useidea" data-v="${s.b.id}" title="La mueve después de la escena donde está el cursor">Pasar</button></div>`).join('') || '<p class="mut">Escribe aquí escenas sueltas. Cuando les llegue el momento, pásalas al capítulo abierto.</p>');
}

/* ================= vistas ================= */
const NAV = [['proyecto', 'Proyecto'], 0, 'Preproducción', ['biblia', 'Biblia'], ['personajes', 'Personajes'], ['arbol', 'Árbol genealógico'], ['vestuario', 'Vestuario'], ['moodboard', 'Moodboard'], ['locaciones', 'Locaciones'], ['temporada', 'Estructura de temporada'], ['capitulo', 'Estructura de capítulo'], ['escaleta', 'Escaleta'], 0, 'Producción', ['guion', 'Guion'], ['subguion', 'Subguion'], ['portada', 'Portada'], ['desglose', 'Desglose']];
const V = {};
const epc = (e, i) => `<article class="epc c-${COL[(i + 1) % 6]}"><span class="no">${film() ? '' : e.n}</span><strong>${esc(e.title || 'Sin título')}</strong><p>${esc(e.logline || 'Sin logline todavía.')}</p><small>${e.stat && e.stat.pages ? `${e.stat.pages} pág., ${e.stat.scenes} escenas` : 'Sin páginas'}${e.status ? '. ' + esc(e.status) : ''}</small><div class="row"><button class="btn sm" data-a="write" data-v="${e.id}">Escribir</button><button class="btn sm alt" data-a="item" data-v="${e.id}">Ficha</button></div></article>`;
V.proyecto = () => {
  const b = it('bible') || {};
  return `<div class="v">${hd(esc(P().title || 'Sin título'), esc(b.logline || 'Añade el logline en la biblia para verlo aquí.'), film() ? '' : '<button class="btn" data-a="newseason">Nueva temporada</button>')}` + seasons().map(s => `<section>${film() ? '' : `<div class="row"><h2>Temporada ${s.n}${s.title ? ': ' + esc(s.title) : ''}</h2><button class="btn sm" data-a="goseason" data-v="${s.id}">Estructura</button>${eps(s.id).length ? '' : `<button class="btn sm bad" data-a="delitem" data-v="${s.id}">Eliminar temporada</button>`}</div>`}<div class="eps">${eps(s.id).map(epc).join('')}${film() ? '' : `<button class="newep" data-a="newep" data-v="${s.id}">Nuevo capítulo</button>`}</div></section>`).join('') + '</div>';
};
V.biblia = () => { const b = it('bible') || { id: 'bible' }; return `<div class="v">${hd('Biblia', 'La idea completa en un solo lugar: qué es, a qué sabe y qué reglas no se rompen.')}<div class="form">${[['logline', 'Logline', 'area'], ['format', 'Formato y duración'], ['genre', 'Género'], ['premise', 'Premisa', 'area', 3], ['syn', 'Sinopsis general', 'area', 7], ['theme', 'Tema', 'area'], ['tone', 'Tono', 'area'], ['world', 'Mundo y época', 'area', 3], ['rules', 'Reglas de la historia', 'area', 3], ['refs', 'Referentes (series, películas, libros)', 'area'], ['aud', 'Público'], ['plat', 'Ventana o plataforma'], ['future', 'Hacia dónde va después', 'area', 3]].map(f => field(b, f)).join('')}</div></div>`; };
const card = (o, sub, extra) => `<button class="card" data-a="item" data-v="${o.id}">${extra || ''}<span class="ph">${img(o.photo, o.name) || esc((o.name || '?')[0])}</span><span class="tx"><strong>${esc(o.name || 'Sin nombre')}</strong>${sub}</span></button>`;
const empty = (h, p, a, l) => `<div class="empty"><h2>${h}</h2><p>${p}</p><button class="btn go" data-a="${a[0]}" data-v="${a[1] || ''}">${l}</button></div>`;
V.personajes = () => {
  const R = ['Protagonista', 'Antagonista', 'Principal', 'Secundario', 'Episódico', 'Mencionado'], c = list('char').sort((a, b) => R.indexOf(a.role) - R.indexOf(b.role)), tot = {}; allEps().forEach(e => Object.entries(e.stat && e.stat.chars || {}).forEach(([n, s]) => { const t = tot[n] = tot[n] || { d: 0, s: 0 }; t.d += s.d; t.s += s.s.length; }));
  const known = c.map(cueOf), miss = Object.keys(tot).filter(n => !known.includes(n));
  return `<div class="v">${hd('Personajes', 'Cada ficha alimenta el autocompletado del guion, el vestuario y el árbol.', '<button class="btn go" data-a="new" data-v="char">Nuevo personaje</button>')}${miss.length ? `<div class="row" style="margin-bottom:20px"><span>Hablan en el guion y no tienen ficha:</span>${miss.map(n => `<button class="chip" data-a="newcue" data-v="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : ''}${c.length ? `<div class="grid">${c.map(x => { const t = tot[cueOf(x)]; return card(x, `<small>${esc([x.role, x.age].filter(Boolean).join(', '))}</small><span>${esc(x.line)}</span>${t ? `<small>${t.d} intervenciones, ${t.s} esc.</small>` : ''}`); }).join('')}</div>` : empty('Aún no hay personajes', 'Empieza por quien más quiere algo.', ['new', 'char'], 'Crear el primero')}</div>`;
};
V.vestuario = () => {
  const cs = list('char').map(c => c.id), l = list('look').sort((a, b) => cs.indexOf(a.char) - cs.indexOf(b.char));
  return `<div class="v">${hd('Vestuario', 'Un look por momento de cada personaje, con paleta, capítulos y continuidad.', '<button class="btn go" data-a="new" data-v="look">Nuevo look</button>')}${l.length ? `<div class="grid">${l.map(x => card(x, `<small>${esc([cname(x.char) || 'Sin asignar', (x.eps || []).map(e => code(it(e))).filter(Boolean).join(', ')].filter(Boolean).join('. '))}</small><span>${esc(x.desc)}</span>${x.cont ? `<small>Continuidad: ${esc(x.cont)}</small>` : ''}`, x.cols && x.cols.length ? `<span class="sw">${x.cols.map(c => `<i style="background:${/^#[\da-f]{6}$/i.test(c) ? c : '#ccc'}"></i>`).join('')}</span>` : '')).join('')}</div>` : empty('Aún no hay looks', 'Crea uno por cada cambio visible del personaje a lo largo de la historia.', ['new', 'look'], 'Crear el primero')}</div>`;
};
V.locaciones = () => {
  const l = list('loc'), use = {}; allEps().forEach(e => Object.entries(e.stat && e.stat.locs || {}).forEach(([n, c]) => use[n] = (use[n] || 0) + c)); const miss = Object.keys(use).filter(n => !l.some(x => up(x.name || '') === n));
  return `<div class="v">${hd('Locaciones', 'El nombre de la ficha es el que se sugiere al escribir un encabezado de escena.', '<button class="btn go" data-a="new" data-v="loc">Nueva locación</button>')}${miss.length ? `<div class="row" style="margin-bottom:20px"><span>Aparecen en el guion y no tienen ficha:</span>${miss.map(n => `<button class="chip" data-a="newloc" data-v="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : ''}${l.length ? `<div class="grid">${l.map(x => card(x, `<small>${esc([x.ie, x.real].filter(Boolean).join(' '))}</small><span>${esc(x.desc)}</span><small>${use[up(x.name || '')] || 0} esc. escritas${x.permit && x.permit !== 'Sin gestionar' ? '. Permiso: ' + esc(x.permit.toLowerCase()) : ''}</small>`)).join('')}</div>` : empty('Aún no hay locaciones', 'Añade los lugares donde ocurre la historia.', ['new', 'loc'], 'Crear la primera')}</div>`;
};
let board = null;
V.moodboard = () => {
  const bs = list('board'); if (!bs.some(b => b.id === board)) board = bs[0] && bs[0].id; const m = list('mb', x => x.board === board);
  return `<div class="v" style="max-width:none">${hd('Moodboard', 'Arrastra para acomodar y tira de la esquina para cambiar el tamaño.', bs.length ? '<button class="btn go" data-a="mbimg">Imagen</button><button class="btn" data-a="mbadd" data-v="col">Color</button><button class="btn" data-a="mbadd" data-v="note">Nota</button>' : '')}${bs.length ? `<div class="row" style="margin-bottom:12px"><div class="chips">${bs.map(b => `<button class="chip" data-a="board" data-v="${b.id}" aria-pressed="${b.id === board}">${esc(b.name || 'Sin nombre')}</button>`).join('')}<button class="chip" data-a="newboard">Nuevo tablero</button></div><i class="sp"></i><input style="width:200px" data-i="${board}" data-f="name" value="${esc(it(board).name)}" aria-label="Nombre del tablero"><button class="btn bad" data-a="delboard">Eliminar tablero</button></div><div class="mood" id="mood"><div class="in">${m.map(x => `<div class="mi ${x.type === 'note' ? 'note c-' + (COL.includes(x.bg) ? x.bg : 'amarillo') : ''}" tabindex="0" data-m="${x.id}" style="left:${+x.x || 0}px;top:${+x.y || 0}px;width:${+x.w || 200}px">${x.type === 'img' ? img(x.src, x.txt) : x.type === 'col' ? `<div class="cl" style="background:${/^#[\da-f]{6}$/i.test(x.col) ? x.col : '#ccc'}"></div>` : ''}${x.txt || x.type === 'col' ? `<p>${esc(x.txt || x.col)}</p>` : ''}<button class="x" data-a="item" data-v="${x.id}">Editar</button><i></i></div>`).join('')}</div></div>` : empty('Aún no hay tableros', 'Un tablero puede ser de toda la serie, de un capítulo o de un personaje.', ['newboard'], 'Crear tablero')}</div>`;
};
/* árbol */
function tree() {
  const cs = list('char'), ids = new Set(); cs.forEach(c => { [...(c.parents || []), ...(c.partners || [])].forEach(i => { if (it(i)) { ids.add(i); ids.add(c.id); } }); });
  const N = [...ids].map(it), par = c => (c.parents || []).filter(i => ids.has(i)), pr = new Map(), key = (a, b) => a < b ? a + '|' + b : b + '|' + a;
  N.forEach(c => { (c.partners || []).filter(i => ids.has(i)).forEach(i => pr.set(key(c.id, i), [c.id, i].sort())); const p = par(c); if (p.length > 1) pr.set(key(p[0], p[1]), [p[0], p[1]].sort()); });
  const g = {}; N.forEach(c => g[c.id] = 0);
  for (let k = 0; k < Math.min(30, N.length + 2); k++) { N.forEach(c => par(c).forEach(p => g[c.id] = Math.max(g[c.id], g[p] + 1))); pr.forEach(([a, b]) => g[a] = g[b] = Math.max(g[a], g[b])); }
  const rows = {}; N.forEach(c => (rows[g[c.id]] = rows[g[c.id]] || []).push(c.id)); const X = {}, W = 204, gs = Object.keys(rows).map(Number).sort((a, b) => a - b);
  const kids = i => N.filter(c => par(c).includes(i)).map(c => c.id), avg = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;
  const mates = i => [...pr.values()].filter(p => p.includes(i)).map(p => p[0] === i ? p[1] : p[0]);
  const units = r => { const seen = new Set(), u = []; r.forEach(i => { if (seen.has(i)) return; const q = [i], un = []; seen.add(i); while (q.length) { const c = q.shift(); un.push(c); mates(c).forEach(m => { if (r.includes(m) && !seen.has(m)) { seen.add(m); q.push(m); } }); } if (un.length === 3) un.unshift(un.splice(1, 1)[0]); u.push(un); }); return u; };
  const place = (r, want) => { const u = units(r).map((un, k) => ({ un, w: want(un), k })); u.forEach(o => { if (o.w === null) o.w = o.un.every(i => X[i] !== undefined) ? avg(o.un.map(i => X[i])) : 1e6 + o.k; }); u.sort((a, b) => a.w - b.w || a.k - b.k); let c = -1e9; u.forEach(o => { const L = o.w < 1e6 ? Math.max(c, o.w - (o.un.length - 1) * W / 2) : Math.max(c, c < -1e8 ? 0 : c); o.un.forEach((i, j) => X[i] = L + j * W); c = L + o.un.length * W; }); };
  const down = un => avg(un.flatMap(i => par(it(i)).map(p => X[p]).filter(v => v !== undefined))), upw = un => avg(un.flatMap(kids).map(i => X[i]));
  gs.forEach(k => place(rows[k], down)); [...gs].reverse().forEach(k => place(rows[k], upw)); gs.forEach(k => place(rows[k], down));
  const mn = N.length ? Math.min(...Object.values(X)) : 0; const at = {}; N.forEach(c => at[c.id] = [c.tx ?? X[c.id] - mn + 30, c.ty ?? g[c.id] * 170 + 30]);
  return { N, at, pr: [...pr.values()], par };
}
function treeSvg(T) {
  const { N, at, pr, par } = T; let s = ''; const cx = i => at[i][0] + 84, cy = i => at[i][1] + 46, L = (d, x) => `<path d="${d}" fill="none" stroke="var(--red)" stroke-width="2" ${x || ''}/>`;
  pr.forEach(([a, b]) => s += L(`M${cx(a)} ${cy(a)}L${cx(b)} ${cy(b)}`));
  N.forEach(c => { const p = par(c); if (!p.length) return; const two = p.length > 1, x = two ? (cx(p[0]) + cx(p[1])) / 2 : cx(p[0]), y = two ? (cy(p[0]) + cy(p[1])) / 2 : cy(p[0]) + 46, ty = at[c.id][1], my = ty - 38; s += L(`M${x} ${y}V${my}H${cx(c.id)}V${ty}`); });
  N.forEach(c => (c.rel || []).forEach(r => { if (!at[r.to]) return; const x = (cx(c.id) + cx(r.to)) / 2, y = (cy(c.id) + cy(r.to)) / 2; s += L(`M${cx(c.id)} ${cy(c.id)}L${cx(r.to)} ${cy(r.to)}`, 'stroke-dasharray="3 6"') + `<text x="${x}" y="${y - 6}" text-anchor="middle" font-size="13" fill="var(--ink)">${esc(r.l)}</text>`; }));
  return s;
}
V.arbol = () => {
  const T = tree(), rest = list('char', c => !T.at[c.id]), w = Math.max(600, ...Object.values(T.at).map(p => p[0] + 200)), h = Math.max(380, ...Object.values(T.at).map(p => p[1] + 130));
  return `<div class="v" style="max-width:none">${hd('Árbol genealógico', 'Se dibuja con la madre, el padre y la pareja de cada ficha. Toca a alguien para editar sus vínculos o arrastra para acomodar.', `<button class="btn go" data-a="new" data-v="char">Nuevo familiar</button>${T.N.some(c => c.tx != null) ? '<button class="btn" data-a="autotree">Ordenar</button>' : ''}`)}${T.N.length ? `<div class="tree"><div class="in" style="width:${w}px;height:${h}px"><svg width="${w}" height="${h}">${treeSvg(T)}</svg>${T.N.map(c => `<button class="tn ${c.role === 'Protagonista' ? 'main' : c.role === 'Mencionado' ? 'gone' : ''}" data-t="${c.id}" style="left:${T.at[c.id][0]}px;top:${T.at[c.id][1]}px">${img(c.photo, '')}<span><strong>${esc(c.name || 'Sin nombre')}</strong>${esc(c.age)}</span></button>`).join('')}</div></div>` : empty('Aún no hay vínculos', 'Abre la ficha de un personaje y elige a su madre, su padre o su pareja.', ['new', 'char'], 'Crear personaje')}${rest.length ? `<div class="row" style="margin-top:18px"><span>Sin familia en el árbol:</span>${rest.map(c => `<button class="chip" data-a="item" data-v="${c.id}">${esc(c.name || 'Sin nombre')}</button>`).join('')}</div>` : ''}</div>`;
};
let seasonId = null;
V.temporada = () => {
  const ss = seasons(); if (!ss.some(s => s.id === seasonId)) seasonId = (curEp() && curEp().season) || ss[0].id; const s = it(seasonId), es = eps(s.id), pl = list('plot', p => p.season === s.id);
  return `<div class="v" style="max-width:none">${hd(film() ? 'Estructura general' : 'Estructura de temporada', film() ? 'El arco completo y el mapa de tramas.' : 'El arco completo y qué hace cada trama en cada capítulo.', film() ? '' : `<select data-a2="season" aria-label="Temporada">${opt(ss.map(x => [x.id, 'Temporada ' + x.n]), s.id)}</select>`)}<div class="form" style="max-width:1100px">${[['title', 'Título'], ['theme', 'Tema'], ['question', 'Pregunta dramática', 'area'], ['start', 'Punto de partida', 'area'], ['mid', 'Punto medio', 'area'], ['end', 'Final', 'area'], ['hook', 'Gancho para lo que sigue', 'area']].map(f => field(s, f)).join('')}</div>
  <div class="row" style="margin:36px 0 12px"><h2>Mapa de tramas</h2><button class="btn sm" data-a="newplot">Nueva trama</button></div>${pl.length ? `<div class="scroll"><table class="map"><thead><tr><th>Trama</th>${es.map(e => `<th>${film() ? 'Desarrollo' : esc(code(e) + ' ' + (e.title || ''))}</th>`).join('')}</tr></thead><tbody>${pl.map(p => `<tr class="c-${COL.includes(p.col) ? p.col : 'azul'}"><td><input data-i="${p.id}" data-f="name" value="${esc(p.name)}" aria-label="Nombre de la trama"><div class="row" style="margin-top:6px"><select data-i="${p.id}" data-f="col" data-r="1" style="flex:1" aria-label="Color">${opt(COL.map(c => [c, CN[c]]), p.col)}</select><button class="btn sm bad" data-a="delitem" data-v="${p.id}">Quitar</button></div></td>${es.map(e => `<td><textarea data-i="${p.id}" data-f="cells.${e.id}" aria-label="${esc(p.name + ' en ' + code(e))}">${esc((p.cells || {})[e.id])}</textarea></td>`).join('')}</tr>`).join('')}</tbody></table></div>` : empty('Aún no hay tramas', 'Suele haber una trama principal (A), una secundaria (B) y una de personaje (C).', ['newplot'], 'Crear trama A')}</div>`;
};
const TPL = {
  tv60: { l: 'Drama de 45 a 60 min (teaser y 5 actos)', a: [['Teaser', 4, ['Gancho']], ['Acto uno', 12, ['Mundo y problema', 'Detonante']], ['Acto dos', 11, ['Primer plan', 'Complicación']], ['Acto tres', 11, ['Punto medio', 'Giro']], ['Acto cuatro', 10, ['Todo empeora', 'Decisión']], ['Acto cinco', 8, ['Clímax', 'Consecuencia', 'Cliffhanger']]] },
  st: { l: 'Drama de plataforma (4 actos)', a: [['Acto uno', 13, ['Gancho', 'Detonante', 'Pregunta del capítulo']], ['Acto dos', 14, ['Intento', 'Trama B', 'Complicación']], ['Acto tres', 13, ['Punto medio', 'Pérdida', 'Crisis']], ['Acto cuatro', 10, ['Clímax', 'Nueva normalidad', 'Cliffhanger']]] },
  com: { l: 'Comedia de 22 a 30 min (2 actos y tag)', a: [['Cold open', 3, ['Chiste de apertura']], ['Acto uno', 12, ['Problema A', 'Problema B', 'Mala decisión']], ['Acto dos', 12, ['Escalada', 'Choque de tramas', 'Resolución']], ['Tag', 1, ['Remate']]] },
  film: { l: 'Largometraje en tres actos', a: [['Acto uno', 25, ['Imagen inicial', 'Mundo ordinario', 'Detonante', 'Primer punto de giro']], ['Acto dos A', 30, ['Pruebas', 'Trama B', 'Punto medio']], ['Acto dos B', 30, ['Se cierra el cerco', 'Todo está perdido', 'Segundo punto de giro']], ['Acto tres', 20, ['Clímax', 'Resolución', 'Imagen final']]] },
  save: { l: 'Largometraje en 15 momentos', a: [['Planteamiento', 25, ['Imagen inicial', 'Declaración del tema', 'Planteamiento', 'Catalizador', 'Debate']], ['Aventura', 30, ['Entrada al segundo acto', 'Historia B', 'Promesa de la premisa', 'Punto medio']], ['Caída', 30, ['Los malos se acercan', 'Todo está perdido', 'Noche oscura del alma']], ['Final', 25, ['Entrada al tercer acto', 'Final', 'Imagen final']]] }
};
const mkActs = k => TPL[k].a.map(([name, pages, b]) => ({ name, pages, beats: b.map(n => ({ n, x: '' })) }));
const actsOf = id => { const s = it('st-' + id); return s ? s.acts : mkActs(film() ? 'film' : 'tv60'); };
const struct = id => it('st-' + id) || add('struct', { ep: id, tpl: film() ? 'film' : 'tv60', acts: actsOf(id) }, 'st-' + id);
V.capitulo = () => {
  const e = curEp(); if (!e) return noEp(); const s = it('st-' + e.id) || { id: 'st-' + e.id, tpl: film() ? 'film' : 'tv60', acts: actsOf(e.id) }, tot = s.acts.reduce((a, x) => a + (+x.pages || 0), 0);
  return `<div class="v">${hd(film() ? 'Estructura de actos' : 'Estructura de capítulo', `${tot} páginas previstas${e.stat && e.stat.pages ? `, ${e.stat.pages} escritas` : ''}.`, epSel() + `<select data-a2="tpl" aria-label="Plantilla">${opt(Object.entries(TPL).map(([k, t]) => [k, t.l]), s.tpl)}</select>`)}<div class="acts">${s.acts.map((a, i) => `<div class="c-${COL[i % 6]}" style="flex:${Math.max(1, +a.pages || 1)}">${esc(a.name)}<small>${+a.pages || 0} pág.</small></div>`).join('')}</div>${s.acts.map((a, i) => `<section><div class="row" style="flex-wrap:nowrap"><input style="max-width:260px;font-weight:700" data-st="acts.${i}.name" value="${esc(a.name)}" aria-label="Nombre del bloque"><input type="number" min="0" style="width:84px" data-st="acts.${i}.pages" value="${+a.pages || 0}" aria-label="Páginas"><span class="mut">pág.</span><i class="sp"></i><button class="btn sm bad" data-a="delact" data-v="${i}">Quitar</button></div><div class="beats">${a.beats.map((b, j) => `<div class="bt"><input data-st="acts.${i}.beats.${j}.n" value="${esc(b.n)}" aria-label="Momento"><textarea rows="1" data-st="acts.${i}.beats.${j}.x" placeholder="Qué ocurre" aria-label="${esc(b.n || 'Qué ocurre')}">${esc(b.x)}</textarea><button class="btn sm" style="padding:0" data-a="delbt" data-v="${i}.${j}" aria-label="Quitar momento">×</button></div>`).join('')}<div><button class="btn sm" data-a="addbt" data-v="${i}">Añadir momento</button></div></div></section>`).join('')}<button class="btn" data-a="addact">Añadir bloque</button></div>`;
};
const noEp = () => `<div class="v">${empty('Aún no hay capítulos', 'Crea el primero para trabajar aquí.', ['newep', (seasons()[0] || {}).id], 'Nuevo capítulo')}</div>`;
V.escaleta = () => {
  const e = curEp(); if (!e) return noEp(); const A = actsOf(e.id), B = list('beat', b => b.ep === e.id);
  return `<div class="v" style="max-width:none">${hd('Escaleta', 'Una tarjeta por escena. Arrástralas entre bloques y, cuando esté lista, pásala al guion.', epSel() + '<button class="btn" data-a="frombeats">Traer del guion</button><button class="btn go" data-a="tobeats">Pasar al guion</button>')}<div class="cols">${A.map((a, i) => { const bs = B.filter(b => Math.min(+b.act || 0, A.length - 1) === i); return `<section class="col" data-act="${i}"><h3>${esc(a.name)}</h3>${bs.map(b => { const p = it(b.plot); return `<button class="beat ${p ? 'c-' + p.col : ''}" draggable="true" data-a="item" data-v="${b.id}"><strong>${esc(b.title || 'Sin título')}</strong><span>${esc(up([b.ie, b.loc].filter(Boolean).join(' ') + (b.time ? ' - ' + b.time : '')))}</span><span>${esc(b.desc)}</span>${(b.chars || []).length ? `<span>${esc(b.chars.map(cname).filter(Boolean).map(n => n.split(' ')[0]).join(', '))}</span>` : ''}${b.sid ? '<b>En el guion</b>' : ''}</button>`; }).join('')}<button class="btn sm" data-a="newbeat" data-v="${i}">Añadir escena</button></section>`; }).join('')}</div></div>`;
};
V.portada = () => {
  const e = curEp() || {}, p = P(), t = titleOf(e);
  return `<div class="v">${hd('Portada', 'Primera página del PDF y del archivo de Final Draft.', epSel())}<div class="two"><div class="form" style="grid-template-columns:minmax(0,1fr)">${[['title', 'Título'], ['credit', 'Crédito', 'text', 'Escrito por'], ['author', 'Autoría', 'area'], ['basis', 'Basado en'], ['draft', 'Versión y fecha', 'text', 'Primer borrador, 27/12/2026'], ['contact', 'Contacto', 'area', 3]].map(f => field(p, f)).join('')}</div><div class="tp" id="tp">${tpv(t)}</div></div></div>`;
};
const titleOf = e => { const p = P(); return { title: p.title, sub: [film() || !e.id ? '' : `Capítulo ${e.n}${e.title ? ': "' + e.title + '"' : ''}`, p.basis ? 'Basado en ' + p.basis : ''].filter(Boolean).join('. '), credit: p.credit || 'Escrito por', author: e.writer || p.author || '', draft: p.draft || '', contact: p.contact || '' }; };
const tpv = t => `<b>${esc(up(t.title || 'Sin título'))}</b>\n${t.sub ? `<div style="margin-top:1em">${esc(t.sub)}</div>` : ''}${t.author ? `<div style="margin-top:3em">${esc(t.credit)}\n\n${esc(t.author)}</div>` : ''}<div class="ft"><span>${esc(t.contact)}</span><span>${esc(t.draft)}</span></div>`;
let order = 'guion';
function brk(e, bl) {
  const lay = Core.layout(bl, fmt(e));
  return Core.scenes(bl, lay).map(s => { const ch = [...new Set(bl.slice(s.i, s.end).filter(b => b.t === 'character').map(b => Core.cueBase(b.x)))].filter(Boolean); return { ...s, ...Core.splitHead(s.b.x), ch, m: s.b.m || {}, num: fmt(e).numBase + s.n }; });
}
V.desglose = () => {
  const e = curEp(); if (!e) return noEp(); const bl = need(e.id); if (!bl) return '<p class="load">Abriendo el guion…</p>';
  let r = brk(e, bl); if (order === 'loc') r = r.sort((a, b) => a.loc.localeCompare(b.loc, 'es') || a.time.localeCompare(b.time, 'es') || a.n - b.n);
  const st = Core.stats(bl, Core.layout(bl, fmt(e))), cs = Object.entries(st.chars).sort((a, b) => b[1].w - a[1].w), mx = cs[0] ? cs[0][1].w || 1 : 1;
  return `<div class="v">${hd('Desglose', 'Se calcula del guion. Lo que anotes en utilería se queda con la escena.', epSel() + `<select data-a2="order" aria-label="Orden">${opt([['guion', 'Orden del guion'], ['loc', 'Agrupar por locación']], order)}</select><button class="btn" data-a="csv">Descargar CSV</button>`)}<div class="kp"><span><b>${st.pages}</b>páginas</span><span><b>${st.scenes}</b>escenas</span><span><b>${Object.keys(st.locs).length}</b>locaciones</span><span><b>${cs.length}</b>personajes con diálogo</span></div>${r.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Esc.</th><th>Int./Ext.</th><th>Locación</th><th>Momento</th><th>Páginas</th><th>Personajes</th><th>Utilería, vestuario y efectos</th></tr></thead><tbody>${r.map(s => `<tr><td data-l="Escena">${s.num}</td><td>${esc(s.ie)}</td><td><b>${esc(s.loc)}</b>${s.m.syn ? `<div class="mut">${esc(s.m.syn)}</div>` : ''}</td><td>${esc(s.time)}</td><td data-l="Páginas" style="white-space:nowrap">${Core.eighths(s.eighths)}</td><td>${esc(s.ch.join(', '))}</td><td><textarea rows="1" style="min-height:44px;min-width:180px" data-prop="${s.b.id}" aria-label="Notas de la escena ${s.num}">${esc(s.m.prop)}</textarea></td></tr>`).join('')}</tbody></table></div><h2 style="margin-top:40px">Palabras de diálogo por personaje</h2><div class="bars">${cs.map(([n, c]) => `<div><span>${esc(n)}</span><i style="width:${Math.max(1, c.w / mx * 100)}%"></i><span>${c.w} en ${c.s.length} esc.</span></div>`).join('')}</div>` : '<p>Este capítulo todavía no tiene escenas.</p>'}</div>`;
};

/* guion */
function script(sub) {
  const e = curEp(); if (!e) { main.innerHTML = noEp(); return; } if (sub) { ui.sub = true; if (innerWidth < 1500) ui.nav = false; }
  const bl = need(e.id), sb = need('sub'); drop([e.id, 'sub']);
  if (!bl || !sb) { main.innerHTML = '<p class="load">Abriendo el guion…</p>'; return; }
  const B = (a, l, p, x) => `<button class="btn sm" data-a="${a}"${p !== undefined ? ` aria-pressed="${!!p}"` : ''}${x || ''}>${l}</button>`;
  main.innerHTML = `<div class="wr"><div class="bar">${epSel()}${B('tnav', 'Escenas', ui.nav)}<select id="tsel" data-a2="type" aria-label="Tipo de elemento">${Editor.ORDER.map((t, i) => `<option value="${t}">${TYPES[t].l} (Alt+${i + 1})</option>`).join('')}</select>${B('undo', 'Deshacer')}${B('redo', 'Rehacer')}${B('find', 'Buscar')}<select data-a2="zoom" id="zsel" aria-label="Zoom">${opt([['0', 'Ajustar'], ['0.75', '75%'], ['1', '100%'], ['1.25', '125%'], ['1.5', '150%']], String(ui.zoom || 0))}</select>${B('tsub', 'Subguion', ui.sub)}${B('drafts', 'Versiones')}${B('keys', 'Atajos')}</div><div class="pan"><div class="side" id="side"${ui.nav ? '' : ' hidden'}></div><div class="edh" id="edm"></div><aside class="sub" id="subp" aria-label="Subguion"${ui.sub ? '' : ' hidden'}><div class="subh" id="ideas"></div><div class="edh" id="eds"></div></aside></div><div class="st" id="stat"></div></div>`;
  mkEd('main', $('#edm'), e.id); if (ui.sub) mkEd('sub', $('#eds'), 'sub'); eds.focus = 'main';
  const l = ls.get('pos:' + e.id); if (l && l.a && l.a.i < eds.main.blocks.length) { eds.main.last = l; eds.main.reveal(l.a.i); }
  side(); ideas(); stat();
}
function kill() { ['main', 'sub'].forEach(k => { const d = eds[k]; if (!d) return; if (k === 'main' && d.last) ls.set('pos:' + d.id, d.last); clearTimeout(statT[d.id]); if (d.id !== 'sub' && items.has(d.id)) restat(d.id, d.blocks); d.destroy(); delete eds[k]; }); }

function welcome() {
  main.innerHTML = `<div class="wel"><div class="l"><h1>Sala de guion</h1><p>De la primera idea al guion con formato profesional: biblia, personajes, escaleta, capítulos y temporadas en un mismo proyecto.</p><div class="row"><button class="btn go" data-a="newproj" data-v="serie">Nueva serie</button><button class="btn go" data-a="newproj" data-v="pelicula">Nueva película</button></div><div class="row"><button class="btn" data-a="sample">Abrir un ejemplo</button><button class="btn" data-a="import">Importar .fdx, Fountain o respaldo</button></div></div><div class="r" aria-hidden="true"><div class="pile"><div class="c-azul"></div><div class="c-amarillo"></div><div><p class="hs">INT. CINE FARO, CABINA - NOCHE</p><p>Elena acerca la linterna al borde de la película, a los números diminutos junto a las perforaciones.</p><p class="cc">ELENA</p><p class="dd" style="margin-top:0">Esto se reveló el catorce.</p><p class="cc">TOMÁS</p><p class="dd" style="margin-top:0">¿Y?</p><p class="cc">ELENA</p><p class="dd" style="margin-top:0">El incendio fue el trece.</p></div></div></div></div>`;
}
function nav() { $('#nav').hidden = !pid; $('#body').style.display = pid ? '' : 'block'; $('#nav').innerHTML = NAV.map(n => !n ? '' : typeof n === 'string' ? `<b>${n}</b>` : `<a href="#${n[0]}"${n[0] === view ? ' aria-current="page"' : ''}>${film() && n[0] === 'temporada' ? 'Estructura general' : film() && n[0] === 'capitulo' ? 'Estructura de actos' : n[1]}</a>`).join(''); const c = $('#nav [aria-current]'); if (c && innerWidth <= 920) c.scrollIntoView({ inline: 'center', block: 'nearest' }); }
function render() {
  kill(); stale = false; top(); if (!pid) { nav(); return welcome(); } if (!ready) return;
  const y = main.scrollTop, mo = $('#mood'), mp = mo && [mo.scrollLeft, mo.scrollTop];
  if (view === 'guion' || view === 'subguion') script(view === 'subguion'); else { main.innerHTML = V[view](); if (view !== 'desglose') drop([]); main.scrollTop = y; if (mp && $('#mood')) [$('#mood').scrollLeft, $('#mood').scrollTop] = mp; }
}
function route() { const h = location.hash.slice(1); view = V[h] || h === 'guion' || h === 'subguion' ? h : 'proyecto'; nav(); main.scrollTop = 0; render(); if (view === 'subguion' && eds.sub && matchMedia('(hover:hover)').matches) eds.sub.focus(); }
const goto = v => { if (location.hash === '#' + v) route(); else location.hash = v; };
addEventListener('hashchange', () => { if (dlg.open) { onclose = null; dlg.close(); } route(); });

/* ================= proyectos ================= */
function openProject(id) {
  kill(); drop([]); scr.clear(); stopItems && stopItems(); pid = id; items = new Map(); ready = false; ls.set('last', id); epId = ls.get('ep:' + id); seasonId = board = null; top(); nav(); main.innerHTML = '<p class="load">Abriendo el proyecto…</p>';
  const t = setTimeout(() => { if (!ready) main.innerHTML = '<p class="load">No se pueden alcanzar tus datos todavía. Se sigue intentando.</p>'; }, 10000);
  const b = base();
  stopItems = Store.watch(b + '/items', (rows, sure) => {
    if (pid !== id || !ready && !sure) return; const n = new Map(); let diff = !ready;
    rows.forEach(([i, o]) => { if (Store.busy(b + '/items/' + i)) return; const c = items.get(i), v = { ...o, id: i }; if (c && JSON.stringify(strip(c)) === JSON.stringify(o)) n.set(i, c); else { n.set(i, v); if (o.k !== 'ep' || !c || JSON.stringify({ ...c, stat: 0 }) !== JSON.stringify({ ...v, stat: 0 })) diff = true; } });
    items.forEach((o, i) => { if (Store.busy(b + '/items/' + i)) n.set(i, o); else if (!n.has(i)) diff = true; });
    items = n; if (!ready) { ready = true; clearTimeout(t); fixup(); nav(); return route(); }
    if (diff && view !== 'guion' && view !== 'subguion') { const a = document.activeElement; if (dlg.open || main.contains(a) && a.matches('input,textarea,select')) stale = true; else render(); }
  }, () => { clearTimeout(t); main.innerHTML = '<p class="load">Se perdió la conexión con tus datos. Recarga la página.</p>'; });
  Store.state();
}
function fixup() { if (!seasons().length) add('season', { n: 1, title: '' }); if (!allEps().length && film()) add('ep', { season: seasons()[0].id, n: 1, title: P().title }); if (!it('bible')) items.set('bible', { id: 'bible', k: 'bible' }); }
main.addEventListener('focusout', () => setTimeout(() => { if (stale && !main.contains(document.activeElement) && !dlg.open) render(); }, 200));
function create(p, its, scs) {
  const id = uid(), b = 'projects/' + id; const o = { ...p, ts: Date.now() }; projects.set(id, { ...o, id }); Store.put(b, o);
  Object.entries(its || {}).forEach(([i, v]) => Store.put(b + '/items/' + i, v)); Object.entries(scs || {}).forEach(([i, v]) => Store.put(b + '/scripts/' + i, v));
  main.innerHTML = '<p class="load">Creando el proyecto…</p>'; return Store.flushAll().then(() => openProject(id));
}
const epDef = (type, title) => { const s = uid(), e = uid(); return [{ [s]: { k: 'season', n: 1, title: '' }, [e]: { k: 'ep', season: s, n: 1, title: type === 'pelicula' ? title : '', status: 'Idea' } }, e]; };

/* ================= exportar e importar ================= */
const fname = s => (s || 'guion').normalize('NFC').replace(/[\\/:*?"<>|]+/g, '').trim().slice(0, 80) || 'guion';
async function doExport() {
  const how = $('#xf').value, sc = $('#xs') ? $('#xs').value : 'ep', tp = $('#xt').checked, e = curEp(); if (!e && how !== 'json') return toast('No hay capítulos que exportar.'); const T = P().title;
  const L = sc === 'ep' ? [e] : sc === 'sub' ? [] : eps(e.season), nm = fname(T + (film() ? '' : sc === 'ep' ? ' ' + code(e) : sc === 'sub' ? ' subguion' : ' temporada ' + it(e.season).n));
  const docs = []; for (const x of L) docs.push([x, (await read(x.id)).filter(b => b.x.trim())]); if (sc === 'sub') docs.push([{ title: 'Subguion' }, (await read('sub')).filter(b => b.x.trim())]);
  if (how !== 'json' && !docs.some(d => d[1].length)) return toast('Ese guion todavía está vacío.');
  let file, data;
  if (how === 'pdf') { file = nm + '.pdf'; data = Core.pdf(docs.filter(d => d[1].length).map(([x, b]) => ({ blocks: b, title: tp ? titleOf(x) : null, header: fmt(x.id ? x : null).header, numBase: fmt(x.id ? x : null).numBase })), fmt(e)); }
  else if (how === 'fdx') { file = nm + ' (Final Draft).zip'; data = Core.zip(docs.map(([x, b]) => { const t = titleOf(x), f = fmt(x.id ? x : null); return { name: fname(T + ' ' + (x.id && !film() ? code(x) + ' ' : '') + (film() ? '' : x.title || '')) + '.fdx', data: Core.fdx(b, { ...t, num: f.num, numBase: f.numBase }) }; })); }
  else if (how === 'fountain') { file = nm + '.txt'; data = docs.map(([x, b]) => Core.fountain(b, { title: [T, film() ? '' : x.title].filter(Boolean).join(': '), author: P().author, draft: P().draft })).join('\n\n===\n\n'); }
  else { const s = {}; for (const i of [...allEps().map(x => x.id), 'sub']) s[i] = { b: Core.pack(await read(i)) }; const im = {}; for (const o of items.values()) for (const k of ['photo', 'src']) if (o[k] && !/^data:/.test(o[k])) { const d = await Store.imgData(o[k]); if (d) im[o[k]] = d; } file = fname(T) + ' respaldo.json'; data = JSON.stringify({ app: 'sala-de-guion', v: 1, project: strip(P()), items: Object.fromEntries([...items].map(([i, o]) => [i, strip(o)])), scripts: s, images: im }); }
  try { if (await Store.save(file, data)) { dlg.close(); toast('Archivo listo: ' + file); } } catch (x) { toast(x.message); }
}
async function doImport(f) {
  try {
    const t = await f.text();
    if (/^\s*\{/.test(t)) { const j = JSON.parse(t); if (j.app !== 'sala-de-guion') throw new Error('Ese archivo no es un respaldo de Sala de guion.'); for (const o of Object.values(j.items)) for (const k of ['photo', 'src']) { const d = o[k] && (j.images || {})[o[k]]; if (d && /^data:image\/(jpeg|png|webp|gif);base64,/.test(d)) { const u = Uint8Array.from(atob(d.split(',')[1]), x => x.charCodeAt(0)); try { o[k] = await Store.image(new Blob([u], { type: d.slice(5).split(';')[0] })); } catch (e) {} } } await create({ ...j.project }, j.items, j.scripts); return toast('Respaldo restaurado como proyecto nuevo'); }
    const r = /<FinalDraft/.test(t.slice(0, 2000)) ? Core.parseFdx(t) : Core.parse(t); if (!r.blocks.length) throw new Error('El archivo no tiene texto de guion.');
    const nm = f.name.replace(/\.\w+$/, ''), w = { b: Core.pack(r.blocks) };
    if (!pid) { const [i, e] = epDef('pelicula', r.meta.title || nm); await create({ title: r.meta.title || nm, author: r.meta.author || r.meta.autor || '', type: 'pelicula' }, i, { [e]: w }); location.hash = 'guion'; return; }
    let e = curEp(); if (e) { const c = await read(e.id); if (c.some(b => b.x.trim())) e = null; }
    if (!e && film()) { if (!await ask('Reemplazar el guion', 'La película ya tiene guion. Se guardará una versión del actual antes de reemplazarlo.', 'Reemplazar')) return; e = curEp(); saveDraft(e.id, 'Antes de importar', await read(e.id)); }
    if (!e) { const s = curEp() ? curEp().season : seasons()[0].id; e = add('ep', { season: s, n: Math.max(0, ...eps(s).map(x => x.n)) + 1, title: nm, status: 'Primer borrador' }); }
    kill(); write(e.id, r.blocks); restat(e.id, r.blocks); epId = e.id; ls.set('ep:' + pid, epId); goto('guion'); toast(`Importado en ${code(e)}: ${r.blocks.filter(b => b.t === 'scene').length} escenas`);
  } catch (x) { toast(x instanceof SyntaxError ? 'El archivo de respaldo está dañado.' : x.message); }
}
const saveDraft = (ep, name, bl) => Store.put(base() + '/drafts/' + uid(), { ep, name, ts: Date.now(), b: Core.pack(bl) });
async function drafts() {
  const e = curEp(), r = (await Store.list(base() + '/drafts')).filter(([, d]) => d.ep === e.id).sort((a, b) => b[1].ts - a[1].ts);
  open('Versiones', `<div class="row" style="flex-wrap:nowrap"><input id="dn" placeholder="Segundo borrador" aria-label="Nombre de la versión"><button class="btn go" id="ds">Guardar versión</button></div><div>${r.map(([id, d]) => `<div class="li"><div><b>${esc(d.name || 'Versión')}</b><div class="mut">${esc(new Date(d.ts).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' }))}, ${Core.unpack(d.b).filter(b => b.t === 'scene').length} escenas</div></div><button class="btn sm" data-d="${id}">Restaurar</button><button class="btn sm bad" data-x="${id}">Borrar</button></div>`).join('') || '<p class="mut">Guarda una versión antes de una reescritura grande. Podrás volver a ella.</p>'}</div>`);
  $('#ds').onclick = async () => { saveDraft(e.id, $('#dn').value.trim() || 'Versión', scr.get(e.id)); await Store.flushAll(); drafts(); };
  dlg.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { const d = r.find(x => x[0] === b.dataset.d)[1], n = Core.unpack(d.b); saveDraft(e.id, 'Antes de restaurar', scr.get(e.id)); dlg.close(); eds.main.edit(bl => bl.splice(0, bl.length, ...n), { i: 0, o: 0 }); toast('Versión restaurada'); });
  dlg.querySelectorAll('[data-x]').forEach(b => b.onclick = async () => { Store.put(base() + '/drafts/' + b.dataset.x, null); await Store.flushAll(); drafts(); });
}

/* ================= acciones ================= */
let pickFor = null; const pick = f => { pickFor = f; const i = $('#fimg'); i.value = ''; i.click(); };
$('#fimg').onchange = async e => { const f = pickFor; toast('Subiendo imagen…'); try { for (const x of e.target.files) await f(await Store.image(x)); toast('Imagen añadida'); } catch (x) { toast(x.message || 'No se pudo subir la imagen.'); } };
$('#fdoc').onchange = e => e.target.files[0] && doImport(e.target.files[0]);
const nextMb = () => { const m = $('#mood'), n = list('mb', x => x.board === board).length; return { board, x: (m ? m.scrollLeft : 0) + 40 + n % 5 * 36, y: (m ? m.scrollTop : 0) + 40 + n % 7 * 30, w: 240 }; };
const setEp = id => { epId = id; ls.set('ep:' + pid, id); };
const savest = f => { const s = JSON.parse(JSON.stringify(struct(curEp().id))); f(s); store(s); render(); };
const A = {
  close() { dlg.close(); },
  async save() { // fuerza el guardado y comprueba releyendo lo que quedó escrito
    const id = curEp() && curEp().id, mine = id && scr.get(id) && JSON.stringify(Core.pack(scr.get(id)));
    Store.err = ''; let t; const late = new Promise(y => t = setTimeout(() => y('late'), 10000));
    const r = await Promise.race([late, (async () => { await Promise.all([...Store.fly.values()]); await Store.flushAll(); if (Store.err) return 'err'; const p = await Store.get(base()); if (!p) { Store.put(base(), strip(P())); await Store.flushAll(); } if (mine && scr.get(id) && Store.now(sp(id)) === undefined) { const o = await Store.get(sp(id)), now = JSON.stringify(Core.pack(scr.get(id))); if (now === mine && mine !== JSON.stringify(o ? o.b : []) && scr.get(id).some(b => b.x)) { write(id, scr.get(id)); await Store.flushAll(); } } return Store.err ? 'err' : 'ok'; })().catch(() => 'err')]); clearTimeout(t); Store.state();
    toast(r === 'ok' ? `Todo guardado a las ${new Date().toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` : 'No se pudo guardar. ' + (Store.err || 'Descarga un respaldo para no perder nada.'), 'Descargar respaldo', () => { A.export(); $('#xf').value = 'json'; });
  }, item(b, v) { openItem(v); },
  new(b, k) { const o = add(k, k === 'char' ? { name: '', role: 'Principal' } : k === 'look' ? { name: '', char: (list('char')[0] || {}).id || '', cols: ['#b0182b', '#e9d8c3'] } : { name: '', ie: 'INT.', permit: 'Sin gestionar' }); openItem(o.id); },
  newcue(b, v) { openItem(add('char', { name: v[0] + v.slice(1).toLocaleLowerCase('es'), cue: v, role: 'Secundario' }).id); }, newloc(b, v) { openItem(add('loc', { name: v, ie: 'INT.' }).id); },
  async delitem(b, v) { const o = it(v), n = { char: 'Personaje', look: 'Look', loc: 'Locación', beat: 'Escena', ep: 'Capítulo', mb: 'Elemento', plot: 'Trama', season: 'Temporada' }[o.k]; if (o.k === 'ep' && film()) return toast('La película necesita su guion. Puedes borrar el proyecto entero desde el menú de proyectos.'); if (o.k === 'season' && seasons().length < 2) return toast('El proyecto necesita al menos una temporada.'); onclose = null; if (dlg.open) dlg.close(); del(v, n); render(); },
  chip(b) { const o = it(b.dataset.i), v = (o[b.dataset.f] || []).slice(), x = b.dataset.v, k = v.indexOf(x); if (k < 0) v.push(x); else v.splice(k, 1); if (b.dataset.f === 'parents' && v.length > 2) return toast('Elige como máximo dos.'); store({ ...o, [b.dataset.f]: v }); b.setAttribute('aria-pressed', k < 0); if (b.dataset.f === 'partners') { const p = it(x), q = new Set(p.partners || []); k < 0 ? q.add(o.id) : q.delete(o.id); store({ ...p, partners: [...q] }); } },
  addcol(b, v) { const o = it(v); store({ ...o, cols: [...(o.cols || []), '#8a8a8a'] }); openItem(v); }, popcol(b, v) { const o = it(v); store({ ...o, cols: o.cols.slice(0, -1) }); openItem(v); },
  addrel(b, v) { const o = it(v); store({ ...o, rel: [...(o.rel || []), { to: '', l: '' }] }); openItem(v); }, delrel(b, v) { const o = it(b.dataset.i); store({ ...o, rel: o.rel.filter((_, i) => i !== +v) }); openItem(o.id); },
  photo(b, v) { $('#fimg').multiple = false; pick(async id => { patch(v, 'photo', id); openItem(v); }); }, nophoto(b, v) { patch(v, 'photo', ''); openItem(v); },
  newseason() { const n = Math.max(0, ...seasons().map(s => s.n)) + 1; add('season', { n, title: '' }); render(); toast('Temporada ' + n + ' creada'); },
  newep(b, v) { const e = add('ep', { season: v, n: Math.max(0, ...eps(v).map(x => x.n)) + 1, title: '', status: 'Idea' }); setEp(e.id); openItem(e.id); },
  goseason(b, v) { seasonId = v; goto('temporada'); }, write(b, v) { setEp(v); goto('guion'); },
  newplot() { const n = list('plot', p => p.season === seasonId).length; add('plot', { season: seasonId, name: 'Trama ' + 'ABCDEFGHIJ'[n % 10], col: COL[(n + 2) % 6], cells: {}, o: Date.now() }); render(); },
  delact(b, v) { savest(s => s.acts.length > 1 && s.acts.splice(+v, 1)); }, addact() { savest(s => s.acts.push({ name: 'Nuevo bloque', pages: 8, beats: [{ n: '', x: '' }] })); }, addbt(b, v) { savest(s => s.acts[v].beats.push({ n: '', x: '' })); }, delbt(b, v) { const [i, j] = v.split('.'); savest(s => s.acts[i].beats.splice(j, 1)); },
  newbeat(b, v) { openItem(add('beat', { ep: curEp().id, act: +v, o: Math.max(0, ...list('beat', x => x.ep === curEp().id).map(x => x.o || 0)) + 1, title: '', ie: 'INT.', time: 'DÍA', chars: [] }).id); },
  async tobeats() {
    const e = curEp(), acts = actsOf(e.id), bl = (await read(e.id)).slice(), have = new Set(bl.map(b => b.id)), B = list('beat', b => b.ep === e.id).sort((a, b) => a.act - b.act || a.o - b.o), used = new Set(B.map(b => b.sid));
    // una tarjeta sin enlazar cuyo encabezado ya está escrito se enlaza en vez de duplicarse
    const same = b => { const k = up(b.loc || '') + '|' + up(b.time || ''); const s = bl.find(x => { if (x.t !== 'scene' || used.has(x.id)) return false; const h = Core.splitHead(x.x); return h.loc + '|' + h.time === k; }); if (s) { used.add(s.id); store({ ...b, sid: s.id }); } return !!s; };
    const nw = B.filter(b => (!b.sid || !have.has(b.sid)) && !same(b));
    if (!nw.length) return toast(B.length ? 'Todas las escenas ya están en el guion.' : 'La escaleta está vacía.');
    const out = bl.filter(b => b.x.trim()), fresh = !out.length; let act = -1;
    nw.forEach(b => { if (fresh && b.act !== act) { act = b.act; if (!film()) out.push(Core.mk('act', up(acts[act] ? acts[act].name : ''))); } const h = Core.mk('scene', up(`${b.ie || 'INT.'} ${b.loc || b.title || 'LUGAR'}${b.time ? ' - ' + b.time : ''}`), 0, { syn: [b.title, b.desc].filter(Boolean).join('. ').slice(0, 600) }); out.push(h, Core.mk('action', '')); store({ ...b, sid: h.id }); });
    write(e.id, out); restat(e.id, out); goto('guion'); toast(`${nw.length === 1 ? 'Una escena añadida' : nw.length + ' escenas añadidas'} ${fresh ? 'al guion' : 'al final del guion'}`);
  },
  async frombeats() {
    const e = curEp(), bl = await read(e.id), used = new Set(list('beat', b => b.ep === e.id).map(b => b.sid)), names = actsOf(e.id).map(a => up(a.name)), cs = list('char'); let act = 0, n = 0, o = Math.max(0, ...list('beat', b => b.ep === e.id).map(b => b.o || 0));
    bl.forEach((b, i) => { if (b.t === 'act') { const k = names.indexOf(up(b.x.trim())); if (k >= 0) act = k; } if (b.t !== 'scene' || used.has(b.id) || !b.x.trim()) return; const h = Core.splitHead(b.x), end = bl.findIndex((z, j) => j > i && z.t === 'scene'), body = bl.slice(i + 1, end < 0 ? undefined : end), cu = new Set(body.filter(z => z.t === 'character').map(z => Core.cueBase(z.x))); n++; add('beat', { ep: e.id, act, o: ++o, title: h.loc[0] + h.loc.slice(1).toLocaleLowerCase('es'), ie: h.ie || 'INT.', loc: h.loc, time: h.time, desc: b.m && b.m.syn || (body.find(z => z.t === 'action') || { x: '' }).x.slice(0, 160), chars: cs.filter(c => cu.has(cueOf(c))).map(c => c.id), sid: b.id }); });
    render(); toast(n ? `Escenas traídas del guion: ${n}` : 'No hay escenas nuevas en el guion.');
  },
  board(b, v) { board = v; render(); }, newboard() { board = add('board', { name: 'Tablero ' + (list('board').length + 1), o: Date.now() }).id; render(); },
  async delboard() { if (await ask('Eliminar tablero', `Se eliminará "${it(board).name}" con todo lo que tiene.`, 'Eliminar')) { list('mb', m => m.board === board).forEach(m => { items.delete(m.id); Store.put(base() + '/items/' + m.id, null); }); del(board, 'Tablero'); render(); } },
  mbimg() { $('#fimg').multiple = true; pick(async id => { add('mb', { ...nextMb(), type: 'img', src: id, txt: '' }); render(); }); }, mbadd(b, v) { openItem(add('mb', { ...nextMb(), type: v, txt: '', ...(v === 'col' ? { col: '#b0182b', w: 170 } : { bg: 'amarillo' }) }).id); },
  autotree() { list('char', c => c.tx != null).forEach(c => { const { tx, ty, ...r } = c; store(r); }); render(); },
  undo() { const d = E(); d.undo(); }, redo() { E().undo(true); },
  tnav() { ui.nav = !ui.nav; ls.set('ui', ui); $('#side').hidden = !ui.nav; document.querySelector('[data-a=tnav]').setAttribute('aria-pressed', ui.nav); side(); },
  tsub() { ui.sub = !ui.sub; ls.set('ui', ui); if (view === 'subguion') return goto('guion'); $('#subp').hidden = !ui.sub; document.querySelector('.bar [data-a=tsub]').setAttribute('aria-pressed', ui.sub); if (ui.sub) { if (!eds.sub) mkEd('sub', $('#eds'), 'sub'); ideas(); if (innerWidth <= 920) eds.focus = 'sub'; else if (innerWidth < 1500 && ui.nav) A.tnav(); } else { eds.sub && eds.sub.destroy(); delete eds.sub; $('#eds').innerHTML = ''; eds.focus = 'main'; } stat(); },
  goscene(b, v) { eds.focus = 'main'; if (innerWidth <= 920) A.tnav(); eds.main.go(v); side(); }, goidea(b, v) { eds.focus = 'sub'; eds.sub.go(v); },
  scol(b, v) { const d = eds.main; d.meta(d.csid, { col: v }); side(); },
  smove(b, v) { const d = eds.main, s = d.scenes(), i = s.findIndex(x => x.b.id === d.csid); if (v < 0) { if (i > 0) d.move(d.csid, s[i - 1].b.id); } else if (i < s.length - 1) d.move(d.csid, s[i + 2] && s[i + 2].b.id); side(); },
  async tosub() { const d = eds.main, id = d.csid, had = !!eds.sub; if (!had) A.tsub(); const c = d.take(id); if (!c) return; c[0] = { ...c[0], m: { ...c[0].m, to: d.id } }; eds.sub.last = null; eds.sub.insert(c); side(); ideas(); toast('Escena enviada al subguion', 'Deshacer', () => { eds.sub.undo(); d.undo(); side(); ideas(); }); },
  useidea(b, v) { const c = eds.sub.take(v); if (!c) return; const m = { ...c[0].m }; delete m.to; c[0] = { ...c[0], m }; eds.main.insert(c.filter(x => x.x.trim())); eds.focus = 'main'; side(); ideas(); toast('Escena añadida al guion', 'Deshacer', () => { eds.main.undo(); eds.sub.undo(); side(); ideas(); }); },
  newidea() { const d = eds.sub, l = d.blocks.length; if (l === 1 && !d.blocks[0].x) { d.last = null; return d.focus(); } d.edit(bl => bl.push(Core.mk('scene', ''))); d.ed.focus({ preventScroll: true }); d.setSel({ i: l, o: 0 }); d.reveal(l, true); },
  drafts, find() { findBar(); },
  keys() { open('Atajos de teclado', `<table><tbody>${[['Enter', 'Siguiente elemento lógico. En una línea vacía, cambia de tipo.'], ['Tab', 'De acción a personaje, de personaje a acotación, de diálogo a acotación.'], ['Mayús + Tab', 'Recorre los tipos hacia atrás.'], ...Editor.ORDER.map((t, i) => ['Alt + ' + (i + 1), TYPES[t].l]), ['Ctrl o Cmd + Z', 'Deshacer. Con Mayús, rehacer.'], ['Ctrl o Cmd + S', 'Guardar ahora'], ['Ctrl o Cmd + F', 'Buscar y reemplazar'], ['Flechas y Enter', 'Elegir una sugerencia. Esc la cierra.']].map(([k, d]) => `<tr><td style="white-space:nowrap"><kbd>${k}</kbd></td><td>${d}</td></tr>`).join('')}</tbody></table>`); },
  projects() { open('Proyectos', `<div>${[...projects.values()].sort((a, b) => (b.ts || 0) - (a.ts || 0)).map(p => `<div class="li"><button class="nm" data-a="openp" data-v="${p.id}">${esc(p.title || 'Sin título')}${p.id === pid ? ' (abierto)' : ''}<div class="mut">${p.type === 'pelicula' ? 'Película' : 'Serie'}</div></button><button class="btn sm bad" data-a="delproj" data-v="${p.id}">Eliminar</button></div>`).join('') || '<p>Aún no hay proyectos.</p>'}</div>`, '<button class="btn" data-a="sample">Abrir un ejemplo</button><button class="btn" data-a="newproj" data-v="pelicula">Nueva película</button><button class="btn go" data-a="newproj" data-v="serie">Nueva serie</button>'); },
  openp(b, v) { dlg.close(); if (v !== pid) openProject(v); },
  newproj(b, v) { open(v === 'serie' ? 'Nueva serie' : 'Nueva película', `<div class="form"><label class="f"><span>Título</span><input id="np-t"></label><label class="f"><span>Autoría</span><input id="np-a"></label></div>`, '<button class="btn go" id="np-ok">Crear</button>'); $('#np-t').focus(); const go = async () => { const t = $('#np-t').value.trim(), a = $('#np-a').value.trim(); dlg.close(); const [i, e] = epDef(v, t); location.hash = 'proyecto'; await create({ title: t || 'Sin título', author: a, type: v }, i, {}); }; $('#np-ok').onclick = go; dlg.querySelectorAll('input').forEach(i => i.onkeydown = e => e.key === 'Enter' && go()); },
  sample() { if (dlg.open) dlg.close(); const s = Sample(); Object.entries(s.items).forEach(([i, o]) => { if (o.k === 'ep' && s.scripts[i]) { const bl = Core.unpack(s.scripts[i].b); o.stat = Core.stats(bl, Core.layout(bl, { actBreak: true })); } }); location.hash = 'proyecto'; create(s.project, s.items, s.scripts); },
  async delproj(b, v) { const p = projects.get(v); if (!await ask('Eliminar proyecto', `Se borrará "${p.title}" con sus guiones y fichas. No se puede deshacer: descarga antes un respaldo si lo dudas.`, 'Eliminar')) return; const bs = 'projects/' + v; if (v === pid) { kill(); drop([]); stopItems && stopItems(); stopItems = null; pid = null; } for (const c of ['items', 'scripts', 'drafts']) (await Store.list(bs + '/' + c)).forEach(([i]) => Store.put(bs + '/' + c + '/' + i, null)); projects.delete(v); Store.put(bs, null); render(); toast('Proyecto eliminado'); },
  settings() { if (!pid) return toast('Abre o crea un proyecto primero.'); const p = { ...P(), id: undefined }; open('Ajustes del proyecto', `<div class="form">${[['title', 'Título'], ['author', 'Autoría'], ['fmt.paper', 'Papel', 'sel', Object.entries(Core.PAPER).map(([k, v]) => [k, v.l])], ['fmt.num', 'Números de escena', 'sel', [['no', 'Sin números'], ['si', '1, 2, 3…'], ['ep', 'Por capítulo: 101, 102…']]], ['fmt.lang', 'Marcas de corte de diálogo', 'sel', [['es', '(MÁS) y (CONT.)'], ['en', "(MORE) y (CONT'D)"]]]].map(f => field(p, f)).join('')}</div>${[['bold', 'Encabezados de escena en negritas', 1], ['act', 'Cada acto empieza en página nueva', 1], ['head', 'Título en el encabezado de página', 0]].map(([k, l, d]) => `<label class="row" style="min-height:36px"><input type="checkbox" data-fm="${k}"${(P().fmt && P().fmt[k] !== undefined ? P().fmt[k] : d) ? ' checked' : ''}> ${l}</label>`).join('')}`, '<button class="btn go" data-a="close">Listo</button>', render); },
  export() { if (!pid) return toast('Abre o crea un proyecto primero.'); kill2(); const e = curEp(); open('Exportar', `<div class="form"><label class="f"><span>Formato</span><select id="xf">${opt([['pdf', 'PDF con formato de guion'], ['fdx', 'Final Draft (.fdx dentro de un .zip)'], ['fountain', 'Fountain (texto)'], ['json', 'Respaldo completo del proyecto']], 'pdf')}</select></label><label class="f"><span>Contenido</span><select id="xs">${opt([['ep', film() ? 'Guion' : e ? code(e) + ' ' + (e.title || '') : ''], ...(film() ? [] : [['season', 'Toda la temporada']]), ['sub', 'Subguion']], 'ep')}</select></label></div><label class="row"><input type="checkbox" id="xt" checked> Incluir portada en el PDF</label>`, '<button class="btn go" data-a="doexport">Descargar</button>'); },
  doexport() { doExport(); }, import() { const i = $('#fdoc'); i.value = ''; i.click(); },
  csv() { const e = curEp(), q = s => { s = String(s ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; }; const t = '\ufeff' + [['Escena', 'Int/Ext', 'Locación', 'Momento', 'Página', 'Octavos', 'Personajes', 'Sinopsis', 'Utilería y notas'], ...brk(e, scr.get(e.id)).map(s => [s.num, s.ie, s.loc, s.time, s.page, s.eighths, s.ch.join(', '), s.m.syn, s.m.prop])].map(r => r.map(q).join(',')).join('\r\n'); Store.save(fname(P().title + ' ' + code(e) + ' desglose') + '.csv', t).catch(x => toast(x.message)); },
  install() { inst && (inst.now === 'installed' ? inst.open && inst.open() : inst.request()); }
};
const kill2 = () => { const d = eds.main; if (d) restat(d.id, d.blocks); };
function findBar() {
  let f = $('#findb'); if (f) { $('#fq').focus(); return; } const d = E(), host = d === eds.sub ? $('#eds') : $('#edm'); f = document.createElement('div'); f.className = 'findb'; f.id = 'findb';
  f.innerHTML = '<input id="fq" placeholder="Buscar" aria-label="Buscar"><span id="fc" class="mut"></span><button class="btn sm" id="fn">Siguiente</button><input id="fr" placeholder="Reemplazar por" aria-label="Reemplazar por"><button class="btn sm" id="f1">Reemplazar</button><button class="btn sm" id="fa">Todo</button><button class="btn sm" id="fx">Cerrar</button>'; host.append(f); $('#fq').focus();
  let k = -1; const h = () => d.find($('#fq').value), n = g => { const l = h(); if (!l.length) { $('#fc').textContent = $('#fq').value ? 'Nada' : ''; return; } k = (k + g + l.length) % l.length; $('#fc').textContent = `${k + 1} de ${l.length}`; d.showHit(l[k]); };
  const end = () => { f.remove(); window.Highlight && CSS.highlights && CSS.highlights.delete('hit'); d.focus(); };
  $('#fq').oninput = () => { k = -1; n(1); }; $('#fn').onclick = () => n(1); $('#fx').onclick = end; f.onkeydown = e => { if (e.key === 'Escape') end(); if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); n(e.shiftKey ? -1 : 1); } };
  $('#f1').onclick = () => { const l = h(); if (k >= 0 && l[k]) { d.swap([l[k]], $('#fr').value); k--; n(1); } }; $('#fa').onclick = () => { const l = h(); if (l.length) { d.swap(l, $('#fr').value); toast(`${l.length} reemplazos`); $('#fc').textContent = ''; } };
}
const A2 = {
  ep(v) { setEp(v); render(); }, season(v) { seasonId = v; render(); }, order(v) { order = v; render(); }, type(v) { const d = E(); d.focus(); d.setType(v); }, zoom(v) { ui.zoom = +v; ls.set('ui', ui); eds.main.zoom(+v); },
  ideato(v, el) { eds.sub.meta(el.dataset.v, { to: v }); el.blur(); },
  async tpl(v) { const s = struct(curEp().id), used = s.acts.some(a => a.beats.some(b => b.x)); if (used && !await ask('Cambiar plantilla', 'Se reemplazan los bloques y lo que escribiste en ellos.', 'Cambiar')) return render(); store({ ...s, tpl: v, acts: mkActs(v) }); render(); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && A[b.dataset.a]) A[b.dataset.a](b, b.dataset.v); });
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset; if (!d) return;
  if (d.f) { let v = t.value; if (d.f === 'n') v = Math.max(1, parseInt(v) || 1); if (d.f === 'act') v = +v; patch(d.i, d.f, v); if (view === 'portada' && $('#tp')) $('#tp').innerHTML = tpv(titleOf(curEp() || {})); if (d.i === 'bible' && it('bible')) return; }
  else if (d.st) { const s = struct(curEp().id); store(setp(s, d.st, d.st.endsWith('pages') ? +t.value : t.value)); }
  else if (d.fm) { patch('@p', 'fmt.' + d.fm, t.checked); }
  else if (d.prop) { const e2 = curEp(), bl = scr.get(e2.id).map(b => b.id === d.prop ? { ...b, m: { ...b.m, prop: t.value } } : b); write(e2.id, bl); }
  else if (t.id === 'syn') eds.main.meta(eds.main.csid, { syn: t.value });
});
document.addEventListener('change', e => { const d = e.target.dataset; if (!d) return; if (d.a2) A2[d.a2](e.target.value, e.target); else if (d.r || d.st && d.st.endsWith('pages')) render(); });
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && eds.main && !dlg.open) { e.preventDefault(); findBar(); } if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (pid) A.save(); } });

/* arrastre: escenas del navegador y escaleta */
let dragId = null;
document.addEventListener('dragstart', e => { const s = e.target.closest && e.target.closest('.sc,.beat'); if (s) { dragId = s.dataset.v; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); } });
const over = e => { document.querySelectorAll('.over').forEach(x => x.classList.remove('over')); const s = dragId && e.target.closest && (e.target.closest('.sc,.beat') || e.target.closest('.col')); return s; };
document.addEventListener('dragover', e => { const s = over(e); if (s) { e.preventDefault(); s.classList.add('over'); } else if (e.target.closest && e.target.closest('#mood')) e.preventDefault(); });
document.addEventListener('dragend', () => { dragId = null; over({}); });
document.addEventListener('drop', async e => {
  const s = over(e), id = dragId; dragId = null;
  if (!s) { const m = e.target.closest && e.target.closest('#mood'); if (m && e.dataTransfer.files.length) { e.preventDefault(); const r = m.getBoundingClientRect(), x = e.clientX - r.left + m.scrollLeft, y = e.clientY - r.top + m.scrollTop; try { let i = 0; for (const f of [...e.dataTransfer.files]) { add('mb', { board, type: 'img', src: await Store.image(f), txt: '', x: x + 30 * i, y: y + 30 * i++, w: 260 }); } render(); } catch (x) { toast(x.message); } } return; }
  e.preventDefault(); if (s.dataset.v === id) return;
  if (s.classList.contains('sc')) { eds.main.move(id, s.dataset.v); return side(); }
  const b = it(id), col = +s.closest('.col').dataset.act; if (!b || b.k !== 'beat') return; const rest = list('beat', x => x.ep === b.ep && x.id !== id).sort((p, q) => p.act - q.act || p.o - q.o);
  let k = s.classList.contains('beat') ? rest.findIndex(x => x.id === s.dataset.v) : rest.filter(x => x.act <= col).length; rest.splice(k, 0, { ...b, act: col }); rest.forEach((x, i) => { if (x.o !== i + 1 || x.id === id) store({ ...x, o: i + 1 }); }); render();
});
/* arrastre: moodboard y árbol */
document.addEventListener('pointerdown', e => {
  const m = e.target.closest && e.target.closest('.mi,.tn'); if (!m || e.button || e.target.closest('.x')) return; const isT = m.classList.contains('tn'), id = m.dataset.m || m.dataset.t, rs = e.target.tagName === 'I', x0 = e.clientX, y0 = e.clientY, L = m.offsetLeft, T = m.offsetTop, W = m.offsetWidth; let mv = false; m.setPointerCapture(e.pointerId); document.querySelectorAll('.mi.on').forEach(x => x.classList.remove('on')); m.classList.add('on');
  const move = v => { const dx = v.clientX - x0, dy = v.clientY - y0; if (!mv && Math.abs(dx) + Math.abs(dy) < 5) return; mv = true; if (rs) m.style.width = Math.max(90, W + dx) + 'px'; else { m.style.left = Math.max(0, L + dx) + 'px'; m.style.top = Math.max(0, T + dy) + 'px'; } if (isT) { const t = tree(); t.at[id] = [m.offsetLeft, m.offsetTop]; m.parentNode.querySelector('svg').innerHTML = treeSvg(t); } };
  const end = v => { m.removeEventListener('pointermove', move); m.removeEventListener('pointerup', end); m.removeEventListener('pointercancel', end); if (!mv) { if (isT && v.type === 'pointerup') openItem(id); return; } const o = it(id); store(isT ? { ...o, tx: m.offsetLeft, ty: m.offsetTop } : { ...o, x: m.offsetLeft, y: m.offsetTop, w: m.offsetWidth }); if (isT) render(); };
  m.addEventListener('pointermove', move); m.addEventListener('pointerup', end); m.addEventListener('pointercancel', end);
});
document.addEventListener('keydown', e => { const m = e.target.closest && e.target.closest('.mi,.tn'); if (!m || e.target.closest('.x')) return; const k = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key]; if (k && m.dataset.m) { e.preventDefault(); const o = it(m.dataset.m); store({ ...o, x: Math.max(0, o.x + k[0]), y: Math.max(0, o.y + k[1]) }); m.style.left = it(o.id).x + 'px'; m.style.top = it(o.id).y + 'px'; } if (e.key === 'Enter') { e.preventDefault(); openItem(m.dataset.m || m.dataset.t); } });

/* ================= inicio ================= */
let inst = null;
async function boot(hot) {
  $('#nav').hidden = true; await Store.open(m => main.innerHTML = `<p class="load">${m}</p>`);
  if (window.claude && claude.use) Promise.resolve(claude.use('desktop')).then(async d => { if (!d || !d.install) return; const s = await d.install.state(); if (s === 'available' || s === 'installed' && d.install.open) { inst = { now: s, request: () => d.install.request(), open: () => d.install.open() }; $('#btninst').textContent = s === 'available' ? 'Instalar app' : 'Abrir app'; $('#btninst').hidden = false; } }).catch(() => {});
  const pend = hot && hot.pend || []; pend.forEach(([p, o]) => Store.put(p, o)); if (pend.length) await Store.flushAll();
  await Promise.race([Store.recover(), new Promise(y => setTimeout(y, 6000))]);
  let moved = 0; if (Store.mode === 'db') try { if (Store.locals('projects').length) { main.innerHTML = '<p class="load">Subiendo tus proyectos a tu cuenta…</p>'; await Promise.race([Store.ready, new Promise(y => setTimeout(y, 5000))]); moved = await Store.migrate(); } } catch (e) { toast('No se pudieron subir los proyectos de este navegador. Siguen aquí y se reintentará al recargar.'); }
  if (moved) toast('Proyectos subidos a tu cuenta: ' + moved);
  if (Store.mode !== 'db' && !window.STANDALONE && /^http/.test(location.protocol)) { const w = document.createElement('div'); w.id = 'warn'; w.setAttribute('role', 'alert'); w.innerHTML = `<span>Tus proyectos se guardan solo en este navegador, no en tu cuenta (${esc(Store.why)}). Recarga la página dentro de claude.ai con tu sesión iniciada; se subirán solos. Mientras tanto, descarga un respaldo.</span>`; $('#body').before(w); }
  let first = true;
  Store.watch('projects', (rows, sure) => {
    if (first && !sure) return; const n = new Map(); rows.forEach(([i, o]) => n.set(i, Store.busy('projects/' + i) ? projects.get(i) || { ...o, id: i } : { ...o, id: i })); projects.forEach((o, i) => { if (Store.busy('projects/' + i) && !n.has(i) && Store.now('projects/' + i) !== null) n.set(i, o); }); projects = n;
    if (first) { first = false; const l = ls.get('last'), id = n.has(l) ? l : [...n.values()].sort((a, b) => (b.ts || 0) - (a.ts || 0)).map(p => p.id)[0]; if (id) openProject(id); else render(); } else top();
  }, () => main.innerHTML = '<p class="load">No se pudo abrir la base de datos. Recarga la página.</p>');
  Store.state();
}
const hot = window.claude && claude.hot; if (hot && hot.snapshot) hot.snapshot(() => ({ pend: [...Store.pend.keys()].map(p => [p, Store.now(p)]) }));
if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
}
