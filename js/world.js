'use strict';
// ===== WORLD: terreno, fondos con parallax, árboles, restos y la BASE =====
// mapa costero: base sobre un acantilado, playa y mar por donde llegan los enemigos
BC.SEA_Y = 505;       // nivel del mar
BC.CLIFF_X = 600;     // borde del acantilado
BC.WATER_X = 900;     // donde empieza el agua

BC.World = {
  step: 4, ground: null, trees: [], rocks: [], wrecks: [], map: 'land',

  setMap(m) { if (m !== this.map || !this.ground) { this.map = m; this.init(); } },
  isWater(x) { return this.map === 'coast' && x > BC.WATER_X - 10; },
  init() {
    const n = Math.ceil(BC.WORLD_W / this.step) + 2;
    this.ground = new Float32Array(n);
    for (let i = 0; i < n; i++) this.ground[i] = this.rawGround(i * this.step);
    if (!this.shapes) this.makeShapes();
    const r = BC.seeded(7);
    this.trees = []; this.rocks = []; this.bushes = [];
    if (this.map === 'coast') { // pocos árboles sobre el acantilado y rocas en la playa
      for (let x = 360; x < BC.CLIFF_X - 50; x += 30 + r() * 50) {
        if (r() < 0.55) this.trees.push({ x, h: 30 + r() * 45, kind: r() < 0.8 ? 'pine' : 'dead', v: Math.floor(r() * 3), flip: r() < 0.5 ? -1 : 1 });
        if (r() < 0.4) this.bushes.push({ x: x + 8, h: 5 + r() * 7, v: Math.floor(r() * this.shapes.bush.length) });
      }
      for (let x = 660; x < BC.WATER_X - 20; x += 25 + r() * 45) if (r() < 0.5) this.rocks.push({ x, w: 10 + r() * 26, h: 6 + r() * 12 });
      return;
    }
    for (let x = 400; x < BC.ENEMY_X - 60; x += 18 + r() * 60) {
      if (r() < 0.62) {
        const k = r(), kind = k < 0.72 ? 'pine' : k < 0.86 ? 'round' : 'dead';
        this.trees.push({ x, h: 34 + r() * 70, kind, v: Math.floor(r() * this.shapes[kind].length), flip: r() < 0.5 ? -1 : 1 });
      }
      if (r() < 0.3) this.bushes.push({ x: x + 8, h: 6 + r() * 9, v: Math.floor(r() * this.shapes.bush.length) });
      if (r() < 0.12) this.rocks.push({ x: x + 10, w: 10 + r() * 22, h: 6 + r() * 10 });
    }
  },
  // siluetas detalladas (Path2D de 100 unidades de alto, base en y = 0)
  makeShapes() {
    const rng = BC.seeded(31);
    const pine = () => {
      const p = new Path2D(), tiers = 11 + Math.floor(rng() * 6), H = 100, side = sg => {
        const pts = [];
        for (let k = 1; k <= tiers; k++) {
          const t = k / tiers, y = -H + t * H * 0.84, w = (3 + t * 27) * (0.82 + rng() * 0.36);
          if (rng() < 0.12 && k > 2 && k < tiers - 1) { pts.push([sg * w * 0.5, y + 2]); continue; } // hueco entre ramas
          pts.push([sg * w * 0.45, y - 2], [sg * w * 0.8, y + 1 + rng() * 2], [sg * (w + rng() * 3), y + 3 + rng() * 4], [sg * w * 0.6, y + 4], [sg * w * 0.3, y + 4.5]);
        }
        return pts;
      };
      const R = side(1), L = side(-1).reverse();
      p.moveTo(0, -H - 3);
      for (const [x, y] of R) p.lineTo(x, y);
      p.lineTo(2.2, -H * 0.15); p.lineTo(2.8, 0); p.lineTo(-2.8, 0); p.lineTo(-2.2, -H * 0.15);
      for (const [x, y] of L) p.lineTo(x, y);
      p.closePath();
      return p;
    };
    const dead = () => {
      const p = new Path2D();
      const br = (x, y, a, len, w, d) => {
        const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len, nx = -Math.sin(a), ny = Math.cos(a);
        p.moveTo(x + nx * w, y + ny * w); p.lineTo(x2 + nx * w * 0.35, y2 + ny * w * 0.35); p.lineTo(x2 - nx * w * 0.35, y2 - ny * w * 0.35); p.lineTo(x - nx * w, y - ny * w); p.closePath();
        if (d <= 0 || len < 6) return;
        const n = 2 + (rng() < 0.4 ? 1 : 0);
        for (let i = 0; i < n; i++) br(x2, y2, a + (rng() - 0.5) * 1.5, len * (0.55 + rng() * 0.2), w * 0.6, d - 1);
      };
      br(0, 0, -Math.PI / 2 + (rng() - 0.5) * 0.2, 42, 3.4, 4);
      return p;
    };
    const round = () => {
      const p = new Path2D();
      p.moveTo(-2.5, 0); p.lineTo(-2, -40); p.lineTo(2, -40); p.lineTo(2.5, 0); p.closePath();
      for (let i = 0; i < 16; i++) {
        const a = rng() * 6.283, d = rng() * 22, cx = Math.cos(a) * d * 1.1, cy = -66 + Math.sin(a) * d * 0.85, r = 9 + rng() * 11;
        p.moveTo(cx + r, cy); p.arc(cx, cy, r, 0, 6.283);
      }
      return p;
    };
    const bush = () => {
      const p = new Path2D();
      for (let i = 0; i < 7; i++) { const cx = (rng() - 0.5) * 60, r = 14 + rng() * 18; p.moveTo(cx + r, 0); p.arc(cx, 0, r, Math.PI, 0); }
      return p;
    };
    this.shapes = {
      pine: Array.from({ length: 7 }, pine), dead: Array.from({ length: 3 }, dead),
      round: Array.from({ length: 4 }, round), bush: Array.from({ length: 4 }, bush)
    };
  },
  drawShape(c, path, x, y, h, flip = 1) {
    const k = h / 100; c.save(); c.translate(x, y); c.scale(k * flip, k); c.fill(path); c.restore();
  },
  reset() { this.wrecks = []; },
  rawGround(x) {
    if (this.map === 'coast') {
      const top = 380 + 3 * Math.sin(x * 0.02) + 2 * Math.sin(x * 0.051);
      if (x < BC.CLIFF_X) return top;
      if (x < BC.CLIFF_X + 70) { // pared del acantilado, irregular
        const t = (x - BC.CLIFF_X) / 70, s = Math.pow(t, 0.55);
        return top + (468 - top) * s + 6 * Math.sin(x * 0.4) * (1 - t);
      }
      if (x < BC.WATER_X) { const t = (x - BC.CLIFF_X - 70) / (BC.WATER_X - BC.CLIFF_X - 70); return 468 + (BC.SEA_Y + 2 - 468) * t; } // playa
      return BC.SEA_Y;
    }
    const flat = 480;
    const y = 468 + 24 * Math.sin(x * 0.0019 + 0.5) + 13 * Math.sin(x * 0.0051 + 1.3) + 6 * Math.sin(x * 0.013 + 0.2);
    const ex = BC.ENEMY_X - 80;
    if (x > ex + 300) return flat;
    if (x > ex) { const t = (x - ex) / 300, s = t * t * (3 - 2 * t); return y + (flat - y) * s; }
    if (x < 430) return flat;
    if (x < 720) { const t = (x - 430) / 290, s = t * t * (3 - 2 * t); return flat + (y - flat) * s; }
    return y;
  },
  groundY(x) {
    const g = this.ground, f = x / this.step;
    if (f <= 0) return g[0];
    const i = Math.floor(f);
    if (i >= g.length - 1) return g[g.length - 1];
    const t = f - i; return g[i] * (1 - t) + g[i + 1] * t;
  },
  slope(x) { return (this.groundY(x + 8) - this.groundY(x - 8)) / 16; },
  addWreck(x, kind, size) {
    this.wrecks.push({ x, kind, size });
    if (this.wrecks.length > 40) this.wrecks.shift();
  },

  // --- fondo (coordenadas de vista) ---
  drawSky(c, vw, vh = BC.VIEW_H) {
    const g = c.createLinearGradient(0, 0, 0, vh);
    g.addColorStop(0, '#f6f6f6'); g.addColorStop(0.55, '#e4e4e4'); g.addColorStop(1, '#cdcdcd');
    c.fillStyle = g; c.fillRect(0, 0, vw, vh);
    const sun = c.createRadialGradient(vw * 0.72, 120, 0, vw * 0.72, 120, 140);
    sun.addColorStop(0, 'rgba(255,255,255,0.9)'); sun.addColorStop(0.3, 'rgba(255,255,255,0.55)'); sun.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = sun; c.fillRect(vw * 0.72 - 140, -20, 280, 280);
  },
  // nubes lentas hechas con los sprites de humo más claros
  drawClouds(c, camX, vw) {
    const S = BC.FX.spr; if (!S) return;
    const p = 0.05, off = camX * p, step = 380;
    for (let k = Math.floor((off - 300) / step); k <= Math.ceil((off + vw + 300) / step); k++) {
      if (BC.hash(k * 7.7) < 0.35) continue;
      const cx = k * step + BC.hash(k) * 200 - off, cy = 50 + BC.hash(k * 2.3) * 150, w = 120 + BC.hash(k * 4.1) * 160;
      c.globalAlpha = 0.35 + BC.hash(k * 5.3) * 0.25;
      for (let i = 0; i < 6; i++) {
        const img = S.smoke[5][(k + i) % 3], sz = w * (0.5 + BC.hash(k * 9 + i) * 0.5);
        c.drawImage(img, cx + (i - 2.5) * w * 0.22 - sz / 2, cy + (BC.hash(k + i * 3.3) - 0.5) * 20 - sz * 0.35, sz, sz * 0.7);
      }
    }
    c.globalAlpha = 1;
  },
  ridge(c, vw, off, col, fn, step = 4) {
    c.fillStyle = col; c.beginPath(); c.moveTo(-8, BC.VIEW_H + 700);
    for (let sx = -8; sx <= vw + 8; sx += step) c.lineTo(sx, fn(off + sx));
    c.lineTo(vw + 8, BC.VIEW_H + 700); c.closePath(); c.fill();
  },
  forest(c, vw, off, fn, every, hMin, hVar, col, density, seed) {
    c.fillStyle = col;
    const sh = this.shapes;
    for (let k = Math.floor((off - 60) / every); k <= Math.ceil((off + vw + 60) / every); k++) {
      const hk = BC.hash(k * 3.1 + seed);
      if (hk > density) continue;
      const wx = k * every + BC.hash(k + seed) * every * 0.9, h = hMin + BC.hash(k * 1.7 + seed) * hVar;
      const kind = BC.hash(k * 2.9 + seed) < 0.85 ? 'pine' : 'round', list = sh[kind];
      this.drawShape(c, list[Math.floor(BC.hash(k * 5.1 + seed) * list.length)], wx - off, fn(wx) + 3, h, BC.hash(k * 6.7) < 0.5 ? 1 : -1);
    }
  },
  haze(c, vw, y0, y1, a) {
    const f = c.createLinearGradient(0, y0, 0, y1);
    f.addColorStop(0, 'rgba(232,232,232,0)'); f.addColorStop(1, `rgba(232,232,232,${a})`);
    c.fillStyle = f; c.fillRect(0, y0, vw, y1 - y0);
  },
  drawBackground(c, camX, vw) {
    this.drawClouds(c, camX, vw);
    if (this.map === 'coast') { // costa lejana y mar abierto hasta el horizonte
      const hz = 440;
      this.ridge(c, vw, camX * 0.06, '#d4d4d4', x => (x < 900 ? 330 : 330 + (x - 900) * 0.6) - 50 * BC.ridged(x * 0.004 + 2, 5));
      this.haze(c, vw, 280, hz, 0.55);
      const g = c.createLinearGradient(0, hz, 0, BC.VIEW_H + 300);
      g.addColorStop(0, '#c9cdd0'); g.addColorStop(0.3, '#9da3a8'); g.addColorStop(1, '#5d6368');
      c.fillStyle = g; c.fillRect(0, hz, vw, BC.VIEW_H + 700);
      c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 1;
      for (let i = 0; i < 18; i++) { const y = hz + 4 + i * i * 0.9, off = (camX * (0.1 + i * 0.02)) % 60; c.beginPath(); for (let x = -off; x < vw; x += 60) { c.moveTo(x, y); c.lineTo(x + 18 + i, y); } c.stroke(); }
      return;
    }
    // cordillera lejana con crestas
    const m1 = x => 315 - 150 * BC.ridged(x * 0.0024 + 3.1, 6);
    const m2 = x => 360 - 120 * BC.ridged(x * 0.0035 + 8.7, 6);
    const h1 = x => 402 - 55 * BC.fbm(x * 0.004 + 1.7, 5);
    const h2 = x => 438 - 32 * BC.fbm(x * 0.0065 + 5.2, 5);
    this.ridge(c, vw, camX * 0.06, '#d6d6d6', m1);
    this.haze(c, vw, 220, 380, 0.5);
    this.ridge(c, vw, camX * 0.14, '#c6c6c6', m2);
    this.haze(c, vw, 280, 420, 0.45);
    this.ridge(c, vw, camX * 0.3, '#b4b4b4', h1);
    this.forest(c, vw, camX * 0.3, h1, 9, 10, 12, '#ababab', 0.75, 11);
    this.haze(c, vw, 360, 460, 0.4);
    this.ridge(c, vw, camX * 0.55, '#959595', h2);
    this.forest(c, vw, camX * 0.55, h2, 12, 18, 22, '#8a8a8a', 0.8, 23);
    this.haze(c, vw, 410, 480, 0.35);
  },

  // --- primer plano (coordenadas de mundo) ---
  drawGround(c, x0, x1) {
    const coast = this.map === 'coast';
    c.fillStyle = '#0c0c0c'; c.beginPath();
    const a = Math.floor(x0 / 4) * 4 - 16, b = coast ? Math.min(BC.WATER_X + 60, x1 + 16) : Math.min(BC.WORLD_W + 400, x1 + 16);
    c.moveTo(a, BC.VIEW_H + 700);
    for (let x = a; x <= b; x += 4) c.lineTo(x, this.groundY(x) + (BC.hash(Math.round(x / 4)) - 0.5) * 1.4);
    c.lineTo(b, BC.VIEW_H + 700); c.closePath(); c.fill();
    if (coast) this.drawCoast(c, x0, x1);
    for (const r of this.rocks) {
      if (r.x < x0 - 40 || r.x > x1 + 40) continue;
      const gy = this.groundY(r.x);
      c.fillStyle = '#3a3a3a'; c.beginPath(); c.ellipse(r.x, gy + 1, r.w / 2, r.h / 2, 0, Math.PI, 0); c.fill();
    }
    for (const w of this.wrecks) {
      if (w.x < x0 - 60 || w.x > x1 + 60) continue;
      const gy = this.groundY(w.x), s = w.size;
      c.fillStyle = '#262626';
      c.beginPath(); c.moveTo(w.x - 18 * s, gy + 2); c.lineTo(w.x - 12 * s, gy - 8 * s); c.lineTo(w.x - 2 * s, gy - 6 * s);
      c.lineTo(w.x + 6 * s, gy - 11 * s); c.lineTo(w.x + 16 * s, gy - 4 * s); c.lineTo(w.x + 20 * s, gy + 2); c.closePath(); c.fill();
    }
    c.fillStyle = '#0c0c0c';
    for (const t of this.trees) {
      if (t.x < x0 - 70 || t.x > x1 + 70) continue;
      const list = this.shapes[t.kind];
      this.drawShape(c, list[t.v], t.x, this.groundY(t.x) + 3, t.h, t.flip);
    }
    for (const b of this.bushes) {
      if (b.x < x0 - 40 || b.x > x1 + 40) continue;
      this.drawShape(c, this.shapes.bush[b.v], b.x, this.groundY(b.x) + 2, b.h * 3.2);
    }
    // hierba en el borde del terreno
    c.strokeStyle = '#0c0c0c'; c.lineWidth = 1; c.beginPath();
    for (let k = Math.floor(Math.max(0, x0 - 10) / 3); k <= Math.min(x1 + 10, coast ? BC.CLIFF_X : 1e9) / 3; k++) {
      if (BC.hash(k * 1.37) < 0.35) continue;
      const x = k * 3 + BC.hash(k) * 2, gy = this.groundY(x) + 1, h = 2 + BC.hash(k * 2.1) * 6, l = (BC.hash(k * 3.3) - 0.5) * 4;
      c.moveTo(x, gy); c.quadraticCurveTo(x + l * 0.3, gy - h * 0.6, x + l, gy - h);
    }
    c.stroke();
  },
  // acantilado con estrías, playa más clara y mar con olas
  drawCoast(c, x0, x1) {
    const t = performance.now() / 1000;
    c.strokeStyle = 'rgba(120,120,120,0.35)'; c.lineWidth = 1.2;
    for (let i = 0; i < 9; i++) {
      const x = BC.CLIFF_X + 8 + i * 7; c.beginPath(); c.moveTo(x, this.groundY(x) + 6); c.lineTo(x - 6 + i, this.groundY(x) + 40 + i * 4); c.stroke();
    }
    // arena
    c.fillStyle = '#2e2b27'; c.beginPath(); c.moveTo(BC.CLIFF_X + 66, this.groundY(BC.CLIFF_X + 66));
    for (let x = BC.CLIFF_X + 66; x <= BC.WATER_X + 30; x += 6) c.lineTo(x, this.groundY(x));
    c.lineTo(BC.WATER_X + 30, this.groundY(BC.WATER_X) + 14); c.lineTo(BC.CLIFF_X + 66, this.groundY(BC.CLIFF_X + 66) + 14); c.closePath(); c.fill();
    if (x1 < BC.WATER_X - 60) return;
    // mar
    const sx = Math.max(BC.WATER_X - 40, x0 - 20), ex = x1 + 20, y = BC.SEA_Y;
    const g = c.createLinearGradient(0, y - 6, 0, y + 120);
    g.addColorStop(0, '#6f767c'); g.addColorStop(0.15, '#50575d'); g.addColorStop(1, '#25292c');
    c.fillStyle = g; c.beginPath(); c.moveTo(sx, BC.VIEW_H + 700);
    for (let x = sx; x <= ex; x += 8) c.lineTo(x, y + 2 * Math.sin(x * 0.03 + t * 1.6) + 1.2 * Math.sin(x * 0.11 - t * 2.3));
    c.lineTo(ex, BC.VIEW_H + 700); c.closePath(); c.fill();
    // espuma en la orilla y crestas de las olas
    c.strokeStyle = 'rgba(240,240,240,0.7)'; c.lineWidth = 1.5; c.beginPath();
    for (let i = 0; i < 3; i++) { const fx = BC.WATER_X - 30 + i * 14 + Math.sin(t * 1.3 + i) * 8; c.moveTo(fx, this.groundY(fx) - 1); c.lineTo(fx + 22, this.groundY(fx + 22) - 1); }
    c.stroke();
    c.strokeStyle = 'rgba(220,225,230,0.35)'; c.lineWidth = 1; c.beginPath();
    for (let x = Math.floor(sx / 40) * 40; x < ex; x += 40) { const yy = y + 6 + (BC.hash(x) * 50) | 0; const o = Math.sin(t + x) * 6; c.moveTo(x + o, yy); c.lineTo(x + o + 14, yy); }
    c.stroke();
  }
};

// ===== BASE ENEMIGA (extremo derecho): de aquí salen todas las unidades =====
BC.EnemyBase = {
  t: 0,
  update(dt) { this.t += dt; },
  draw(c) {
    const gy = 480, x0 = BC.ENEMY_X;
    c.fillStyle = '#2b2b2b'; c.fillRect(x0 + 40, gy - 1, 300, 3);
    c.fillStyle = '#111';
    // búnker
    c.beginPath(); c.moveTo(x0 + 10, gy); c.lineTo(x0 + 22, gy - 26); c.lineTo(x0 + 78, gy - 26); c.lineTo(x0 + 90, gy); c.fill();
    c.fillStyle = '#6a6a6a'; c.fillRect(x0 + 34, gy - 18, 30, 4); c.fillStyle = '#111';
    // hangar alargado con dientes de sierra
    c.beginPath(); c.moveTo(x0 + 120, gy); c.lineTo(x0 + 120, gy - 34);
    for (let i = 0; i < 4; i++) { c.lineTo(x0 + 140 + i * 30, gy - 52); c.lineTo(x0 + 150 + i * 30, gy - 34); }
    c.lineTo(x0 + 250, gy - 34); c.lineTo(x0 + 250, gy); c.fill();
    c.strokeStyle = '#3d3d3d'; c.lineWidth = 1; c.strokeRect(x0 + 140, gy - 26, 80, 26);
    // chimeneas con humo
    c.fillRect(x0 + 262, gy - 70, 8, 70); c.fillRect(x0 + 276, gy - 60, 8, 60);
    if (Math.random() < 0.15) { BC.FX.smoke(x0 + 266, gy - 72, 0.9, 0.85, -6, -20); BC.FX.smoke(x0 + 280, gy - 62, 0.8, 0.85, -6, -20); }
    // alambrada
    c.strokeStyle = '#111'; c.lineWidth = 1.5;
    for (let x = x0 - 60; x < x0; x += 12) { c.beginPath(); c.moveTo(x, gy - 1); c.lineTo(x, gy - 12); c.stroke(); }
    c.lineWidth = 0.8; c.beginPath(); c.moveTo(x0 - 60, gy - 10); c.lineTo(x0, gy - 10); c.moveTo(x0 - 60, gy - 5); c.lineTo(x0, gy - 5); c.stroke();
    // torre de radar giratoria
    c.fillStyle = '#111'; c.fillRect(x0 + 304, gy - 64, 4, 64);
    c.save(); c.translate(x0 + 306, gy - 66); c.scale(Math.cos(this.t * 2), 1); c.fillRect(-12, -4, 24, 4); c.restore();
    // bandera enemiga
    c.fillRect(x0 + 326, gy - 62, 2, 62);
    const w = Math.sin(this.t * 3) * 2;
    c.fillStyle = '#7a1f1b'; c.beginPath(); c.moveTo(x0 + 326, gy - 62); c.lineTo(x0 + 306, gy - 58 + w); c.lineTo(x0 + 326, gy - 52); c.fill();
    c.fillStyle = '#5a5a5a'; c.font = '9px "Lucida Console", monospace'; c.textAlign = 'center';
    c.fillText('ENEMY BASE', x0 + 180, gy + 16);
  }
};

// ===== BASE del jugador (extremo izquierdo) =====
BC.Base = {
  get dy() { return BC.World.groundY(180) - 480; },
  reset() { this.max = 100; this.hp = 100; this.flash = 0; this.alertT = 0; this.fireAcc = 0; this.dead = false; this.light = 0; },
  damage(n, x, y) {
    if (this.dead || BC.Game.state !== 'playing') return;
    this.hp = Math.max(0, this.hp - n);
    this.flash = 0.25;
    BC.FX.explosion(x ?? BC.rand(80, 300), y ?? 470 + this.dy, 0.55, { debris: 3, shake: 3 });
    if (this.alertT <= 0) { BC.Game.alert('BASE UNDER ATTACK!'); this.alertT = 7; }
    if (this.hp <= 0) BC.Game.baseDestroyed();
  },
  update(dt) {
    this.flash = Math.max(0, this.flash - dt);
    this.alertT -= dt; this.light += dt;
    const r = this.hp / this.max;
    this.fireAcc += dt;
    if (this.fireAcc > 0.15) {
      this.fireAcc = 0;
      const dy = this.dy;
      if (r < 0.75) BC.FX.smoke(150, 432 + dy, 1.2, 0.7, 8, -24);
      if (r < 0.5) { BC.FX.smoke(232, 420 + dy, 1.3, 0.8, 8, -26); BC.FX.fire(150 + BC.rand(-10, 10), 438 + dy, 1); }
      if (r < 0.25) { BC.FX.smoke(282, 455 + dy, 1.4, 0.85, 8, -26); BC.FX.fire(232 + BC.rand(-6, 6), 425 + dy, 1); BC.FX.fire(282, 458 + dy, 1.1); }
    }
  },
  draw(c) {
    c.save(); c.translate(0, this.dy); this.drawAt(c); c.restore();
  },
  drawAt(c) {
    const gy = 480;
    const tint = this.flash > 0 ? '#5a5a5a' : '#111';
    // pista
    c.fillStyle = '#2b2b2b'; c.fillRect(40, gy - 1, BC.BASE_X - 20, 3);
    c.fillStyle = '#8a8a8a';
    for (let x = 50; x < BC.BASE_X; x += 26) c.fillRect(x, gy, 12, 1);
    if (this.dead) {
      c.fillStyle = '#1b1b1b';
      c.beginPath(); c.moveTo(80, gy); c.lineTo(100, gy - 18); c.lineTo(130, gy - 10); c.lineTo(160, gy - 24); c.lineTo(200, gy - 8);
      c.lineTo(230, gy - 30); c.lineTo(250, gy - 12); c.lineTo(300, gy); c.closePath(); c.fill();
      return;
    }
    const r = this.hp / this.max;
    c.fillStyle = tint;
    // hangar con techo curvo
    c.beginPath(); c.moveTo(95, gy); c.lineTo(95, gy - 30); c.quadraticCurveTo(150, gy - 72, 205, gy - 30); c.lineTo(205, gy); c.closePath(); c.fill();
    if (r < 0.5) { c.fillStyle = '#cfcfcf'; c.beginPath(); c.moveTo(130, gy - 50); c.lineTo(142, gy - 44); c.lineTo(136, gy - 52); c.fill(); c.fillStyle = tint; }
    c.strokeStyle = '#4a4a4a'; c.lineWidth = 1; c.strokeRect(118, gy - 26, 64, 26);
    // torre de control
    c.fillStyle = tint; c.fillRect(226, gy - 58, 14, 58); c.fillRect(219, gy - 72, 28, 14);
    c.fillStyle = r > 0.25 ? '#d9d9d9' : '#555'; c.fillRect(222, gy - 69, 22, 5);
    // antena con luz roja parpadeante
    c.fillStyle = tint; c.fillRect(232, gy - 92, 2, 20);
    if (Math.sin(this.light * 4) > 0) { c.fillStyle = '#e0443a'; c.fillRect(231, gy - 95, 4, 4); }
    // depósitos
    c.fillStyle = tint;
    c.beginPath(); c.ellipse(276, gy - 12, 18, 12, 0, Math.PI, 0); c.fill(); c.fillRect(258, gy - 12, 36, 12);
    // sacos y bandera
    c.beginPath(); c.ellipse(310, gy - 4, 14, 5, 0, Math.PI, 0); c.fill();
    c.fillRect(56, gy - 60, 2, 60);
    const wave = Math.sin(this.light * 3) * 2;
    c.beginPath(); c.moveTo(58, gy - 60); c.lineTo(78, gy - 56 + wave); c.lineTo(58, gy - 50); c.fill();
    // marcador de base
    c.fillStyle = '#5a5a5a'; c.font = '9px "Lucida Console", monospace'; c.textAlign = 'center';
    c.fillText('HOME BASE', 150, gy + 16);
  }
};
