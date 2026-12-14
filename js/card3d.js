// 3D cover: a pop-up paper wedding card on a wooden table in a warm, dark room.
// Closed, it shows the cover. "Mở thiệp" opens it: the back panel stands up and the paper layers
// (curtains, towers with lovebirds, the cake, the bear groom and bunny bride, flower bushes) pop up one after another.
// app.js calls window.weddingCard3D.open() on the first press and .stop() once the guest goes on to the invitation.
// Without WebGL nothing changes: the envelope cover stays as before.
import * as THREE from './vendor/three.module.min.js';

const CFG = window.WEDDING_CONFIG;
const cover = document.getElementById('cover');
const envelope = cover && cover.querySelector('.envelope');
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const params = new URLSearchParams(location.search);
const SIDES = { groom: 'groom', trai: 'groom', bride: 'bride', gai: 'bride' };
const side = SIDES[(params.get('side') || '').toLowerCase()] || CFG.defaultSide || 'groom';
const ev = (CFG.events && CFG.events[side]) || {};
const guest = (params.get('to') || '').trim().slice(0, 60);
const { groom, bride } = CFG.couple;
const WEEKDAYS = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const DISPLAY = '"Lora", Georgia, serif';
const BODY = '"EB Garamond", Georgia, serif';
const SCRIPT = '"Great Vibes", "Lora", cursive';
const C = {
  wine: '#f2a2be', wineDark: '#ec8fb0', wineLight: '#f9c9d8', cream: '#fff7fa', paper: '#fffafc',
  blush: '#f4b6c6', rose: '#e07c98', pink: '#f7cfd9', plum: '#c2467a', sage: '#86a98f', sageDark: '#5f8569',
  ink: '#4f2b34', edge: '#00000033',
};

// ---------- drawing helpers ----------
function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; }
let seed = 7;
const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const grain = (() => {
  const g = canvas(160, 160), x = g.getContext('2d'), d = x.createImageData(160, 160);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  x.putImageData(d, 0, 0); return g;
})();
function paperFinish(c, w, h, a = 0.035) {
  c.save(); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = a;
  c.fillStyle = c.createPattern(grain, 'repeat'); c.fillRect(0, 0, w, h); c.restore();
}
// white paper margin around a cut-out, like a die-cut pop-up piece
function dieCut(art, b) {
  const w = art.width, h = art.height, s = canvas(w, h), sc = s.getContext('2d');
  sc.drawImage(art, 0, 0); sc.globalCompositeOperation = 'source-in'; sc.fillStyle = '#fffaf3'; sc.fillRect(0, 0, w, h);
  const out = canvas(w, h), o = out.getContext('2d');
  for (let a = 0; a < 20; a++) o.drawImage(s, Math.cos(a / 20 * Math.PI * 2) * b, Math.sin(a / 20 * Math.PI * 2) * b);
  o.drawImage(art, 0, 0);
  return out;
}
function goldFill(c, x0, y0, x1, y1) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, '#8a6420'); g.addColorStop(0.28, '#f6dd8f'); g.addColorStop(0.5, '#b98a2e'); g.addColorStop(0.72, '#fff0b5'); g.addColorStop(1, '#9c7426');
  return g;
}
// gold foil with glitter: fills the path, scatters glitter, and lights some of it in the glow layer
function gold(c, glow, path, box, density = 1, rule = 'nonzero') {
  const [x, y, w, h] = box;
  c.save(); c.fillStyle = goldFill(c, x, y, x + w, y + h); c.fill(path, rule); c.clip(path, rule);
  const n = Math.round(w * h / 90 * density);
  for (let i = 0; i < n; i++) { c.fillStyle = rnd() < 0.5 ? '#fff6cf' : '#7a5418'; c.globalAlpha = 0.5; c.fillRect(x + rnd() * w, y + rnd() * h, 2, 2); }
  c.restore();
  if (glow) {
    glow.save(); glow.clip(path, rule); glow.fillStyle = '#ffe9a8';
    for (let i = 0; i < n / 6; i++) { glow.globalAlpha = 0.4 + rnd() * 0.6; glow.fillRect(x + rnd() * w, y + rnd() * h, 2.5, 2.5); }
    glow.restore();
  }
}
function heartPath(cx, cy, s) {
  const p = new Path2D();
  p.moveTo(cx, cy + s * 0.9);
  p.bezierCurveTo(cx - s * 1.25, cy + s * 0.1, cx - s * 0.75, cy - s * 0.8, cx, cy - s * 0.22);
  p.bezierCurveTo(cx + s * 0.75, cy - s * 0.8, cx + s * 1.25, cy + s * 0.1, cx, cy + s * 0.9);
  return p;
}
function rose(c, x, y, r, col, dark) {
  c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  c.strokeStyle = dark; c.lineWidth = Math.max(1.5, r * 0.14); c.lineCap = 'round';
  c.beginPath(); for (let a = 0; a < 11; a += 0.3) { const rr = r * 0.85 * (1 - a / 12); c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.stroke();
}
function leaf(c, x, y, l, ang, col) {
  c.save(); c.translate(x, y); c.rotate(ang); c.fillStyle = col;
  c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * 0.5, -l * 0.35, l, 0); c.quadraticCurveTo(l * 0.5, l * 0.35, 0, 0); c.fill(); c.restore();
}
function bulb(c, glow, x, y, r) {
  const g = c.createRadialGradient(x, y, 0, x, y, r * 3);
  g.addColorStop(0, 'rgba(255,236,190,.9)'); g.addColorStop(1, 'rgba(255,200,140,0)');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 3, 0, 7); c.fill();
  c.fillStyle = '#fff6dc'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  if (glow) { glow.fillStyle = '#ffe2a6'; glow.beginPath(); glow.arc(x, y, r * 1.2, 0, 7); glow.fill(); }
}
function textArc(c, text, cx, cy, radius, font, color, spacing = 0) {
  c.save(); c.font = font; c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle';
  const widths = [...text].map((ch) => c.measureText(ch).width + spacing), total = widths.reduce((a, b) => a + b, 0);
  let a = -total / radius / 2 - Math.PI / 2;
  [...text].forEach((ch, i) => {
    const mid = a + widths[i] / radius / 2;
    c.save(); c.translate(cx + Math.cos(mid) * radius, cy + Math.sin(mid) * radius); c.rotate(mid + Math.PI / 2); c.fillText(ch, 0, 0); c.restore();
    a += widths[i] / radius;
  });
  c.restore();
}
function wrapLines(c, text, maxW) {
  const out = []; let line = '';
  for (const w of String(text).split(/\s+/)) { if (!w) continue; const t = line ? line + ' ' + w : w; if (c.measureText(t).width <= maxW || !line) line = t; else { out.push(line); line = w; } }
  if (line) out.push(line); return out;
}
function eventLines() {
  const [y, m, d] = (ev.date || '').split('-').map(Number);
  const [hh, mm] = (ev.time || '').split(':').map(Number);
  const pad = (n) => String(n).padStart(2, '0'), dots = '. . . . . . . . .';
  return {
    title: ev.title || 'Lễ Thành Hôn',
    when: Number.isFinite(hh) && Number.isFinite(mm) ? `${pad(hh)} giờ ${pad(mm)}` : dots,
    day: y && m && d ? `${WEEKDAYS[new Date(y, m - 1, d).getDay()]}, ${pad(d)} . ${pad(m)} . ${y}` : dots,
    lunar: ev.lunar || '', venue: ev.venue || '', address: ev.address || '',
  };
}

// ---------- the paper pieces (each returns {art, glow}) ----------
function piece(w, h, draw, cut = 10) {
  const art = canvas(w, h), glow = canvas(w, h), c = art.getContext('2d'), g = glow.getContext('2d');
  draw(c, g, w, h); paperFinish(c, w, h);
  return { art: cut ? dieCut(art, cut) : art, glow };
}
function drawSky(c, g, w, h) {
  const sky = c.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#f3c8d5'); sky.addColorStop(0.55, '#f9e1e8'); sky.addColorStop(1, '#fdf0f4');
  c.fillStyle = sky; c.fillRect(0, 0, w, h);
  const halo = c.createRadialGradient(w / 2, h * 0.6, 0, w / 2, h * 0.6, h * 0.62);
  halo.addColorStop(0, 'rgba(255,205,175,.45)'); halo.addColorStop(1, 'rgba(255,205,175,0)');
  c.fillStyle = halo; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 150; i++) { c.fillStyle = `rgba(255,240,220,${0.3 + rnd() * 0.6})`; c.beginPath(); c.arc(rnd() * w, rnd() * h * 0.7, 1 + rnd() * 2.2, 0, 7); c.fill(); }
  for (let i = 0; i < 16; i++) {
    const x = rnd() * w, y = rnd() * h * 0.6, s = 8 + rnd() * 12;
    const p = new Path2D(); p.moveTo(x, y - s); p.quadraticCurveTo(x, y, x + s, y); p.quadraticCurveTo(x, y, x, y + s); p.quadraticCurveTo(x, y, x - s, y); p.quadraticCurveTo(x, y, x, y - s);
    c.fillStyle = '#ffe9b0'; c.fill(p); g.fillStyle = '#ffe9b0'; g.fill(p);
  }
  // strings of fairy lights
  for (const [y0, sag] of [[h * 0.1, h * 0.08], [h * 0.22, h * 0.1]]) {
    c.strokeStyle = 'rgba(30,15,25,.7)'; c.lineWidth = 2; c.beginPath();
    for (let x = 0; x <= w; x += 8) c.lineTo(x, y0 + sag * Math.sin(Math.PI * x / w)); c.stroke();
    for (let x = 30; x < w; x += 70) bulb(c, g, x, y0 + sag * Math.sin(Math.PI * x / w) + 8, 5);
  }
  // paper hills at the bottom
  for (const [y0, col, rim] of [[h * 0.72, '#f3b5c9', '#f2a2be'], [h * 0.82, '#f9c9d8', '#f3c8d5']]) {
    c.fillStyle = col; c.beginPath(); c.moveTo(0, h);
    for (let x = 0; x <= w; x += 10) c.lineTo(x, y0 + Math.sin(x / w * 9 + y0) * h * 0.035 + Math.sin(x / w * 23) * h * 0.012);
    c.lineTo(w, h); c.fill(); c.strokeStyle = rim; c.lineWidth = 4; c.stroke();
  }
}
function drawCrest(c, g, w, h) {
  const cx = w / 2, cy = h - 12, R = h * 0.92, n = 15;
  for (let i = 0; i < n; i++) {
    const a0 = Math.PI + i / n * Math.PI, a1 = Math.PI + (i + 1) / n * Math.PI, am = (a0 + a1) / 2;
    const p = new Path2D();
    p.moveTo(cx, cy); p.lineTo(cx + Math.cos(a0 + 0.02) * R * 0.86, cy + Math.sin(a0 + 0.02) * R * 0.86);
    p.arc(cx + Math.cos(am) * R * 0.86, cy + Math.sin(am) * R * 0.86, R * Math.sin((a1 - a0) / 2) * 0.86, a0 + Math.PI, a1 + Math.PI * 2, false);
    p.closePath();
    c.fillStyle = i % 2 ? C.cream : C.wine; c.fill(p);
    c.strokeStyle = i % 2 ? '#e8d2bd' : C.wineDark; c.lineWidth = 3; c.stroke(p);
    const rv = new Path2D(); rv.arc(cx + Math.cos(am) * R * 0.8, cy + Math.sin(am) * R * 0.8, 9, 0, 7);
    gold(c, g, rv, [cx + Math.cos(am) * R * 0.8 - 9, cy + Math.sin(am) * R * 0.8 - 9, 18, 18]);
  }
  const base = new Path2D(); base.arc(cx, cy, R * 0.3, Math.PI, 0); base.closePath();
  c.fillStyle = C.plum; c.fill(base);
  gold(c, g, heartPath(cx, cy - R * 0.2, R * 0.2), [cx - R * 0.26, cy - R * 0.4, R * 0.52, R * 0.42], 1.6);
}
function drawMarquee(c, g, w, h) {
  const r = 40, p = new Path2D();
  p.roundRect(10, 10, w - 20, h - 20, r); p.roundRect(34, 34, w - 68, h - 68, r - 14);
  gold(c, g, p, [0, 0, w, h], 0.7, 'evenodd');
  const inner = new Path2D(); inner.roundRect(34, 34, w - 68, h - 68, r - 14);
  const bg = c.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#e57aa2'); bg.addColorStop(1, '#ec8fb0');
  c.fillStyle = bg; c.fill(inner);
  for (let x = 60; x < w - 40; x += 46) { bulb(c, g, x, 22, 7); bulb(c, g, x, h - 22, 7); }
  for (let y = 66; y < h - 40; y += 46) { bulb(c, g, 22, y, 7); bulb(c, g, w - 22, y, 7); }
  c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  c.font = `500 ${h * 0.09}px ${BODY}`; c.fillStyle = '#f3d79a'; c.fillText('LỄ  THÀNH  HÔN', w / 2, h * 0.24);
  const line = (txt, y, size) => {
    c.save(); c.font = `400 ${size}px ${SCRIPT}`; c.shadowColor = 'rgba(120,20,60,.35)'; c.shadowBlur = 6; c.shadowOffsetY = 2;
    c.fillStyle = '#fffaf2'; c.fillText(txt, w / 2, y); c.restore();
  };
  line(groom, h * 0.5, h * 0.27);
  c.font = `400 ${h * 0.17}px ${SCRIPT}`; c.fillStyle = '#ffe6a8'; c.fillText('&', w / 2, h * 0.65);
  line(bride, h * 0.85, h * 0.27);
}
function drawCurtains(c, g, w, h) {
  const folds = (x0, x1) => {
    const gr = c.createLinearGradient(x0, 0, x1, 0), n = Math.max(3, Math.round((x1 - x0) / 38));
    for (let i = 0; i <= n; i++) gr.addColorStop(i / n, i % 2 ? C.wineDark : C.wineLight);
    return gr;
  };
  // side drapes, tied back
  for (const s of [-1, 1]) {
    c.save(); if (s > 0) { c.translate(w, 0); c.scale(-1, 1); }
    const p = new Path2D();
    p.moveTo(0, 0); p.lineTo(w * 0.2, 0);
    p.bezierCurveTo(w * 0.17, h * 0.3, w * 0.07, h * 0.5, w * 0.075, h * 0.6);
    p.bezierCurveTo(w * 0.1, h * 0.72, w * 0.15, h * 0.85, w * 0.14, h * 0.94);
    p.lineTo(0, h * 0.94); p.closePath();
    c.fillStyle = folds(0, w * 0.2); c.fill(p);
    c.strokeStyle = C.wineDark; c.lineWidth = 3; c.stroke(p);
    const tie = new Path2D(); tie.ellipse(w * 0.075, h * 0.6, 26, 12, 0.2, 0, 7);
    gold(c, g, tie, [w * 0.075 - 26, h * 0.6 - 12, 52, 24], 1.4);
    const tassel = new Path2D(); tassel.moveTo(w * 0.09, h * 0.6); tassel.lineTo(w * 0.105, h * 0.69); tassel.lineTo(w * 0.075, h * 0.69); tassel.closePath();
    gold(c, g, tassel, [w * 0.07, h * 0.6, 40, h * 0.1], 1.4);
    c.restore();
  }
  // valance with scallops and fringe
  const vh = h * 0.15, sc = 9, sw = w / sc;
  const v = new Path2D(); v.moveTo(0, 0); v.lineTo(w, 0); v.lineTo(w, vh);
  for (let i = sc - 1; i >= 0; i--) v.arc(i * sw + sw / 2, vh, sw / 2, 0, Math.PI, false);
  v.closePath();
  c.fillStyle = folds(0, w); c.fill(v);
  c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(0, 0, w, vh * 0.3);
  for (let i = 0; i < sc; i++) {
    const x = i * sw + sw / 2;
    const trim = new Path2D(); trim.arc(x, vh, sw / 2 - 3, 0.05, Math.PI - 0.05); trim.arc(x, vh, sw / 2 - 13, Math.PI - 0.05, 0.05, true); trim.closePath();
    gold(c, g, trim, [x - sw / 2, vh, sw, sw / 2]);
    for (let k = -3; k <= 3; k++) { const fx = x + k * sw * 0.12, fy = vh + Math.sqrt(Math.max(0, (sw / 2) ** 2 - (k * sw * 0.12) ** 2)); const f = new Path2D(); f.rect(fx - 2, fy - 4, 4, 18); gold(c, null, f, [fx - 2, fy - 4, 4, 18]); }
    gold(c, g, heartPath(x, vh * 0.5, 12), [x - 16, vh * 0.5 - 12, 32, 26], 1.5);
  }
  const rod = new Path2D(); rod.rect(0, 0, w, 14); gold(c, g, rod, [0, 0, w, 14]);
  // bunting
  const cols = [C.cream, C.blush, '#e4c27a', C.sage, C.rose];
  c.strokeStyle = '#3a2028'; c.lineWidth = 2; c.beginPath();
  for (let x = w * 0.14; x <= w * 0.86; x += 6) c.lineTo(x, vh + sw * 0.62 + Math.sin(Math.PI * (x - w * 0.14) / (w * 0.72)) * 26); c.stroke();
  for (let i = 0, x = w * 0.16; x < w * 0.85; x += 44, i++) {
    const y = vh + sw * 0.62 + Math.sin(Math.PI * (x - w * 0.14) / (w * 0.72)) * 26;
    c.fillStyle = cols[i % cols.length]; c.beginPath(); c.moveTo(x - 17, y); c.lineTo(x + 17, y); c.lineTo(x, y + 40); c.closePath(); c.fill();
    c.strokeStyle = '#00000022'; c.stroke();
  }
  // stage lip with little lights
  c.fillStyle = C.wineDark; c.fillRect(0, h * 0.94, w, h * 0.06);
  const edge = new Path2D(); edge.rect(0, h * 0.94, w, 6); gold(c, g, edge, [0, h * 0.94, w, 6]);
  for (let x = 30; x < w; x += 44) bulb(c, g, x, h * 0.97, 4);
}
function drawBanner(c, g, w, h) {
  const cx = w / 2, R = w * 1.25, cy = R + h * 0.22;
  for (const s of [-1, 1]) {   // folded tails
    c.fillStyle = '#d9c2aa'; c.beginPath();
    const x = cx + s * w * 0.4; c.moveTo(x, h * 0.42); c.lineTo(cx + s * w * 0.5, h * 0.44); c.lineTo(cx + s * w * 0.46, h * 0.66); c.lineTo(cx + s * w * 0.5, h * 0.9); c.lineTo(x, h * 0.86); c.closePath(); c.fill();
  }
  const a = Math.asin(w * 0.42 / R), p = new Path2D();
  p.arc(cx, cy, R - h * 0.18, -Math.PI / 2 - a, -Math.PI / 2 + a); p.arc(cx, cy, R - h * 0.62, -Math.PI / 2 + a, -Math.PI / 2 - a, true); p.closePath();
  c.fillStyle = C.cream; c.fill(p); c.strokeStyle = C.wine; c.lineWidth = 3; c.stroke(p);
  textArc(c, 'TRĂM NĂM HẠNH PHÚC', cx, cy, R - h * 0.4, `600 ${h * 0.21}px ${BODY}`, C.wine, 3);
}
function drawTower(c, g, w, h) {
  const m = 14;
  // lower column with stripes and an arched door
  c.fillStyle = C.cream; c.fillRect(m, h * 0.55, w - 2 * m, h * 0.45 - m);
  for (let x = m + 10; x < w - m - 10; x += 26) { c.fillStyle = C.wine; c.fillRect(x, h * 0.6, 12, h * 0.38 - m); }
  const door = new Path2D(); door.moveTo(w * 0.28, h - m); door.lineTo(w * 0.28, h * 0.8); door.arc(w / 2, h * 0.8, w * 0.22, Math.PI, 0); door.lineTo(w * 0.72, h - m); door.closePath();
  c.fillStyle = C.plum; c.fill(door); c.strokeStyle = '#d6b464'; c.lineWidth = 6; c.stroke(door);
  // balcony with scallops
  c.fillStyle = C.cream; c.fillRect(m - 6, h * 0.5, w - 2 * m + 12, h * 0.07);
  for (let x = m; x < w - m; x += 34) { c.beginPath(); c.arc(x + 17, h * 0.57, 17, 0, Math.PI); c.fillStyle = C.cream; c.fill(); c.strokeStyle = '#d6b464'; c.lineWidth = 3; c.stroke(); }
  const rail = new Path2D(); rail.rect(m - 6, h * 0.5, w - 2 * m + 12, 8); gold(c, g, rail, [0, h * 0.5, w, 8]);
  // upper box with the lovebirds
  c.fillStyle = C.wine; c.fillRect(m, h * 0.16, w - 2 * m, h * 0.34);
  c.fillStyle = C.plum; c.beginPath(); c.roundRect(m + 22, h * 0.2, w - 2 * m - 44, h * 0.27, 16); c.fill();
  const by = h * 0.4;
  for (const s of [-1, 1]) {
    const bx = w / 2 + s * w * 0.15;
    c.fillStyle = s < 0 ? '#f4a3b8' : '#a9c7e8';
    c.beginPath(); c.ellipse(bx, by, w * 0.14, w * 0.12, 0, 0, 7); c.fill();
    c.beginPath(); c.arc(bx + s * -w * 0.06, by - w * 0.12, w * 0.085, 0, 7); c.fill();
    c.fillStyle = s < 0 ? '#e0839c' : '#86a9d0';
    c.beginPath(); c.ellipse(bx + s * w * 0.03, by + 4, w * 0.08, w * 0.05, s * 0.5, 0, 7); c.fill();
    c.fillStyle = '#2a1430'; c.beginPath(); c.arc(bx + s * -w * 0.085, by - w * 0.13, 5, 0, 7); c.fill();
    c.fillStyle = '#f2b24a'; c.beginPath(); c.moveTo(bx - s * w * 0.135, by - w * 0.12); c.lineTo(bx - s * w * 0.19, by - w * 0.105); c.lineTo(bx - s * w * 0.135, by - w * 0.09); c.fill();
  }
  c.fillStyle = '#e9415f'; c.fill(heartPath(w / 2, h * 0.26, 16));
  // cornice
  c.fillStyle = C.cream; c.fillRect(m - 8, h * 0.12, w - 2 * m + 16, h * 0.05);
  const cor = new Path2D(); cor.rect(m - 8, h * 0.165, w - 2 * m + 16, 7); gold(c, g, cor, [0, h * 0.165, w, 7]);
  for (let x = m + 8; x < w - m; x += 30) bulb(c, g, x, h * 0.145, 4);
  const star = new Path2D(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 9 : 22, a = -Math.PI / 2 + i * Math.PI / 5; star.lineTo(w / 2 + Math.cos(a) * r, h * 0.66 + Math.sin(a) * r); } star.closePath();
  gold(c, g, star, [w / 2 - 22, h * 0.66 - 22, 44, 44], 1.5);
}
function drawCake(c, g, w, h) {
  const cx = w / 2;
  const stand = new Path2D(); stand.ellipse(cx, h * 0.9, w * 0.42, h * 0.03, 0, 0, 7); stand.rect(cx - w * 0.05, h * 0.9, w * 0.1, h * 0.08); stand.ellipse(cx, h * 0.98, w * 0.18, h * 0.018, 0, 0, 7);
  gold(c, g, stand, [cx - w * 0.42, h * 0.86, w * 0.84, h * 0.14]);
  const tiers = [[0.78, 0.25, h * 0.66, '#f6b8c6'], [0.6, 0.2, h * 0.47, '#fff1e4'], [0.42, 0.17, h * 0.31, '#f9d3dc']];
  for (const [tw, th, top, col] of tiers) {
    const x0 = cx - w * tw / 2, x1 = cx + w * tw / 2, bh = h * th;
    const body = c.createLinearGradient(x0, 0, x1, 0);
    body.addColorStop(0, col); body.addColorStop(0.7, col); body.addColorStop(1, '#00000022');
    c.fillStyle = col; c.beginPath(); c.roundRect(x0, top, x1 - x0, bh, 10); c.fill();
    c.fillStyle = body; c.fill();
    c.fillStyle = '#fffaf6'; c.beginPath(); c.moveTo(x0, top + 6);
    const n = Math.round(tw * 12);
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; c.lineTo(x, top + 6); if (i < n) c.quadraticCurveTo(x + (x1 - x0) / n / 2, top + bh * (0.3 + 0.18 * ((i * 7) % 3) / 2), x + (x1 - x0) / n, top + 6); }
    c.lineTo(x1, top); c.lineTo(x0, top); c.fill();
    for (let x = x0 + 14; x < x1 - 8; x += 22) { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x, top + bh - 10, 5, 0, 7); c.fill(); }
  }
  rose(c, cx - w * 0.3, h * 0.72, 22, C.rose, '#b04a6a'); rose(c, cx - w * 0.22, h * 0.78, 16, C.blush, '#d07792');
  rose(c, cx + w * 0.24, h * 0.53, 18, C.rose, '#b04a6a'); rose(c, cx + w * 0.16, h * 0.58, 13, C.pink, '#d07792');
  leaf(c, cx - w * 0.36, h * 0.74, 26, 2.6, C.sage); leaf(c, cx + w * 0.29, h * 0.55, 22, -0.4, C.sage);
  // gold rings and a heart on top
  for (const s of [-1, 1]) {
    const ring = new Path2D(); ring.arc(cx + s * 22, h * 0.22, 34, 0, 7); ring.arc(cx + s * 22, h * 0.22, 24, 0, 7, true);
    gold(c, g, ring, [cx + s * 22 - 34, h * 0.22 - 34, 68, 68], 1.6);
  }
  c.fillStyle = '#e9415f'; c.fill(heartPath(cx, h * 0.09, 20));
}
function face(c, cx, cy, r, fur, inner) {
  c.fillStyle = '#2a1a1e';
  for (const s of [-1, 1]) { c.beginPath(); c.ellipse(cx + s * r * 0.38, cy - r * 0.02, r * 0.1, r * 0.13, 0, 0, 7); c.fill(); }
  c.fillStyle = '#fff'; for (const s of [-1, 1]) { c.beginPath(); c.arc(cx + s * r * 0.38 + 4, cy - r * 0.07, r * 0.035, 0, 7); c.fill(); }
  c.fillStyle = 'rgba(240,120,150,.45)'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(cx + s * r * 0.6, cy + r * 0.22, r * 0.14, r * 0.08, 0, 0, 7); c.fill(); }
  if (inner) { c.fillStyle = inner; c.beginPath(); c.ellipse(cx, cy + r * 0.32, r * 0.34, r * 0.25, 0, 0, 7); c.fill(); }
  c.fillStyle = '#3a2226'; c.beginPath(); c.ellipse(cx, cy + r * 0.22, r * 0.1, r * 0.07, 0, 0, 7); c.fill();
  c.strokeStyle = '#3a2226'; c.lineWidth = r * 0.04; c.lineCap = 'round';
  c.beginPath(); c.arc(cx - r * 0.08, cy + r * 0.32, r * 0.08, 0.2, Math.PI - 0.6); c.stroke();
  c.beginPath(); c.arc(cx + r * 0.08, cy + r * 0.32, r * 0.08, 0.6, Math.PI - 0.2); c.stroke();
}
function drawGroom(c, g, w, h) {
  const cx = w / 2, fur = '#a8724b', light = '#e2bf98', r = w * 0.27, hy = h * 0.3;
  c.fillStyle = '#2e2a36'; c.beginPath(); c.roundRect(cx - w * 0.2, h * 0.8, w * 0.16, h * 0.16, 10); c.roundRect(cx + w * 0.04, h * 0.8, w * 0.16, h * 0.16, 10); c.fill();
  c.fillStyle = '#141218'; c.beginPath(); c.ellipse(cx - w * 0.13, h * 0.965, w * 0.12, h * 0.025, 0, 0, 7); c.ellipse(cx + w * 0.13, h * 0.965, w * 0.12, h * 0.025, 0, 0, 7); c.fill();
  const jacket = new Path2D(); jacket.moveTo(cx - w * 0.26, h * 0.52); jacket.quadraticCurveTo(cx, h * 0.46, cx + w * 0.26, h * 0.52); jacket.lineTo(cx + w * 0.3, h * 0.84); jacket.quadraticCurveTo(cx, h * 0.88, cx - w * 0.3, h * 0.84); jacket.closePath();
  c.fillStyle = '#25212e'; c.fill(jacket);
  c.fillStyle = '#fffaf3'; c.beginPath(); c.moveTo(cx - w * 0.1, h * 0.5); c.lineTo(cx + w * 0.1, h * 0.5); c.lineTo(cx, h * 0.72); c.closePath(); c.fill();
  c.fillStyle = '#3b3446'; c.beginPath(); c.moveTo(cx - w * 0.1, h * 0.5); c.lineTo(cx - w * 0.02, h * 0.7); c.lineTo(cx - w * 0.2, h * 0.58); c.closePath(); c.moveTo(cx + w * 0.1, h * 0.5); c.lineTo(cx + w * 0.02, h * 0.7); c.lineTo(cx + w * 0.2, h * 0.58); c.closePath(); c.fill();
  c.fillStyle = C.wine; c.beginPath(); c.moveTo(cx, h * 0.535); c.lineTo(cx - w * 0.09, h * 0.505); c.lineTo(cx - w * 0.09, h * 0.565); c.closePath(); c.moveTo(cx, h * 0.535); c.lineTo(cx + w * 0.09, h * 0.505); c.lineTo(cx + w * 0.09, h * 0.565); c.closePath(); c.fill();
  c.beginPath(); c.arc(cx, h * 0.535, 9, 0, 7); c.fill();
  for (const y of [0.74, 0.8]) { const b = new Path2D(); b.arc(cx, h * y, 7, 0, 7); gold(c, g, b, [cx - 7, h * y - 7, 14, 14]); }
  rose(c, cx - w * 0.17, h * 0.6, 13, C.rose, '#b04a6a'); leaf(c, cx - w * 0.17, h * 0.62, 18, 2.2, C.sage);
  for (const s of [-1, 1]) {
    c.fillStyle = '#25212e'; c.beginPath(); c.roundRect(cx + s * w * 0.3 - w * 0.07, h * 0.53, w * 0.14, h * 0.25, 30); c.fill();
    c.fillStyle = fur; c.beginPath(); c.arc(cx + s * w * 0.3, h * 0.79, w * 0.065, 0, 7); c.fill();
  }
  for (const s of [-1, 1]) { c.fillStyle = fur; c.beginPath(); c.arc(cx + s * r * 0.78, hy - r * 0.72, r * 0.34, 0, 7); c.fill(); c.fillStyle = light; c.beginPath(); c.arc(cx + s * r * 0.78, hy - r * 0.72, r * 0.18, 0, 7); c.fill(); }
  c.fillStyle = fur; c.beginPath(); c.arc(cx, hy, r, 0, 7); c.fill();
  face(c, cx, hy, r, fur, light);
  // little top hat
  c.save(); c.translate(cx + r * 0.25, hy - r * 0.92); c.rotate(0.18);
  c.fillStyle = '#16131b'; c.beginPath(); c.ellipse(0, 0, r * 0.62, r * 0.12, 0, 0, 7); c.fill(); c.fillRect(-r * 0.38, -r * 0.62, r * 0.76, r * 0.62);
  c.fillStyle = C.wine; c.fillRect(-r * 0.38, -r * 0.16, r * 0.76, r * 0.13); c.restore();
}
function drawBride(c, g, w, h) {
  const cx = w / 2, r = w * 0.25, hy = h * 0.29;
  // veil behind
  c.fillStyle = '#fbeef2'; c.beginPath(); c.moveTo(cx - r * 0.6, hy - r * 0.6);
  c.bezierCurveTo(cx - w * 0.55, h * 0.4, cx - w * 0.5, h * 0.8, cx - w * 0.4, h * 0.92);
  c.lineTo(cx + w * 0.4, h * 0.92); c.bezierCurveTo(cx + w * 0.5, h * 0.8, cx + w * 0.55, h * 0.4, cx + r * 0.6, hy - r * 0.6); c.closePath(); c.fill();
  c.fillStyle = '#f1d3dc'; for (let i = 0; i < 70; i++) { const x = cx - w * 0.45 + rnd() * w * 0.9, y = h * 0.35 + rnd() * h * 0.55; c.beginPath(); c.arc(x, y, 2, 0, 7); c.fill(); }
  // ears
  for (const s of [-1, 1]) {
    c.save(); c.translate(cx + s * r * 0.42, hy - r * 0.75); c.rotate(s * 0.18);
    c.fillStyle = '#fff6f0'; c.beginPath(); c.ellipse(0, -r * 0.55, r * 0.22, r * 0.68, 0, 0, 7); c.fill();
    c.fillStyle = '#f6b3c4'; c.beginPath(); c.ellipse(0, -r * 0.5, r * 0.1, r * 0.48, 0, 0, 7); c.fill(); c.restore();
  }
  // gown
  const gown = new Path2D(); gown.moveTo(cx - w * 0.14, h * 0.5); gown.lineTo(cx + w * 0.14, h * 0.5);
  gown.bezierCurveTo(cx + w * 0.2, h * 0.7, cx + w * 0.42, h * 0.86, cx + w * 0.44, h * 0.95); gown.lineTo(cx - w * 0.44, h * 0.95);
  gown.bezierCurveTo(cx - w * 0.42, h * 0.86, cx - w * 0.2, h * 0.7, cx - w * 0.14, h * 0.5); gown.closePath();
  const gg = c.createLinearGradient(cx - w * 0.44, 0, cx + w * 0.44, 0); gg.addColorStop(0, '#fffdfb'); gg.addColorStop(0.75, '#fff3f0'); gg.addColorStop(1, '#ecd3d8');
  c.fillStyle = gg; c.fill(gown);
  c.strokeStyle = '#efc2cf'; c.lineWidth = 2; for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(cx - w * 0.06 * k, h * 0.56); c.quadraticCurveTo(cx - w * 0.1 * k, h * 0.8, cx - w * 0.12 * k, h * 0.94); c.moveTo(cx + w * 0.06 * k, h * 0.56); c.quadraticCurveTo(cx + w * 0.1 * k, h * 0.8, cx + w * 0.12 * k, h * 0.94); c.stroke(); }
  for (let x = cx - w * 0.42; x < cx + w * 0.42; x += 22) { c.fillStyle = '#f6c7d4'; c.beginPath(); c.arc(x + 11, h * 0.95, 11, 0, Math.PI); c.fill(); }
  c.fillStyle = '#fffaf8'; c.beginPath(); c.roundRect(cx - w * 0.15, h * 0.45, w * 0.3, h * 0.12, 18); c.fill();
  // bouquet with ribbon
  c.fillStyle = '#e9415f'; c.beginPath(); c.moveTo(cx, h * 0.66); c.lineTo(cx - 14, h * 0.76); c.lineTo(cx + 14, h * 0.76); c.closePath(); c.fill();
  leaf(c, cx - 18, h * 0.62, 30, 2.5, C.sage); leaf(c, cx + 18, h * 0.62, 30, 0.6, C.sageDark);
  rose(c, cx - 16, h * 0.6, 17, C.rose, '#b04a6a'); rose(c, cx + 16, h * 0.6, 17, C.blush, '#d07792'); rose(c, cx, h * 0.57, 18, '#f7e2e8', '#d89aab');
  for (const s of [-1, 1]) { c.fillStyle = '#fff6f0'; c.beginPath(); c.arc(cx + s * 30, h * 0.63, 14, 0, 7); c.fill(); }
  // head
  c.fillStyle = '#fff6f0'; c.beginPath(); c.arc(cx, hy, r, 0, 7); c.fill();
  face(c, cx, hy, r, '#fff6f0', null);
  const tiara = new Path2D(); tiara.moveTo(cx - r * 0.45, hy - r * 0.78); for (let i = 0; i <= 6; i++) tiara.lineTo(cx - r * 0.45 + i * r * 0.15, hy - r * (i % 2 ? 1.0 : 0.85)); tiara.lineTo(cx + r * 0.45, hy - r * 0.72); tiara.closePath();
  gold(c, g, tiara, [cx - r * 0.5, hy - r * 1.05, r, r * 0.4], 1.6);
}
function drawBushes(c, g, w, h) {
  const row = (y, col, rim, n, amp) => {
    c.fillStyle = col; c.beginPath(); c.moveTo(0, h);
    for (let i = 0; i <= n; i++) { const x = i / n * w; c.arc(x, y + Math.sin(i * 1.7) * amp, w / n * 0.62, Math.PI, 0); }
    c.lineTo(w, h); c.closePath(); c.fill(); c.strokeStyle = rim; c.lineWidth = 3; c.stroke();
  };
  row(h * 0.42, C.sageDark, '#4c6d55', 14, 8);
  for (let i = 0; i < 40; i++) leaf(c, rnd() * w, h * 0.3 + rnd() * h * 0.3, 22 + rnd() * 10, rnd() * 6.3, rnd() < 0.5 ? C.sage : '#a5c4ad');
  for (let i = 0; i < 26; i++) rose(c, rnd() * w, h * 0.36 + rnd() * h * 0.25, 12 + rnd() * 9, [C.rose, C.blush, '#fff0f3'][i % 3], ['#b04a6a', '#d07792', '#e0a8b8'][i % 3]);
  row(h * 0.68, '#e48fa8', '#c66b86', 11, 10);
  for (let i = 0; i < 22; i++) rose(c, rnd() * w, h * 0.66 + rnd() * h * 0.22, 14 + rnd() * 8, [C.cream, C.wineLight, C.pink][i % 3], ['#d8b9a2', '#b0446d', '#d07792'][i % 3]);
}
function drawBase(c, g, w, h) {
  c.fillStyle = C.paper; c.fillRect(0, 0, w, h);
  c.strokeStyle = '#b9455f'; c.lineWidth = 3; c.strokeRect(40, 40, w - 80, h - 80); c.lineWidth = 1.5; c.strokeRect(54, 54, w - 108, h - 108);
  c.strokeStyle = 'rgba(160,80,100,.18)'; c.lineWidth = 2; c.beginPath(); c.moveTo(w / 2, 60); c.lineTo(w / 2, h * 0.36); c.stroke();
  const e = eventLines(), cx = w / 2, maxW = w * 0.8;
  const t = (txt, y, font, col) => { c.font = font; c.fillStyle = col; c.textAlign = 'center'; c.fillText(txt, cx, y); };
  let y = h * 0.47;
  t('TRÂN TRỌNG KÍNH MỜI', y, `600 44px ${BODY}`, '#e0709a');
  y += 82; c.font = `italic 500 74px ${DISPLAY}`; t(wrapLines(c, guest || 'Quý khách', maxW)[0], y, c.font, '#c2467a');
  y += 62; t(`tới dự ${e.title.toLowerCase()} của chúng tôi`, y, `italic 400 42px ${BODY}`, C.ink);
  y += 84; t(`${groom}  &  ${bride}`, y, `400 84px ${SCRIPT}`, '#c2467a');
  y += 70; t(`Vào lúc ${e.when}  ·  ${e.day}`, y, `500 42px ${BODY}`, C.ink);
  if (e.lunar) { y += 50; t(e.lunar, y, `italic 400 36px ${BODY}`, '#e0709a'); }
  if (e.venue || e.address) {
    y += 64; t(e.venue || '', y, `600 46px ${DISPLAY}`, '#c2467a');
    c.font = `400 38px ${BODY}`; for (const line of wrapLines(c, e.address, maxW).slice(0, 2)) { y += 48; t(line, y, c.font, C.ink); }
  }
}
function leafPath(x, y, l, ang) {
  const q = new Path2D(), p = new Path2D();
  q.moveTo(0, 0); q.quadraticCurveTo(l * 0.5, -l * 0.34, l, 0); q.quadraticCurveTo(l * 0.5, l * 0.34, 0, 0);
  p.addPath(q, new DOMMatrix().translateSelf(x, y).rotateSelf(ang * 180 / Math.PI));
  return p;
}
// a fine gold laurel ring with a small pink heart in the middle
function wreath(c, g, cx, cy, R) {
  c.save(); c.strokeStyle = '#c9a04a'; c.lineWidth = 2.5;
  for (const s of [-1, 1]) {
    c.beginPath(); for (let t = 0.15; t <= 2.5; t += 0.05) c.lineTo(cx + s * Math.sin(t) * R, cy + Math.cos(t) * R); c.stroke();
    for (let i = 0; i < 9; i++) {
      const t = 0.3 + i * 0.25, x = cx + s * Math.sin(t) * R, y = cy + Math.cos(t) * R;
      const up = Math.atan2(-Math.sin(t), s * Math.cos(t)), l = R * (0.34 - i * 0.012);
      for (const side of [-1, 1]) gold(c, g, leafPath(x, y, l, up + side * s * 0.55), [x - l, y - l, 2 * l, 2 * l], 1.3);
    }
  }
  c.restore();
  c.fillStyle = '#ec7fa6'; c.fill(heartPath(cx, cy, R * 0.26));
}
function posy(c, x, y, s, rot) {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
  for (const [lx, ly, l, a, col] of [[10, 0, 92, -0.15, C.sage], [0, 10, 86, 1.55, C.sageDark], [30, 30, 70, 0.75, '#a5c4ad'], [60, 4, 60, -0.4, '#a5c4ad'], [6, 60, 60, 1.9, C.sage]]) leaf(c, lx, ly, l, a, col);
  rose(c, 26, 26, 34, '#f08fb2', '#d45f8a'); rose(c, 74, 22, 24, '#fbd0dd', '#ee9ab7'); rose(c, 24, 74, 22, '#fff3f7', '#f4b3c8');
  c.fillStyle = '#ffffff'; for (const [bx, by] of [[100, 46], [52, 64], [62, 96]]) { c.beginPath(); c.arc(bx, by, 6, 0, 7); c.fill(); }
  c.restore();
}
function spacedText(c, txt, x, y, sp) {
  const chars = [...txt], ws = chars.map((ch) => c.measureText(ch).width), total = ws.reduce((a, b) => a + b, 0) + sp * (chars.length - 1);
  let px = x - total / 2; c.save(); c.textAlign = 'left';
  chars.forEach((ch, i) => { c.fillText(ch, px, y); px += ws[i] + sp; });
  c.restore(); return total;
}
function drawCover(c, g, w, h) {
  const bg = c.createLinearGradient(0, 0, w, h); bg.addColorStop(0, '#fff7fa'); bg.addColorStop(1, '#fcdbe6');
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  const halo = c.createRadialGradient(w / 2, h * 0.5, 0, w / 2, h * 0.5, w * 0.5);
  halo.addColorStop(0, 'rgba(255,255,255,.75)'); halo.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = halo; c.fillRect(0, 0, w, h);
  // hair-thin double gold frame
  const fr = new Path2D(); fr.rect(54, 54, w - 108, h - 108); fr.rect(58, 58, w - 116, h - 116); fr.rect(72, 72, w - 144, h - 144); fr.rect(74, 74, w - 148, h - 148);
  gold(c, g, fr, [54, 54, w - 108, h - 108], 0.1, 'evenodd');
  posy(c, 78, 78, 1.25, 0); posy(c, w - 78, h - 78, 1.25, Math.PI);
  const cx = w / 2;
  wreath(c, g, cx, h * 0.19, 70);
  c.textBaseline = 'alphabetic'; c.textAlign = 'center';
  c.font = `500 38px ${BODY}`; c.fillStyle = '#c2467a';
  const tw = spacedText(c, 'THIỆP MỜI CƯỚI', cx, h * 0.37, 12);
  for (const s of [-1, 1]) { const ln = new Path2D(); ln.rect(cx + s * (tw / 2 + 34) - (s < 0 ? 150 : 0), h * 0.37 - 13, 150, 2.5); gold(c, null, ln, [cx - w / 2, h * 0.37 - 14, w, 4]); }
  c.save(); c.shadowColor = 'rgba(194,70,122,.22)'; c.shadowBlur = 10; c.shadowOffsetY = 3;
  c.font = `400 170px ${SCRIPT}`; c.fillStyle = '#c2467a';
  c.fillText(groom, cx, h * 0.56); c.fillText(bride, cx, h * 0.81);
  c.restore();
  c.font = `400 110px ${SCRIPT}`; c.fillStyle = goldFill(c, 0, h * 0.62, 0, h * 0.7); c.fillText('&', cx, h * 0.685);
  if (guest) { c.font = `italic 400 42px ${BODY}`; c.fillStyle = '#9e3563'; c.fillText(`Trân trọng kính mời ${guest}`, cx, h * 0.9); }
}
function woodTexture() {
  const w = 1024, cv = canvas(w, w), c = cv.getContext('2d');
  c.fillStyle = '#fbe3ea'; c.fillRect(0, 0, w, w);
  const rows = 6, rh = w / rows;
  for (let r = 0; r < rows; r++) {
    c.fillStyle = `hsl(${338 + rnd() * 6},${62 + rnd() * 12}%,${93 + rnd() * 2}%)`; c.fillRect(0, r * rh, w, rh - 3);
    c.fillStyle = '#f5c9d7'; c.fillRect(0, r * rh + rh - 3, w, 3);
    for (let k = 0; k < 26; k++) {
      c.strokeStyle = rnd() < 0.5 ? 'rgba(220,110,150,.10)' : 'rgba(255,255,255,.25)'; c.lineWidth = 1 + rnd() * 2;
      const y0 = r * rh + rnd() * rh, amp = 2 + rnd() * 6, f = 0.004 + rnd() * 0.01, ph = rnd() * 6;
      c.beginPath(); for (let x = 0; x <= w; x += 16) c.lineTo(x, y0 + Math.sin(x * f + ph) * amp); c.stroke();
    }
  }
  return cv;
}

// ---------- scene ----------
function build() {
  const glcanvas = document.createElement('canvas');
  glcanvas.className = 'cover__stage';
  glcanvas.setAttribute('aria-hidden', 'true');
  const renderer = new THREE.WebGLRenderer({ canvas: glcanvas, antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setClearColor(0xf9e1e8);
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xf9e1e8, 9, 22);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xfbe3ea, 1.9));
  const key = new THREE.DirectionalLight(0xffffff, 1.8);
  key.position.set(1.6, 4.2, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3.4, bottom: -2, near: 1, far: 14 });
  key.shadow.bias = -0.0006; key.shadow.normalBias = 0.01;
  scene.add(key);
  const fill = new THREE.PointLight(0xff9ec0, 1.1, 5, 1.6); fill.position.set(0, 1.3, 0.9); scene.add(fill);

  const aniso = renderer.capabilities.getMaxAnisotropy();
  const tex = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; };
  const glowMats = [];
  // a paper piece standing on a hinge at its bottom edge
  // printed face in front, plain card stock behind (a few hundredths of a unit back, so the cut edge shows as paper thickness)
  function paperPiece(p, wU, hU, glowAmount = 1, backed = true) {
    const map = tex(p.art), emissiveMap = tex(p.glow);
    const mat = new THREE.MeshStandardMaterial({ map, emissiveMap, emissive: 0xffffff, emissiveIntensity: glowAmount, alphaTest: 0.5, roughness: 0.86, side: backed ? THREE.FrontSide : THREE.DoubleSide });
    const geo = new THREE.PlaneGeometry(wU, hU);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.5 });
    if (backed) {
      const sil = canvas(p.art.width, p.art.height), s = sil.getContext('2d');
      s.drawImage(p.art, 0, 0); s.globalCompositeOperation = 'source-in'; s.fillStyle = '#efe4d4'; s.fillRect(0, 0, sil.width, sil.height);
      paperFinish(s, sil.width, sil.height, 0.08);
      const smap = tex(sil);
      const backMesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: smap, alphaTest: 0.5, roughness: 0.95, side: THREE.DoubleSide }));
      backMesh.position.z = -0.008; backMesh.receiveShadow = true;
      mesh.add(backMesh);
      mesh.userData.back = { smap, sil };
    }
    glowMats.push([mat, glowAmount, rnd() * 6]);
    return { mesh, map, emissiveMap };
  }
  const PPU = 620; // canvas pixels per scene unit
  const px = (u) => Math.round(u * PPU);
  const pieces = []; // things to repaint once fonts are in

  const world = new THREE.Group(); scene.add(world);
  // table
  const woodTex = new THREE.CanvasTexture(woodTexture()); woodTex.colorSpace = THREE.SRGBColorSpace; woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping; woodTex.repeat.set(4, 4); woodTex.anisotropy = aniso;
  const table = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.62 }));
  table.rotation.x = -Math.PI / 2; table.receiveShadow = true; scene.add(table);

  // base sheet with the invitation printed on it
  const BW = 3.3, BD = 2.1, BZ = 0.45, T = 0.012;
  const baseArt = { art: canvas(px(BW), px(BD)), glow: canvas(4, 4) };
  const basePiece = paperPiece(baseArt, BW, BD, 0, false);
  basePiece.mesh.rotation.x = -Math.PI / 2; basePiece.mesh.position.set(0, T + 0.001, BZ);
  basePiece.mesh.material.alphaTest = 0; basePiece.mesh.castShadow = false;
  world.add(basePiece.mesh);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(BW, T, BD), new THREE.MeshStandardMaterial({ color: 0xf3e9dc, roughness: 0.9 }));
  slab.position.set(0, T / 2, BZ); slab.castShadow = slab.receiveShadow = true; world.add(slab);
  pieces.push(() => { const c = baseArt.art.getContext('2d'); drawBase(c, null, baseArt.art.width, baseArt.art.height); paperFinish(c, baseArt.art.width, baseArt.art.height, 0.05); basePiece.map.needsUpdate = true; });

  // back panel: night sky in front, the cover on its back; folds forward to close the card
  const PW = 3.1, PH = 1.95, PZ = BZ - BD / 2;
  const back = new THREE.Group(); back.position.set(0, T, PZ); world.add(back);
  const skyP = piece(px(PW), px(PH), drawSky, 0);
  const sky = paperPiece(skyP, PW, PH, 1.1, false); sky.mesh.material.alphaTest = 0; sky.mesh.position.y = PH / 2; back.add(sky.mesh);
  const coverArt = { art: canvas(px(PW), px(PH)), glow: canvas(px(PW), px(PH)) };
  const coverP = paperPiece(coverArt, PW, PH, 0.9, false); coverP.mesh.material.alphaTest = 0;
  coverP.mesh.rotation.x = Math.PI; coverP.mesh.position.set(0, PH / 2, -0.004); back.add(coverP.mesh);
  pieces.push(() => {
    const c = coverArt.art.getContext('2d'), g = coverArt.glow.getContext('2d');
    g.clearRect(0, 0, coverArt.glow.width, coverArt.glow.height);
    drawCover(c, g, coverArt.art.width, coverArt.art.height); paperFinish(c, coverArt.art.width, coverArt.art.height);
    coverP.map.needsUpdate = coverP.emissiveMap.needsUpdate = true;
  });
  const marqueeArt = { art: canvas(px(1.4), px(0.62)), glow: canvas(px(1.4), px(0.62)) };
  const marquee = paperPiece(marqueeArt, 1.4, 0.62, 1.1, false);
  pieces.push(() => {
    const c = marqueeArt.art.getContext('2d'), g = marqueeArt.glow.getContext('2d');
    c.clearRect(0, 0, marqueeArt.art.width, marqueeArt.art.height); g.clearRect(0, 0, marqueeArt.glow.width, marqueeArt.glow.height);
    drawMarquee(c, g, marqueeArt.art.width, marqueeArt.art.height); paperFinish(c, marqueeArt.art.width, marqueeArt.art.height);
    marquee.map.needsUpdate = marquee.emissiveMap.needsUpdate = true;
  });
  const crest = new THREE.Group(); crest.position.set(0, PH - 0.06, -0.01); back.add(crest);
  const crestP = paperPiece(piece(px(1.7), px(0.85), drawCrest), 1.7, 0.85, 1.2); crestP.mesh.position.y = 0.85 / 2; crest.add(crestP.mesh);

  // pop-up layers, hinged on the base sheet
  const layers = [];
  function popLayer(p, wU, hU, x, z, delay, glowAmount) {
    const hinge = new THREE.Group(); hinge.position.set(x, T, z); world.add(hinge);
    const pp = paperPiece(p, wU, hU, glowAmount); pp.mesh.position.y = hU / 2; hinge.add(pp.mesh);
    layers.push({ hinge, delay }); return { hinge, pp };
  }
  const curtains = popLayer(piece(px(2.6), px(1.85), drawCurtains, 8), 2.6, 1.85, 0, PZ + 0.24, 0.3, 1.2);
  // the lit sign with the couple's names hangs in front of the curtains
  marquee.mesh.position.set(0, 1.3, 0.05); curtains.hinge.add(marquee.mesh);
  // the ribbon banner sits under the crest, along the top of the back panel
  const bannerArt = { art: canvas(px(1.5), px(0.34)), glow: canvas(px(1.5), px(0.34)) };
  const banner = paperPiece(bannerArt, 1.5, 0.34, 0, false); banner.mesh.position.set(0, 0.12, 0.03); crest.add(banner.mesh);
  pieces.push(() => {
    const c = bannerArt.art.getContext('2d'), w = bannerArt.art.width, h = bannerArt.art.height;
    const tmp = canvas(w, h); drawBanner(tmp.getContext('2d'), null, w, h); paperFinish(tmp.getContext('2d'), w, h);
    c.clearRect(0, 0, w, h); c.drawImage(dieCut(tmp, 6), 0, 0); banner.map.needsUpdate = true;
  });
  const towerArt = piece(px(0.66), px(1.6), drawTower);
  const towerL = popLayer(towerArt, 0.66, 1.6, -1.47, PZ + 0.34, 0.36, 1);
  const towerR = popLayer(towerArt, 0.66, 1.6, 1.47, PZ + 0.34, 0.4, 1);
  towerR.pp.mesh.scale.x = -1;
  popLayer(piece(px(0.8), px(0.94), drawCake), 0.8, 0.94, 0, PZ + 0.52, 0.46, 0.8);
  const groomL = popLayer(piece(px(0.56), px(0.84), drawGroom), 0.56, 0.84, -0.66, PZ + 0.66, 0.54, 1);
  const brideL = popLayer(piece(px(0.56), px(0.86), drawBride), 0.56, 0.86, 0.66, PZ + 0.66, 0.58, 1);
  popLayer(piece(px(2.8), px(0.44), drawBushes), 2.8, 0.44, 0, PZ + 0.84, 0.62, 0.2);

  // stage spotlights on the towers
  const spots = [];
  for (const s of [-1, 1]) {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.2, 18), new THREE.MeshStandardMaterial({ color: 0xf6e7d0, roughness: 0.35, metalness: 0.3 }));
    can.rotation.z = s * 0.9; can.rotation.x = -0.4; can.position.set(s * 0.05, 1.68, 0.1);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.07, 18), new THREE.MeshBasicMaterial({ color: 0xfff1cc }));
    lens.position.y = -0.101; lens.rotation.x = Math.PI / 2; can.add(lens);
    (s < 0 ? towerL : towerR).hinge.add(can);
    const sp = new THREE.SpotLight(0xfff0f5, 0, 7, 0.42, 0.7, 1.2);
    sp.position.set(s * 1.47, 1.75, PZ + 0.5); sp.target.position.set(0, 0.5, PZ + 0.6);
    world.add(sp, sp.target); spots.push(sp);
  }

  // gold dust in the air and a few petals on the table
  const dustTex = (() => { const d = canvas(64, 64), c = d.getContext('2d'), gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,230,170,1)'); gr.addColorStop(1, 'rgba(255,230,170,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(d); })();
  const N = 220, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { pos[i * 3] = (rnd() - 0.5) * 7; pos[i * 3 + 1] = rnd() * 3.4; pos[i * 3 + 2] = (rnd() - 0.5) * 5 - 0.5; }
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ map: dustTex, size: 0.045, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 }));
  scene.add(dust);
  const petalGeo = new THREE.CircleGeometry(0.035, 10);
  for (let i = 0; i < 26; i++) {
    const m = new THREE.Mesh(petalGeo, new THREE.MeshStandardMaterial({ color: [0xf4b6c6, 0xe07c98, 0xe8c47a][i % 3], roughness: 0.6 }));
    let x, z; do { x = (rnd() - 0.5) * 6; z = (rnd() - 0.5) * 3.6 + 0.6; } while (Math.abs(x) < 1.8 && z > PZ - 0.2 && z < BZ + BD / 2 + 0.1);
    m.rotation.x = -Math.PI / 2; m.rotation.z = rnd() * 6; m.scale.set(1, 0.6, 1); m.position.set(x, 0.002, z); scene.add(m);
  }

  // ---------- animation ----------
  let openT = 0, target = 0, last = performance.now(), raf = 0, running = true, yaw = 0, aimYaw = 0, portrait = null;
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const backOut = (x) => { x = clamp(x); const k = 1.6; return 1 + (k + 1) * Math.pow(x - 1, 3) + k * Math.pow(x - 1, 2); };
  const tgt = new THREE.Vector3(), dir = new THREE.Vector3();

  // post: the scene goes to an HDR target, the bright parts are blurred into a glow, then tone mapping and a vignette on screen
  const post = (() => {
    const hdr = { type: THREE.HalfFloatType };
    const sceneRT = new THREE.WebGLRenderTarget(1, 1, { ...hdr, samples: 4 });
    const rtA = new THREE.WebGLRenderTarget(1, 1, hdr), rtB = new THREE.WebGLRenderTarget(1, 1, hdr);
    const qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), qScene = new THREE.Scene();
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; qScene.add(quad);
    const vertexShader = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    const mat = (fragmentShader, uniforms, toneMapped = false) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, toneMapped, depthTest: false, depthWrite: false });
    const bright = mat(`uniform sampler2D tex; uniform float thr; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tex, vUv).rgb; float l = max(c.r, max(c.g, c.b));
        gl_FragColor = vec4(c * smoothstep(thr, thr * 2.0, l), 1.0); }`, { tex: { value: null }, thr: { value: 1.3 } });
    const blur = mat(`uniform sampler2D tex; uniform vec2 dstep; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tex, vUv).rgb * 0.227;
        c += (texture2D(tex, vUv + dstep * 1.385).rgb + texture2D(tex, vUv - dstep * 1.385).rgb) * 0.316;
        c += (texture2D(tex, vUv + dstep * 3.231).rgb + texture2D(tex, vUv - dstep * 3.231).rgb) * 0.070;
        gl_FragColor = vec4(c, 1.0); }`, { tex: { value: null }, dstep: { value: new THREE.Vector2() } });
    const outMat = mat(`uniform sampler2D tex; uniform sampler2D glow; uniform float strength; uniform float vig; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tex, vUv).rgb + texture2D(glow, vUv).rgb * strength;
        float d = length((vUv - 0.5) * vec2(1.0, 0.85));
        c *= mix(1.0, smoothstep(0.82, 0.18, d), vig);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`, { tex: { value: sceneRT.texture }, glow: { value: rtA.texture }, strength: { value: 0.6 }, vig: { value: 0.15 } }, true);
    const pass = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(qScene, qCam); };
    let bw = 1, bh = 1;
    return {
      setSize(w, h) {
        const pr = renderer.getPixelRatio();
        sceneRT.setSize(w * pr, h * pr);
        bw = Math.max(1, Math.round(w * pr / 4)); bh = Math.max(1, Math.round(h * pr / 4));
        rtA.setSize(bw, bh); rtB.setSize(bw, bh);
      },
      render() {
        renderer.setRenderTarget(sceneRT); renderer.render(scene, cam);
        bright.uniforms.tex.value = sceneRT.texture; pass(bright, rtA);
        for (const k of [1, 2, 3]) {
          blur.uniforms.tex.value = rtA.texture; blur.uniforms.dstep.value.set(k / bw, 0); pass(blur, rtB);
          blur.uniforms.tex.value = rtB.texture; blur.uniforms.dstep.value.set(0, k / bh); pass(blur, rtA);
        }
        pass(outMat, null);
      },
      dispose() { [sceneRT, rtA, rtB].forEach((r) => r.dispose()); },
    };
  })();

  function layout() {
    const w = cover.clientWidth, h = cover.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); post.setSize(w, h); cam.aspect = w / h;
    const p = w / h < 0.9;
    if (p !== portrait) {
      portrait = p;
      const tx = p ? 1.28 : 1.47, ts = p ? 0.84 : 1;
      towerL.hinge.position.x = -tx; towerR.hinge.position.x = tx;
      towerL.hinge.scale.setScalar(ts); towerR.hinge.scale.setScalar(ts);
      spots[0].position.x = -tx; spots[1].position.x = tx;
    }
  }
  function placeCamera(e) {
    const vf = cam.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * cam.aspect);
    // closed: looking down at the cover; open: looking at the stage
    const spanW = THREE.MathUtils.lerp(PW + 0.5, portrait ? 3.0 : 3.75, e);
    const spanH = THREE.MathUtils.lerp(BD + PH * 0.2 + 0.7, portrait ? 3.4 : 3.7, e);
    tgt.set(0, THREE.MathUtils.lerp(0.05, 0.98, e) - (portrait ? -0.06 : 0.02), THREE.MathUtils.lerp(BZ + 0.15, PZ + 0.7, e));
    dir.set(0, THREE.MathUtils.lerp(0.86, portrait ? 0.3 : 0.24, e), THREE.MathUtils.lerp(0.5, 1, e)).normalize();
    const dist = Math.max(spanW / 2 / Math.tan(hf / 2), spanH / 2 / Math.tan(vf / 2));
    cam.position.copy(tgt).addScaledVector(dir, dist);
    cam.lookAt(tgt); cam.updateProjectionMatrix();
  }
  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (openT !== target) openT += Math.sign(target - openT) * Math.min(Math.abs(target - openT), dt / 2.8);
    const t = openT;
    back.rotation.x = Math.PI / 2 * (1 - ease(clamp(t / 0.5)));
    for (const L of layers) {
      const p = backOut((t - L.delay) / 0.36);
      L.hinge.rotation.x = Math.PI / 2 * (1 - p);
      L.hinge.visible = p > 0.02;
    }
    const cp = backOut((t - 0.72) / 0.26);
    crest.scale.set(1, Math.max(0.001, cp), 1); crest.visible = cp > 0.02;
    marquee.mesh.visible = t > 0.2;
    const lit = clamp((t - 0.8) / 0.2);
    spots.forEach((s) => { s.intensity = 3 * lit; });
    yaw += (aimYaw - yaw) * 0.08;
    world.rotation.y = yaw;
    const s = now / 1000;
    if (!reduce) {
      for (const [m, base, ph] of glowMats) m.emissiveIntensity = base * (0.7 + 0.3 * Math.sin(s * 2.2 + ph));
      const a = dustGeo.attributes.position;
      for (let i = 0; i < N; i++) { let y = a.getY(i) + dt * 0.05; if (y > 3.4) y = 0; a.setY(i, y); a.setX(i, a.getX(i) + Math.sin(s * 0.5 + i) * dt * 0.02); }
      a.needsUpdate = true;
    }
    placeCamera(ease(clamp(t / 0.85)));
    post.render();
    raf = requestAnimationFrame(frame);
  }

  // drag sideways to turn the table a little; a tap on the closed card opens it
  let drag = null;
  glcanvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, yaw: aimYaw }; glcanvas.setPointerCapture(e.pointerId); });
  glcanvas.addEventListener('pointermove', (e) => { if (drag) aimYaw = Math.max(-0.5, Math.min(0.5, drag.yaw + (e.clientX - drag.x) / 320)); });
  glcanvas.addEventListener('pointerup', (e) => {
    if (drag && Math.abs(e.clientX - drag.x) < 6 && target === 0) document.getElementById('openBtn').click();
    drag = null;
  });
  glcanvas.addEventListener('pointercancel', () => { drag = null; });

  cover.insertBefore(glcanvas, envelope);
  cover.classList.add('cover--3d');
  new ResizeObserver(layout).observe(cover);
  layout();
  const repaint = () => pieces.forEach((f) => f());
  repaint();
  Promise.all([`600 40px ${DISPLAY}`, `italic 500 40px ${DISPLAY}`, `500 30px ${BODY}`, `600 30px ${BODY}`, `italic 400 30px ${BODY}`, `400 60px ${SCRIPT}`]
    .map((f) => document.fonts.load(f, 'Thiệp mời cưới Đức Dũng'))).then(repaint, repaint);
  raf = requestAnimationFrame(frame);

  return {
    open() { target = 1; if (reduce) openT = 1; },
    stop() { running = false; cancelAnimationFrame(raf); post.dispose(); renderer.dispose(); },
  };
}

if (cover && envelope && CFG) {
  try {
    window.weddingCard3D = build();
  } catch (err) {
    cover.classList.remove('cover--3d');   // no WebGL: keep the envelope cover
  }
}
