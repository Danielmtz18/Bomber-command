'use strict';
// ===== EFFECTS: partículas con sprites suaves (humo volumétrico, bolas de fuego, brasas, tierra) =====
BC.FX = {
  parts: [], texts: [], emitters: [], shake: 0, MAX: 1500, spr: null, grays: [40, 75, 110, 150, 190, 230],

  // sprites generados una vez: humo con relieve, fuego en tres temperaturas y destello
  initSprites() {
    const mk = (s, fn) => { const c = document.createElement('canvas'); c.width = c.height = s; fn(c.getContext('2d'), s); return c; };
    const rng = BC.seeded(99);
    const puff = g => mk(128, x => {
      for (let i = 0; i < 11; i++) {
        const a = rng() * 6.28, d = rng() * 28, px = 64 + Math.cos(a) * d, py = 64 + Math.sin(a) * d * 0.8, r = 18 + rng() * 22;
        const sh = BC.clamp(Math.round(g + (64 - py) * 0.7 + (rng() - 0.5) * 18), 0, 255); // arriba más claro, abajo más oscuro
        const gr = x.createRadialGradient(px - r * 0.2, py - r * 0.25, 0, px, py, r);
        gr.addColorStop(0, `rgba(${sh},${sh},${sh},0.9)`);
        gr.addColorStop(0.55, `rgba(${sh - 8},${sh - 8},${sh - 8},0.5)`);
        gr.addColorStop(1, `rgba(${sh - 15},${sh - 15},${sh - 15},0)`);
        x.fillStyle = gr; x.beginPath(); x.arc(px, py, r, 0, 6.283); x.fill();
      }
    });
    const glow = stops => mk(64, x => {
      const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      stops.forEach(([o, c]) => gr.addColorStop(o, c)); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    });
    this.spr = {
      smoke: this.grays.map(g => [puff(g), puff(g), puff(g)]),
      fire: [
        glow([[0, 'rgba(255,255,245,1)'], [0.3, 'rgba(255,232,150,0.95)'], [0.65, 'rgba(255,155,45,0.5)'], [1, 'rgba(255,120,20,0)']]),
        glow([[0, 'rgba(255,215,120,1)'], [0.35, 'rgba(255,140,40,0.85)'], [0.7, 'rgba(210,70,20,0.4)'], [1, 'rgba(150,40,10,0)']]),
        glow([[0, 'rgba(190,75,30,0.9)'], [0.4, 'rgba(120,40,22,0.6)'], [1, 'rgba(60,30,25,0)']])
      ],
      flash: glow([[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,250,225,0.9)'], [0.6, 'rgba(255,220,150,0.35)'], [1, 'rgba(255,220,150,0)']])
    };
  },
  smokeImg(c) {
    let b = 0;
    for (let i = 1; i < this.grays.length; i++) if (Math.abs(this.grays[i] - c) < Math.abs(this.grays[b] - c)) b = i;
    return this.spr.smoke[b][BC.randi(0, 2)];
  },

  reset() { this.parts = []; this.texts = []; this.emitters = []; this.shake = 0; },
  add(p) { if (this.parts.length < this.MAX) { p.t = 0; p.delay = p.delay || 0; this.parts.push(p); } return p; },

  smoke(x, y, s = 1, dark = 0.5, vx = 0, vy = -14, delay = 0) {
    const c = Math.round(BC.lerp(215, 45, dark) + BC.rand(-12, 12));
    this.add({ k: 'smoke', x, y, vx: vx + BC.rand(-10, 10), vy: vy + BC.rand(-8, 6), r: BC.rand(5, 10) * s, gr: BC.rand(12, 24) * s,
      life: BC.rand(1.6, 3) * Math.sqrt(s), img: this.smokeImg(c), a: BC.rand(0.5, 0.75), delay });
  },
  fire(x, y, s = 1) {
    this.add({ k: 'fire', x, y, vx: BC.rand(-40, 40) * s, vy: BC.rand(-70, -10) * s, r: BC.rand(4, 9) * s, life: BC.rand(0.3, 0.65) });
  },
  ball(x, y, r, life, delay = 0) { this.add({ k: 'ball', x, y, vx: BC.rand(-15, 15), vy: BC.rand(-35, -10), r, life, delay, sm: 0 }); },
  spark(x, y, ang, spd, col) {
    this.add({ k: 'spark', x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, life: BC.rand(0.15, 0.4), col: col || null });
  },
  ember(x, y, s = 1) {
    const a = BC.rand(-Math.PI, 0), sp = BC.rand(90, 330) * Math.sqrt(s);
    this.add({ k: 'ember', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: BC.rand(0.6, 1.4), sz: BC.rand(1, 2.2) });
  },
  debris(x, y, s = 1, vx0 = 0, vy0 = 0) {
    const pts = []; const n = BC.randi(3, 5);
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + BC.rand(-0.4, 0.4), d = BC.rand(0.5, 1); pts.push(Math.cos(a) * d, Math.sin(a) * d); }
    this.add({ k: 'debris', x, y, vx: vx0 + BC.rand(-240, 240) * s, vy: vy0 + BC.rand(-400, -60) * s, rot: BC.rand(0, 6.3), vr: BC.rand(-12, 12),
      sz: BC.rand(2.5, 6) * s, pts, life: BC.rand(1.8, 3.4), smoking: Math.random() < 0.25, landed: false, acc: 0 });
  },
  dirt(x, y, s = 1) {
    this.add({ k: 'dirt', x, y, vx: BC.rand(-160, 160) * s, vy: BC.rand(-360, -120) * s, sz: BC.rand(1.5, 3.5) * s, life: BC.rand(0.9, 1.6), acc: 0 });
  },
  dust(x, y, s = 1) {
    for (let i = 0; i < 3; i++) this.add({ k: 'smoke', x: x + BC.rand(-6, 6), y, vx: BC.rand(-30, 30), vy: BC.rand(-30, -8), r: 4 * s, gr: 16 * s,
      life: BC.rand(0.6, 1.1), img: this.smokeImg(165), a: 0.55 });
  },
  impact(x, y) {
    if (BC.World.isWater(x)) { for (let i = 0; i < 4; i++) this.add({ k: 'spray', x, y: y - 1, vx: BC.rand(-40, 40), vy: BC.rand(-160, -60), sz: BC.rand(1, 1.8), life: 0.6 }); return; }
    this.add({ k: 'smoke', x, y: y - 1, vx: BC.rand(-15, 15), vy: BC.rand(-28, -10), r: 2.5, gr: 10, life: BC.rand(0.5, 0.8), img: this.smokeImg(150), a: 0.65 });
    for (let i = 0; i < 3; i++) this.add({ k: 'dirt', x, y: y - 1, vx: BC.rand(-70, 70), vy: BC.rand(-180, -60), sz: BC.rand(0.8, 1.7), life: 0.7, acc: 0, nt: true });
    this.spark(x, y - 1, BC.rand(-2.7, -0.45), BC.rand(80, 170), '#fff3c4');
  },
  // columna de agua al caer algo al mar
  splash(x, y, s = 1) {
    for (let i = 0; i < Math.round(14 * s); i++) this.add({ k: 'spray', x: x + BC.rand(-8, 8) * s, y, vx: BC.rand(-70, 70) * s, vy: BC.rand(-380, -120) * Math.sqrt(s), sz: BC.rand(1.2, 3) * s, life: BC.rand(0.8, 1.4) });
    for (let i = 0; i < Math.round(5 * s); i++) this.add({ k: 'smoke', x: x + BC.rand(-10, 10) * s, y: y - BC.rand(0, 20) * s, vx: BC.rand(-20, 20), vy: BC.rand(-40, -10), r: 6 * s, gr: 22 * s, life: BC.rand(0.8, 1.5), img: this.smokeImg(230), a: 0.7 });
    this.ring(x, y, 40 * s, 'rgba(255,255,255,');
  },
  flash(x, y, r) { this.add({ k: 'flash', x, y, r, life: 0.14 }); },
  ring(x, y, r, col) { this.add({ k: 'ring', x, y, r, life: 0.4, col: col || 'rgba(255,255,255,' }); },

  explosion(x, y, size = 1, opts = {}) {
    const s = size, gy = BC.World.groundY(x), ground = opts.ground ?? (y > gy - 30);
    this.flash(x, y, 70 * s);
    this.ring(x, y, 95 * s);
    if (s > 0.9) this.ring(x, y, 60 * s, 'rgba(255,240,200,');
    // núcleo: una o varias bolas de fuego que crecen y se oscurecen
    const nb = 1 + Math.floor(s * 1.5);
    for (let i = 0; i < nb; i++) this.ball(x + BC.rand(-14, 14) * s, y + BC.rand(-10, 6) * s, BC.rand(16, 26) * s, BC.rand(0.45, 0.7), i * 0.05);
    const n = Math.round(10 * s);
    for (let i = 0; i < n; i++) this.fire(x + BC.rand(-12, 12) * s, y + BC.rand(-10, 8) * s, s * 0.9);
    for (let i = 0; i < Math.round(14 * s); i++) this.ember(x, y, s);
    for (let i = 0; i < Math.round(8 * s); i++) this.spark(x, y, BC.rand(0, 6.28), BC.rand(160, 460) * Math.sqrt(s));
    // columna de humo que aparece cuando se apaga el fuego
    for (let i = 0; i < Math.round(10 * s); i++)
      this.add({ k: 'smoke', x: x + BC.rand(-16, 16) * s, y: y + BC.rand(-12, 4) * s, vx: BC.rand(-12, 12), vy: BC.rand(-45, -15), r: BC.rand(8, 13) * s, gr: BC.rand(16, 28) * s,
        life: BC.rand(2.2, 3.6) * Math.sqrt(s), img: this.smokeImg(BC.lerp(215, 45, opts.dark ?? BC.rand(0.65, 0.92))), a: BC.rand(0.65, 0.85), delay: BC.rand(0.05, 0.3) });
    if (BC.World.isWater(x) && y > BC.SEA_Y - 40) this.splash(x, BC.SEA_Y, s);
    else if (ground) {
      for (let i = 0; i < Math.round(10 * s); i++) this.dirt(x, Math.min(y, gy), s);
      for (let i = 0; i < Math.round(5 * s); i++)
        this.add({ k: 'smoke', x: x + BC.rand(-10, 10), y: gy - 4, vx: BC.rand(-90, 90) * s, vy: BC.rand(-20, -4), r: 6 * s, gr: 26 * s,
          life: BC.rand(1, 1.8), img: this.smokeImg(175), a: 0.5 });
    }
    const db = opts.debris ?? Math.round(4 * s);
    for (let i = 0; i < db; i++) this.debris(x, y, Math.min(1.5, 0.6 + s * 0.4));
    this.shakeAdd(s * (opts.shake ?? 5));
    if (s < 0.7) BC.Audio.play('small'); else BC.Audio.play('boom', Math.min(1, s / 2.5));
  },
  flak(x, y) {
    this.flash(x, y, 26);
    for (let i = 0; i < 6; i++) this.smoke(x + BC.rand(-9, 9), y + BC.rand(-9, 9), 0.85, 0.97, 0, -3);
    for (let i = 0; i < 10; i++) this.spark(x, y, BC.rand(0, 6.28), BC.rand(90, 280), '#3a3a3a');
    this.fire(x, y, 0.8);
    BC.Audio.play('flak');
  },
  shakeAdd(v) { if (BC.settings.shake) this.shake = Math.min(16, this.shake + v); },
  text(x, y, str, col) { this.texts.push({ x, y, str, col: col || '#111', t: 0, life: 1.3 }); },
  emitter(x, y, dur, size = 1, fire = true) { if (this.emitters.length < 40) this.emitters.push({ x, y, t: 0, dur, size, fire, acc: 0 }); },

  update(dt) {
    const W = BC.World;
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      if (p.delay > 0) { p.delay -= dt; continue; }
      p.t += dt;
      if (p.t >= p.life) { this.parts[i] = this.parts[this.parts.length - 1]; this.parts.pop(); continue; }
      switch (p.k) {
        case 'smoke': p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.985; p.vy *= 0.995; p.r += p.gr * dt / p.life; break;
        case 'fire': p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 40 * dt; break;
        case 'ball':
          p.x += p.vx * dt; p.y += p.vy * dt;
          p.sm += dt; if (p.t / p.life > 0.5 && p.sm > 0.06) { p.sm = 0; this.smoke(p.x, p.y, p.r / 22, 0.8, 0, -20); }
          break;
        case 'spark': p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; break;
        case 'ember': p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.vx *= 0.99; break;
        case 'spray': p.vy += BC.GRAV * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.vy > 0 && p.y > BC.SEA_Y) p.t = p.life; break;
        case 'dirt': {
          p.vy += BC.GRAV * dt; p.x += p.vx * dt; p.y += p.vy * dt;
          p.acc += dt; if (!p.nt && p.acc > 0.08) { p.acc = 0; this.add({ k: 'smoke', x: p.x, y: p.y, vx: 0, vy: -5, r: 2.5, gr: 5, life: 0.45, img: this.smokeImg(120), a: 0.25 }); }
          if (p.y > W.groundY(p.x)) p.t = p.life;
          break;
        }
        case 'debris':
          if (!p.landed) {
            p.vy += BC.GRAV * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
            const gy = W.groundY(p.x);
            if (p.y > gy) { p.y = gy; if (p.vy > 140) { p.vy *= -0.3; p.vx *= 0.5; } else p.landed = true; }
            p.acc += dt;
            if (p.smoking && p.acc > 0.035) { p.acc = 0; this.add({ k: 'smoke', x: p.x, y: p.y, vx: 0, vy: -6, r: 2.5, gr: 7, life: 0.7, img: this.smokeImg(70), a: 0.45 }); }
          }
          break;
      }
    }
    for (let i = this.emitters.length - 1; i >= 0; i--) {
      const e = this.emitters[i];
      e.t += dt; e.acc += dt;
      if (e.t > e.dur) { this.emitters.splice(i, 1); continue; }
      const fade = 1 - e.t / e.dur;
      while (e.acc > 0.12) {
        e.acc -= 0.12;
        this.smoke(e.x + BC.rand(-6, 6) * e.size, e.y, e.size * (0.6 + fade * 0.7), 0.75, 8, -26);
        if (e.fire && fade > 0.3) this.fire(e.x + BC.rand(-8, 8) * e.size, e.y, e.size * 0.6);
      }
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i]; t.t += dt; t.y -= 28 * dt;
      if (t.t > t.life) this.texts.splice(i, 1);
    }
    this.shake *= Math.exp(-7 * dt);
  },

  draw(c, x0, x1) {
    const F = this.spr.fire;
    // capa 1: humo, polvo, tierra y restos
    for (const p of this.parts) {
      if (p.delay > 0 || p.x < x0 - 120 || p.x > x1 + 120) continue;
      const f = p.t / p.life;
      switch (p.k) {
        case 'smoke': {
          const sz = p.r * 2.8;
          c.globalAlpha = (f < 0.1 ? f * 10 : 1) * (1 - f) * p.a;
          c.drawImage(p.img, p.x - sz / 2, p.y - sz / 2, sz, sz);
          break;
        }
        case 'debris': {
          c.globalAlpha = f > 0.8 ? (1 - f) * 5 : 1; c.fillStyle = '#121212';
          const co = Math.cos(p.rot) * p.sz, si = Math.sin(p.rot) * p.sz, q = p.pts;
          c.beginPath(); c.moveTo(p.x + q[0] * co - q[1] * si, p.y + q[0] * si + q[1] * co);
          for (let j = 2; j < q.length; j += 2) c.lineTo(p.x + q[j] * co - q[j + 1] * si, p.y + q[j] * si + q[j + 1] * co);
          c.fill();
          break;
        }
        case 'dirt': c.globalAlpha = 1; c.fillStyle = '#1c1a18'; c.fillRect(p.x - p.sz / 2, p.y - p.sz / 2, p.sz, p.sz); break;
        case 'spray': c.globalAlpha = 0.85 * (1 - f * 0.5); c.fillStyle = '#eef2f5'; c.fillRect(p.x - p.sz / 2, p.y - p.sz / 2, p.sz, p.sz * 1.6); break;
      }
    }
    // capa 2: fuego, destellos, brasas y ondas
    for (const p of this.parts) {
      if (p.delay > 0 || p.x < x0 - 120 || p.x > x1 + 120) continue;
      const f = p.t / p.life;
      switch (p.k) {
        case 'ball': {
          const r = p.r * (0.55 + 0.9 * Math.sqrt(f)), img = f < 0.3 ? F[0] : f < 0.65 ? F[1] : F[2];
          c.globalAlpha = 1 - f * f; c.drawImage(img, p.x - r, p.y - r, r * 2, r * 2);
          break;
        }
        case 'fire': {
          const r = p.r * 1.6 * (1 - f * 0.5), img = f < 0.35 ? F[0] : f < 0.7 ? F[1] : F[2];
          c.globalAlpha = 1 - f; c.drawImage(img, p.x - r, p.y - r, r * 2, r * 2);
          break;
        }
        case 'flash': { const r = p.r * (0.7 + f); c.globalAlpha = 1 - f; c.drawImage(this.spr.flash, p.x - r, p.y - r, r * 2, r * 2); break; }
        case 'spark':
          c.globalAlpha = 1 - f; c.strokeStyle = p.col || (f < 0.4 ? '#fffbe0' : '#ffb24a'); c.lineWidth = 1.3;
          c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); c.stroke();
          break;
        case 'ember': {
          c.globalAlpha = 1 - f * f;
          c.strokeStyle = f < 0.5 ? 'rgba(255,190,90,0.6)' : 'rgba(200,80,30,0.5)'; c.lineWidth = p.sz * 0.7;
          c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04); c.stroke();
          c.fillStyle = f < 0.5 ? '#fff2c0' : '#ff9a3a'; c.fillRect(p.x - p.sz / 2, p.y - p.sz / 2, p.sz, p.sz);
          break;
        }
        case 'ring':
          c.globalAlpha = 1; c.strokeStyle = p.col + (0.55 * (1 - f)).toFixed(2) + ')'; c.lineWidth = 2.5 * (1 - f) + 0.5;
          c.beginPath(); c.arc(p.x, p.y, p.r * (0.2 + 0.8 * Math.sqrt(f)), 0, 6.283); c.stroke();
          break;
      }
    }
    c.globalAlpha = 1;
    c.font = 'bold 11px "Lucida Console", ui-monospace, monospace';
    c.textAlign = 'center';
    for (const t of this.texts) {
      c.globalAlpha = Math.min(1, (1 - t.t / t.life) * 2);
      c.fillStyle = t.col; c.fillText(t.str, t.x, t.y);
    }
    c.globalAlpha = 1;
  }
};

// ===== CAÍDA REALISTA DE AVIONES DERRIBADOS =====
// Al ser derribado, el avión conserva su impulso, el morro baja poco a poco siguiendo su trayectoria,
// alabea (gira sobre su eje), suelta humo, fuego y piezas; algunos entran en barrena o en espiral
// y a veces el piloto salta en paracaídas.
BC.Crash = {
  chutes: [], sounds: [],
  reset() { this.chutes = []; for (const f of this.sounds) BC.Audio.fallStop(f, true); this.sounds = []; },
  // al tocar el suelo se corta el sonido de la caída
  landed(e) { if (e.cr && e.cr.snd) { BC.Audio.fallStop(e.cr.snd, true); e.cr.snd = null; } this.sounds = this.sounds.filter(f => !f.done); },
  start(e, kind) {
    const base = kind === 'fighter' ? 210 : kind === 'bomber' ? 95 : 30;
    let v = Math.hypot(e.vx || 0, e.vy || 0);
    const h0 = v > 1 ? Math.atan2(e.vy, e.vx) : (e.vx || -1) < 0 ? Math.PI : 0;
    if (v < base) { v = base; e.vx = Math.cos(h0) * v; e.vy = Math.sin(h0) * v; }
    const r = Math.random(), sg = Math.random() < 0.5 ? -1 : 1;
    let mode = 'dive';
    if (kind === 'fighter') mode = r < 0.5 ? 'dive' : r < 0.85 ? 'spiral' : 'flat';
    else if (kind === 'bomber') mode = r < 0.7 ? 'dive' : 'spiral';
    else mode = 'sag';
    e.cr = { kind, mode, t: 0, sg, smk: 0, wob: Math.random() * 6, rollPh: 0,
      rollRate: mode === 'spiral' ? sg * BC.rand(2.6, 4.2) * (kind === 'bomber' ? 0.35 : 1) : mode === 'flat' ? sg * BC.rand(1, 2) : sg * BC.rand(0.6, 1.3),
      turn: mode === 'spiral' ? sg * (kind === 'bomber' ? BC.rand(0.25, 0.45) : BC.rand(0.7, 1.1)) : 0,
      spin: mode === 'flat' ? sg * BC.rand(2.6, 4) : 0,
      face: Math.cos(h0) < 0 ? -1 : 1,
      chutes: [] };
    e.ang = h0;
    // paracaidistas: a veces el piloto (o la tripulación del bombardero) salta
    if (kind === 'fighter' && Math.random() < 0.4) e.cr.chutes.push(BC.rand(0.5, 1.4));
    if (kind === 'bomber') for (let i = 0; i < 3; i++) if (Math.random() < 0.5) e.cr.chutes.push(BC.rand(0.6, 2.8));
    // zumbido del motor cayendo en picada
    const G = BC.Game;
    if (e.x > G.camX - 200 && e.x < G.camX + G.viewW + 200) { e.cr.snd = BC.Audio.fallStart(kind !== 'fighter'); if (e.cr.snd) this.sounds.push(e.cr.snd); }
  },
  update(e, dt) {
    const cr = e.cr; if (!cr) return;
    cr.t += dt;
    const k = cr.kind, g = k === 'fighter' ? 230 : k === 'bomber' ? 150 : 40;
    e.vy += g * dt;
    e.vx *= Math.exp(-(k === 'airship' ? 0.6 : 0.16) * dt);
    if (cr.mode === 'spiral') { // la trayectoria se curva poco a poco (espiral descendente)
      // siempre se curva hacia abajo (sin dar vueltas completas)
      const hd = Math.atan2(e.vy, e.vx), toDown = BC.angDiff(hd, Math.PI / 2);
      const a = Math.sign(toDown) * Math.min(Math.abs(toDown), Math.abs(cr.turn) * Math.min(1, cr.t * 0.8) * dt), cs = Math.cos(a), sn = Math.sin(a);
      const vx = e.vx * cs - e.vy * sn, vy = e.vx * sn + e.vy * cs; e.vx = vx; e.vy = vy;
    }
    if (cr.mode === 'flat') { e.vx *= Math.exp(-1.1 * dt); e.vy = Math.min(e.vy, 190); }
    if (k === 'airship') e.vy = Math.min(e.vy, 75);
    const v = Math.hypot(e.vx, e.vy); if (v > 520) { e.vx *= 520 / v; e.vy *= 520 / v; }
    e.x += e.vx * dt; e.y += e.vy * dt;
    cr.rollPh += cr.rollRate * dt;
    const h = Math.atan2(e.vy, e.vx);
    if (cr.mode === 'flat') e.ang += cr.spin * dt;                       // barrena plana: gira sobre sí mismo
    else if (k === 'airship') e.ang += BC.clamp(BC.angDiff(e.ang, cr.face > 0 ? 0.6 : Math.PI - 0.6), -0.25 * dt, 0.25 * dt); // el dirigible cae de morro
    else e.ang = h + Math.sin(cr.t * 2.3 + cr.wob) * 0.07;            // el morro sigue la trayectoria, con temblor
    // humo, fuego y piezas que se desprenden
    const rx = e.d ? e.d.rx : e.r || 14;
    cr.smk += dt;
    if (cr.smk > 0.035) {
      cr.smk = 0;
      const tx = e.x - Math.cos(e.ang) * rx * 0.3, ty = e.y - Math.sin(e.ang) * rx * 0.3, big = k === 'fighter' ? 0.7 : 1.1;
      BC.FX.smoke(tx, ty, big, 0.9, -e.vx * 0.05, -6); BC.FX.fire(tx, ty, big * 0.8);
      if (k === 'airship') BC.FX.fire(e.x + BC.rand(-rx, rx) * 0.7, e.y + BC.rand(-8, 8), 1);
    }
    if (Math.random() < dt * (k === 'fighter' ? 2.5 : 4)) BC.FX.debris(e.x, e.y, 0.5, e.vx * 0.3, e.vy * 0.3);
    if (k !== 'fighter' && Math.random() < dt * 0.7) BC.FX.explosion(e.x + BC.rand(-rx, rx) * 0.5, e.y, 0.5, { debris: 2, shake: 0 });
    // paracaidistas
    for (let i = cr.chutes.length - 1; i >= 0; i--) {
      cr.chutes[i] -= dt;
      if (cr.chutes[i] <= 0) { cr.chutes.splice(i, 1); this.chutes.push({ x: e.x, y: e.y + 6, vx: e.vx * 0.35, vy: Math.min(e.vy, 120) * 0.5, t: 0, ph: Math.random() * 6, ally: !e.d }); }
    }
  },
  // aplastamiento vertical de la silueta según el alabeo (1 = derecho, -1 = invertido)
  rollScale(e) {
    const cr = e.cr; if (!cr) return 1;
    const up = Math.cos(e.ang) < 0 ? -1 : 1;
    let r;
    if (cr.mode === 'spiral') r = Math.cos(cr.rollPh) * up;
    else if (cr.kind === 'airship') r = cr.face;
    else r = up * (0.55 + 0.45 * Math.cos(cr.rollPh));
    return Math.abs(r) < 0.12 ? (r < 0 ? -0.12 : 0.12) : r;
  },
  updateChutes(dt) {
    for (const p of this.chutes) {
      p.t += dt;
      const open = p.t > 0.45;
      p.vy += (open ? (48 - p.vy) * 2.2 : 300) * dt;
      p.vx += ((open ? 14 : p.vx) - p.vx) * Math.min(1, dt * 1.5);
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.y > BC.World.groundY(p.x) - 2) p.gone = true;
    }
    this.chutes = this.chutes.filter(p => !p.gone);
  },
  draw(c, x0, x1) {
    for (const p of this.chutes) {
      if (p.x < x0 - 40 || p.x > x1 + 40) continue;
      const open = BC.clamp((p.t - 0.45) / 0.35, 0, 1), sw = Math.sin(p.t * 1.6 + p.ph) * 0.18 * open;
      c.save(); c.translate(p.x, p.y); c.rotate(sw);
      // persona
      c.fillStyle = '#1a1a1a'; c.beginPath(); c.arc(0, -2, 1.8, 0, 6.283); c.fill(); c.fillRect(-1.4, 0, 2.8, 5); c.fillRect(-1.6, 5, 1.2, 3); c.fillRect(0.4, 5, 1.2, 3);
      if (open > 0) {
        const W = 11 * open, H = 7 * open, cy = -20;
        c.strokeStyle = 'rgba(30,30,30,0.6)'; c.lineWidth = 0.6; c.beginPath();
        for (const lx of [-W, -W * 0.4, W * 0.4, W]) { c.moveTo(0, -1); c.lineTo(lx, cy); } c.stroke();
        c.fillStyle = p.ally ? '#e8e6dc' : '#bdbbb2';
        c.beginPath(); c.moveTo(-W, cy); c.quadraticCurveTo(-W, cy - H * 1.6, 0, cy - H * 1.6); c.quadraticCurveTo(W, cy - H * 1.6, W, cy);
        c.quadraticCurveTo(W * 0.5, cy - H * 0.35, 0, cy); c.quadraticCurveTo(-W * 0.5, cy - H * 0.35, -W, cy); c.fill();
        c.strokeStyle = '#3a3a3a'; c.lineWidth = 0.8; c.stroke();
        c.strokeStyle = 'rgba(0,0,0,0.2)'; c.beginPath(); c.moveTo(0, cy - H * 1.6); c.lineTo(0, cy); c.stroke();
      }
      c.restore();
    }
  }
};
