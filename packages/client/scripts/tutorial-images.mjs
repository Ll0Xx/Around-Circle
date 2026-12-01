// Generates the tutorial diagrams in src/assets/tutorial from the board grid.
// The grid mirrors src/utils/positionCalculator.js; rerun after changing the board:
//   npm run tutorial-images -w around_circle_web_client
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SVG_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'assets', 'tutorial');
fs.mkdirSync(SVG_DIR, { recursive: true });

const C = { bg: '#16182b', hole: '#262a4a', holeStroke: '#4a5180', text: '#c8cbe6', dim: '#7c82aa', white: '#ffffff' };
const P = { 1: '#4488ff', 2: '#ffcc00', 3: '#44cc44', 4: '#ff4444' };
const CELL = 22;

// ---- board geometry (grid col,row 1..19), same as positionCalculator.js ----
const T = [];
for (let c = 1; c <= 7; c++) T.push([c, 7]);
for (let r = 6; r >= 1; r--) T.push([7, r]);
for (let c = 8; c <= 12; c++) T.push([c, 1]);
for (let r = 1; r <= 7; r++) T.push([13, r]);
for (let c = 14; c <= 19; c++) T.push([c, 7]);
for (let r = 8; r <= 12; r++) T.push([19, r]);
for (let c = 19; c >= 13; c--) T.push([c, 13]);
for (let r = 14; r <= 19; r++) T.push([13, r]);
for (let c = 12; c >= 8; c--) T.push([c, 19]);
for (let r = 19; r >= 13; r--) T.push([7, r]);
for (let c = 6; c >= 1; c--) T.push([c, 13]);
for (let r = 12; r >= 8; r--) T.push([1, r]);
if (T.length !== 72) throw new Error('track ' + T.length);

const range = (a, b) => (a <= b ? Array.from({ length: b - a + 1 }, (_, i) => a + i) : Array.from({ length: a - b + 1 }, (_, i) => a - i));
const START = {
  1: range(14, 19).map(r => [19, r]),
  2: range(14, 19).map(c => [c, 1]),
  3: range(6, 1).map(c => [c, 19]),
  4: range(6, 1).map(r => [1, r]),
};
const HOME = {
  1: range(18, 13).map(c => [c, 10]),
  2: range(2, 7).map(r => [10, r]),
  3: range(18, 13).map(r => [10, r]),
  4: range(2, 7).map(c => [c, 10]),
};
const CORNERS = [6, 24, 42, 60];

const px = ([c, r]) => [(c - 1) * CELL + CELL / 2, (r - 1) * CELL + CELL / 2];
const f = n => +n.toFixed(1);

// ---- primitives ----
const defs = colors => `<defs>${Object.entries(colors).map(([k, col]) =>
  `<marker id="ah-${k}" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${col}"/></marker>`).join('')}</defs>`;

const hole = (p, { ring, tint, op = 1 } = {}) => {
  const [x, y] = px(p);
  return `<circle cx="${x}" cy="${y}" r="7" fill="${tint ? tint : C.hole}" fill-opacity="${tint ? 0.22 : 1}" stroke="${ring || C.holeStroke}" stroke-width="${ring ? 1.6 : 1}" opacity="${op}"/>`;
};
const pin = (p, color, { op = 1, ghost = false } = {}) => {
  const [x, y] = px(p);
  if (ghost) return `<circle cx="${x}" cy="${y}" r="8" fill="none" stroke="${color}" stroke-width="2" stroke-dasharray="3 2.4"/>`;
  return `<g opacity="${op}"><circle cx="${x}" cy="${y}" r="8.5" fill="${color}" stroke="${C.white}" stroke-opacity=".85" stroke-width="1.5"/><circle cx="${x - 2.6}" cy="${y - 2.8}" r="2.4" fill="#fff" fill-opacity=".45"/></g>`;
};
const cornerMark = p => {
  const [x, y] = px(p);
  return `<rect x="${x - 10}" y="${y - 10}" width="20" height="20" transform="rotate(45 ${x} ${y})" fill="none" stroke="#b9a6ff" stroke-width="1.3" stroke-dasharray="2.5 2"/>`;
};
const label = (x, y, s, { size = 12, color = C.text, anchor = 'middle', weight = 600 } = {}) =>
  `<text x="${f(x)}" y="${f(y)}" font-family="Arial, sans-serif" font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="${anchor}" dominant-baseline="middle">${s}</text>`;
const badge = (x, y, s, color, txt = '#10121f') =>
  `<circle cx="${f(x)}" cy="${f(y)}" r="9" fill="${color}"/>${label(x, y + 0.5, s, { size: 11, color: txt, weight: 700 })}`;
const poly = (pts, color, { w = 3, op = 0.9, dash, marker = true } = {}) =>
  `<polyline points="${pts.map(p => px(p).join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="${op}"${dash ? ` stroke-dasharray="${dash}"` : ''}${marker ? ` marker-end="url(#ah-${colorKey(color)})"` : ''}/>`;
const curve = (a, b, ctrl, color) => {
  const [x1, y1] = px(a), [x2, y2] = px(b), [cx, cy] = px(ctrl);
  return `<path d="M${x1},${y1} Q${cx},${cy} ${x2},${y2}" fill="none" stroke="${color}" stroke-width="2.6" stroke-linecap="round" marker-end="url(#ah-${colorKey(color)})"/>`;
};
const cross = (p, size = 6) => {
  const [x, y] = px(p);
  return `<g stroke="#ff6b6b" stroke-width="2.6" stroke-linecap="round"><line x1="${x - size}" y1="${y - size}" x2="${x + size}" y2="${y + size}"/><line x1="${x + size}" y1="${y - size}" x2="${x - size}" y2="${y + size}"/></g>`;
};
const MARKERS = { blue: P[1], red: P[4], text: C.text, violet: '#b9a6ff', bad: '#ff6b6b' };
const colorKey = col => Object.keys(MARKERS).find(k => MARKERS[k] === col) || 'text';

// Whole board: holes everywhere, start/home tinted by owner
const boardBase = ({ dimOthers = false, focus = 1 } = {}) => {
  let s = '';
  T.forEach(p => { s += hole(p); });
  for (const id of [1, 2, 3, 4]) {
    const op = dimOthers && id !== focus ? 0.45 : 1;
    START[id].forEach(p => { s += hole(p, { ring: P[id], op }); });
    HOME[id].forEach(p => { s += hole(p, { ring: P[id], tint: P[id], op }); });
  }
  return s;
};
const svg = (body, [c0, r0, c1, r1], title) => {
  const x = (c0 - 1) * CELL - 8, y = (r0 - 1) * CELL - 8;
  const w = (c1 - c0 + 1) * CELL + 16, h = (r1 - r0 + 1) * CELL + 16;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f(x)} ${f(y)} ${f(w)} ${f(h)}" role="img" aria-label="${title}">` +
    `<title>${title}</title>${defs(MARKERS)}<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="14" fill="${C.bg}"/>${body}</svg>`;
};
const trackRun = (from, steps) => range(0, steps).map(i => T[(from + i) % 72]);

// ---- 1. overview: Blue's route ----
function overview() {
  let s = boardBase({ dimOthers: true });
  CORNERS.forEach(i => { s += cornerMark(T[i]); });
  // Blue route: start -> 36, clockwise to 33, into home
  const chunks = [[36, 12], [48, 12], [60, 12], [72, 12], [84, 12]]; // 36..96 (=24)
  s += poly([START[1][0], T[36]], P[1], { w: 3 });
  chunks.forEach(([a, n]) => { s += poly(trackRun(a % 72, n), P[1], { w: 3, op: 0.75 }); });
  s += poly([...trackRun(24, 9), ...HOME[1]], P[1], { w: 3, op: 0.75 });
  // pins: blue start full, others in start (faded)
  START[1].forEach(p => { s += pin(p, P[1]); });
  for (const id of [2, 3, 4]) START[id].forEach(p => { s += pin(p, P[id], { op: 0.35 }); });
  // labels
  const [sx, sy] = px(START[1][5]);
  s += label(sx - 16, sy - 2, 'START', { anchor: 'end', color: P[1], size: 15, weight: 700 });
  const [hx, hy] = px(HOME[1][3]);
  s += label(hx, hy + 22, 'HOME', { color: P[1], size: 15, weight: 700 });
  const [ex, ey] = px(T[36]);
  s += label(ex - 14, ey + 24, 'enter', { anchor: 'end', color: C.text, size: 13, weight: 600 });
  const [cx, cy] = px([10, 10]);
  s += label(cx, cy - 30, 'clockwise', { color: C.text, size: 13, weight: 600 });
  s += `<path d="M${cx + 16},${cy + 2} A16 16 0 1 1 ${cx - 2},${cy - 14}" transform="translate(0 4)" fill="none" stroke="${C.dim}" stroke-width="1.6"/>`;
  return svg(s, [1, 1, 19, 19], 'The board: Blue pins leave Start, go clockwise around the track and turn into Home');
}

// ---- 2. dice ----
function dice() {
  const W = 420, H = 190;
  const die = (x, y, v, size = 46) => {
    const q = size / 4, cx = x + size / 2, cy = y + size / 2;
    const at = { tl: [x + q, y + q], tr: [x + size - q, y + q], ml: [x + q, cy], mr: [x + size - q, cy], bl: [x + q, y + size - q], br: [x + size - q, y + size - q], c: [cx, cy] };
    const map = { 1: ['c'], 2: ['tl', 'br'], 3: ['tl', 'c', 'br'], 4: ['tl', 'tr', 'bl', 'br'], 5: ['tl', 'tr', 'c', 'bl', 'br'], 6: ['tl', 'tr', 'ml', 'mr', 'bl', 'br'] };
    return `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="9" fill="#f4f5fb" stroke="#d5d8ea"/>` +
      map[v].map(k => `<circle cx="${at[k][0]}" cy="${at[k][1]}" r="${size / 11}" fill="#262a4a"/>`).join('');
  };
  const chip = (x, y, v) => `<rect x="${x}" y="${y}" width="22" height="22" rx="6" fill="#262a4a" stroke="#4a5180"/>${label(x + 11, y + 11.5, v, { size: 12, color: C.white, weight: 700 })}`;
  let s = '';
  const cols = [
    { x: 20, d: [3, 5], moves: [3, 5], cap: 'two moves' },
    { x: 155, d: [4, 4], moves: [4, 4, 4, 4], cap: 'doubles: four moves' },
    { x: 290, d: [6, 6], moves: [6, 6, 6, 6], cap: '+ roll again', extra: true },
  ];
  cols.forEach(({ x, d, moves, cap, extra }) => {
    s += die(x + 8, 24, d[0]) + die(x + 60, 24, d[1]);
    s += `<path d="M${x + 57} 82 v16" stroke="${C.dim}" stroke-width="1.6" marker-end="url(#ah-text)"/>`;
    const total = moves.length * 22 + (moves.length - 1) * 5;
    moves.forEach((m, i) => { s += chip(x + 57 - total / 2 + i * 27, 108, m); });
    s += label(x + 57, 150, cap, { size: 11.5, color: extra ? '#ffd65a' : C.text, weight: 500 });
    if (extra) s += `<path d="M${x + 57 - 18} 170 a18 8 0 1 0 36 0" fill="none" stroke="#ffd65a" stroke-width="1.6" marker-end="url(#ah-text)"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Each die is its own move; doubles give four moves; double six also rolls again"><title>Dice</title>${defs(MARKERS)}<rect width="${W}" height="${H}" rx="14" fill="${C.bg}"/>${s}</svg>`;
}

// ---- 3. leave start (two panels from Blue's corner) ----
function leaveStart() {
  // Panel A: slot 1 empty, pins in 2..6, die 2 -> pin in slot 2 enters track at 36
  const region = [13, 11, 20, 19];
  let a = '';
  [...T.slice(36, 43), ...T.slice(30, 36), ...range(14, 19).map(r => [13, r])].forEach(p => { a += hole(p); });
  START[1].forEach(p => { a += hole(p, { ring: P[1] }); });
  START[1].forEach((p, i) => { const [x, y] = px(p); a += label(x + 17, y, String(i + 1), { size: 10, color: C.dim, anchor: 'start' }); });
  [1, 2, 3, 4, 5].forEach(i => { a += pin(START[1][i], P[1]); });
  a += pin(T[36], P[1], { ghost: true });
  const [x2, y2] = px(START[1][1]); const [xe, ye] = px(T[36]);
  a += `<path d="M${x2 - 11},${y2} C${x2 - 34},${y2} ${xe - 30},${ye + 4} ${xe - 11},${ye + 1}" fill="none" stroke="${P[1]}" stroke-width="2.6" marker-end="url(#ah-blue)"/>`;
  a += badge(x2 - 38, (y2 + ye) / 2 + 4, '2', '#f4f5fb');
  return svg(a, region, 'A pin in slot 2 leaves Start with a roll of 2 and enters the track');
}
function sortStart() {
  const region = [16, 13, 19, 19];
  let a = '';
  START[1].forEach(p => { a += hole(p, { ring: P[1] }); });
  START[1].forEach((p, i) => { const [x, y] = px(p); a += label(x - 17, y, String(i + 1), { size: 10, color: C.dim, anchor: 'end' }); });
  T.slice(34, 37).forEach(p => { a += hole(p); });
  [4, 5].forEach(i => { a += pin(START[1][i], P[1]); });
  a += pin(START[1][2], P[1], { ghost: true });
  const [x5, y5] = px(START[1][4]); const [x3, y3] = px(START[1][2]);
  a += `<path d="M${x5 + 11},${y5} C${x5 + 30},${y5} ${x3 + 30},${y3} ${x3 + 12},${y3}" fill="none" stroke="${P[1]}" stroke-width="2.6" marker-end="url(#ah-blue)"/>`;
  a += badge(x5 + 34, (y5 + y3) / 2, '2', '#f4f5fb');
  return svg(a, [14, 11, 20, 19], 'A die of 2 moves the pin in slot 5 forward to slot 3');
}

// ---- 4. moving / knocking out: straight strips ----
function strips() {
  const W = 420, H = 232, gap = 34, x0 = 52;
  const hx = i => x0 + i * gap;
  const row = (y, title, pins, extra) => {
    let s = label(20, y - 60, title, { anchor: 'start', size: 11.5, color: C.text, weight: 600 });
    for (let i = 0; i < 10; i++) s += `<circle cx="${hx(i)}" cy="${y}" r="9" fill="${C.hole}" stroke="${C.holeStroke}"/>`;
    s += `<path d="M${hx(9) + 18} ${y} h10" stroke="${C.dim}" stroke-width="1.4" stroke-dasharray="2 3"/>`;
    pins.forEach(([i, col, ghost]) => {
      s += ghost ? `<circle cx="${hx(i)}" cy="${y}" r="10" fill="none" stroke="${col}" stroke-width="2" stroke-dasharray="3 2.4"/>`
        : `<circle cx="${hx(i)}" cy="${y}" r="10.5" fill="${col}" stroke="#fff" stroke-opacity=".85" stroke-width="1.5"/><circle cx="${hx(i) - 3}" cy="${y - 3.3}" r="2.8" fill="#fff" fill-opacity=".45"/>`;
    });
    return s + extra;
  };
  const hop = (y, a, b, col, n, bad) => {
    const mid = (hx(a) + hx(b)) / 2, h = 12 + (b - a) * 4;
    return `<path d="M${hx(a)},${y - 13} Q${mid},${y - 13 - h * 1.6} ${hx(b)},${y - 13}" fill="none" stroke="${col}" stroke-width="2.4" marker-end="url(#ah-${colorKey(col)})"${bad ? ' stroke-dasharray="4 3"' : ''}/>` +
      badge(mid, y - 13 - h * 0.8 - 1, n, '#f4f5fb');
  };
  let s = '';
  const y1 = 88;
  s += row(y1, 'Land on an opponent → it goes back to Start', [[1, P[1]], [5, P[4]]], hop(y1, 1, 5, P[1], '4'));
  s += `<path d="M${hx(5)},${y1 + 14} q0 22 -22 26" fill="none" stroke="${P[4]}" stroke-width="2" stroke-dasharray="3 3" marker-end="url(#ah-red)"/>` +
    label(hx(5) - 30, y1 + 40, 'back to Start', { size: 10.5, color: P[4], anchor: 'end', weight: 500 });
  const y2 = 202;
  s += row(y2, 'No jumping over pins — yours or anyone’s', [[1, P[1]], [3, P[4]]], hop(y2, 1, 6, MARKERS.bad, '5', true));
  s += `<g stroke="#ff6b6b" stroke-width="2.6" stroke-linecap="round"><line x1="${hx(6) - 6}" y1="${y2 - 6}" x2="${hx(6) + 6}" y2="${y2 + 6}"/><line x1="${hx(6) + 6}" y1="${y2 - 6}" x2="${hx(6) - 6}" y2="${y2 + 6}"/></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Landing on an opponent knocks it out; pins cannot jump over other pins"><title>Moving</title>${defs(MARKERS)}<rect width="${W}" height="${H}" rx="14" fill="${C.bg}"/>${s}</svg>`;
}

// ---- 5. corner jump ----
function corners() {
  let s = boardBase({ dimOthers: true });
  CORNERS.forEach(i => { s += cornerMark(T[i]); });
  const from = T[42];
  s += pin(from, P[1]);
  s += curve(from, T[60], [10, 15.4], MARKERS.violet);
  s += curve(from, T[6], [11.6, 8.4], MARKERS.violet);
  s += curve(from, T[24], [15.4, 10], MARKERS.violet);
  [[10, 14.6, '1'], [11, 9.3, '2'], [14.6, 10.6, '3']].forEach(([c, r, n]) => { const [x, y] = px([c, r]); s += badge(x, y, n, '#b9a6ff'); });
  [60, 6, 24].forEach(i => { s += pin(T[i], P[1], { ghost: true }); });
  const [lx, ly] = px([13, 13]);
  s += label(lx + 14, ly + 18, 'inner corner', { size: 10, color: '#b9a6ff', anchor: 'start', weight: 500 });
  return svg(s, [4, 4, 16, 16], 'From an inner corner, a 1, 2 or 3 jumps that many corners clockwise');
}

// ---- 6. entering home ----
function home() {
  let s = '';
  [...T.slice(24, 42)].forEach(p => { s += hole(p); });
  HOME[1].forEach(p => { s += hole(p, { ring: P[1], tint: P[1] }); });
  HOME[1].forEach((p, i) => { const [x, y] = px(p); s += label(x, y + 16, String(i + 1), { size: 9.5, color: C.dim }); });
  s += pin(HOME[1][5], P[1]);
  s += pin(T[31], P[1]);
  s += pin(HOME[1][2], P[1], { ghost: true });
  s += poly([T[31], T[32], T[33], ...HOME[1].slice(0, 3)], P[1], { w: 2.6, op: 0.95 });
  const [bx, by] = px([18.4, 8.6]); s += badge(bx - 6, by, '5', '#f4f5fb');
  // too-high roll
  s += poly([T[33], T[34], T[35], T[36]], MARKERS.bad, { w: 2, op: 0.8, dash: '4 3' });
  s += cross([19, 13.9], 5);
  const [tx, ty] = px([16, 13]); s += label(tx - 10, ty + 20, 'no second lap', { size: 10, color: '#ff8a8a', weight: 500 });
  return svg(s, [12, 6, 19, 14], 'Two steps to the Home entrance plus three more: a 5 lands on Home slot 3');
}

// ---- 7. controls ----
function controls() {
  const W = 420, H = 190;
  let s = '';
  // left: pin -> marker
  s += `<circle cx="70" cy="86" r="22" fill="#4488ff" fill-opacity=".18"/><circle cx="70" cy="86" r="12" fill="${P[1]}" stroke="#fff" stroke-opacity=".85" stroke-width="1.5"/>`;
  s += `<circle cx="160" cy="86" r="12" fill="#44ff88" fill-opacity=".25" stroke="#44ff88" stroke-width="2"/>`;
  s += `<path d="M86,86 H140" stroke="${C.dim}" stroke-width="1.6" stroke-dasharray="3 3" marker-end="url(#ah-text)"/>`;
  const cursor = (x, y) => `<path d="M${x},${y} l0,18 l5,-4.5 l3.5,7.5 l3,-1.4 l-3.5,-7.3 l6.5,0 z" fill="#fff" stroke="#16182b" stroke-width="1"/>`;
  s += cursor(76, 92) + cursor(166, 92);
  s += badge(56, 52, '1', '#f4f5fb') + badge(146, 52, '2', '#f4f5fb');
  s += label(115, 140, 'click a pin, then a target', { size: 11.5 });
  // right: mouse + space
  s += `<line x1="230" y1="30" x2="230" y2="160" stroke="#262a4a"/>`;
  s += `<rect x="262" y="48" width="40" height="62" rx="20" fill="none" stroke="${C.text}" stroke-width="1.6"/><line x1="282" y1="48" x2="282" y2="74" stroke="${C.text}" stroke-width="1.6"/><path d="M282,48 h-0 a20 20 0 0 1 20 20 v6 h-20 z" fill="#b9a6ff" fill-opacity=".8"/>`;
  s += label(318, 64, 'or', { size: 10.5, color: C.dim, anchor: 'start' });
  s += `<rect x="340" y="56" width="62" height="22" rx="5" fill="#262a4a" stroke="#b9a6ff"/>` + label(371, 67.5, 'Space', { size: 10.5, color: C.white });
  s += label(316, 140, 'hold to look around', { size: 11.5 });
  s += label(316, 160, 'scroll / pinch to zoom', { size: 10.5, color: C.dim, weight: 500 });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Click a pin then its target; hold right mouse or Space to look around"><title>Controls</title>${defs(MARKERS)}<rect width="${W}" height="${H}" rx="14" fill="${C.bg}"/>${s}</svg>`;
}

const images = {
  'board-route': overview(), dice: dice(), 'leave-start': leaveStart(), 'sort-start': sortStart(),
  moving: strips(), 'corner-jump': corners(), 'enter-home': home(), controls: controls(),
};
for (const [k, v] of Object.entries(images)) fs.writeFileSync(path.join(SVG_DIR, k + '.svg'), v);
console.log(`Wrote ${Object.keys(images).length} diagrams to ${SVG_DIR}`);
