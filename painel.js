/* Aba Painel. Dados: athlete_data.json (histórico, tools/build_athlete_data.py) +
   garmin_metrics.json (sync diário) + a ficha de #p-forca, lida do próprio HTML. Não depende de #p-garmin. */
(function () {
'use strict';
const page = document.getElementById('p-painel');
if (!page) return;
// O Painel mostra de INI em diante. O histórico anterior só serve de referência (fadiga, esforço, ritmo esperado).
const INI = '2027-01-01';
// km e h: estimativa da prova enquanto não há registro (BR135: 240 km e o limite de 60 h, a pedido do José)
const RACES = [{ d: '2027-01-07', n: 'Brazil 135 Solo', pd: 'br135', rest: 14, taper: 3, km: 240, h: 60, start: 8,
  // pontos do KML oficial 2027: [nome, km, lat, lon, altitude, horas desde a largada no plano]
  loc: [['São João da Boa Vista', 0, -21.965, -46.8, 737, 0], ['Águas da Prata', 18.5, -21.935, -46.716, 825, 3], ['Pico do Gavião', 36.2, -22.016, -46.626, 1638, 6.7], ['Andradas', 57, -22.069, -46.571, 896, 9.6], ['Barra', 77.4, -22.183, -46.495, 922, 12.85], ['Ouro Fino', 99.3, -22.277, -46.373, 862, 16.4], ['Inconfidentes', 110.9, -22.309, -46.306, 857, 18.2], ['Borda da Mata', 128.8, -22.274, -46.166, 894, 22], ['Tocos do Moji', 145.4, -22.371, -46.097, 1027, 25], ['Estiva', 166.1, -22.462, -46.019, 906, 28.9], ['Consolação', 185.1, -22.553, -45.925, 1023, 32.45], ['Paraisópolis (217 km)', 217.3, -22.554, -45.781, 929, 38.4], ['Paraisópolis (240 km)', 240.6, -22.554, -45.78, 928, 43.5]] }, { d: '2027-06-13', n: 'Comrades Marathon', pd: 'comrades', rest: 14, loc: [['Pietermaritzburg', null, -29.6, 30.38, 650], ['Durban', null, -29.86, 31.03, 10]] }];
// rest: dias de recuperação; taper: semanas antes da prova (só quando o coach definir)
const SPORT = { run: ['Corrida', '🏃'], swim: ['Natação', '🏊'], walk: ['Caminhada', '🚶'], bike: ['Ciclismo', '🚴'], gym: ['Força', '💪'], race: ['Prova', '🏔️'], other: ['Outro', '⏱️'] };
const MES = 'jan fev mar abr mai jun jul ago set out nov dez'.split(' ');
const DAY = 864e5, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ── utilitários ──
const css = v => getComputedStyle(page).getPropertyValue(v).trim();
const D = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const add = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const monday = d => add(d, -((d.getDay() + 6) % 7));
const dm = s => { const d = typeof s === 'string' ? D(s) : s; return d.getDate() + '/' + MES[d.getMonth()]; };
const nf = (x, n = 0) => x.toLocaleString('pt-BR', { minimumFractionDigits: n, maximumFractionDigits: n });
const hm = m => { m = Math.round(m); return m < 60 ? m + 'min' : Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + String(m % 60).padStart(2, '0') + 'min' : ''); };
const ms = p => { const s = Math.round(p * 60); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const sum = (a, f) => a.reduce((t, x) => t + (f(x) || 0), 0);
const pct = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : 0; };
function mk(ns, tag, at, kids) {
  const e = ns ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const k in at || {}) {
    const v = at[k];
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') e.style.cssText = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  kids.flat().forEach(c => c != null && c !== false && e.append(c));
  return e;
}
const h = (t, a, ...k) => mk(0, t, a, k), s = (t, a, ...k) => mk(1, t, a, k);
const dot = c => h('i', { style: 'background:' + c });
const color = k => `var(--${k})`;

const tip = h('div', { class: 'pn-tip', hidden: true });
function showTip(e, title, rows) {
  tip.replaceChildren(h('b', {}, title), ...rows.map(r => h('div', {}, r[2] && dot(r[2]), h('strong', {}, r[0]), r[1] || '')));
  const host = dlg.open ? dlg : page.classList.contains('a') ? page : document.body;
  if (tip.parentNode !== host) host.append(tip);
  tip.hidden = false;
  const b = e.clientX != null && e.type !== 'focus' ? { x: e.clientX, y: e.clientY } : (r => ({ x: r.x + r.width / 2, y: r.y }))(e.target.getBoundingClientRect());
  const w = tip.offsetWidth, H = tip.offsetHeight;
  tip.style.left = Math.max(6, Math.min(innerWidth - w - 6, b.x + 14)) + 'px';
  tip.style.top = Math.max(6, b.y - H - 12 < 6 ? b.y + 16 : b.y - H - 12) + 'px';
}
const hideTip = () => { tip.hidden = true; };
const hovp = (title, rows) => ({ onpointermove: e => showTip(e, title, rows), onpointerleave: hideTip });
window.dashTip = { show: showTip, hide: hideTip };   // usado também por visuals.js
const hov = (title, rows) => ({ tabindex: 0, onpointermove: e => showTip(e, title, rows), onpointerleave: hideTip, onfocus: e => showTip(e, title, rows), onblur: hideTip });

const dlg = h('dialog', { class: 'pn-dlg', onclick: e => { if (e.target === dlg) dlg.close(); } });
function modal(title, sub, ...body) {
  hideTip();
  dlg.replaceChildren(h('header', {}, h('div', {}, h('h3', {}, title), h('div', { class: 'pn-mut' }, sub)),
    h('button', { class: 'x', 'aria-label': 'Fechar', onclick: () => dlg.close() }, '✕')), ...body.flat().filter(Boolean));
  if (!dlg.open) dlg.showModal();
  dlg.querySelectorAll('.pn-chart').forEach(e => e.redraw());
  dlg.scrollTop = 0;
}
const stats = rows => h('div', { class: 'pn-stats' }, rows.filter(r => r[0] != null).map(r => h('div', {}, h('b', {}, r[0]), r[1])));
function chart(height, draw) { // redesenha com a largura real do contêiner
  const el = h('div', { class: 'pn-chart', style: `height:${height}px` });
  let last = 0;
  const go = () => { const w = el.clientWidth; if (w && w !== last) { last = w; el.replaceChildren(draw(w, height)); } };
  new ResizeObserver(go).observe(el);
  el.redraw = () => { last = 0; go(); };
  return el;
}
function seg(opts, cur, cb, label) {
  const box = h('div', { class: 'pn-seg', role: 'group', 'aria-label': label });
  opts.forEach(([v, t]) => box.append(h('button', { class: v === cur ? 'a' : null, 'aria-pressed': v === cur, onclick: e => {
    [...box.children].forEach(b => { b.classList.toggle('a', b === e.currentTarget); b.setAttribute('aria-pressed', b === e.currentTarget); }); cb(v); } }, t)));
  return box;
}

// ── dados ──
let ALL = [], TODO = [], A = [], byDay = {}, HEALTH = [], READY = {}, PLAN = [], PLANALL = [], PROG = [], ZLOW = null, SNAP = '', SYNC = '', FORCA = [], now = new Date(), today = iso(now);

function sportOf(a) {
  if (a.type === 'run' || a.type === 'trail') return 'run';
  if (a.type === 'swim' || a.type === 'gym') return a.type;
  return /cicl|bike|pedal|indoor/i.test(a.name) ? 'bike' : /caminh|walk|hik/i.test(a.name) ? 'walk' : 'other';
}
const real = a => !(!a.km && a.min < 5 && /run|walk/.test(a.s));   // teste do relógio (0 km, 1 min) não conta
// horas de prova em cada dia: [{d, q}]
function raceDays(r) { const o = []; for (let i = 0, t = r.h || 1, st = r.start || 0; t > 0; i++, st = 0) { const q = Math.min(24 - st, t); t -= q; o.push({ d: iso(add(D(r.d), i)), q }); } return o; }
function merge(snap, met) {
  const cut = iso(add(D(snap.generated), -1)), live = {};
  met.entries.forEach(e => {
    const l = (e.activities || []).filter(a => a.type !== 'rest');
    if (e.date >= cut && l.length) live[e.date] = l.map(a => ({ d: e.date, s: sportOf(a), n: a.name, km: a.distance_km, min: a.duration_min || 0, hr: a.hr_avg, up: a.elevation_gain_m, load: a.training_load, z: a.hr_zones ? [1, 2, 3, 4, 5].map(i => a.hr_zones[`z${i}_sec`] || 0) : null }));
  });
  ALL = snap.activities.filter(a => !live[a.d]).concat(...Object.values(live)).sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
  A = ALL.filter(a => a.d >= INI && real(a));
  byDay = {}; A.forEach(a => (byDay[a.d] = byDay[a.d] || []).push(a));
  HEALTH = met.entries.slice().sort((a, b) => a.date < b.date ? -1 : 1);
  READY = snap.readiness || {}; ZLOW = snap.zone_low; SNAP = snap.generated; SYNC = met.last_updated;
  PLANALL = snap.planned.concat(...RACES.map(r => raceDays(r).map((x, i) => ({ d: x.d, n: r.n + (i ? ' · em prova' : ' · largada'), s: 'race', desc: '', steps: [] }))));
  PLAN = PLANALL.filter(p => p.d >= INI);
  const MM = [[/pallof/i, 'Core'], [/dead bug|prancha|bird dog/i, 'Core'], [/star|balance/i, 'Tornozelo'], [/hip thrust|caminhada lateral/i, 'Glúteos'], [/nordic|rdl|romeno/i, 'Posteriores de coxa'], [/calc/i, 'Panturrilhas'], [/copenhagen/i, 'Adutores'], [/búlgaro|avanço|wall sit|extensora/i, 'Quadríceps']];
  FORCA = [];
  ['monday', 'tuesday', 'wednesday', 'thursday'].forEach((id, i) => document.querySelectorAll(`#fd-${id} .ex`).forEach(x => {
    const n = x.querySelector('.ename').textContent.trim(), p = {};
    x.querySelectorAll('.pr').forEach(r => { p[r.children[0].textContent.trim()] = r.children[1].textContent.trim(); });
    FORCA.push({ day: i + 1, n, p, sets: parseInt(p['Séries']) || 0, m: (MM.find(k => k[0].test(n)) || [0, 'Outros'])[1] });
  }));
}
// planejado que ainda falta fazer, com tempo e carga estimados pela mediana das últimas 12 semanas da modalidade
const med = l => l.length ? pct(l, .5) : null;
const pendente = p => { const done = byDay[p.d] || []; return p.d >= today && !(p.s === 'swim' ? done.some(x => x.s === 'swim') : done.some(x => x.s !== 'swim')); };
function planned() {
  const from = iso(add(now, -84)), ref = {};
  ['run', 'walk', 'swim', 'bike'].forEach(k => { const q = ALL.filter(a => a.s === k && a.d >= from && a.min); ref[k] = { p: med(q.filter(a => a.km > .2).map(a => a.min / a.km)) || { run: 6.5, walk: 11, swim: 25, bike: 2.5 }[k], l: med(q.filter(a => a.load != null).map(a => a.load / a.min)) || .8 }; });
  PROG = PLAN.filter(p => p.s !== 'race').map(p => { // tudo o que foi programado, feito ou não
    const f = ref[p.s] || { p: 0, l: .8 }, km = sum(p.steps, x => x.km) || +((p.n.match(/(\d+(?:,\d+)?)\s*km/i) || [])[1] || '0').replace(',', '.'), min = sum(p.steps, x => x.min) + km * f.p;
    return { d: p.d, s: p.s, n: p.n, km, min, load: min * f.l, p };
  });
  const prova = []; // prova de vários dias: reparte pelas horas de cada dia
  RACES.filter(r => r.km).forEach(r => raceDays(r).forEach(({ d, q }) => prova.push({ d, s: 'race', n: r.n, km: r.km * q / r.h, min: q * 60, load: q * 60 * ref.run.l, p: PLAN.find(x => x.d === d && x.s === 'race'), feita: (byDay[r.d] || []).some(a => a.km > r.km / 2) })));
  const ord = (a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0, todo = PROG.filter(x => pendente(x.p)).concat(prova.filter(x => pendente(x) && !x.feita)).sort(ord);
  PROG = PROG.concat(prova).sort(ord);
  return todo;
}
const loadOf = a => a.load != null ? a.load : a.min * .8;
const pace = a => a.km && a.min ? (a.s === 'swim' ? a.min / (a.km * 10) : a.min / a.km) : null;
const paceTxt = a => { const p = pace(a); return p == null ? null : a.s === 'bike' ? nf(60 / p, 1) + ' km/h' : ms(p) + (a.s === 'swim' ? ' /100m' : ' /km'); };

function openAct(a) {
  const z = a.z && sum(a.z, x => x), pl = PLAN.find(p => p.d === a.d && (p.s === a.s || (p.s !== 'swim' && a.s !== 'swim')));
  modal(a.n, `${SPORT[a.s][0]} · ${D(a.d).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })} · concluído`,
    stats([[hm(a.min), 'duração'], [a.km ? nf(a.km, 2) + ' km' : null, 'distância'], [paceTxt(a), a.s === 'bike' ? 'velocidade' : 'ritmo'], [a.hr ? a.hr + ' bpm' : null, 'FC média'], [a.up ? '+' + nf(a.up) + ' m' : null, 'D+'], [a.load != null ? nf(a.load) : null, 'carga Garmin']]),
    z ? [h('h4', {}, 'Tempo por zona de FC'), zoneRows(a.z)] : null,
    pl ? [h('h4', {}, 'Planejado pelo coach'), ...planBody(pl)] : null);
}
function planBody(p) {
  const k = p.steps.some(x => x.km) ? 'km' : 'min', tot = sum(p.steps, x => x[k]);
  return [h('p', {}, h('strong', { style: 'color:var(--text)' }, p.n)),
    p.steps.length && tot ? h('div', { class: 'pn-steps', style: `--c:${color(p.s)};margin-top:10px` }, p.steps.map((x, i) => h('i', { ...hovp(`${i + 1}. ${x.n}`, [[x.km ? nf(x.km, x.km % 1 ? 2 : 0) + ' km' : x.min ? hm(x.min) : 'livre', '', color(p.s)]]), style: `flex:${x[k] || .2};height:${/cam|leve/i.test(x.n) && !/corrida|ccl/i.test(x.n) ? 45 : 100}%` }))) : null,
    ...p.steps.map((x, i) => h('div', { class: 'pn-kv' }, h('span', {}, `${i + 1}. ${x.n}`), h('b', {}, x.km ? nf(x.km, x.km % 1 ? 2 : 0) + ' km' : x.min ? hm(x.min) : ''))),
    p.desc ? h('details', {}, h('summary', {}, 'Orientação completa do coach'), h('p', {}, p.desc)) : null].filter(Boolean);
}
const openPlan = p => modal(p.n, `${D(p.d).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })} · ${p.d < today ? 'planejado, sem registro no Garmin' : 'planejado'}`, planBody(p).slice(1));
function openForca(day, d) {
  const l = FORCA.filter(x => x.day === day);
  modal('Ficha de força', `${dm(d)} · ${l.length} exercícios · ${sum(l, x => x.sets)} séries · da aba Força`,
    l.map(x => h('div', { class: 'pn-kv' }, h('div', {}, h('b', {}, x.n), h('div', { class: 'pn-mut' }, [x.p.Carga, x.p.Pausa && 'pausa ' + x.p.Pausa].filter(Boolean).join(' · '))), h('b', { style: 'white-space:nowrap' }, `${x.sets} × ${x.p.Reps || x.p.Tempo || ''}`))));
}

// ── gráficos ──
function spark(pts, c, fy) {
  return chart(40, (w, H) => {
    const v = pts.map(p => p.y); if (v.length < 2) return s('svg');
    const lo = Math.min(...v), hi = Math.max(...v), X = i => 3 + i * (w - 6) / (v.length - 1), Y = x => H - 5 - (x - lo) / ((hi - lo) || 1) * (H - 10), c0 = s('circle', { cx: X(v.length - 1), cy: Y(v[v.length - 1]), r: 4, fill: c });
    const at = i => { c0.setAttribute('cx', X(i)); c0.setAttribute('cy', Y(v[i])); };
    return s('svg', { viewBox: `0 0 ${w} ${H}`, height: H, 'aria-hidden': true,
      onpointermove: e => { const b = e.currentTarget.getBoundingClientRect(), i = Math.max(0, Math.min(v.length - 1, Math.round((e.clientX - b.x - 3) / (w - 6) * (v.length - 1)))); at(i); showTip(e, dm(pts[i].x), [[fy(v[i]), '', c]]); },
      onpointerleave: () => { at(v.length - 1); hideTip(); } },
      s('rect', { width: w, height: H, fill: 'transparent' }), s('path', { d: 'M' + v.map((x, i) => X(i).toFixed(1) + ' ' + Y(x).toFixed(1)).join('L'), fill: 'none', stroke: c, 'stroke-width': 2, 'stroke-linejoin': 'round' }), c0);
  });
}
function ticks(lo, hi, n) {
  const raw = (hi - lo) / n || 1, p = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= raw), o = [];
  for (let t = Math.ceil(lo / st) * st; t <= hi + 1e-9; t += st) o.push(t);
  return o;
}
// pts: [{x: Date|número, y, a?}] · line: média móvel · inv: menor em cima (ritmo)
function xy(pts, { inv, fy, fx, c, line, area, time, xt, onpick, label }) {
  return chart(220, (w, H) => {
    const L = 46, R = 10, T = 10, B = 26, xs = pts.map(p => +p.x), ys = pts.map(p => p.y);
    let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const py = (y1 - y0 || 1) * .08; y0 -= py; y1 += py; if (area && y0 < py * 3) y0 = Math.max(0, y0);
    if (!time) { const px = (x1 - x0 || 1) * .05; x0 -= px; x1 += px; } else if (x0 === x1) x1 += 1;
    const X = x => L + 6 + (x - x0) / (x1 - x0) * (w - L - R - 12), Y = y => { const f = (y - y0) / (y1 - y0); return T + (inv ? f : 1 - f) * (H - T - B); };
    const svg = s('svg', { viewBox: `0 0 ${w} ${H}`, height: H, role: 'img', 'aria-label': label });
    ticks(y0, y1, 4).forEach(t => svg.append(s('line', { x1: L, x2: w - R, y1: Y(t), y2: Y(t), stroke: 'var(--border)' }), s('text', { x: L - 6, y: Y(t) + 4, 'text-anchor': 'end' }, fy(t, true))));
    const xt_ = time ? [0, .33, .66, 1].map(f => x0 + f * (x1 - x0)) : ticks(x0, x1, 5);
    xt_.forEach((t, i) => svg.append(s('text', { x: X(t), y: H - 6, 'text-anchor': time && !i ? 'start' : time && i === 3 ? 'end' : 'middle' }, time ? dm(new Date(t)) : nf(t))));
    let ma;
    if (line) {
      ma = pts.map((p, i) => { const q = pts.slice(Math.max(0, i - line + 1), i + 1); return sum(q, z => z.y) / q.length; });
      svg.append(s('path', { d: 'M' + pts.map((p, i) => X(+p.x) + ' ' + Y(ma[i])).join('L'), fill: 'none', stroke: 'var(--text)', 'stroke-width': 2, 'stroke-linejoin': 'round' }));
    }
    const cr = s('line', { y1: T, y2: H - B, stroke: 'var(--muted)', visibility: 'hidden' });
    svg.append(cr);
    const dots = pts.map(p => s('circle', { cx: X(+p.x), cy: Y(p.y), r: 4.5, fill: c, stroke: 'var(--card)', 'stroke-width': 1.5, 'fill-opacity': p.o || 1 }));
    svg.append(...dots);
    let cur = -1;
    const pick = e => {
      const b = svg.getBoundingClientRect(), mx = e.clientX - b.x, my = e.clientY - b.y;
      let best = 1e9, k = -1;
      pts.forEach((p, i) => { const dx = X(+p.x) - mx, dy = time ? (Y(p.y) - my) * .15 : Y(p.y) - my, q = dx * dx + dy * dy; if (q < best) { best = q; k = i; } });
      if (cur >= 0) dots[cur].setAttribute('r', 4.5);
      cur = k; dots[k].setAttribute('r', 7);
      if (time) { cr.setAttribute('x1', X(+pts[k].x)); cr.setAttribute('x2', X(+pts[k].x)); cr.setAttribute('visibility', 'visible'); }
      showTip(e, pts[k].t || dm(new Date(+pts[k].x)), [[fy(pts[k].y), xt || '', c]].concat(ma ? [[fy(ma[k]), `média de ${line}`, 'var(--text)']] : [], fx ? [[fx(pts[k].x), 'FC média']] : []));
    };
    svg.addEventListener('pointermove', pick);
    svg.addEventListener('pointerleave', () => { hideTip(); cr.setAttribute('visibility', 'hidden'); if (cur >= 0) dots[cur].setAttribute('r', 4.5); cur = -1; });
    if (onpick) { svg.style.cursor = 'pointer'; svg.addEventListener('click', e => { pick(e); if (pts[cur]) onpick(pts[cur]); }); }
    return svg;
  });
}
function donut(parts, mid, sub) { // [{n, v, c, txt, on}]
  const T = sum(parts, p => p.v) || 1, svg = s('svg', { viewBox: '0 0 160 160', style: 'max-width:190px;margin:8px auto', role: 'img', 'aria-label': 'Distribuição: ' + parts.map(p => p.n + ' ' + p.txt).join(', ') });
  let a = 0; const C = 2 * Math.PI * 62;
  parts.forEach(p => { const len = p.v / T * C, gap = parts.length > 1 ? 2 : 0;
    svg.append(s('circle', { cx: 80, cy: 80, r: 62, fill: 'none', stroke: p.c, 'stroke-width': 18, 'stroke-dasharray': `${Math.max(.5, len - gap)} ${C}`, 'stroke-dashoffset': -a, transform: 'rotate(-90 80 80)', style: p.on ? 'cursor:pointer' : null, onclick: p.on, ...hov(p.n, [[p.txt, nf(p.v / T * 100) + '%', p.c]]) })); a += len; });
  svg.append(s('text', { x: 80, y: 80, 'text-anchor': 'middle', style: 'font-size:18px;font-weight:900;fill:var(--text)' }, mid), s('text', { x: 80, y: 97, 'text-anchor': 'middle' }, sub));
  return svg;
}
// arco = programado (claro) com o feito preenchido; sem programa, só o feito
function donutFP(parts, mt, mid, sub) { // [{n, c, f, p}]
  const T = sum(parts, p => Math.max(p.f, p.p)) || 1, C = 2 * Math.PI * 62, svg = s('svg', { viewBox: '0 0 160 160', style: 'max-width:190px;margin:8px auto', role: 'img', 'aria-label': 'Feito e programado: ' + parts.map(p => `${p.n} ${mt(p.f)} de ${mt(p.p)}`).join(', ') });
  let a = 0;
  parts.forEach(p => { const all = Math.max(p.f, p.p), len = Math.max(.5, all / T * C - (parts.length > 1 ? 2 : 0)), arc = (l, o) => s('circle', { cx: 80, cy: 80, r: 62, fill: 'none', stroke: p.c, 'stroke-width': 18, 'stroke-opacity': o, 'stroke-dasharray': `${l} ${C}`, 'stroke-dashoffset': -a, transform: 'rotate(-90 80 80)' });
    svg.append(s('g', hov(p.n, [[mt(p.f), 'feito', p.c], [mt(p.p), 'programado'], p.p ? [nf(p.f / p.p * 100) + '%', 'do programado'] : ['Fora do plano', '']]), arc(len, .25), p.f ? arc(len * p.f / all, 1) : null)); a += all / T * C; });
  svg.append(s('text', { x: 80, y: 80, 'text-anchor': 'middle', style: 'font-size:18px;font-weight:900;fill:var(--text)' }, mid), s('text', { x: 80, y: 97, 'text-anchor': 'middle' }, sub));
  return svg;
}
const ZC = ['#4f9cf9', '#7be27b', '#f5a623', '#e05c5c', '#c0392b'], ZN = ['Muito leve', 'Leve', 'Moderada', 'Intensa', 'Muito intensa'];
function zoneRows(z) {
  const T = sum(z, x => x) || 1;
  return h('div', {}, z.map((v, i) => h('div', { class: 'pn-zone', ...hovp(`Z${i + 1} · ${ZN[i]}`, [[hm(v / 60), nf(v / T * 100, 1) + '% do tempo', ZC[i]]]) },
    h('div', {}, `Z${i + 1} · ${ZN[i]}`, ZLOW && h('small', {}, i === 4 ? `a partir de ${ZLOW[4]} bpm` : `${ZLOW[i]}–${ZLOW[i + 1] - 1} bpm`)),
    h('div', { class: 'pn-track' }, h('i', { style: `width:${v / T * 100}%;background:${ZC[i]}` })),
    h('b', {}, nf(v / T * 100, 1) + '%', h('small', {}, ' ' + hm(v / 60))))));
}

// ── fadiga muscular (estimativa) ──
const MUS = {
  quad: ['Quadríceps', 2.3], post: ['Posteriores de coxa', 2.3], glut: ['Glúteos', 2.1], pant: ['Panturrilhas', 2], tib: ['Tibial anterior', 1.8], adut: ['Adutores', 2], lomb: ['Lombar', 1.8], abd: ['Abdômen', 1.5], obl: ['Oblíquos', 1.5], cost: ['Costas', 1.8], trap: ['Trapézio', 1.6], omb: ['Ombros', 1.7], peit: ['Peitoral', 1.7], bic: ['Bíceps', 1.5], tri: ['Tríceps', 1.5], ante: ['Antebraços', 1.4] };
const MK = Object.keys(MUS);
const USE = {
  run: { quad: 1, post: .8, glut: .75, pant: .95, tib: .5, adut: .4, lomb: .4, abd: .3, obl: .25, omb: .1, trap: .1, ante: .05 },
  walk: { quad: .6, post: .6, glut: .7, pant: .8, tib: .5, adut: .25, lomb: .3, abd: .15, obl: .1 },
  swim: { cost: 1, omb: .95, tri: .7, peit: .6, trap: .6, ante: .5, bic: .4, abd: .4, obl: .35, lomb: .35, glut: .2, quad: .2, post: .15 },
  bike: { quad: 1, glut: .8, post: .5, pant: .5, lomb: .4, abd: .2 } };
function fatigue() {
  const from = iso(add(now, -100)), l = ALL.filter(a => a.d >= from), raw = (m, t) => sum(l, a => {
    const dt = (t - D(a.d)) / DAY; if (dt < -.5) return 0;
    const w = (USE[a.s] || {})[m] || 0, up = ['quad', 'glut', 'pant'].includes(m) && a.up && a.km ? Math.min(1.6, 1 + a.up / a.km / 60) : 1;
    return loadOf(a) * w * up * Math.exp(-Math.max(0, dt) / MUS[m][1]);
  });
  const ref = {}, out = {};
  MK.forEach(m => { const v = []; for (let i = 0; i < 90; i++) v.push(raw(m, +D(iso(add(now, -i))) + DAY / 2)); ref[m] = pct(v, .95); });
  const top = Math.max(...Object.values(ref)) || 1;
  MK.forEach(m => {
    const f = Math.min(1, raw(m, +now) / Math.max(ref[m], top * .35));
    const last = l.filter(a => (USE[a.s] || {})[m] >= .3).pop();
    out[m] = { f, last, eta: f > .33 ? MUS[m][1] * Math.log(f / .33) : 0 };
  });
  return out;
}
const fst = f => f > .66 ? 'Fatigado' : f > .33 ? 'Recuperando' : 'Descansado';
const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const frgb = f => f < .5 ? mix([126, 140, 160], [232, 160, 58], f * 2) : mix([232, 160, 58], [222, 66, 40], f * 2 - 1);
const fcol = f => 'rgb(' + frgb(f).map(Math.round) + ')';

// corpo 3D: campo de distância → malha (surface nets) → WebGL, sem bibliotecas
const EL = (cx, cy, cz, rx, ry, rz) => (x, y, z) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k0 = Math.hypot(a, b, c), k1 = Math.hypot(a / rx, b / ry, c / rz); return k1 ? k0 * (k0 - 1) / k1 : -Math.min(rx, ry, rz); };
const CP = (ax, ay, az, bx, by, bz, r0, r1 = r0) => { const dx = bx - ax, dy = by - ay, dz = bz - az, q = dx * dx + dy * dy + dz * dz; return (x, y, z) => { const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / q)); return Math.hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - r0 - (r1 - r0) * t; }; };
const BASE = [EL(0, 1.665, .005, .074, .1, .092), EL(0, 1.595, .03, .052, .055, .06), CP(0, 1.47, -.01, 0, 1.57, 0, .052), EL(0, 1.28, 0, .158, .2, .1), CP(0, 1.425, -.008, .15, 1.405, -.004, .056, .046), EL(0, 1.07, .004, .13, .19, .086), EL(0, .92, -.005, .142, .1, .088),
  CP(.19, 1.4, 0, .262, 1.13, 0, .034, .03), CP(.262, 1.13, 0, .315, .87, .03, .03, .021), EL(.328, .8, .038, .02, .062, .034), CP(.31, .83, .055, .302, .775, .075, .012),
  CP(.088, .9, 0, .102, .5, .005, .07, .045), CP(.102, .5, .005, .11, .08, -.015, .04, .027), EL(.11, .06, -.03, .03, .04, .035), CP(.112, .035, -.03, .128, .024, .13, .03, .024), EL(.103, .5, .02, .04, .045, .04)];
const SHAPE = {
  peit: [EL(.082, 1.362, .054, .094, .068, .04)], omb: [EL(.184, 1.392, 0, .054, .068, .056)], trap: [CP(.03, 1.525, -.022, .14, 1.44, -.014, .036, .03), CP(.025, 1.45, -.07, .02, 1.24, -.082, .026)],
  cost: [EL(.1, 1.25, -.045, .076, .15, .056)], lomb: [CP(.034, 1.13, -.058, .036, .98, -.066, .027)], abd: [CP(.034, 1.235, .066, .032, .92, .062, .036)], obl: [EL(.108, 1.07, .018, .036, .115, .062)],
  bic: [CP(.212, 1.32, .024, .25, 1.18, .026, .031)], tri: [CP(.214, 1.33, -.024, .252, 1.17, -.022, .033)], ante: [CP(.27, 1.11, .004, .3, .95, .02, .035, .024)],
  glut: [EL(.075, .905, -.06, .078, .085, .062)], quad: [CP(.078, .84, .03, .096, .56, .028, .06, .038), CP(.124, .83, .012, .124, .6, .014, .05, .034)], adut: [CP(.045, .83, 0, .07, .64, 0, .036, .026)],
  post: [CP(.088, .8, -.036, .102, .55, -.026, .05, .034)], pant: [EL(.095, .385, -.035, .036, .11, .04), EL(.126, .39, -.032, .032, .1, .038)], tib: [CP(.115, .43, .016, .115, .2, .006, .031, .022)] };
const smin = (a, b, k) => { const t = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - t * t * k * .25; };
const mdist = MK.map(m => SHAPE[m]);
function sdf(x, y, z) {
  x = Math.abs(x); let d = 1e3;
  for (const f of BASE) d = smin(d, f(x, y, z), .045);
  for (const g of mdist) for (const f of g) d = smin(d, f(x, y, z), .014);
  return d;
}
function buildBody() {
  const S = .0115, x0 = -.38, y0 = -.03, z0 = -.17, nx = Math.ceil(.76 / S) + 1, ny = Math.ceil(1.83 / S) + 1, nz = Math.ceil(.36 / S) + 1, N = nx * ny * nz;
  const g = new Float32Array(N), id = (i, j, k) => i + nx * (j + ny * k), vi = new Int32Array(N).fill(-1), P = [], I = [];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) g[id(i, j, k)] = sdf(x0 + i * S, y0 + j * S, z0 + k * S);
  const cr = []; for (let i = 0; i < 8; i++) for (let b = 1; b < 8; b <<= 1) if (!(i & b)) cr.push([i, i | b]);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = []; let m = 0;
    for (let c = 0; c < 8; c++) { v[c] = g[id(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; if (v[c] < 0) m |= 1 << c; }
    if (!m || m === 255) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of cr) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
    vi[id(i, j, k)] = P.length / 3; P.push(x0 + (i + x / n) * S, y0 + (j + y / n) * S, z0 + (k + z / n) * S);
  }
  const q = (a, b, c, d, f) => f ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c);
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = g[id(i, j, k)] < 0;
    if (o !== g[id(i + 1, j, k)] < 0) q(vi[id(i, j - 1, k - 1)], vi[id(i, j, k - 1)], vi[id(i, j, k)], vi[id(i, j - 1, k)], o);
    if (o !== g[id(i, j + 1, k)] < 0) q(vi[id(i - 1, j, k - 1)], vi[id(i - 1, j, k)], vi[id(i, j, k)], vi[id(i, j, k - 1)], o);
    if (o !== g[id(i, j, k + 1)] < 0) q(vi[id(i - 1, j - 1, k)], vi[id(i, j - 1, k)], vi[id(i, j, k)], vi[id(i - 1, j, k)], o);
  }
  const nv = P.length / 3, NR = new Float32Array(P.length), M = new Int8Array(nv), G = new Float32Array(nv), e = .004;
  for (let i = 0; i < nv; i++) {
    const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2], d = sdf(x, y, z), a = sdf(x + e, y, z) - d, b = sdf(x, y + e, z) - d, c = sdf(x, y, z + e) - d, l = Math.hypot(a, b, c) || 1;
    NR.set([a / l, b / l, c / l], 3 * i);
    const ax = Math.abs(x); let b1 = 1e3, b2 = 1e3, w = -1, bs = 1e3;
    mdist.forEach((g, m) => { let v = 1e3; for (const f of g) v = Math.min(v, f(ax, y, z)); if (v < b1) { b2 = b1; b1 = v; w = m; } else if (v < b2) b2 = v; });
    for (const f of BASE) bs = Math.min(bs, f(ax, y, z));
    if (b1 > bs + .003 || b1 > .02) { M[i] = -1; G[i] = 1; } else { M[i] = w; G[i] = Math.min(1, .5 + Math.min(b2, bs + .006) / .012 - b1 / .012); }
  }
  return { P: new Float32Array(P), N: NR, I: new Uint16Array(I), M, G, nv };
}
function body3d(fat, onsel) {
  const cv = h('canvas', { role: 'img', 'aria-label': 'Corpo 3D com a fadiga estimada por grupo muscular; os valores estão na lista ao lado' });
  const gl = cv.getContext('webgl', { antialias: true, alpha: true });
  if (!gl) return { el: h('p', { class: 'pn-mut' }, 'Este navegador não oferece WebGL. A lista ao lado tem os mesmos dados.'), turn() {}, select() {} };
  const B = buildBody(), sh = (t, src) => { const x = gl.createShader(t); gl.shaderSource(x, src); gl.compileShader(x); return x; }, pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec3 p,n,c;uniform vec4 r;uniform vec2 s;varying vec3 N,C;void main(){vec3 q=vec3(p.x*r.x+p.z*r.y,p.y-.89,-p.x*r.y+p.z*r.x);N=vec3(n.x*r.x+n.z*r.y,n.y,-n.x*r.y+n.z*r.x);C=c;gl_Position=vec4(q.x*s.x,q.y*s.y,-q.z,1.);}'));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, 'precision mediump float;varying vec3 N,C;void main(){vec3 n=normalize(N);float d=max(dot(n,normalize(vec3(.45,.6,.75))),0.);float f=max(dot(n,normalize(vec3(-.7,.1,.4))),0.);float h=pow(max(dot(n,normalize(vec3(.25,.4,.95))),0.),24.);float e=pow(1.-max(n.z,0.),3.);gl_FragColor=vec4(C*(.3+.68*d+.2*f)+h*.1+e*vec3(.16,.13,.1),1.);}'));
  gl.linkProgram(pr); gl.useProgram(pr);
  const buf = (n, d) => { const b = gl.createBuffer(), l = gl.getAttribLocation(pr, n); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 0, 0); return b; };
  buf('p', B.P); buf('n', B.N);
  const col = new Float32Array(B.nv * 3), cb = buf('c', col);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, B.I, gl.STATIC_DRAW); gl.enable(gl.DEPTH_TEST);
  let yaw = 0, sel = -1, auto = !reduce, vis = false, drag = null, raf = 0;
  const uR = gl.getUniformLocation(pr, 'r'), uS = gl.getUniformLocation(pr, 's'), sc = () => { const y = 1.06; return [y * cv.clientHeight / cv.clientWidth, y]; };
  function paint() {
    const cs = MK.map(m => frgb(fat[m].f).map(x => x / 255));
    for (let i = 0; i < B.nv; i++) { const m = B.M[i]; let c = m < 0 ? [.62, .65, .7] : cs[m]; const k = (m < 0 ? .8 : .45 + .55 * B.G[i]) * (sel >= 0 && m !== sel ? .45 : 1); col[3 * i] = c[0] * k; col[3 * i + 1] = c[1] * k; col[3 * i + 2] = c[2] * k; }
    gl.bindBuffer(gl.ARRAY_BUFFER, cb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, col); ask();
  }
  function frame() {
    raf = 0; if (!cv.clientWidth) return;
    const r = Math.min(2, devicePixelRatio || 1), w = Math.round(cv.clientWidth * r), H = Math.round(cv.clientHeight * r);
    if (cv.width !== w || cv.height !== H) { cv.width = w; cv.height = H; }
    if (auto && !drag) { yaw += .006; api.onyaw && api.onyaw(yaw); }
    gl.viewport(0, 0, w, H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(uR, Math.cos(yaw), Math.sin(yaw), 0, 0); gl.uniform2f(uS, ...sc());
    gl.drawElements(gl.TRIANGLES, B.I.length, gl.UNSIGNED_SHORT, 0);
    if (auto && vis) ask();
  }
  const ask = () => { if (!raf) raf = requestAnimationFrame(frame); };
  function hit(e) {
    const b = cv.getBoundingClientRect(), [sx, sy] = sc(), mx = ((e.clientX - b.x) / b.width * 2 - 1) / sx, my = (1 - (e.clientY - b.y) / b.height * 2) / sy + .89, c = Math.cos(yaw), n = Math.sin(yaw);
    let z = -9, k = -1;
    for (let i = 0; i < B.nv; i++) { const x = B.P[3 * i], y = B.P[3 * i + 1], w = B.P[3 * i + 2], dx = x * c + w * n - mx, dy = y - my; if (dx * dx + dy * dy < 1.4e-4) { const q = -x * n + w * c; if (q > z) { z = q; k = i; } } }
    return k < 0 ? -1 : B.M[k];
  }
  cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: yaw, m: 0 }; auto = false; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => {
    if (drag) { const d = e.clientX - drag.x; drag.m = Math.max(drag.m, Math.abs(d)); yaw = drag.y + d * .011; api.onyaw && api.onyaw(yaw); hideTip(); return ask(); }
    const m = hit(e); if (m < 0) return hideTip();
    const f = fat[MK[m]]; showTip(e, MUS[MK[m]][0], [[nf(f.f * 100) + '%', fst(f.f), fcol(f.f)]]);
  });
  const up = e => { if (drag && drag.m < 5 && e.type === 'pointerup') { const m = hit(e); onsel(m < 0 ? null : MK[m]); } drag = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', hideTip);
  new IntersectionObserver(x => { vis = x[0].isIntersecting; if (vis) ask(); }).observe(cv);
  new ResizeObserver(ask).observe(cv);
  const api = { el: cv, turn(a) { yaw = a; auto = false; ask(); }, select(m) { sel = m ? MK.indexOf(m) : -1; paint(); } };
  paint(); return api;
}

// ── seções ──
const forcaOn = d => d >= today && D(d) - now < 14 * DAY && !RACES.some(r => { const x = (D(d) - D(r.d)) / DAY; return x >= -2 && x <= r.rest; });
const sec = (id, t, sub, ...k) => h('section', { class: 'pn-sec', id: 'pn-' + id }, h('h2', {}, t), sub && h('div', { class: 'pn-mut' }, sub), ...k);
const card = (t, sub, ...k) => h('div', { class: 'pn-card' }, t && h('h3', {}, t), sub && h('div', { class: 'pn-mut' }, sub), ...k);

function overview() {
  const H = HEALTH.filter(e => e.date >= INI && e.date <= today), lastOf = k => H.filter(e => e[k] != null).pop(), bb = lastOf('body_battery_end');
  const race = RACES.find(r => r.d >= today), hr = now.getHours();
  const left = race && Math.round((D(race.d) - D(today)) / DAY);
  const metric = (icon, name, big, unit, last, vals, c, note, f) => h('button', { class: 'pn-card', 'aria-label': `${name}: ver histórico`, onclick: () => modal(name, note, vals.length > 1 ? xy(vals, { time: true, line: 7, c, fy: f, area: true, xt: name, label: name + ' por dia' }) : h('p', {}, 'O gráfico mostra 2027 em diante e aparece a partir do segundo registro.')) },
    h('h3', {}, icon + ' ' + name), h('div', { class: 'pn-big' }, big, unit && h('small', {}, ' ' + unit)), h('div', { class: 'pn-spark' }, spark(vals.slice(-30), c, f)), h('div', { class: 'pn-mut' }, last ? 'Último registro · ' + dm(last) : 'Sem registro'));
  const hist = k => H.filter(e => e[k] != null).map(e => ({ x: D(e.date), y: e[k] }));
  const sl = lastOf('sleep_hours'), hv = lastOf('hrv'), rh = lastOf('rhr'), rk = Object.keys(READY).filter(d => d >= INI && d <= today).sort(), rl = rk[rk.length - 1];
  const allDay = {}; ALL.forEach(a => { allDay[a.d] = (allDay[a.d] || 0) + loadOf(a); });
  const loads = []; for (let i = 89; i >= 0; i--) { const d = iso(add(now, -i)); loads.push({ x: D(d), d, v: allDay[d] || 0 }); }
  const ref = pct(loads.filter(x => x.v).map(x => x.v), .95) || 1, eff = loads.filter(x => x.d >= INI).map(x => ({ x: x.x, d: x.d, y: Math.min(100, x.v / ref * 100) })), el = eff.filter(x => x.y).pop();
  const fat = fatigue(), info = h('div', { class: 'pn-mut', 'aria-live': 'polite', style: 'min-height:38px;margin-top:8px' });
  let sel = null, btn = {};
  const pick = m => {
    sel = m === sel ? null : m; b3.select(sel); MK.forEach(k => btn[k].classList.toggle('a', k === sel));
    const f = sel && fat[sel];
    info.textContent = f ? `${MUS[sel][0]}: ${nf(f.f * 100)}% · ${fst(f.f)}. ` + (f.last ? `Último estímulo: ${f.last.n}, ${dm(f.last.d)}. ` : '') + (f.eta ? `Recuperação estimada: ${dm(new Date(+now + f.eta * DAY))}, sem novos treinos.` : '') : 'Arraste para girar. Toque em um músculo para ver o detalhe.';
  };
  const b3 = body3d(fat, pick), rng = h('input', { type: 'range', min: 0, max: 360, value: 0, 'aria-label': 'Girar o corpo', oninput: e => b3.turn(e.target.value * Math.PI / 180) });
  b3.onyaw = y => { rng.value = ((y * 180 / Math.PI) % 360 + 360) % 360; };
  const list = h('ul', { class: 'pn-mus' }, MK.slice().sort((a, b) => fat[b].f - fat[a].f).map(m => h('li', {}, btn[m] = h('button', { onclick: () => pick(m), ...hovp(MUS[m][0], [[nf(fat[m].f * 100) + '%', fst(fat[m].f), fcol(fat[m].f)]]) }, MUS[m][0], h('span', { class: 'pn-track' }, h('i', { style: `display:block;width:${fat[m].f * 100}%;background:${fcol(fat[m].f)}` })), h('b', {}, nf(fat[m].f * 100) + '%')))));
  pick(null);
  return sec('geral', '', null,
    h('div', { class: 'pn-hello' }, h('div', {}, h('div', { class: 'pn-mut' }, now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })), h('h2', {}, `${hr < 12 ? 'Bom dia' : hr < 18 ? 'Boa tarde' : 'Boa noite'}, José`)),
      race && h('div', { class: 'pn-goal' }, h('div', { class: 'pn-mut' }, '🎯 Objetivo'), `${race.n} · ${left ? 'em ' + left + (left > 1 ? ' dias' : ' dia') : 'é hoje'}`)),
    week(),
    bb && h('div', { class: 'pn-card pn-bb' }, h('div', {}, h('div', { class: 'pn-mut' }, `Energia · Body Battery · ${dm(bb.date)}`), h('div', { class: 'pn-big' }, String(bb.body_battery_end), h('small', {}, ` /100 · pico do dia ${bb.body_battery_peak}`))),
      h('div', { class: 'pn-cells', 'aria-hidden': true, ...hovp('Body Battery · ' + dm(bb.date), [[String(bb.body_battery_end), 'último valor', 'var(--accent)'], [String(bb.body_battery_peak), 'pico do dia']]) }, Array.from({ length: 50 }, (_, i) => h('i', { class: i * 2 < bb.body_battery_end ? 'on' : i * 2 < bb.body_battery_peak ? 'peak' : null })))),
    h('div', { class: 'pn-grid pn-g-body' },
      h('div', { class: 'pn-grid', style: 'align-content:start' },
        metric('🌙', 'Sono', sl ? hm(sl.sleep_hours * 60) : '–', sl && sl.sleep_score != null ? 'nota ' + sl.sleep_score : '', sl && sl.date, hist('sleep_hours'), css('--swim'), 'Horas por noite, com média de 7 registros', v => nf(v, 1) + 'h'),
        metric('💚', 'Prontidão', rl ? READY[rl] + '%' : '–', '', rl, rk.map(d => ({ x: D(d), y: READY[d] })), css('--walk'), 'Training Readiness do Garmin (0–100)', v => nf(v)),
        metric('⚡', 'Esforço', el ? nf(el.y) + '%' : '–', '', el && el.d, eff, css('--run'), 'Carga do dia em relação aos seus dias mais pesados dos últimos 90 (100% = percentil 95)', v => nf(v) + '%'),
        metric('💓', 'HRV', hv ? String(hv.hrv) : '–', 'ms', hv && hv.date, hist('hrv'), css('--bike'), 'Variabilidade da FC durante a noite', v => nf(v) + ' ms'),
        metric('❤️', 'FC de repouso', rh ? String(rh.rhr) : '–', 'bpm', rh && rh.date, hist('rhr'), '#e05c5c', 'Batimentos em repouso por dia', v => nf(v) + ' bpm')),
      card('Fadiga muscular agora', 'Estimativa pela carga, modalidade, subida e tempo desde cada treino do Garmin, comparada aos seus últimos 90 dias. Não é medição, e força fora do Garmin não entra na conta.',
        h('div', { class: 'pn-fat' }, h('div', { class: 'pn-body' }, b3.el, rng, h('div', { class: 'pn-leg', style: 'justify-content:center' }, [[.1, 'Descansado'], [.5, 'Recuperando'], [1, 'Fatigado']].map(x => h('span', {}, dot(fcol(x[0])), x[1])))), h('div', {}, list, info)))));
}

// ── previsão do tempo (Open-Meteo, sem chave): São Paulo no Painel; local da prova só na aba Provas ──
let CLIMA = null;
const SP = ['São Paulo', null, -23.55, -46.63, 760], TREINO_H = [6, 8, 10];   // 6 h: largada mais comum dos treinos
async function buscaClima(L) {
  const c = new AbortController(), tm = setTimeout(() => c.abort(), 12000);
  try {
    const q = await fetch('https://api.open-meteo.com/v1/forecast?latitude=' + L.map(x => x[2]) + '&longitude=' + L.map(x => x[3]) + '&elevation=' + L.map(x => x[4]) + '&hourly=temperature_2m,apparent_temperature,precipitation_probability,weather_code&timezone=auto&forecast_days=16', { signal: c.signal });
    if (!q.ok) throw Error('clima ' + q.status);
    return [].concat(await q.json()).map(w => { const o = {}; w.hourly.time.forEach((t, i) => { o[t.slice(0, 13)] = { t: w.hourly.temperature_2m[i], s: w.hourly.apparent_temperature[i], p: w.hourly.precipitation_probability[i], c: w.hourly.weather_code[i] }; }); return o; });
  } finally { clearTimeout(tm); }
}
const ceu = c => c >= 95 ? ['⛈️', 'trovoada'] : c >= 80 && c <= 82 ? ['🌧️', 'pancadas'] : c >= 71 && c <= 86 ? ['🌨️', 'neve'] : c >= 61 ? ['🌧️', 'chuva'] : c >= 51 ? ['🌦️', 'garoa'] : c >= 45 ? ['🌫️', 'nevoeiro'] : c === 3 ? ['☁️', 'nublado'] : c ? ['⛅', 'sol e nuvens'] : ['☀️', 'céu limpo'];
const hk = (d, x) => { const n = Math.floor(x + .5); return iso(add(D(d), Math.floor(n / 24))) + 'T' + String(n % 24).padStart(2, '0'); };   // dia + horas → chave
const naHora = (w, d, x) => { const v = w && w[hk(d, x)]; return v && v.t != null ? v : null; };
function diaClima(k) { // São Paulo das 5 h às 21 h; dias de prova ficam sem previsão aqui
  if (!CLIMA || k < today || RACES.some(r => raceDays(r).some(x => x.d === k))) return null;
  const v = Array.from({ length: 17 }, (_, j) => naHora(CLIMA.sp, k, j + 5)).filter(Boolean);
  if (!v.length) return null;
  const T = v.map(x => x.t), pr = Math.max(...v.map(x => x.p || 0)), pior = Math.max(...v.map(x => x.c));
  return h('div', { class: 'pn-tempo', ...hovp(`São Paulo · ${dm(k)}`, [6, 9, 12, 15, 18].map(x => [x, naHora(CLIMA.sp, k, x)]).filter(x => x[1]).map(([x, y]) => [`${x} h: ${nf(y.t)} °C`, `${ceu(y.c)[1]} · chuva ${nf(y.p || 0)}%`])) }, `${ceu(pior)[0]} ${nf(Math.min(...T))}–${nf(Math.max(...T))} °C · ${nf(pr)}%`);
}
// semana do plano: o que o coach marcou e o que foi feito
function fase(m) {
  const a = iso(m), b = iso(add(m, 6));
  for (const r of RACES) {
    const sem = Math.round((monday(D(r.d)) - m) / DAY / 7);
    if (raceDays(r).some(x => x.d >= a && x.d <= b)) return ['Prova', 'var(--race)'];
    if (sem > 0 && sem <= (r.taper || 0)) return ['Taper', 'var(--run)'];
    if (sem < 0 && a <= iso(add(D(r.d), r.rest || 0))) return ['Recuperação', 'var(--walk)'];
  }
  return null;
}
function resumo(p) { // etapas repetidas viram "3× …"
  const o = []; p.steps.forEach(x => { const t = (x.km && !/\d\s*km/i.test(x.n) ? nf(x.km, x.km % 1 ? 1 : 0) + ' km ' : x.min ? hm(x.min) + ' ' : '') + x.n, u = o[o.length - 1]; if (u && u.t === t) u.c++; else o.push({ t, c: 1 }); });
  return p.steps.length < 2 ? '' : o.map(x => (x.c > 1 ? x.c + '× ' : '') + x.t).join(' + ');
}
function week() {
  const min = monday(D(INI)), max = monday(D(PLAN.filter(p => p.s !== 'race').map(p => p.d).concat(today).sort().pop())), hoje = monday(now);
  let cur = hoje; const box = h('div', { class: 'pn-week' }), ttl = h('strong', {}), chip = h('span', { class: 'pn-chip' });
  const ant = h('button', { 'aria-label': 'Semana anterior', onclick: () => go(-7) }, '‹'), pro = h('button', { 'aria-label': 'Próxima semana', onclick: () => go(7) }, '›'), atual = h('button', { class: 'w', onclick: () => { cur = hoje; draw(); } }, 'Hoje');
  const go = n => { const q = add(cur, n); if (q >= min && q <= max) { cur = q; draw(); } };
  function draw() {
    const a = iso(cur), b = iso(add(cur, 6)), f = fase(cur), pub = PLANALL.some(p => p.s !== 'race' && p.d >= a && p.d <= b);
    ttl.textContent = `Semana de ${dm(cur)} a ${dm(add(cur, 6))}`;
    chip.hidden = !f; if (f) { chip.textContent = f[0]; chip.style.cssText = `color:${f[1]};border-color:${f[1]}`; }
    ant.disabled = +cur <= +min; pro.disabled = +cur >= +max; atual.hidden = +cur === +hoje;
    box.replaceChildren(...Array.from({ length: 7 }, (_, i) => {
      const d = add(cur, i), k = iso(d), done = ALL.filter(x => x.d === k && real(x)).sort((x, y) => y.min - x.min), pl = PLANALL.filter(p => p.d === k), z = [0, 1, 2, 3, 4].map(i => sum(done, x => x.z && x.z[i])), zt = sum(z, x => x);
      const feito = p => done.some(x => p.s === 'swim' ? x.s === 'swim' : x.s !== 'swim');
      return h('div', { class: 'pn-wd' + (k === today ? ' now' : '') },
        h('div', { class: 'd' }, h('b', {}, d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')), ' ' + dm(d)),
        h('div', { class: 'c' }, diaClima(k),
          done.map(x => h('button', { class: 'f', style: `--c:${color(x.s)}`, onclick: () => openAct(x) }, h('b', {}, `${SPORT[x.s][1]} ${x.km ? nf(x.km, 1) + ' km' : hm(x.min)}`), h('span', {}, ['✅', paceTxt(x), x.hr && x.hr + ' bpm'].filter(Boolean).join(' · ').replace('✅ · ', '✅ ')))),
          zt ? h('div', { class: 'z', ...hovp('Zonas de FC', z.map((v, i) => [hm(v / 60), `Z${i + 1} · ${nf(v / zt * 100)}%`, ZC[i]]).filter((_, i) => z[i])) }, z.map((v, i) => v ? h('i', { style: `flex:${v};background:${ZC[i]}` }) : null)) : null,
          pl.map(p => h('button', { class: 'p' + (feito(p) ? ' ok' : ''), style: `--c:${color(p.s)}`, onclick: () => openPlan(p) }, h('b', {}, (feito(p) ? 'Plano: ' : SPORT[p.s][1] + ' ') + p.n), resumo(p) ? h('span', {}, resumo(p)) : null, !feito(p) && k < today ? h('span', {}, 'Sem registro no Garmin') : null)),
          d.getDay() >= 1 && d.getDay() <= 4 && forcaOn(k) && FORCA.some(x => x.day === d.getDay()) ? h('button', { class: 'p', style: `--c:${color('gym')}`, onclick: () => openForca(d.getDay(), k) }, h('b', {}, '💪 Ficha de força')) : null,
          !done.length && !pl.length ? h('div', { class: 'pn-mut' }, pub || fase(cur) && fase(cur)[0] === 'Prova' ? '😴 Descanso' : 'Sem treino publicado') : null));
    }));
  }
  draw();
  return h('div', { class: 'pn-card', id: 'pn-semana', style: 'margin-bottom:14px' }, h('div', { class: 'pn-calnav' }, ttl, chip, atual, ant, pro), box);
}

const F = { per: 12, sp: 'all', met: 'min' };
const METS = { min: ['Tempo', a => a.min, v => hm(v)], km: ['Distância', a => a.km, v => nf(v, 1) + ' km'], load: ['Carga', loadOf, v => nf(v)] };
const ORDER = ['run', 'swim', 'walk', 'bike', 'gym', 'other', 'race'];
function periodStart() { const a = iso(add(monday(now), -77)); return F.per === 12 && a > INI ? a : INI; }
const deDia = k => dm(k < INI ? INI : k);
const HATCH = c => ({ fill: c, 'fill-opacity': .22, stroke: c, 'stroke-width': 1.2, 'stroke-dasharray': '3 2' });
function volume() {
  const box = h('div'), used = ORDER.filter(k => A.some(a => a.s === k) || PROG.some(a => a.s === k));
  // semana que já tem treino feito mostra só o feito (pedido do José)
  const feitas = new Set(A.map(a => iso(monday(D(a.d)))));
  const distrib = (l, from, mn, mf, mt) => {
    const g = PROG.filter(a => a.d >= from && (F.sp === 'all' ? a.s !== 'race' : a.s === F.sp)), q = l.filter(a => F.sp !== 'all' || a.s !== 'race'), est = F.met === 'km' ? '' : '~';
    const ps = used.map(k => ({ n: SPORT[k][0], c: color(k), f: sum(q.filter(a => a.s === k), mf), p: sum(g.filter(a => a.s === k), mf) })).filter(p => p.f || p.p), f = sum(ps, p => p.f), p = sum(ps, x => x.p), ate = sum(g.filter(a => a.d <= today), mf);
    return card('Feito e programado', mn + ' por modalidade' + (g.length ? `, plano até ${dm(g[g.length - 1].d)}` : '') + (F.sp === 'all' ? ', sem a prova' : ''),
      donutFP(ps, mt, mt(f), p ? `de ${est}${mt(p)}` : 'feito'),
      ps.map(x => h('div', { class: 'pn-fp', ...hovp(x.n, [[mt(x.f), 'feito', x.c], [est + mt(x.p), 'programado']]) }, h('div', {}, h('span', {}, dot(x.c), x.n), h('b', {}, mt(x.f), h('small', {}, x.p ? ` de ${est}${mt(x.p)}` : ' fora do plano'))), h('div', { class: 'pn-track' }, h('i', { style: `width:${Math.min(100, x.f / (x.p || x.f) * 100)}%;background:${x.c}` })))),
      h('div', { class: 'pn-mut', style: 'margin-top:10px' }, `Até hoje: ${mt(f)} feitos, ${est}${mt(ate)} programados.` + (est ? ' O programado é estimado pelo seu ritmo recente.' : '')));
  };
  const draw = () => {
    const from = periodStart(), l = A.filter(a => a.d >= from && a.d <= today && (F.sp === 'all' || a.s === F.sp)), prox = TODO.filter(a => F.sp === 'all' || a.s === F.sp), fu = prox.filter(a => !feitas.has(iso(monday(D(a.d))))), treino = fu.filter(a => a.s !== 'race' || F.sp === 'race'), [mn, mf, mt] = METS[F.met], sp = used.filter(k => l.some(a => a.s === k) || fu.some(a => a.s === k));
    const fim = fu.length ? D(fu[fu.length - 1].d) : now, weeks = []; for (let w = monday(D(from)); w <= (fim > now ? fim : now); w = add(w, 7)) { const a = iso(w), b = iso(add(w, 6)), em = x => x.d >= a && x.d <= b, q = l.filter(em), g = fu.filter(em); weeks.push({ a, b, v: sp.map(k => sum(q.filter(x => x.s === k), mf)), f: sp.map(k => sum(g.filter(x => x.s === k), mf)), n: q.length, m: g.length }); }
    const tot = sum(l, mf), totF = sum(treino, mf), mais = totF ? h('small', {}, `  feito · + ${mt(totF)} planejado`) : null, z = [0, 1, 2, 3, 4].map(i => sum(l, a => a.z && a.z[i])), noz = l.filter(a => !a.z).length;
    const corta = () => { const o = weeks.map(x => sum(x.v, y => y) + sum(x.f, y => y)).sort((a, b) => b - a); return o[1] > 0 && o[0] > 3 * o[1] && sp.includes('race'); };
    const bars = chart(230, (w, H) => {
      const L = 40, B = 24, T = 8, wt = weeks.map(x => sum(x.v, y => y) + sum(x.f, y => y)), ord = wt.slice().sort((a, b) => b - a), corta = ord[1] > 0 && ord[0] > 3 * ord[1], mx = Math.max(corta ? ord[1] * 1.5 : ord[0], 1), u = F.met === 'min' ? 60 : 1, bw = (w - L) / weeks.length, svg = s('svg', { viewBox: `0 0 ${w} ${H}`, height: H, role: 'group', 'aria-label': 'Volume semanal por modalidade' }), Y = v => T + (1 - Math.min(v, mx) / mx) * (H - T - B);
      ticks(0, mx / u, 4).forEach(t => svg.append(s('line', { x1: L, x2: w, y1: Y(t * u), y2: Y(t * u), stroke: 'var(--border)' }), s('text', { x: L - 6, y: Y(t * u) + 4, 'text-anchor': 'end' }, nf(t, t % 1 ? 1 : 0) + (u > 1 ? 'h' : ''))));
      const ev = Math.ceil(weeks.length / Math.max(2, Math.floor((w - L) / 58)));
      weeks.forEach((k, i) => {
        let y = 0; const x = L + i * bw, W = Math.min(28, bw - 2), g = s('g', { ...hov(`${deDia(k.a)} – ${dm(k.b)}`, k.v.map((v, j) => [mt(v), SPORT[sp[j]][0], color(sp[j])]).filter((_, j) => k.v[j]).concat(k.f.map((v, j) => sp[j] === 'race' ? [F.met === 'km' ? mt(v) : 'BR135', 'Prova', color('race')] : [mt(v), SPORT[sp[j]][0] + ' planejada', color(sp[j])]).filter((_, j) => k.f[j]), k.n ? [[mt(sum(k.v, v => v)), `total feito · ${k.n} ativ.`]] : (t => t ? [[mt(t), 'total planejado' + (k.f.some((v, j) => v && sp[j] === 'race') ? ', sem a prova' : '')]] : [])(sum(k.f.filter((_, j) => sp[j] !== 'race'), v => v)))) }, s('rect', { x, y: T, width: bw, height: H - T - B, fill: 'transparent' }));
        k.v.forEach((v, j) => { if (!v) return; const a = Y(y + v), b = Y(y), gap = y ? 2 : 0; g.append(s('rect', { x: x + (bw - W) / 2, y: a, width: W, height: Math.max(1, b - a - gap), rx: Math.min(3, W / 3), fill: color(sp[j]) })); y += v; });
        k.f.forEach((v, j) => { if (!v) return; const a = Y(y + v), b = Y(y); g.append(s('rect', { x: x + (bw - W) / 2 + .6, y: a + .6, width: W - 1.2, height: Math.max(1, b - a - 2.6), rx: Math.min(3, W / 3), ...HATCH(color(sp[j])) })); y += v; });
        if (wt[i] > mx) g.append(s('path', { d: `M${x + (bw - W) / 2 - 3} ${T + 26}l${W + 6} -8`, stroke: 'var(--card)', 'stroke-width': 4 }));
        svg.append(g); if (i % ev === 0) svg.append(s('text', { x: x + bw / 2, y: H - 6, 'text-anchor': i ? 'middle' : 'start' }, deDia(k.a)));
      });
      return svg;
    });
    const leg = h('div', { class: 'pn-leg' }, sp.map(k => h('span', {}, dot(color(k)), SPORT[k][0])), totF ? h('span', {}, 'Tracejado: planejado, com tempo e carga estimados pelo seu ritmo recente. Semana já iniciada mostra só o feito.' + (corta() ? ' Barra cortada: BR135, fora da escala.' : '')) : null), days = new Set(l.map(a => a.d)).size;
    box.replaceChildren(
      h('div', { class: 'pn-big', style: 'margin-bottom:12px' }, hm(sum(l, a => a.min)) + ' de treino', h('small', {}, `  ${l.length} ${l.length === 1 ? 'atividade' : 'atividades'} de ${dm(from)} a ${dm(today)}` + (treino.length ? ` · + ${hm(sum(treino, a => a.min))} planejadas nas próximas semanas, até ${dm(treino[treino.length - 1].d)}` : ''))),
      h('div', { class: 'pn-grid pn-g-vol' },
        card('Volume semanal', mn + ' por semana', h('div', { class: 'pn-big' }, mt(tot), mais), bars, leg, h('details', {}, h('summary', {}, 'Ver tabela'), h('table', { class: 'pn-tab' }, h('tr', {}, h('th', {}, 'Semana'), sp.map(k => h('th', {}, SPORT[k][0])), h('th', {}, 'Total')), weeks.map(k => h('tr', {}, h('td', {}, `${deDia(k.a)} – ${dm(k.b)}`), k.v.map((v, j) => h('td', {}, [v && mt(v), k.f[j] && (sp[j] === 'race' && F.met !== 'km' ? '(prova)' : `(${mt(k.f[j])})`)].filter(Boolean).join(' ') || '–')), h('td', {}, [sum(k.v, v => v) && mt(sum(k.v, v => v)), (t => t && `(${mt(t)})`)(sum(k.f.filter((_, j) => sp[j] !== 'race' || F.met === 'km'), v => v))].filter(Boolean).join(' ') || '–'))), h('tr', {}, h('td', { colspan: sp.length + 2, style: 'text-align:left' }, 'Entre parênteses: planejado.'))))),
        card('Duração média', 'por sessão, sem a prova', (q => h('div', { class: 'pn-big' }, q.length ? hm(sum(q, a => a.min) / q.length) : '–'))(l.concat(fu).filter(a => a.s !== 'race')), h('div', { class: 'pn-mut' }, fu.length ? 'feito e planejado' : 'feito'), sp.filter(k => k !== 'race').map(k => { const q = l.concat(fu).filter(a => a.s === k); return h('div', { class: 'pn-kv' }, h('span', {}, dot(color(k)), SPORT[k][0]), h('b', {}, hm(sum(q, a => a.min) / q.length))); })),
        distrib(l, from, mn, mf, mt)),
      h('div', { class: 'pn-grid pn-g-32', id: 'pn-zonas', style: 'margin-top:14px;scroll-margin-top:64px' },
        card('Distribuição por zonas', 'Só treinos feitos · tempo por faixa de frequência cardíaca' + (noz ? ` · ${noz} sem FC de fora` : ''), zoneRows(z)),
        card('Próximos e últimos treinos', 'Toque para ver o detalhe', prox.length ? h('h4', { class: 'pn-mut', style: 'margin:8px 0 2px;font-weight:700' }, 'Planejados') : null, prox.slice(0, 4).map(a => h('button', { class: 'pn-row', onclick: () => openPlan(a.p) }, dot(color(a.s)), h('div', {}, h('strong', {}, a.n), h('span', { class: 'pn-mut' }, `${SPORT[a.s][0]} · ${dm(a.d)}${a.km ? ' · ' + nf(a.km, a.km % 1 ? 1 : 0) + ' km' : ''} · ~${hm(a.min)}`)), '›')), h('h4', { class: 'pn-mut', style: 'margin:12px 0 2px;font-weight:700' }, 'Feitos'), l.slice(-4).reverse().map(a => h('button', { class: 'pn-row', onclick: () => openAct(a) }, dot(color(a.s)), h('div', {}, h('strong', {}, a.n), h('span', { class: 'pn-mut' }, `${SPORT[a.s][0]} · ${dm(a.d)} · ${hm(a.min)}${a.km ? ' · ' + nf(a.km, 1) + ' km' : ''}`)), '›')))));
  };
  draw();
  return sec('volume', 'Volume e intensidade', '2027 em diante. Os filtros valem para todos os quadros desta seção.',
    h('div', { class: 'pn-filters' }, iso(add(monday(now), -77)) > INI && seg([[12, '12 semanas'], ['y', 'Este ano']], F.per, v => { F.per = v; draw(); }, 'Período'), seg([['all', 'Todas'], ...used.map(k => [k, SPORT[k][0]])], F.sp, v => { F.sp = v; draw(); }, 'Modalidade'), seg(Object.keys(METS).map(k => [k, METS[k][0]]), F.met, v => { F.met = v; draw(); }, 'Medida')), box);
}

function consistency() {
  let yr = now.getFullYear(), mode = 'd', met = 'min';
  const min = +INI.slice(0, 4), box = h('div'), ttl = h('strong', {}), RAMP = ['#242a38', '#5a3f17', '#8c5e17', '#c98318', '#ffc562'];
  const draw = () => {
    const y0 = new Date(yr, 0, 1, 12), y1 = new Date(yr, 11, 31, 12), l = A.filter(a => +a.d.slice(0, 4) === yr), f = METS[met], val = {}, fut = {}, pd = {};
    l.forEach(a => { val[a.d] = (val[a.d] || 0) + (f[1](a) || 0); });
    const pl = TODO.filter(a => +a.d.slice(0, 4) === yr); pl.forEach(a => { fut[a.d] = (fut[a.d] || 0) + (f[1](a) || 0); (pd[a.d] = pd[a.d] || []).push(a); });
    const first = monday(y0), nw = Math.floor((monday(y1) - first) / DAY / 7 + .5) + 1, cells = [];
    if (mode === 'd') for (let d = y0; d <= y1; d = add(d, 1)) { const k = iso(d); cells.push({ c: Math.floor((monday(d) - first) / DAY / 7 + .5), r: (d.getDay() + 6) % 7, v: val[k] || 0, p: fut[k] || 0, t: d.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' }), k, fut: k > today }); }
    else for (let c = 0; c < nw; c++) { const a = iso(add(first, c * 7)), b = iso(add(first, c * 7 + 6)); cells.push({ c, r: 0, v: sum(Object.keys(val).filter(k => k >= a && k <= b), k => val[k]), p: sum(Object.keys(fut).filter(k => k >= a && k <= b), k => fut[k]), t: `${deDia(a)} – ${dm(b)}`, fut: a > today }); }
    const on = cells.filter(c => c.v + c.p).map(c => c.v + c.p), q = [.25, .5, .75].map(p => pct(on, p)), lev = v => !v ? 0 : 1 + q.filter(t => v > t).length, S = 15, L = 30, RH = mode === 'd' ? S : 60, rows = mode === 'd' ? 7 : 1;
    const svg = s('svg', { viewBox: `0 0 ${L + nw * S} ${rows * RH + 20}`, style: 'min-width:720px', role: 'group', 'aria-label': 'Constância de treinos em ' + yr });
    if (mode === 'd') ['Seg', 'Qua', 'Sex'].forEach((t, i) => svg.append(s('text', { x: 0, y: i * 2 * S + 11 }, t)));
    for (let m = 0; m < 12; m++) svg.append(s('text', { x: L + Math.floor((monday(new Date(yr, m, 1, 12)) - first) / DAY / 7 + .5) * S, y: rows * RH + 14 }, MES[m]));
    cells.forEach(c => { const a = c.k && byDay[c.k], g = c.k && pd[c.k], rows = (a || []).map(x => [f[2](f[1](x) || 0), x.n, color(x.s)]).concat((g || []).map(x => ['~' + f[2](f[1](x) || 0), x.n + ' · planejado', color(x.s)])); svg.append(s('rect', { x: L + c.c * S + .5, y: c.r * RH + .5, width: S - 3, height: RH - 3, rx: 3, fill: RAMP[lev(c.v + c.p)], 'fill-opacity': c.p ? .45 : c.fut ? .35 : 1, stroke: c.p ? '#ffc562' : null, 'stroke-width': c.p ? 1 : null, 'stroke-dasharray': c.p ? '2 1.5' : null, style: a || g ? 'cursor:pointer' : null, onclick: a ? () => a.length === 1 ? openAct(a[0]) : openDay(c.k) : g ? () => openPlan(g[0].p) : null, ...hov(c.t, rows.length ? rows : c.v || c.p ? [c.v && [f[2](c.v), 'feito'], c.p && ['~' + f[2](c.p), 'planejado']].filter(Boolean) : [[c.fut ? 'Sem treino planejado' : 'Sem treino', '']]), tabindex: a || g ? 0 : null })); });
    ttl.textContent = String(yr);
    const days = Object.keys(val).length;
    box.replaceChildren(h('div', { class: 'pn-mut', style: 'margin-bottom:10px' }, `${yr}: ${l.length} ${l.length === 1 ? 'treino feito' : 'treinos feitos'} em ${days} ${days === 1 ? 'dia' : 'dias'}` + (pl.length ? ` · ${Object.keys(pd).length} dias com treino planejado até ${dm(pl[pl.length - 1].d)}` : '')), h('div', { class: 'pn-heat' }, svg), h('div', { class: 'pn-leg' }, 'Menos', h('span', {}, RAMP.map(c => dot(c))), 'Mais', h('span', {}, h('i', { style: 'background:rgba(255,197,98,.2);outline:1px dashed #ffc562;outline-offset:-1px' }), 'Planejado')));
    const hb = box.querySelector('.pn-heat'); requestAnimationFrame(() => { if (yr === now.getFullYear()) hb.scrollLeft = (now - y0) / (y1 - y0) * hb.scrollWidth - hb.clientWidth * .8; });
  };
  const nav = d => { yr = Math.max(min, Math.min(now.getFullYear(), yr + d)); draw(); };
  draw();
  return sec('constancia', 'Constância', null, h('div', { class: 'pn-card' }, h('div', { class: 'pn-calnav' }, ttl, seg([['d', 'Diário'], ['w', 'Semanal']], mode, v => { mode = v; draw(); }, 'Agrupar'), seg(Object.keys(METS).map(k => [k, METS[k][0]]), met, v => { met = v; draw(); }, 'Medida'), min < now.getFullYear() && [h('button', { 'aria-label': 'Ano anterior', onclick: () => nav(-1) }, '‹'), h('button', { 'aria-label': 'Próximo ano', onclick: () => nav(1) }, '›')]), box));
}
const openDay = k => modal(D(k).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }), byDay[k].length + ' atividades', byDay[k].map(a => h('button', { class: 'pn-row', onclick: () => openAct(a) }, dot(color(a.s)), h('div', {}, h('strong', {}, a.n), h('span', { class: 'pn-mut' }, `${hm(a.min)}${a.km ? ' · ' + nf(a.km, 1) + ' km' : ''}`)), '›')));

function performance_() {
  const from = iso(add(now, -84)) > INI ? iso(add(now, -84)) : INI, out = [];
  if (FORCA.length) {
    const g = {}; FORCA.forEach(x => { (g[x.m] = g[x.m] || []).push(x); });
    const l = Object.keys(g).map(m => ({ m, v: sum(g[m], x => x.sets), x: g[m] })).sort((a, b) => b.v - a.v), T = sum(l, x => x.v), R = ['#f0a63a', '#cf8c2c', '#ab7324', '#875b1d', '#664618', '#4b3514', '#3a2b14'];
    const op = x => modal(x.m, `${x.v} séries por semana`, x.x.map(e => h('div', { class: 'pn-kv' }, h('span', {}, `${['Seg', 'Ter', 'Qua', 'Qui'][e.day - 1]} · ${e.n}`), h('b', { style: 'white-space:nowrap' }, `${e.sets} × ${e.p.Reps || e.p.Tempo || ''}`))));
    out.push(h('h3', { style: 'margin:6px 0 10px' }, '💪 Força'), card('Séries planejadas por grupo muscular', `Ficha semanal da aba Força · ${FORCA.length} exercícios. O Garmin não tem treinos de força registrados, então aqui aparece o planejado, não o realizado.`.replace(/O Garmin.*$/, A.some(a => a.s === 'gym') ? 'Mostra o planejado, não o realizado.' : '$&'),
      h('div', { class: 'pn-grid pn-g-2', style: 'align-items:center;margin-top:8px' }, donut(l.map((x, i) => ({ n: x.m, v: x.v, c: R[Math.min(i, 6)], txt: x.v + ' séries', on: () => op(x) })), String(T), 'séries/semana'),
        h('div', {}, l.map((x, i) => h('button', { class: 'pn-row', onclick: () => op(x) }, dot(R[Math.min(i, 6)]), h('div', {}, x.m), h('b', {}, x.v + ' séries'), h('span', { class: 'pn-mut' }, nf(x.v / T * 100) + '%'), '›'))))));
  }
  ['run', 'swim', 'walk', 'bike'].forEach(k => {
    const l = A.filter(a => a.s === k && a.d >= from && a.d <= today && a.km >= (k === 'swim' ? .2 : 1) && pace(a)), prox = TODO.filter(a => a.s === k);
    if (l.length < 3) { if (l.length + prox.length) out.push(h('h3', { style: 'margin:22px 0 10px' }, `${SPORT[k][1]} ${SPORT[k][0]}`), card(null, null, h('p', { class: 'pn-mut' }, `${l.length} de 3 treinos em 2027 para mostrar ritmo e eficiência.`), l.map(a => h('button', { class: 'pn-row', onclick: () => openAct(a) }, dot(color(k)), h('div', {}, h('strong', {}, `${dm(a.d)} · ${nf(a.km, 1)} km`), h('span', { class: 'pn-mut' }, 'feito · ' + [paceTxt(a), a.hr && a.hr + ' bpm'].filter(Boolean).join(' · '))), '›')), prox.slice(0, 3).map(a => h('button', { class: 'pn-row', onclick: () => openPlan(a.p) }, dot(color(k)), h('div', {}, h('strong', {}, `${dm(a.d)} · ${a.n}`), h('span', { class: 'pn-mut' }, 'planejado')), '›')))); return; }
    const u = k === 'swim' ? '/100m' : '/km', fy = (v, ax) => ms(v) + (ax ? '' : ' ' + u), hr = l.filter(a => a.hr), t0 = +D(l[0].d), t1 = +D(l[l.length - 1].d);
    out.push(h('h3', { style: 'margin:22px 0 10px' }, `${SPORT[k][1]} ${SPORT[k][0]} `, h('span', { class: 'pn-mut' }, `${l.length} atividades${k === 'swim' ? '' : ' de 1 km ou mais'}`)), h('div', { class: 'pn-grid pn-g-2' },
      card('Tendência de ritmo', `min${u}, mais rápido em cima. A linha é a média de até 5 treinos.`, xy(l.map(a => ({ x: D(a.d), y: pace(a), a, t: `${a.n} · ${dm(a.d)}` })), { time: true, inv: true, line: 5, c: color(k), fy, xt: 'ritmo', onpick: p => openAct(p.a), label: 'Ritmo por treino' })),
      hr.length > 2 && card('Eficiência aeróbica', 'Ritmo × FC média (bpm). Mais alto e à esquerda é melhor; pontos fortes são os recentes.', xy(hr.map(a => ({ x: a.hr, y: pace(a), a, t: `${a.n} · ${dm(a.d)}`, o: .3 + .7 * (+D(a.d) - t0) / ((t1 - t0) || 1) })), { inv: true, c: color(k), fy, fx: v => nf(v) + ' bpm', xt: 'ritmo', onpick: p => openAct(p.a), label: 'Ritmo por frequência cardíaca' }))));
  });
  return sec('desempenho', 'Desempenho por modalidade', '2027 em diante, até 12 semanas. Toque em um ponto para abrir o treino.', out);
}

function calendar() {
  let cur = new Date(now), mode = 'm'; const grid = h('div'), ttl = h('strong', {});
  const ev = (cls, k, t, sub, on) => h('button', { class: 'pn-ev ' + cls, style: `--c:${color(k)}`, title: t, 'aria-label': `${SPORT[k][0]}: ${t}${cls ? ', concluído' : ', planejado'}`, onclick: on }, h('em', {}, h('span', { class: sub ? 'e' : null }, SPORT[k][1] + ' '), sub), h('em', { class: 't' }, t));
  const draw = () => {
    const m = mode === 'm', a = monday(m ? new Date(cur.getFullYear(), cur.getMonth(), 1, 12) : cur), e = m ? add(monday(new Date(cur.getFullYear(), cur.getMonth() + 1, 0, 12)), 6) : add(a, 6);
    ttl.textContent = m ? cur.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }) : `${dm(a)} – ${dm(e)}`;
    const c = h('div', { class: 'pn-cal' + (m ? '' : ' week') }, ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map(x => h('div', { class: 'h' }, x)));
    for (let d = a; d <= e; d = add(d, 1)) {
      const k = iso(d), done = byDay[k] || [], foot = done.some(x => x.s !== 'swim'), wd = d.getDay();
      const pl = PLAN.filter(p => p.d === k && !(p.s === 'swim' ? done.some(x => x.s === 'swim') : foot));
      c.append(h('div', { class: 'pn-day' + (m && d.getMonth() !== cur.getMonth() ? ' off' : '') + (k === today ? ' now' : '') }, h('span', {}, m ? d.getDate() : d.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric' })),
        done.map(x => ev('done', x.s, x.n, x.km >= .1 ? nf(x.km, x.km < 10 ? 1 : 0) + 'k' : hm(x.min), () => openAct(x))),
        pl.map(p => { const km = sum(p.steps, x => x.km); return ev('', p.s, p.n, km ? nf(km, km % 1 ? 1 : 0) + 'k' : '', () => openPlan(p)); }),
        wd >= 1 && wd <= 4 && forcaOn(k) && FORCA.some(x => x.day === wd) && ev('', 'gym', 'Ficha de força', FORCA.filter(x => x.day === wd).length + ' ex.', () => openForca(wd, k))));
    }
    grid.replaceChildren(c);
  };
  const go = n => { const q = cur; cur = mode === 'm' ? new Date(cur.getFullYear(), cur.getMonth() + n, 1, 12) : add(cur, 7 * n); if (iso(mode === 'm' ? new Date(cur.getFullYear(), cur.getMonth() + 1, 0, 12) : add(monday(cur), 6)) < INI) cur = q; draw(); };
  draw();
  return sec('treinos', 'Treinos', 'Preenchido: concluído no Garmin. Tracejado: planejado pelo coach ou ficha da aba Força.', h('div', { class: 'pn-card' }, h('div', { class: 'pn-calnav' }, ttl, seg([['w', 'Semana'], ['m', 'Mês']], mode, v => { mode = v; draw(); }, 'Visualização'), h('button', { class: 'w', onclick: () => { cur = new Date(now); draw(); } }, 'Hoje'), h('button', { 'aria-label': 'Anterior', onclick: () => go(-1) }, '‹'), h('button', { 'aria-label': 'Próximo', onclick: () => go(1) }, '›')), grid,
    h('div', { class: 'pn-leg' }, ['run', 'swim', 'walk', 'bike', 'gym', 'race'].map(k => h('span', {}, dot(color(k)), SPORT[k][0])))));
}

function sources() {
  const d30 = iso(add(now, -29)), from = d30 > INI ? d30 : INI, nd = Math.round((D(today) - D(from)) / DAY) + 1, H = HEALTH.filter(e => e.date >= from && e.date <= today), cov = [['Sono', 'sleep_hours'], ['HRV', 'hrv'], ['FC de repouso', 'rhr'], ['Body Battery', 'body_battery_end']].map(x => [x[0], H.filter(e => e[x[1]] != null).length]);
  cov.push(['Prontidão', Object.keys(READY).filter(d => d >= from && d <= today).length]);
  const fut = PLAN.filter(p => p.d >= today && p.s !== 'race');
  return sec('fontes', 'Fontes de dados', null, h('div', { class: 'pn-grid pn-g-2' },
    card('⌚ Garmin Connect', `Dias com registro desde ${dm(from)}`, cov.map(c => h('div', { class: 'pn-zone', ...hovp(c[0], [[`${c[1]} de ${nd} dias`, nf(c[1] / nd * 100) + '%', 'var(--accent)']]) }, h('div', {}, c[0]), h('div', { class: 'pn-track' }, h('i', { style: `width:${c[1] / nd * 100}%;background:var(--accent)` })), h('b', {}, `${c[1]} de ${nd}`)))),
    card('🔄 Atualização', null, [['Atividades e saúde (sync diário)', dm(SYNC)], ['Histórico, prontidão e etapas dos treinos', dm(SNAP)], ['Atividades em 2027', String(A.length)], ['Treinos planejados à frente', fut.length ? `${fut.length}, até ${dm(fut.map(p => p.d).sort().pop())}` : 'nenhum'], ['Exercícios na ficha de força', String(FORCA.length)]].map(r => h('div', { class: 'pn-kv' }, h('span', {}, r[0]), h('b', {}, r[1]))))));
}

// ── insights: fatos calculados aqui, estudos de studies.json (conferidos no PubMed) ──
let FB = null, ST = null, insAberto = false;
const DOR = ['panturrilha', 'joelho', 'pe', 'costas', 'coxa', 'dor'];
function insights() {
  const med1 = l => { const v = l.filter(x => x != null); return v.length ? sum(v, x => x) / v.length : null; };
  const W = m => { // resumo de uma semana
    const a = iso(m), b = iso(add(m, 6)), l = ALL.filter(x => x.d >= a && x.d <= b && real(x)), H = HEALTH.filter(e => e.date >= a && e.date <= b), pe = l.filter(x => x.s === 'run' || x.s === 'walk'), z = [0, 1, 2, 3, 4].map(i => sum(l, x => x.z && x.z[i])), zt = sum(z, x => x);
    const s = H.map(e => e.sleep_hours).filter(x => x != null);
    return { a, b, l, load: sum(l, loadOf), min: sum(l, x => x.min), pe: sum(pe, x => x.km), sono: med1(s), noites: s.length, curtas: s.filter(x => x < 6).length, hrv: med1(H.map(e => e.hrv)), rhr: med1(H.map(e => e.rhr)), leve: zt ? (z[0] + z[1]) / zt * 100 : null, pront: med1(Object.keys(READY).filter(d => d >= a && d <= b).map(d => READY[d])) };
  };
  const hoje = monday(now), m0 = add(hoje, -7), w = W(m0), t = W(hoje), base = [1, 2, 3, 4].map(i => W(add(m0, -7 * i))).filter(x => x.l.length), B = k => med1(base.map(x => x[k]));
  const dif = (v, b) => { const p = (v / b - 1) * 100; return Math.abs(p) < 3 ? 'igual à' : `${nf(Math.abs(p))}% ${p > 0 ? 'acima da' : 'abaixo da'}`; };
  const tr = (FB && FB.treinos || []).slice().sort((a, b) => a.d < b.d ? -1 : 1), trW = tr.filter(x => x.d >= w.a && x.d <= w.b), rec = tr.slice(-5);
  const sobe = x => { const q = (x.resistencia || []).join(' ').match(/subiu ([\d,]+) bpm por hora/); return q ? +q[1].replace(',', '.') : null; };
  const ant = [], prox = [], acoes = [];   // acoes: [prioridade, ícone, o que fazer, por quê]
  const est = k => ((ST && ST.temas[k]) || []).map(e => h('div', { class: 'pn-est' }, h('div', {}, h('b', { class: 'i' }, e.idade), ' ' + e.achado), h('div', { class: 'pn-mut' }, h('a', { href: 'https://doi.org/' + e.doi, target: '_blank', rel: 'noopener' }, e.ref), ` · ${e.amostra}. ${e.limite}`)));
  const bloco = (ic, tt, fatos, temas, acao) => h('div', { class: 'pn-card pn-ins' }, h('h3', {}, ic + ' ' + tt), h('ul', {}, fatos.filter(Boolean).map(f => h('li', {}, f))),
    acao && h('p', { class: 'ac' }, acao), ...(l => [l[0] && h('div', { class: 'pn-e1' }, h('div', { class: 'pn-mut' }, '📚 O que dizem os estudos'), l[0]), l.length > 1 && h('details', {}, h('summary', {}, l.length > 2 ? `Mais ${l.length - 1} estudos` : 'Mais um estudo'), l.slice(1))])(temas.flatMap(est)));

  // ── semana anterior ──
  if (w.l.length) {
    const pl = PLANALL.filter(p => p.s !== 'race' && p.d >= w.a && p.d <= w.b), ok = pl.filter(p => w.l.some(x => x.d === p.d && (p.s === 'swim') === (x.s === 'swim'))), f = fase(m0), taper = f && f[0] === 'Taper', alta = base.length && w.load > B('load') * 1.03;
    ant.push(bloco('🏋️', base.length ? `Carga ${dif(w.load, B('load'))} média${taper && w.load > B('load') * .97 ? ', em semana de taper' : ''}` : 'Carga da semana', [
      `${hm(w.min)} de treino e ${nf(w.pe)} km a pé. Carga ${nf(w.load)}` + (base.length ? `, contra ${nf(B('load'))} por semana nas ${base.length} anteriores.` : '.'),
      pl.length && `${ok.length} de ${pl.length} treinos planejados feitos no dia marcado.`,
      w.leve != null && `${nf(w.leve)}% do tempo nas zonas leves (Z1 e Z2)` + (B('leve') != null ? `; a média anterior era ${nf(B('leve'))}%.` : '.')],
      taper ? ['taper'] : [], taper && alta ? 'O volume ainda não tinha começado a cair. Veja abaixo como ficam os próximos dias.' : null));
  }
  if (w.sono != null) ant.push(bloco('🌙', `Sono: ${nf(w.sono, 1)} h por noite`, [
    `${w.curtas} de ${w.noites} noites com menos de 6 h.`, B('sono') != null && `Média das ${base.filter(x => x.sono != null).length} semanas anteriores: ${nf(B('sono'), 1)} h.`,
    (c => `Nos últimos ${c.length} dias, ${c.filter(e => e.sleep_hours < 6).length} noites ficaram abaixo de 6 h.`)(HEALTH.filter(e => e.sleep_hours != null))], ['sono']));
  { // VFC na manhã seguinte, por carga do dia
    const ld = {}, hv = {}; ALL.forEach(x => { ld[x.d] = (ld[x.d] || 0) + loadOf(x); }); HEALTH.forEach(e => { if (e.hrv != null) hv[e.date] = e.hrv; });
    const dias = HEALTH.map(e => ({ c: ld[e.date] || 0, v: hv[iso(add(D(e.date), 1))] })).filter(x => x.v != null), P = dias.filter(x => x.c >= 150), L = dias.filter(x => x.c < 50), mp = med1(P.map(x => x.v)), ml = med1(L.map(x => x.v));
    if (P.length >= 5 && L.length >= 5) ant.push(bloco('💚', ml - mp >= 1 ? 'Sua VFC cai depois de dias pesados' : 'Sua VFC quase não muda depois de dias pesados', [
      `Manhã seguinte a dias de carga 150 ou mais: VFC média ${nf(mp, 1)} ms (${P.length} dias). Depois de dias leves ou de descanso: ${nf(ml, 1)} ms (${L.length} dias).`,
      w.hrv != null && `Na semana: VFC ${nf(w.hrv, 1)} ms e FC de repouso ${nf(w.rhr, 1)} bpm` + (B('hrv') != null ? `; antes, ${nf(B('hrv'), 1)} ms e ${nf(B('rhr'), 1)} bpm.` : '.')], ['vfc']));
  }
  const q = trW.filter(x => x.temp != null);
  if (q.length) {
    const x = q.slice().sort((a, b) => b.temp - a.temp)[0], s0 = sobe(x);
    ant.push(bloco('🌡️', `Calor: até ${nf(x.temp)} °C no treino`, [
      `${dm(x.d)}, ${nf(x.km, 1)} km com ${nf(x.temp)} °C: ` + (s0 != null ? `no mesmo esforço, a FC subiu ${nf(s0, 1)} bpm por hora.` : x.drift != null ? `a FC subiu ${nf(x.drift)}% em relação ao ritmo.` : `FC média de ${x.fc} bpm.`),
      q.length > 1 && 'Temperaturas da semana: ' + q.map(y => `${nf(y.temp)} °C em ${dm(y.d)}`).join(', ') + '.',
      'O calor e o cansaço do próprio treino longo se misturam aqui; os dados não separam um do outro.'], ['calor', 'deriva']));
  }
  const nome = k => (FB && FB.temas[k] || k).toLowerCase(), dorW = {}, dorR = {};
  trW.forEach(x => new Set(x.notas.map(n => n.tema).filter(k => DOR.includes(k))).forEach(k => { dorW[k] = (dorW[k] || 0) + 1; }));
  rec.forEach(x => new Set(x.notas.map(n => n.tema).filter(k => DOR.includes(k))).forEach(k => { (dorR[k] = dorR[k] || []).push(x.d); }));
  const kr = Object.keys(dorR).filter(k => dorR[k].length >= 2 && now - D(dorR[k][dorR[k].length - 1]) < 15 * DAY).sort((a, b) => dorR[b].length - dorR[a].length)[0];
  if (kr) acoes.push([1, '🦵', `Fale com a Branca e o fisioterapeuta sobre a ${nome(kr)}`, `Você relatou em ${dorR[kr].length} dos últimos ${rec.length} treinos, o último em ${dm(dorR[kr][dorR[kr].length - 1])}.`]);
  const kd = Object.keys(dorW).sort((a, b) => dorW[b] - dorW[a])[0];
  if (kd) ant.push(bloco('🦵', `${FB.temas[kd]}: ${dorW[kd]} de ${trW.length} treinos com relato`, [
    `Nos últimos ${rec.length} treinos com o Running Partner, apareceu em ${dorR[kd] ? dorR[kd].length : 0}` + (dorR[kd] ? `; a última vez em ${dm(dorR[kd][dorR[kd].length - 1])}.` : '.'),
    'Os relatos são o que você disse no treino, não um diagnóstico.'], kd === 'panturrilha' ? ['panturrilha'] : [], `Vale contar à Branca e ao fisioterapeuta que a ${nome(kd)} se repete${RACES.some(r => r.d >= today && D(r.d) - now < 15 * DAY) ? ', antes da prova' : ''}.`));

  // ── próximos treinos ──
  const fu = TODO.filter(x => x.s !== 'race'), race = RACES.find(r => r.d >= today), falta = race ? Math.round((D(race.d) - D(today)) / DAY) : 999, p1 = fu.find(x => x.s === 'run' && (falta > 60 || x.d < race.d)), misto = x => /caminhada/i.test(x.n + ' ' + (x.p ? x.p.steps.map(y => y.n).join(' ') : '')) && /corrida/i.test(x.n);
  if (p1) {
    const plDe = d => PLANALL.find(p => p.d === d && p.s === 'run'), mx = misto(p1), par = ALL.filter(x => x.s === 'run' && x.km >= 5 && x.d < p1.d && plDe(x.d) && misto({ n: plDe(x.d).n, p: plDe(x.d) }) === mx).slice(-3).reverse(), seg = fu.filter(x => x.s === 'run' && x.d > p1.d)[0];
    prox.push(bloco('🏃', `${dm(p1.d)}: ${p1.n}`, [resumo(p1.p) && resumo(p1.p) + '.',
      par.length && `Seus últimos treinos ${mx ? 'de corrida com caminhada' : 'contínuos'}: ` + par.map(x => `${nf(x.km)} km a ${ms(x.min / x.km)}/km, FC ${x.hr} (${dm(x.d)})`).join('; ') + '.',
      par.length && `Nesse ritmo, ${nf(p1.km)} km levam de ${hm(p1.km * Math.min(...par.map(x => x.min / x.km)))} a ${hm(p1.km * Math.max(...par.map(x => x.min / x.km)))}.`.replace(/de (.+) a \1\./, 'cerca de $1.'),
      seg && `Depois, ${dm(seg.d)}: ${seg.n}.` + (/poder[áa] descansar/i.test(seg.p.desc) ? ' A Branca deixou o descanso como opção.' : '')], mx ? ['corre_anda'] : []));
  }
  if (t.noites >= 2) {
    const pior = w.sono != null && t.sono < w.sono - .3, perto = falta <= 14;
    if (t.sono < 7 && falta) acoes.push([2, '🌙', perto ? `Durma mais até a ${race.n}` : 'Durma mais nesta semana', `${nf(t.sono, 1)} h por noite desde segunda` + (w.sono != null ? `, contra ${nf(w.sono, 1)} h na semana anterior.` : '.')]);
    prox.push(bloco('🔋', pior ? 'Você chega com menos sono' : 'Como você chega aos próximos treinos', [
      `Desde segunda: ${nf(t.sono, 1)} h por noite` + (w.sono != null ? `, contra ${nf(w.sono, 1)} h na semana anterior.` : '.'),
      [t.hrv != null && `VFC ${nf(t.hrv, 1)} ms`, t.pront != null && `prontidão ${nf(t.pront)}%` + (w.pront != null ? ` (semana anterior: ${nf(w.pront)}%)` : '')].filter(Boolean).join(' e ') + '.',
      perto && `${falta ? `Faltam ${falta} ${falta > 1 ? 'dias' : 'dia'}` : 'Hoje é o dia'} para a ${race.n}.`], perto ? ['sono_prova'] : ['sono'], perto && t.sono < 7 && falta ? 'Dormir mais até a prova é o ajuste mais simples que os seus dados e os estudos apontam.' : null));
  }
  const tq = tr.filter(x => x.temp != null).slice(-3), ape = fu.filter(x => (x.s === 'run' || x.s === 'walk') && (!race || falta > 20 || x.d < race.d) && CLIMA && naHora(CLIMA.sp, x.d, 6)).slice(0, 3);
  if (ape.length) {
    const v0 = TREINO_H.map(x => naHora(CLIMA.sp, ape[0].d, x)), sub = v0[1].t - v0[0].t;
    if (v0[2].t >= 22 && v0[2].t - v0[0].t >= 3 && v0[0].c < 95) acoes.push([3, '⏰', `${ape[0].d === today ? 'Hoje' : ape[0].d === iso(add(D(today), 1)) ? 'Amanhã' : 'Em ' + dm(ape[0].d)}, comece o treino às 6 h`, `${ape[0].n}: ${nf(v0[0].t)} °C às 6 h, ${nf(v0[2].t)} °C às 10 h.`]);
    prox.push(bloco(ceu(Math.max(...v0.map(x => x.c)))[0], `Previsão para ${dm(ape[0].d)} em São Paulo: ${nf(v0[0].t)} °C às 6 h, ${nf(v0[2].t)} °C às 10 h`, [
      ...ape.map(x => { const v = TREINO_H.map(y => naHora(CLIMA.sp, x.d, y)), n = Math.max(1, Math.ceil(x.min / 60)), j = Array.from({ length: n + 1 }, (_, i) => naHora(CLIMA.sp, x.d, 6 + i)).filter(Boolean); return `${dm(x.d)}, ${x.n}: ` + TREINO_H.map((y, i) => `${y} h ${nf(v[i].t)} °C`).join(', ') + (mx => mx < 10 ? '. Largando às 6 h, chuva improvável durante o treino' : `. Largando às 6 h, chance de chuva de até ${nf(mx)}% durante o treino`)(Math.max(...j.map(y => y.p || 0))) + (j.some(y => y.c >= 95) ? ', com trovoada.' : '.'); }),
      tq.length && `Seus últimos ${tq.length} treinos com temperatura registrada: ${tq.map(x => nf(x.temp) + ' °C').join(', ')}.`], q.length ? [] : ['calor'], sub >= 1.5 ? `Largar às 6 h em vez das 8 h começa o treino com ${nf(sub)} °C a menos.` : null));
  } else if (tq.length && fu.some(x => x.s === 'run') && sum(tq, x => x.temp) / tq.length >= 22) prox.push(bloco('☀️', 'Calor nos próximos treinos', [
    `Seus últimos ${tq.length} treinos com temperatura registrada: ${tq.map(x => nf(x.temp) + ' °C').join(', ')}.`, (v => v.length ? `Neles, a FC subiu de ${nf(Math.min(...v), 1)} a ${nf(Math.max(...v), 1)} bpm por hora no mesmo esforço.` : null)(tq.map(sobe).filter(x => x != null)), 'A previsão do tempo não está disponível agora.'], [], 'Sair mais cedo e guiar o esforço pela FC, não pelo ritmo, ajuda a comparar os treinos.'));
  if (race && falta <= 21) {
    const pe = fu.filter(x => x.d < race.d && (x.s === 'run' || x.s === 'walk')), km = sum(pe, x => x.km), s1 = t.pe + sum(pe.filter(x => x.d <= t.b), x => x.km);
    if (falta) acoes.push([4, '📉', 'Não acrescente treinos ao plano', `Faltam ${nf(km)} km a pé até a ${race.n}` + (base.length && w.load > B('load') * 1.03 ? `, e a carga da semana anterior ficou ${nf((w.load / B('load') - 1) * 100)}% acima da média.` : '.')]);
    prox.push(bloco('📉', `Até a ${race.n}: ${nf(km)} km a pé`, [`Esta semana fecha em ${nf(s1)} km a pé se você fizer tudo` + (w.pe ? `, contra ${nf(w.pe)} km na anterior (${nf((s1 / w.pe - 1) * 100)}%).` : '.'), `Na semana da prova: ${nf(sum(pe.filter(x => x.d > t.b), x => x.km))} km antes da largada.`], w.l.length && fase(m0) && fase(m0)[0] === 'Taper' ? [] : ['taper']));
  }
  const pr = RACES.find(r => { const x = (D(r.d) - D(today)) / DAY; return x <= 14 && x >= -(r.rest || 0); });
  if (pr) {
    const dep = fu.filter(x => x.d > pr.d && x.d <= iso(add(D(pr.d), (pr.rest || 14) + 7)));
    if (pr.d < today) acoes.push([0, '🔄', 'Só volte a correr depois da avaliação da Branca', `${pr.n} em ${dm(pr.d)}. ` + (dep.some(x => x.s === 'run') ? 'O plano já prevê corrida: confirme com ela antes.' : 'Até lá, siga as caminhadas e a natação do plano.')]);
    if (dep.length) prox.push(bloco('🔄', `Depois da ${pr.n}: ` + (dep.some(x => x.s === 'run') ? 'volta gradual' : 'sem corrida por enquanto'), [
      `Até ${dm(dep[dep.length - 1].d)}: ` + ['walk', 'swim', 'run'].map(k => [k, dep.filter(x => x.s === k)]).filter(x => x[1].length).map(([k, l]) => `${l.length} ${({ walk: ['caminhada', 'caminhadas'], swim: ['natação', 'natações'], run: ['corrida', 'corridas'] })[k][l.length > 1 ? 1 : 0]} (${nf(sum(l, x => x.km), k === 'swim' ? 1 : 0)} km)`).join(' e ') + '.'], ['recuperacao'], 'Na sua faixa de idade a recuperação muscular tende a ser mais lenta. Voltar a correr só depois da avaliação da Branca.'));
  }
  const grupo = (t, s, l) => [h('h3', { class: 'pn-gh' }, t, h('span', { class: 'pn-mut' }, ' ' + s)), l.length ? h('div', { class: 'pn-grid pn-g-2', style: 'align-items:start' }, l) : h('p', { class: 'pn-mut' }, 'Ainda não há dados suficientes.')];
  const det = h('div', { id: 'pn-ins-det' }), bt = h('button', { type: 'button', class: 'pn-mais', 'aria-controls': 'pn-ins-det' });
  const pinta = () => { det.hidden = !insAberto; bt.setAttribute('aria-expanded', insAberto); bt.textContent = insAberto ? '− Ocultar detalhes' : (x => x > 1 ? `+ Ver os ${x} insights e os estudos` : '+ Ver o insight e o estudo')(ant.length + prox.length); };
  bt.addEventListener('click', () => { insAberto = !insAberto; pinta(); }); pinta();
  det.append(...[grupo('Semana anterior', `${dm(w.a)} a ${dm(w.b)}` + (base.length ? `, comparada às ${base.length} semanas antes dela` : ''), ant), grupo('Próximos treinos', fu.length ? `até ${dm(fu[fu.length - 1].d)}` : '', prox),
    h('p', { class: 'pn-mut', style: 'margin-top:12px' }, `Fontes: Garmin até ${dm(SYNC)}` + (tr.length ? `; Running Partner até ${dm(tr[tr.length - 1].d)} (${tr.length} treinos)` : '; Running Partner indisponível') + (ST ? `; estudos conferidos no PubMed em ${ST.verificado.split('-').reverse().join('/')}` : '; estudos indisponíveis') + '. São associações, não provas de causa, e não substituem a Branca nem o médico. ', CLIMA && ['Previsão do tempo: ', h('a', { href: 'https://open-meteo.com/', target: '_blank', rel: 'noopener', style: 'color:var(--accent)' }, 'Open-Meteo'), '.'])].flat(9).filter(Boolean));
  return sec('insights', 'Insights', 'O que os seus dados mostram, ao lado de estudos com atletas amadores e, quando existem, da sua faixa de idade.',
    h('div', { class: 'pn-card pn-acoes' }, h('h3', {}, 'O que fazer agora'), acoes.length ? h('ol', {}, acoes.sort((a, b) => a[0] - b[0]).map(x => h('li', {}, h('span', { class: 'ic' }, x[1]), h('div', {}, h('b', {}, x[2]), h('div', { class: 'pn-mut' }, x[3]))))) : h('p', { class: 'pn-mut' }, 'Nenhum dado pede mudança. Siga o plano da Branca.'), bt), det);
}

let started = false;
async function start() {
  if (started) return; started = true;
  const root = document.getElementById('painel-root'), get = u => fetch(u + '?t=' + Date.now(), { cache: 'no-store' }).then(r => { if (!r.ok) throw Error(u + ' ' + r.status); return r.json(); });
  try {
    const [a, m, fb, st] = await Promise.all([get('athlete_data.json'), get('garmin_metrics.json'), get('feedback.json').catch(() => null), get('studies.json').catch(() => null)]);
    FB = fb; ST = st;
    now = new Date(); today = iso(now); merge(a, m); TODO = planned();
    const S = [['geral', 'Visão geral', overview], ['insights', 'Insights', insights], ['volume', 'Volume', volume], ['constancia', 'Constância', consistency], ['desempenho', 'Desempenho', performance_], ['treinos', 'Treinos', calendar], ['fontes', 'Fontes', sources]];
    root.replaceChildren(h('div', { class: 'pn-sub' }, S.map(x => h('button', { onclick: () => document.getElementById('pn-' + x[0]).scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }) }, x[1]))));
    S.forEach(x => { try { root.append(x[2]()); } catch (e) { console.error(x[0], e); root.append(sec(x[0], x[1], 'Não foi possível montar esta seção: ' + e.message)); } });
    root.append(dlg);
    // a previsão chega depois: o Painel não espera por ela
    buscaClima([SP]).then(c => { CLIMA = { sp: c[0] }; document.getElementById('pn-semana').replaceWith(week()); document.getElementById('pn-insights').replaceWith(insights()); }).catch(e => console.warn('previsão do tempo indisponível:', e.message));
  } catch (e) {
    started = false; console.error(e);
    root.replaceChildren(h('p', { class: 'pn-mut' }, location.protocol === 'file:' ? 'O Painel precisa ser aberto pelo site publicado; arquivos locais não carregam os dados.' : 'Não consegui carregar os dados do Painel. Verifique a conexão e abra a aba de novo.'));
  }
}
new MutationObserver(() => { if (page.classList.contains('a')) start(); else { hideTip(); if (dlg.open) dlg.close(); } }).observe(page, { attributes: true, attributeFilter: ['class'] });
if (page.classList.contains('a')) start();

// ── aba Provas: previsão no local, dentro da página de cada prova ──
const PROVAS = RACES.filter(r => r.loc).concat({ d: '2027-04-04', n: 'Maratona de São Paulo', pd: 'sp42', loc: [['Ibirapuera', null, -23.588, -46.658, 740]] });
function previsaoProva(r, W) {
  const falta = Math.round((D(r.d) - D(today)) / DAY), kmh = r.loc[0][1] != null, H = l => kmh ? [r.start + l[5], r.start + l[1] * r.h / r.km] : [6, 12];
  const ln = r.loc.map((l, i) => ({ l, x: H(l), v: H(l).map(x => naHora(W[i], r.d, x)) })).filter(x => x.v[0] || x.v[1]), todos = ln.flatMap(x => x.v.filter(Boolean).map(v => ({ ...v, n: x.l[0] })));
  if (!todos.length) return h('p', { class: 'pn-mut' }, 'A previsão ainda não cobre o dia da prova.');
  const o = todos.slice().sort((a, b) => a.t - b.t), fr = o[0], qt = o[o.length - 1], tv = [...new Set(todos.filter(x => x.c >= 95).map(x => x.n))], ch = ln.filter(x => x.v[0] && x.v[0].p >= 50).length;
  const hr = x => { const k = hk(r.d, x); return D(k.slice(0, 10)).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '') + ' ' + +k.slice(11) + ' h'; }, cel = (v, x) => v ? [h('div', {}, `${ceu(v.c)[0]} ${nf(v.t)} °C`), h('div', { class: 'pn-mut' }, `${hr(x)} · chuva ${nf(v.p || 0)}%`)] : '–';
  return [h('ul', {}, [`De ${nf(fr.t)} a ${nf(qt.t)} °C. ` + (ln.length > 1 ? `Mais quente: ${qt.n} (sensação de ${nf(qt.s)} °C). Mais frio: ${fr.n}.` : `Sensação de até ${nf(qt.s)} °C.`),
      kmh && `Chance de chuva de 50% ou mais em ${ch} dos ${ln.length} pontos, no horário do plano.`, tv.length && `Trovoada prevista em: ${tv.join(', ')}.`,
      falta > 3 && `Faltam ${falta} dias: a previsão ainda pode mudar bastante. Confira de novo na véspera.`].filter(Boolean).map(x => h('li', {}, x))),
    h('div', { class: 'pn-heat' }, h('table', { class: 'pn-tab pn-rota' }, h('tr', {}, h('th', {}, 'Ponto'), h('th', {}, kmh ? 'No horário do plano' : 'Às 6 h'), h('th', {}, kmh ? `Em ritmo constante de ${r.h} h` : 'Às 12 h')), ln.map(x => h('tr', {}, h('td', {}, x.l[0], h('div', { class: 'pn-mut' }, (kmh ? nf(x.l[1]) + ' km · ' : '') + nf(x.l[4]) + ' m')), h('td', {}, cel(x.v[0], x.x[0])), h('td', {}, cel(x.v[1], x.x[1])))))),
    h('p', { class: 'pn-mut' }, 'Fonte: ', h('a', { href: 'https://open-meteo.com/', target: '_blank', rel: 'noopener', style: 'color:var(--accent)' }, 'Open-Meteo'), ', atualizada ao abrir esta página.')];
}
PROVAS.forEach(r => {
  const p = document.getElementById('pd-' + r.pd), g = p && p.querySelector('.profile-grid'), falta = Math.round((D(r.d) - D(today)) / DAY);
  if (!g || falta < -(r.h ? Math.ceil(r.h / 24) : 0)) return;   // prova encerrada
  const cx = h('div', {}), c = h('div', { class: 'pn-card pn-ins pn-prev' }, h('h3', {}, '🌦️ Previsão do tempo na prova'), cx); let feito = false;
  g.after(c);
  if (falta > 15) { cx.append(h('p', { class: 'pn-mut' }, `Aparece aqui a partir de ${dm(iso(add(D(r.d), -15)))}, 15 dias antes da prova.`)); return; }
  const abre = () => {
    if (feito || !p.offsetParent) return; feito = true; cx.replaceChildren(h('p', { class: 'pn-mut' }, 'Buscando a previsão…'));
    buscaClima(r.loc).then(W => cx.replaceChildren(...[previsaoProva(r, W)].flat())).catch(e => { feito = false; console.warn('previsão da prova indisponível:', e.message); cx.replaceChildren(h('p', { class: 'pn-mut' }, 'A previsão não está disponível agora. Abra a página da prova de novo mais tarde.')); });
  };
  new MutationObserver(abre).observe(p, { attributes: true, attributeFilter: ['class', 'style'] }); abre();
});
})();
