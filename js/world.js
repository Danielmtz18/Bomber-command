'use strict';
// ===== WORLD: terreno, fondos con parallax, árboles, restos y la BASE =====
// mapa costero: base sobre un acantilado, playa y mar por donde llegan los enemigos
BC.SEA_Y = 505;       // nivel del mar
BC.CLIFF_X = 600;     // borde del acantilado
BC.WATER_X = 900;     // donde empieza el agua

BC.World = {
  step: 4, ground: null, trees: [], rocks: [], wrecks: [], map: 'land',

  setMap(m) { if (m !== this.map || !this.ground) { this.map = m; this.init(); } },
  isWater(x) { return this.map === 'coast' && x > BC.WATER_X - 10 && !(this.pier && x > this.pier[0] - 10 && x < this.pier[1] + 10); },
  pier: null,
  setPier(p) { const k = p ? p.join() : ''; if (k !== (this.pier ? this.pier.join() : '')) { this.pier = p; this.ground = null; } },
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
      const pr = this.pier; // modo puerto: rompeolas de concreto en el mar
      if (pr && x > pr[0] - 14 && x < pr[1] + 14) return BC.SEA_Y - 24 + Math.max(0, Math.max(pr[0] - x, x - pr[1])) * 1.8;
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
    if (coast && this.pier && x1 > this.pier[0] - 30 && x0 < this.pier[1] + 30) this.drawPier(c);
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
  // rompeolas de concreto (modo puerto): bloques, bolardos y espuma en la base
  drawPier(c) {
    const [a, b] = this.pier, top = BC.SEA_Y - 24, t = performance.now() / 1000;
    c.fillStyle = '#121212';
    c.beginPath(); c.moveTo(a - 14, BC.SEA_Y + 60); c.lineTo(a - 14, BC.SEA_Y + 1); c.lineTo(a, top); c.lineTo(b, top); c.lineTo(b + 14, BC.SEA_Y + 1); c.lineTo(b + 14, BC.SEA_Y + 60); c.closePath(); c.fill();
    c.fillStyle = '#3a3a3a'; c.fillRect(a, top, b - a, 2.5);
    c.strokeStyle = 'rgba(255,255,255,0.08)'; c.lineWidth = 1; c.beginPath();
    for (let x = a + 30; x < b; x += 46) { c.moveTo(x, top + 3); c.lineTo(x, BC.SEA_Y + 4); }
    c.moveTo(a, top + 12); c.lineTo(b, top + 12); c.stroke();
    c.fillStyle = '#1e1e1e';
    for (let x = a + 16; x < b; x += 92) { c.fillRect(x - 3, top - 6, 6, 6); c.fillRect(x - 4.5, top - 7.5, 9, 2.5); }
    // espuma de las olas contra el rompeolas
    c.fillStyle = 'rgba(235,235,235,0.55)';
    for (let x = a - 14; x < b + 14; x += 7) { const h = 2 + 2 * Math.sin(t * 2.4 + x * 0.21); c.fillRect(x, BC.SEA_Y + 1 - h * 0.5, 5, h * 0.7); }
  },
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
// ===== PIEZAS PARA DIBUJAR LAS BASES (siluetas detalladas, origen en el suelo) =====
BC.BaseArt = {
  // valla de malla con postes y alambre de púas arriba
  fence(c, x0, x1, gy, h, t) {
    c.strokeStyle = 'rgba(20,20,20,0.35)'; c.lineWidth = 0.6; c.beginPath();
    for (let x = x0; x < x1; x += 4) { c.moveTo(x, gy); c.lineTo(x + 4, gy - h); c.moveTo(x + 4, gy); c.lineTo(x, gy - h); }
    c.stroke();
    c.strokeStyle = '#151515'; c.lineWidth = 1.2; c.beginPath();
    for (let x = x0; x <= x1; x += 16) { c.moveTo(x, gy); c.lineTo(x, gy - h - 3); c.lineTo(x + 3, gy - h - 6); }
    c.moveTo(x0, gy - h); c.lineTo(x1, gy - h); c.stroke();
    c.lineWidth = 0.7; c.beginPath();
    for (let x = x0; x < x1; x += 3) c.arc(x, gy - h - 4, 1.6, 0, 6.283);
    c.stroke();
  },
  sandbags(c, x, gy, w, rows) {
    c.fillStyle = '#1a1a1a';
    for (let r = 0; r < rows; r++) { const off = (r % 2) * 3, n = Math.floor((w - r * 4) / 7); for (let i = 0; i < n; i++) { c.beginPath(); c.ellipse(x - w / 2 + r * 2 + off + i * 7 + 3.5, gy - 2.6 - r * 4.2, 3.8, 2.4, 0, 0, 6.283); c.fill(); } }
    c.strokeStyle = 'rgba(255,255,255,0.08)'; c.lineWidth = 0.6;
    for (let r = 0; r < rows; r++) { c.beginPath(); c.moveTo(x - w / 2 + r * 2, gy - 1.2 - r * 4.2); c.lineTo(x + w / 2 - r * 2, gy - 1.2 - r * 4.2); c.stroke(); }
  },
  wireCoil(c, x0, x1, gy) {
    c.strokeStyle = '#141414'; c.lineWidth = 0.8;
    for (let x = x0; x < x1; x += 5) { c.beginPath(); c.ellipse(x, gy - 4, 4, 4, 0, 0, 6.283); c.stroke(); }
  },
  hedgehog(c, x, gy) {
    c.strokeStyle = '#151515'; c.lineWidth = 1.6; c.beginPath();
    c.moveTo(x - 6, gy); c.lineTo(x + 6, gy - 10); c.moveTo(x + 6, gy); c.lineTo(x - 6, gy - 10); c.moveTo(x, gy); c.lineTo(x, gy - 11); c.stroke();
  },
  drums(c, x, gy, n) { c.fillStyle = '#161616'; for (let i = 0; i < n; i++) { c.fillRect(x + i * 6, gy - 8, 5, 8); c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(x + i * 6, gy - 6, 5, 0.8); c.fillStyle = '#161616'; } },
  crates(c, x, gy) {
    c.fillStyle = '#171717'; c.fillRect(x, gy - 9, 10, 9); c.fillRect(x + 11, gy - 7, 8, 7); c.fillRect(x + 3, gy - 16, 8, 7);
    c.strokeStyle = 'rgba(255,255,255,0.12)'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(x, gy - 9); c.lineTo(x + 10, gy); c.moveTo(x + 10, gy - 9); c.lineTo(x, gy); c.stroke();
  },
  // mástil de celosía con antenas
  mast(c, x, gy, h, t, light) {
    c.strokeStyle = '#141414'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(x - 4, gy); c.lineTo(x - 1, gy - h); c.moveTo(x + 4, gy); c.lineTo(x + 1, gy - h);
    for (let y = 0; y < h - 4; y += 6) { const w0 = 4 - 3 * y / h, w1 = 4 - 3 * (y + 6) / h; c.moveTo(x - w0, gy - y); c.lineTo(x + w1, gy - y - 6); c.moveTo(x + w0, gy - y); c.lineTo(x - w1, gy - y - 6); }
    c.stroke();
    c.lineWidth = 1.2; c.beginPath(); c.moveTo(x - 7, gy - h + 6); c.lineTo(x + 7, gy - h + 6); c.moveTo(x - 5, gy - h + 12); c.lineTo(x + 5, gy - h + 12); c.moveTo(x, gy - h); c.lineTo(x, gy - h - 8); c.stroke();
    if (light && Math.sin(t * 4) > 0) { c.fillStyle = '#e0443a'; c.beginPath(); c.arc(x, gy - h - 9, 1.8, 0, 6.283); c.fill(); }
  },
  // antena parabólica (gira lentamente)
  dish(c, x, gy, s, t, col) {
    c.fillStyle = col; c.fillRect(x - 1.5 * s, gy - 10 * s, 3 * s, 10 * s); c.fillRect(x - 6 * s, gy - 2 * s, 12 * s, 2 * s);
    c.save(); c.translate(x, gy - 12 * s); c.rotate(-0.5 + Math.sin(t * 0.4) * 0.35);
    c.beginPath(); c.ellipse(0, 0, 10 * s, 4 * s, 0, Math.PI, 0); c.lineTo(10 * s, 0); c.fill();
    c.fillRect(-0.6 * s, -9 * s, 1.2 * s, 9 * s); c.beginPath(); c.arc(0, -9 * s, 1.4 * s, 0, 6.283); c.fill();
    c.restore();
  },
  // radar giratorio (barra que se ve girar)
  radar(c, x, y, w, t, col) { c.fillStyle = col; c.save(); c.translate(x, y); c.scale(Math.cos(t * 2), 1); c.fillRect(-w / 2, -3, w, 3); for (let i = -w / 2; i <= w / 2; i += 4) c.fillRect(i, -6, 1, 3); c.restore(); c.fillRect(x - 1, y, 2, 5); },
  // bandera con mástil, vientos y ondeo
  flag(c, x, gy, h, t, col, poleCol) {
    c.strokeStyle = 'rgba(20,20,20,0.6)'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(x, gy - h + 4); c.lineTo(x - 14, gy); c.moveTo(x, gy - h + 4); c.lineTo(x + 14, gy); c.stroke();
    c.fillStyle = poleCol; c.fillRect(x - 1, gy - h, 2, h); c.beginPath(); c.arc(x, gy - h, 1.8, 0, 6.283); c.fill();
    c.fillStyle = col; c.beginPath(); c.moveTo(x + 1, gy - h + 2);
    const W = 26, H = 15;
    for (let i = 0; i <= 6; i++) { const u = i / 6; c.lineTo(x + 1 + u * W, gy - h + 2 + Math.sin(t * 4 - u * 4) * 2.6 * u); }
    for (let i = 6; i >= 0; i--) { const u = i / 6; c.lineTo(x + 1 + u * W - (i === 6 ? 3 : 0), gy - h + 2 + H + Math.sin(t * 4 - u * 4) * 2.6 * u - (i === 6 ? 4 : 0)); }
    c.closePath(); c.fill();
  },
  // poste con reflector
  lamp(c, x, gy, h, on) {
    c.fillStyle = '#151515'; c.fillRect(x - 0.8, gy - h, 1.6, h); c.fillRect(x - 4, gy - h, 8, 2.4);
    if (on) { const g = c.createRadialGradient(x, gy - h + 2, 0, x, gy - h + 2, 12); g.addColorStop(0, 'rgba(255,245,210,0.55)'); g.addColorStop(1, 'rgba(255,245,210,0)'); c.fillStyle = g; c.fillRect(x - 12, gy - h - 10, 24, 24); }
  },
  // torre de vigilancia
  watch(c, x, gy, h, col) {
    c.strokeStyle = col; c.lineWidth = 1.2; c.beginPath();
    c.moveTo(x - 7, gy); c.lineTo(x - 4, gy - h); c.moveTo(x + 7, gy); c.lineTo(x + 4, gy - h);
    for (let y = 6; y < h; y += 9) { c.moveTo(x - 7 + 3 * y / h, gy - y); c.lineTo(x + 7 - 3 * (y + 9) / h, gy - y - 9); }
    c.stroke();
    c.fillStyle = col; c.fillRect(x - 8, gy - h - 9, 16, 2); c.fillRect(x - 8, gy - h - 9, 2, 9); c.fillRect(x + 6, gy - h - 9, 2, 9); c.fillRect(x - 9, gy - h, 18, 2);
    c.beginPath(); c.moveTo(x - 10, gy - h - 9); c.lineTo(x, gy - h - 15); c.lineTo(x + 10, gy - h - 9); c.fill();
    c.fillRect(x - 1, gy - h - 6, 2, 4);
  },
  tent(c, x, gy, w, col) { c.fillStyle = col; c.beginPath(); c.moveTo(x - w / 2, gy); c.lineTo(x, gy - w * 0.45); c.lineTo(x + w / 2, gy); c.fill(); c.fillStyle = 'rgba(255,255,255,0.1)'; c.beginPath(); c.moveTo(x - 2, gy); c.lineTo(x, gy - w * 0.25); c.lineTo(x + 2, gy); c.fill(); },
  // soldado caminando (ida y vuelta)
  soldier(c, x, gy, t, col) {
    const ph = t * 6, leg = Math.sin(ph) * 1.6;
    c.fillStyle = col; c.beginPath(); c.arc(x, gy - 10.5, 1.5, 0, 6.283); c.fill();
    c.fillRect(x - 1.3, gy - 9, 2.6, 5); c.fillRect(x - 2, gy - 12.4, 4, 1);
    c.strokeStyle = col; c.lineWidth = 1.1; c.beginPath(); c.moveTo(x, gy - 4); c.lineTo(x + leg, gy); c.moveTo(x, gy - 4); c.lineTo(x - leg, gy); c.moveTo(x + 1, gy - 8); c.lineTo(x + 3.5, gy - 10); c.stroke();
  },
  // red de camuflaje sobre un techo (puntos y jirones)
  camo(c, x0, x1, topY, gy) {
    c.fillStyle = 'rgba(70,70,70,0.55)';
    for (let x = x0; x < x1; x += 3) for (let y = topY; y < topY + 16; y += 3) if (BC.hash(x * 0.37 + y * 1.3) > 0.45) c.fillRect(x, y + Math.sin(x * 0.3) * 2, 1.6, 1.6);
    c.strokeStyle = 'rgba(70,70,70,0.6)'; c.lineWidth = 0.8;
    for (let x = x0 + 4; x < x1; x += 9) { c.beginPath(); c.moveTo(x, topY + 14); c.lineTo(x + Math.sin(x) * 2, topY + 22 + BC.hash(x) * 10); c.stroke(); }
  }
};

BC.EnemyBase = {
  t: 0,
  update(dt) { this.t += dt; },
  draw(c) {
    const gy = 480, x0 = BC.ENEMY_X, t = this.t, A = BC.BaseArt, K = '#111';
    c.fillStyle = '#2b2b2b'; c.fillRect(x0 + 40, gy - 1, 320, 3);
    // valla y alambre al frente
    A.fence(c, x0 - 70, x0 + 20, gy, 14, t); A.wireCoil(c, x0 - 110, x0 - 70, gy);
    for (const hx of [x0 - 130, x0 - 150, x0 - 172]) A.hedgehog(c, hx, gy);
    // torre de vigilancia con reflector
    A.watch(c, x0 + 6, gy, 46, K);
    const sa = -2.2 + Math.sin(t * 0.7) * 0.5, sg = c.createLinearGradient(x0 + 6, gy - 52, x0 + 6 + Math.cos(sa) * 260, gy - 52 + Math.sin(sa) * 260);
    sg.addColorStop(0, 'rgba(255,250,230,0.22)'); sg.addColorStop(1, 'rgba(255,250,230,0)');
    c.fillStyle = sg; c.beginPath(); c.moveTo(x0 + 6, gy - 52); c.lineTo(x0 + 6 + Math.cos(sa - 0.06) * 260, gy - 52 + Math.sin(sa - 0.06) * 260); c.lineTo(x0 + 6 + Math.cos(sa + 0.06) * 260, gy - 52 + Math.sin(sa + 0.06) * 260); c.fill();
    // búnker de hormigón con troneras
    c.fillStyle = K; c.beginPath(); c.moveTo(x0 + 24, gy); c.lineTo(x0 + 34, gy - 28); c.lineTo(x0 + 96, gy - 28); c.lineTo(x0 + 106, gy); c.fill();
    c.fillStyle = '#5a5a5a'; c.fillRect(x0 + 44, gy - 20, 14, 3); c.fillRect(x0 + 72, gy - 20, 14, 3); c.fillStyle = K;
    c.fillRect(x0 + 50, gy - 36, 10, 8); c.fillRect(x0 + 53, gy - 44, 3, 8);
    A.sandbags(c, x0 + 65, gy, 60, 2);
    // hangar de dientes de sierra con portón abierto
    c.fillStyle = K; c.beginPath(); c.moveTo(x0 + 120, gy); c.lineTo(x0 + 120, gy - 38);
    for (let i = 0; i < 5; i++) { c.lineTo(x0 + 136 + i * 26, gy - 58); c.lineTo(x0 + 146 + i * 26, gy - 38); }
    c.lineTo(x0 + 262, gy - 38); c.lineTo(x0 + 262, gy); c.fill();
    const ig = c.createLinearGradient(0, gy - 30, 0, gy); ig.addColorStop(0, '#4a4a4a'); ig.addColorStop(1, '#2c2c2c');
    c.fillStyle = ig; c.fillRect(x0 + 140, gy - 30, 90, 30);
    c.fillStyle = 'rgba(255,255,255,0.25)'; for (let i = 0; i < 3; i++) c.fillRect(x0 + 152 + i * 26, gy - 27, 12, 2);
    c.fillStyle = '#1a1a1a'; // caza enemigo y camión dentro
    c.save(); c.translate(x0 + 172, gy - 7); c.scale(-1.1, 1.1); c.beginPath(); c.moveTo(15, 0); c.quadraticCurveTo(13, -4, 5, -4); c.lineTo(-12, -2); c.lineTo(-16, -1); c.lineTo(-16, 1.5); c.lineTo(8, 3.5); c.fill(); c.beginPath(); c.moveTo(-10, -1); c.lineTo(-15, -9); c.lineTo(-18, -9); c.lineTo(-17, -1); c.fill(); c.restore();
    c.fillRect(x0 + 200, gy - 12, 18, 9); c.fillRect(x0 + 218, gy - 9, 7, 6); c.beginPath(); c.arc(x0 + 204, gy - 2, 2.4, 0, 6.283); c.arc(x0 + 220, gy - 2, 2.4, 0, 6.283); c.fill();
    c.strokeStyle = '#3d3d3d'; c.lineWidth = 1; c.strokeRect(x0 + 140, gy - 30, 90, 30);
    A.mast(c, x0 + 250, gy - 38, 26, t, true);
    // tanques de combustible
    c.fillStyle = K; for (const [fx, r] of [[x0 + 276, 11], [x0 + 300, 9]]) { c.fillRect(fx - r, gy - r * 2.2, r * 2, r * 2.2); c.beginPath(); c.ellipse(fx, gy - r * 2.2, r, r * 0.35, 0, 0, 6.283); c.fill(); }
    c.strokeStyle = 'rgba(255,255,255,0.12)'; c.beginPath(); c.moveTo(x0 + 265, gy - 12); c.lineTo(x0 + 287, gy - 12); c.stroke();
    // chimeneas con humo
    c.fillStyle = K; c.fillRect(x0 + 318, gy - 74, 7, 74); c.fillRect(x0 + 330, gy - 62, 7, 62); c.fillRect(x0 + 316, gy - 76, 11, 3);
    if (Math.random() < 0.15) { BC.FX.smoke(x0 + 321, gy - 76, 0.9, 0.85, -6, -20); BC.FX.smoke(x0 + 333, gy - 64, 0.8, 0.85, -6, -20); }
    // torre de radar con plataforma
    c.fillRect(x0 + 344, gy - 70, 4, 70); c.fillRect(x0 + 338, gy - 72, 16, 3);
    A.radar(c, x0 + 346, gy - 76, 26, t, K);
    A.dish(c, x0 + 108, gy, 0.9, t, K);
    A.lamp(c, x0 + 116, gy, 34, Math.sin(t * 1.3) > -0.4);
    // bandera enemiga y soldados de guardia
    A.flag(c, x0 + 360, gy, 64, t, '#7a1f1b', K);
    A.soldier(c, x0 - 40 + Math.sin(t * 0.25) * 30, gy, t, K);
    A.soldier(c, x0 + 112 + Math.sin(t * 0.2 + 2) * 6, gy, t * 0.7, K);
    A.drums(c, x0 + 236, gy, 3); A.crates(c, x0 + 266, gy - 0);
    c.fillStyle = '#5a5a5a'; c.font = '9px "Lucida Console", monospace'; c.textAlign = 'center';
    c.fillText('ENEMY BASE', x0 + 190, gy + 16);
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
    const gy = 480, t = this.light, A = BC.BaseArt;
    const K = this.flash > 0 ? '#5a5a5a' : '#111';
    // pista
    c.fillStyle = '#2b2b2b'; c.fillRect(40, gy - 1, BC.BASE_X - 20, 3);
    c.fillStyle = '#8a8a8a';
    for (let x = 50; x < BC.BASE_X; x += 26) c.fillRect(x, gy, 12, 1);
    if (this.dead) {
      c.fillStyle = '#1b1b1b';
      c.beginPath(); c.moveTo(20, gy); c.lineTo(60, gy - 14); c.lineTo(100, gy - 18); c.lineTo(130, gy - 10); c.lineTo(160, gy - 24); c.lineTo(200, gy - 8);
      c.lineTo(230, gy - 34); c.lineTo(250, gy - 12); c.lineTo(300, gy - 16); c.lineTo(340, gy); c.closePath(); c.fill();
      c.fillRect(234, gy - 52, 3, 20); c.save(); c.translate(250, gy - 30); c.rotate(0.6); c.fillRect(0, 0, 3, 28); c.restore();
      return;
    }
    const r = this.hp / this.max;
    // valla del fondo
    A.fence(c, 0, 340, gy, 12, t);
    // bandera con vientos
    A.flag(c, 8, gy, 74, t, K, K);
    // antena parabólica y mástil de radio
    A.dish(c, 30, gy, 1.2, t, K);
    A.mast(c, 46, gy, 58, t, false);
    A.hedgehog(c, 22, gy); A.wireCoil(c, 56, 78, gy);
    // hangar abovedado con red de camuflaje y portón abierto
    c.fillStyle = K;
    c.beginPath(); c.moveTo(82, gy); c.lineTo(82, gy - 30); c.quadraticCurveTo(84, gy - 66, 145, gy - 68); c.quadraticCurveTo(206, gy - 66, 208, gy - 30); c.lineTo(208, gy); c.closePath(); c.fill();
    c.fillRect(100, gy - 76, 8, 12); c.fillRect(96, gy - 79, 16, 4);              // chimenea de ventilación
    c.fillRect(178, gy - 72, 5, 6); c.fillRect(168, gy - 71, 4, 4);
    A.mast(c, 156, gy - 66, 22, t, false);
    A.camo(c, 88, 202, gy - 64, gy);
    if (r < 0.5) { c.fillStyle = '#cfcfcf'; c.beginPath(); c.moveTo(126, gy - 56); c.lineTo(140, gy - 49); c.lineTo(132, gy - 59); c.fill(); }
    const ig = c.createLinearGradient(0, gy - 34, 0, gy); ig.addColorStop(0, '#6a6a6a'); ig.addColorStop(1, '#3a3a3a');
    c.fillStyle = ig; c.fillRect(102, gy - 34, 86, 34);
    c.fillStyle = 'rgba(255,255,255,0.35)'; for (let i = 0; i < 3; i++) c.fillRect(110 + i * 25, gy - 30, 14, 2.4);
    c.strokeStyle = K; c.lineWidth = 1; c.beginPath(); c.moveTo(102, gy - 24); c.lineTo(188, gy - 24); for (let x = 106; x < 188; x += 8) { c.moveTo(x, gy - 24); c.lineTo(x + 4, gy - 28); } c.stroke();
    c.beginPath(); c.moveTo(150, gy - 24); c.lineTo(150, gy - 18); c.stroke(); c.beginPath(); c.arc(150, gy - 16, 2, 0, 3.14); c.stroke();
    c.fillStyle = '#1c1c1c'; // avión, jeep y camión dentro del hangar
    c.save(); c.translate(124, gy - 9); c.scale(0.85, 0.85); BC.Player.shape(c, '#1c1c1c', 0, 1, { id: 'spitfire', scale: 1 }); c.restore();
    c.fillRect(146, gy - 8, 11, 5); c.fillRect(148, gy - 11, 6, 3); c.beginPath(); c.arc(148.5, gy - 2.4, 2, 0, 6.283); c.arc(155, gy - 2.4, 2, 0, 6.283); c.fill();
    c.fillRect(162, gy - 13, 14, 10); c.fillRect(176, gy - 9, 8, 6); c.beginPath(); c.arc(166, gy - 2.4, 2.4, 0, 6.283); c.arc(180, gy - 2.4, 2.4, 0, 6.283); c.fill();
    c.strokeStyle = K; c.lineWidth = 1.5; c.strokeRect(102, gy - 34, 86, 34);
    A.sandbags(c, 92, gy, 22, 3); A.sandbags(c, 198, gy, 22, 3);
    // torre de control alta con cabina, escaleras, radar y antena
    c.fillStyle = K;
    c.fillRect(226, gy - 84, 16, 84);
    c.fillRect(218, gy - 100, 32, 16); c.fillRect(216, gy - 102, 36, 3); c.fillRect(216, gy - 84, 36, 2);
    c.fillStyle = r > 0.25 ? '#d0d0d0' : '#555'; c.fillRect(221, gy - 97, 26, 6);
    c.fillStyle = K; c.fillRect(229, gy - 97, 1.5, 6); c.fillRect(237, gy - 97, 1.5, 6);
    c.strokeStyle = K; c.lineWidth = 1; c.beginPath();
    for (const py of [gy - 60, gy - 36]) { c.moveTo(242, py); c.lineTo(254, py); c.moveTo(254, py); c.lineTo(254, py - 6); c.moveTo(242, py - 6); c.lineTo(254, py - 6); }
    for (let y = gy; y > gy - 84; y -= 4) { c.moveTo(244, y); c.lineTo(250, y); }
    c.moveTo(244, gy); c.lineTo(244, gy - 84); c.moveTo(250, gy); c.lineTo(250, gy - 84); c.stroke();
    A.radar(c, 226, gy - 108, 18, t, K);
    A.dish(c, 246, gy - 102, 0.55, t + 3, K);
    c.fillStyle = K; c.fillRect(236, gy - 124, 2, 22);
    if (Math.sin(t * 4) > 0) { c.fillStyle = '#e0443a'; c.beginPath(); c.arc(237, gy - 126, 2.2, 0, 6.283); c.fill(); }
    A.lamp(c, 216, gy - 70, 0.1, false); c.fillStyle = K; c.fillRect(212, gy - 72, 6, 4);
    // soldados
    A.soldier(c, 214 + Math.sin(t * 0.3) * 8, gy, t, K);
    A.soldier(c, 262 + Math.sin(t * 0.22 + 1) * 6, gy, t * 0.8, K);
    // búnker de cúpula con tuberías
    c.fillStyle = K;
    c.beginPath(); c.moveTo(268, gy); c.lineTo(268, gy - 18); c.quadraticCurveTo(270, gy - 38, 296, gy - 39); c.quadraticCurveTo(322, gy - 38, 324, gy - 18); c.lineTo(324, gy); c.fill();
    c.fillRect(290, gy - 46, 7, 8); c.beginPath(); c.arc(293.5, gy - 47, 4, Math.PI, 0); c.fill();
    c.strokeStyle = '#3c3c3c'; c.lineWidth = 2; c.beginPath(); c.moveTo(276, gy - 4); c.lineTo(276, gy - 22); c.quadraticCurveTo(276, gy - 28, 282, gy - 28); c.moveTo(312, gy - 4); c.lineTo(312, gy - 16); c.lineTo(318, gy - 16); c.stroke();
    c.fillStyle = '#2e2e2e'; c.fillRect(290, gy - 14, 10, 14);
    A.mast(c, 316, gy - 36, 16, t, false); A.dish(c, 278, gy - 36, 0.5, t + 1, K);
    A.sandbags(c, 296, gy, 30, 2);
    A.drums(c, 328, gy, 3); A.crates(c, 250, gy);
    A.lamp(c, 262, gy, 40, true);
    // marcador de base
    c.fillStyle = '#5a5a5a'; c.font = '9px "Lucida Console", monospace'; c.textAlign = 'center';
    c.fillText('HOME BASE', 150, gy + 16);
  }
};
