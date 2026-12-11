// 3D cover: a folded invitation card lying on the table. "Mở thiệp" flips the cover open,
// a wedding cake with two gold rings and floating hearts pops up, and the invitation is printed inside.
// app.js calls window.weddingCard3D.open() on the first press and .stop() once the guest goes on to the full invitation.
// If WebGL is not available nothing changes: the envelope cover stays as before.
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
const COL = { page: '#fffafb', paper: '#fcf1f4', blush: '#f2c6d2', rose: '#d8a8b5', brown: '#914e60', deep: '#633541', ink: '#4f2b34', gold: '#c39a45' };
const DISPLAY = '"Lora", Georgia, serif';
const BODY = '"EB Garamond", Georgia, serif';

function eventLines() {
  const [y, m, d] = (ev.date || '').split('-').map(Number);
  const [hh, mm] = (ev.time || '').split(':').map(Number);
  const hasDate = !!(y && m && d), hasTime = Number.isFinite(hh) && Number.isFinite(mm);
  const pad = (n) => String(n).padStart(2, '0');
  const dots = '. . . . . . . . .';
  const when = hasTime ? `${pad(hh)} giờ ${pad(mm)}` : dots;
  const day = hasDate ? `${WEEKDAYS[new Date(y, m - 1, d).getDay()]}, ${pad(d)} . ${pad(m)} . ${y}` : dots;
  return { title: ev.title || 'Lễ Thành Hôn', when, day, lunar: ev.lunar || '', venue: ev.venue || '', address: ev.address || '' };
}

// ---------- canvas drawing ----------
function wrap(c, text, maxW) {
  const out = [];
  let line = '';
  for (const w of String(text).split(/\s+/)) {
    if (!w) continue;
    const t = line ? line + ' ' + w : w;
    if (c.measureText(t).width <= maxW || !line) line = t; else { out.push(line); line = w; }
  }
  if (line) out.push(line);
  return out;
}
function centred(c, text, x, y, font, color) { c.font = font; c.fillStyle = color; c.textAlign = 'center'; c.fillText(text, x, y); }
function ornament(c, x, y, w) {
  c.strokeStyle = COL.rose; c.lineWidth = 2;
  c.beginPath(); c.moveTo(x - w / 2, y); c.lineTo(x - 22, y); c.moveTo(x + 22, y); c.lineTo(x + w / 2, y); c.stroke();
  heart(c, x, y - 9, 18, COL.brown);
}
function heart(c, x, y, s, color) {
  c.fillStyle = color; c.beginPath();
  c.moveTo(x, y + s * .9);
  c.bezierCurveTo(x - s * 1.2, y + s * .1, x - s * .7, y - s * .75, x, y - s * .2);
  c.bezierCurveTo(x + s * .7, y - s * .75, x + s * 1.2, y + s * .1, x, y + s * .9);
  c.fill();
}
function petals(c, w, h, seed, n) {
  let s = seed; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) {
    c.save(); c.translate(r() * w, r() * h); c.rotate(r() * 6.3);
    c.fillStyle = i % 3 ? '#f2c6d2aa' : '#d8a8b588';
    c.beginPath(); c.ellipse(0, 0, 7 + r() * 9, 4 + r() * 5, 0, 0, 7); c.fill(); c.restore();
  }
}
function frame(c, w, h) {
  c.strokeStyle = COL.rose; c.lineWidth = 3; c.strokeRect(26, 26, w - 52, h - 52);
  c.lineWidth = 1; c.strokeRect(38, 38, w - 76, h - 76);
}

// Canvas pixels map to the page as 768 x 1024. On a portrait screen the whole card is turned a quarter,
// so each page is drawn turned back (logical size 1024 x 768) to read upright.
const PX = 768, PY = 1024;
function paint(canvas, portrait, draw) {
  const c = canvas.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, PX, PY);
  if (portrait) { c.setTransform(0, 1, -1, 0, PX, 0); draw(c, PY, PX); } else draw(c, PX, PY);
}
function drawFront(c, w, h) {
  c.fillStyle = COL.paper; c.fillRect(0, 0, w, h);
  petals(c, w, h, 3, 40); frame(c, w, h);
  const k = Math.min(w / 768, h / 1024) * 1.08, cx = w / 2;
  let y = h * .26;
  // wax seal
  c.fillStyle = COL.rose; c.beginPath(); c.arc(cx, y, 62 * k, 0, 7); c.fill();
  c.strokeStyle = COL.brown; c.globalAlpha = .45; c.lineWidth = 3; c.beginPath(); c.arc(cx, y, 44 * k, 0, 7); c.stroke(); c.globalAlpha = 1;
  heart(c, cx, y - 4 * k, 24 * k, COL.brown);
  y += 150 * k;
  centred(c, 'THIỆP MỜI CƯỚI', cx, y, `500 ${30 * k}px ${BODY}`, COL.brown);
  y += 92 * k;
  centred(c, groom, cx, y, `500 ${76 * k}px ${DISPLAY}`, COL.deep);
  y += 70 * k;
  centred(c, '&', cx, y, `italic 400 ${52 * k}px ${DISPLAY}`, COL.brown);
  y += 82 * k;
  centred(c, bride, cx, y, `500 ${76 * k}px ${DISPLAY}`, COL.deep);
  if (guest) {
    y += 86 * k;
    centred(c, 'Trân trọng kính mời', cx, y, `italic 400 ${32 * k}px ${BODY}`, COL.ink);
    c.font = `500 ${44 * k}px ${DISPLAY}`;
    const g = wrap(c, guest, w - 140)[0];
    centred(c, g, cx, y + 54 * k, `500 ${44 * k}px ${DISPLAY}`, COL.deep);
  }
}
function drawLeft(c, w, h, portrait) {
  c.fillStyle = COL.page; c.fillRect(0, 0, w, h);
  petals(c, w, h, 11, 26); frame(c, w, h);
  const k = Math.min(w / 768, h / 1024) * (portrait ? 1.15 : 1), cx = w / 2;
  // the cake stands on the far half (landscape) or the near half (portrait); the words go on the other half
  let y = portrait ? h * .15 : h * .66;
  centred(c, 'Trăm năm hạnh phúc', cx, y, `italic 500 ${58 * k}px ${DISPLAY}`, COL.brown);
  y += 64 * k;
  centred(c, `${groom}  &  ${bride}`, cx, y, `400 ${38 * k}px ${BODY}`, COL.ink);
  ornament(c, cx, y + 52 * k, 260 * k);
  c.fillStyle = '#00000010'; if (portrait) c.fillRect(0, h - 14, w, 14); else c.fillRect(w - 14, 0, 14, h);
}
function drawRight(c, w, h, portrait) {
  c.fillStyle = COL.page; c.fillRect(0, 0, w, h);
  frame(c, w, h);
  c.fillStyle = '#00000012'; if (portrait) c.fillRect(0, 0, w, 12); else c.fillRect(0, 0, 12, h);
  const e = eventLines(), cx = w / 2, k = Math.min(w / 768, h / 1024) * (portrait ? 1.22 : 1.02), maxW = w - 150;
  let y = portrait ? 92 * k : 128 * k;
  centred(c, 'TRÂN TRỌNG KÍNH MỜI', cx, y, `500 ${26 * k}px ${BODY}`, COL.brown);
  y += 64 * k;
  c.font = `italic 500 ${48 * k}px ${DISPLAY}`;
  centred(c, wrap(c, guest || 'Quý khách', maxW)[0], cx, y, c.font, COL.deep);
  y += 50 * k;
  centred(c, 'tới dự bữa tiệc chung vui cùng gia đình chúng tôi', cx, y, `italic 400 ${26 * k}px ${BODY}`, COL.ink);
  y += 70 * k;
  centred(c, e.title.toUpperCase(), cx, y, `600 ${30 * k}px ${DISPLAY}`, COL.brown);
  y += 66 * k;
  centred(c, `${groom}  &  ${bride}`, cx, y, `500 ${52 * k}px ${DISPLAY}`, COL.deep);
  ornament(c, cx, y + 42 * k, 300 * k);
  y += 108 * k;
  centred(c, `Vào lúc ${e.when}`, cx, y, `500 ${32 * k}px ${BODY}`, COL.ink);
  y += 44 * k;
  centred(c, e.day, cx, y, `600 ${36 * k}px ${DISPLAY}`, COL.deep);
  if (e.lunar) { y += 38 * k; centred(c, e.lunar, cx, y, `italic 400 ${24 * k}px ${BODY}`, COL.brown); }
  if (e.venue || e.address) {
    y += 60 * k;
    centred(c, 'TẠI', cx, y, `500 ${22 * k}px ${BODY}`, COL.brown);
    if (e.venue) { y += 40 * k; centred(c, e.venue, cx, y, `600 ${32 * k}px ${DISPLAY}`, COL.deep); }
    c.font = `400 ${26 * k}px ${BODY}`;
    for (const line of wrap(c, e.address, maxW).slice(0, 2)) { y += 34 * k; centred(c, line, cx, y, c.font, COL.ink); }
  }
}

// ---------- scene ----------
function build() {
  const canvas = document.createElement('canvas');
  canvas.className = 'cover__stage';
  canvas.setAttribute('aria-hidden', 'true');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xf6d6de, 1.9));
  const sun = new THREE.DirectionalLight(0xffffff, 1.9);
  sun.position.set(-2.4, 6, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -3.2, right: 3.2, top: 3.2, bottom: -3.2, near: 1, far: 16 });
  sun.shadow.bias = -0.0008;
  scene.add(sun);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.ShadowMaterial({ opacity: 0.14 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const aniso = renderer.capabilities.getMaxAnisotropy();
  const mkTex = () => {
    const cv = document.createElement('canvas'); cv.width = PX; cv.height = PY;
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
    return t;
  };
  const tFront = mkTex(), tLeft = mkTex(), tRight = mkTex();

  const W = 1.5, D = 2, TH = 0.02;
  const world = new THREE.Group(); scene.add(world);   // turned a quarter on portrait screens
  const card = new THREE.Group(); world.add(card);      // slides so the closed card, then the open spread, is centred
  const edge = new THREE.MeshStandardMaterial({ color: 0xf6eaee, roughness: 0.9 });
  const printed = (tex, rx) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
    m.rotation.x = rx; m.receiveShadow = true; return m;
  };
  const base = new THREE.Mesh(new THREE.BoxGeometry(W, TH, D), edge);
  base.position.set(W / 2, TH / 2, 0); base.castShadow = base.receiveShadow = true; card.add(base);
  const right = printed(tRight, -Math.PI / 2); right.position.set(W / 2, TH + 0.0012, 0); card.add(right);
  const hinge = new THREE.Group(); hinge.position.set(0, TH, 0); card.add(hinge);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(W, TH, D), new THREE.MeshStandardMaterial({ color: 0xe9b9c6, roughness: 0.8 }));
  lid.position.set(W / 2, TH / 2, 0); lid.castShadow = true; hinge.add(lid);
  const front = printed(tFront, -Math.PI / 2); front.position.set(W / 2, TH + 0.0012, 0); hinge.add(front);
  const inside = printed(tLeft, 0);
  inside.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI)
    .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));
  inside.position.set(W / 2, -0.0012, 0); hinge.add(inside);

  // pop-up: three-tier wedding cake, gold rings on top, hearts floating around
  const pop = new THREE.Group(); card.add(pop);
  const std = (color, extra) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.6 }, extra));
  const white = std(0xfffbf8), blush = std(0xf2c6d2), rose = std(0xd8a8b5), pearl = std(0xffffff, { roughness: 0.25 });
  const gold = std(0xf2cd73, { metalness: 0.55, roughness: 0.3, emissive: 0x6b4c12 });
  const put = (geo, mat, x, y, z, shadow = true) => {
    const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true; pop.add(o); return o;
  };
  put(new THREE.CylinderGeometry(0.52, 0.52, 0.03, 56), pearl, 0, 0.015, 0);
  const tiers = [[0.42, 0.26], [0.31, 0.22], [0.2, 0.19]];
  let y = 0.03;
  tiers.forEach(([r, h], i) => {
    put(new THREE.CylinderGeometry(r, r, h, 56), white, 0, y + h / 2, 0);
    put(new THREE.TorusGeometry(r, 0.022, 10, 56), i % 2 ? rose : blush, 0, y + 0.03, 0).rotation.x = Math.PI / 2;
    const n = Math.round(r * 34);
    for (let j = 0; j < n; j++) {
      const a = j / n * Math.PI * 2;
      put(new THREE.SphereGeometry(0.018, 10, 8), pearl, Math.cos(a) * (r + 0.005), y + h - 0.02, Math.sin(a) * (r + 0.005), false);
    }
    // a small cluster of roses on the front of each tier
    for (let j = -1; j <= 1; j++) {
      const a = Math.PI / 2 + j * 0.28;
      put(new THREE.SphereGeometry(0.045 - Math.abs(j) * 0.01, 14, 10), j ? blush : rose, Math.cos(a) * r, y + h * 0.55, Math.sin(a) * r);
    }
    y += h;
  });
  const ringA = put(new THREE.TorusGeometry(0.1, 0.018, 16, 48), gold, -0.055, y + 0.115, 0);
  const ringB = put(new THREE.TorusGeometry(0.1, 0.018, 16, 48), gold, 0.055, y + 0.115, 0);
  ringA.rotation.y = 0.5; ringB.rotation.y = -0.5;
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.09);
  shape.bezierCurveTo(-0.13, 0.0, -0.09, 0.11, 0, 0.05);
  shape.bezierCurveTo(0.09, 0.11, 0.13, 0.0, 0, -0.09);
  const heartGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 3, curveSegments: 16 });
  heartGeo.center();
  const hearts = [];
  let popSize = 1;
  [[-0.62, 0.95, 0.05, 1.5, rose], [0.6, 1.08, -0.15, 1.25, blush], [0.42, 0.78, 0.32, 1.0, rose], [-0.36, 1.22, -0.25, 0.9, blush], [0.05, 1.3, 0.1, 0.8, rose]]
    .forEach(([x, h, z, s, m], i) => {
      const o = new THREE.Mesh(heartGeo, m); o.scale.setScalar(s); o.position.set(x, h, z); pop.add(o);
      hearts.push([o, h, i * 1.3, x, z]);
    });

  // ---------- layout ----------
  let portrait = null, openT = 0, target = 0, yaw = 0, aimYaw = 0, last = performance.now(), raf = 0, running = true;
  function paintAll() {
    paint(tFront.image, portrait, drawFront);
    paint(tLeft.image, portrait, (c, w, h) => drawLeft(c, w, h, portrait));
    paint(tRight.image, portrait, (c, w, h) => drawRight(c, w, h, portrait));
    tFront.needsUpdate = tLeft.needsUpdate = tRight.needsUpdate = true;
  }
  function resize() {
    const w = cover.clientWidth, h = cover.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    const p = w / h < 0.9;
    if (p !== portrait) {
      portrait = p;
      world.rotation.y = portrait ? Math.PI / 2 : 0;
      // cake on the far half of the left page (landscape) or near the reader (portrait)
      if (portrait) pop.position.set(-W * 0.72, TH, 0); else pop.position.set(-W / 2, TH, -0.42);
      popSize = portrait ? 0.78 : 1;
      // on a portrait screen the far side of the cake is the invitation text: keep the hearts on the near side
      hearts.forEach(([o, , , x, z], i) => {
        o.position.x = portrait ? 0.05 : x;
        o.position.z = portrait ? (i % 2 ? 1 : -1) * (0.5 + 0.09 * i) : z;
      });
      paintAll();
    }
  }
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const back = (x) => { x = Math.min(1, Math.max(0, x)); const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  const dir = new THREE.Vector3();
  function placeCamera(e) {
    // what has to fit on screen: one page when closed, the whole spread when open (in screen axes)
    const spanAcross = portrait ? D : W * (1 + e), spanDeep = portrait ? W * (1 + e) : D;
    const vf = cam.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * cam.aspect);
    const reserve = 0.36; // room for the button under the card
    const needA = (spanAcross / 2 + 0.22) / Math.tan(hf / 2);
    const needD = (spanDeep * 0.42 + 0.55 * e + 0.15 + reserve) / Math.tan(vf / 2);
    const dist = Math.max(needA, needD);
    dir.set(0, portrait ? 0.8 : 0.82, portrait ? 0.6 : 0.58).normalize();
    cam.position.copy(dir).multiplyScalar(dist);
    cam.lookAt(0, 0.22 * e - reserve * 0.55, 0.05);
    cam.updateProjectionMatrix();
  }
  function frameLoop(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (openT !== target) openT += Math.sign(target - openT) * Math.min(Math.abs(target - openT), dt / 1.8);
    const e = ease(openT);
    hinge.rotation.z = e * Math.PI * 0.985;
    card.position.x = -W / 2 * (1 - e);
    const p = back((openT - 0.5) / 0.5);
    pop.visible = openT > 0.5;
    pop.scale.setScalar(Math.max(0.001, p * popSize));
    yaw += (aimYaw - yaw) * 0.1;
    world.rotation.y = (portrait ? Math.PI / 2 : 0) + yaw;
    const face = portrait ? -Math.PI / 2 : 0;   // hearts and rings keep facing the guest when the card is turned
    if (!reduce) {
      const s = now / 1000;
      hearts.forEach(([o, h, ph]) => { o.position.y = h + 0.04 * Math.sin(s * 1.3 + ph); o.rotation.y = face + 0.5 * Math.sin(s * 0.8 + ph); });
      ringA.rotation.y = face + 0.5 + 0.15 * Math.sin(s * 0.9); ringB.rotation.y = face - 0.5 - 0.15 * Math.sin(s * 0.9);
    } else {
      hearts.forEach(([o]) => { o.rotation.y = face; });
      ringA.rotation.y = face + 0.5; ringB.rotation.y = face - 0.5;
    }
    placeCamera(e);
    renderer.render(scene, cam);
    raf = requestAnimationFrame(frameLoop);
  }

  // drag sideways to turn the card a little
  let drag = null;
  canvas.addEventListener('pointerdown', (ev2) => { drag = { x: ev2.clientX, yaw: aimYaw }; canvas.setPointerCapture(ev2.pointerId); });
  canvas.addEventListener('pointermove', (ev2) => { if (drag) aimYaw = Math.max(-0.6, Math.min(0.6, drag.yaw + (ev2.clientX - drag.x) / 280)); });
  const endDrag = (ev2) => {
    if (drag && Math.abs(ev2.clientX - drag.x) < 6 && target === 0) document.getElementById('openBtn').click(); // a tap on the card opens it too
    drag = null;
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', () => { drag = null; });

  cover.insertBefore(canvas, envelope);
  cover.classList.add('cover--3d');
  new ResizeObserver(resize).observe(cover);
  resize();
  paintAll();
  // repaint once the web fonts have arrived, so the card is printed in Lora / EB Garamond
  Promise.all([`500 40px ${DISPLAY}`, `italic 500 40px ${DISPLAY}`, `400 30px ${BODY}`, `italic 400 30px ${BODY}`]
    .map((f) => document.fonts.load(f, 'Thiệp mời cưới Đức Dũng'))).then(paintAll, paintAll);
  raf = requestAnimationFrame(frameLoop);

  return {
    open() { target = 1; if (reduce) openT = 1; },
    stop() { running = false; cancelAnimationFrame(raf); renderer.dispose(); },
  };
}

if (cover && envelope && CFG) {
  try {
    window.weddingCard3D = build();
  } catch (err) {
    // no WebGL: keep the envelope cover
    cover.classList.remove('cover--3d');
  }
}
