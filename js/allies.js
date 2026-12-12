'use strict';
// ===== MODO ESCOLTA: escuadrón de bombarderos aliados + 5 cazas de tu ala =====
// Los bombarderos vuelan en formación hacia la base enemiga y la bombardean.
// Los cazas aliados te siguen en formación y disparan solos a los enemigos que tienen delante.
BC.ESCORTS = [
  Object.assign({}, BC.PLANES[0], { id: 'spitfire-esc', kind: 'escort', desc: 'Lidera un ala de 5 Spitfire y escolta a los bombarderos hasta la base enemiga. Ágil y rápido.' }),
  Object.assign({}, BC.PLANES[1], { id: 'corsair-esc', kind: 'escort', desc: 'Lidera un ala de 5 Corsair: más blindaje y cohetes para limpiar la ruta de los bombarderos.' })
];

BC.Allies = {
  list: [],
  // formación en diamante de los bombarderos (respecto al líder) y huecos de tu ala (respecto a ti)
  // 10 bombarderos en "caja de combate" escalonada; tu ala: 2 cazas (3 aviones contándote)
  FORM_B: [[0, 0], [-80, -36], [-80, 36], [-170, -72], [-170, 0], [-170, 72], [-260, -36], [-260, 36], [-350, -72], [-350, 0]],
  SLOTS: [[-46, -34], [-46, 34]],
  get BOMB_X0() { return BC.ENEMY_X - 90; }, get BOMB_X1() { return BC.ENEMY_X + 230; },
  reset() { this.list = []; this.lead = null; this.done = false; },

  setup() {
    const P = BC.Player, n = BC.Game.wave;
    this.list = []; this.done = false;
    this.lead = { x: 420, y: -240, ty: -240, spd: 64, t: 0 };
    const bhp = 30 + n * 2;
    this.FORM_B.forEach((o, i) => this.list.push({ kind: 'bomber', ox: o[0], oy: o[1], x: this.lead.x + o[0], y: this.lead.y + o[1], vx: 60, vy: 0, ang: 0,
      hp: bhp, max: bhp, alive: true, dying: false, hurtT: 0, cd: BC.rand(0.3, 1), cdR: BC.rand(0.3, 1), bombCd: i * 0.18, prop: BC.rand(0, 6), r: 30, ry: 9, ph: BC.rand(0, 6) }));
    this.SLOTS.forEach((s, i) => this.list.push({ kind: 'wing', slot: i, x: P.x + s[0], y: P.y + s[1], vx: P.plane.speed, vy: 0, ang: 0, roll: 1, face: 1,
      hp: 22, max: 22, alive: true, dying: false, hurtT: 0, cd: BC.rand(0, 1), burst: 0, prop: BC.rand(0, 6), r: 11, ry: 6 }));
  },
  total() { return this.FORM_B.length; },
  bombers() { return this.list.filter(u => u.kind === 'bomber' && u.alive && !u.dying); },
  wings() { return this.list.filter(u => u.kind === 'wing' && u.alive && !u.dying); },
  bomberHp() { let h = 0, m = 0; for (const u of this.list) if (u.kind === 'bomber') { m += u.max; if (!u.dying) h += Math.max(0, u.hp); } return m ? h / m : 0; },
  progress() { return this.lead ? BC.clamp((this.lead.x - 420) / (this.BOMB_X0 - 420), 0, 1) : 0; },

  update(dt) {
    const P = BC.Player, L = this.lead;
    if (!L) return;
    // líder (punto invisible que marca la ruta del escuadrón)
    L.t += dt; L.x += L.spd * dt;
    if (Math.random() < dt * 0.15) L.ty = BC.rand(-290, -190); // gran altura
    L.y += BC.clamp(L.ty - L.y, -14 * dt, 14 * dt);
    for (const u of this.list) {
      u.hurtT -= dt; u.prop += dt * 40;
      if (u.dying) { this.fall(u, dt); continue; }
      if (u.kind === 'bomber') this.updBomber(u, dt, L); else this.updWing(u, dt, P);
    }
    this.list = this.list.filter(u => !u.gone);
    // misión cumplida cuando el escuadrón pasa la base enemiga (con al menos un bombardero vivo)
    if (!this.done && L.x > this.BOMB_X1 + 40 && this.bombers().length) this.done = true;
  },

  updBomber(u, dt, L) {
    const tx = L.x + u.ox, ty = L.y + u.oy + Math.sin(L.t * 0.5 + u.ph) * 8;
    u.vx = L.spd; u.vy = (ty - u.y) * 1.5;
    u.x += (tx - u.x) * Math.min(1, dt * 1.5) + 0 * dt; u.y += u.vy * dt;
    u.ang = BC.clamp(u.vy / 300, -0.12, 0.12);
    // artilleros: torreta delantera y trasera contra los cazas enemigos cercanos
    for (const side of [1, -1]) {
      const k = side > 0 ? 'cd' : 'cdR';
      u[k] -= dt;
      if (u[k] > 0) continue;
      const e = this.nearestAir(u.x, u.y, 430, side);
      if (!e) { u[k] = 0.3; continue; }
      u[k] = BC.rand(0.16, 0.24);
      const mx = u.x + side * 30, my = u.y - 6, sp = 900;
      const t = Math.sqrt(BC.dist2(mx, my, e.x, e.y)) / sp, a = Math.atan2(e.y + e.vy * t - my, e.x + e.vx * t - mx) + BC.rand(-0.06, 0.06);
      BC.Weapons.spawn({ k: 'bullet', x: mx, y: my, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.6, dmg: 0.35, pad: 3, ally: true });
      this.sound('mg');
    }
    // bombardeo sobre la base enemiga
    if (u.x > this.BOMB_X0 && u.x < this.BOMB_X1) {
      u.bombCd -= dt;
      if (u.bombCd <= 0) {
        u.bombCd = 0.42;
        BC.Weapons.spawn({ k: 'bomb', x: u.x, y: u.y + 10, vx: u.vx * 0.85, vy: 30, life: 9, dmg: 14, rad: 95, size: 1.3 });
        if (BC.Audio.throttle('allyDrop', 300)) BC.Audio.play('drop');
        if (!this.bombAlert) { this.bombAlert = true; BC.Game.alert('BOMBS AWAY!', '#2f6f3a'); }
      }
    }
  },

  updWing(u, dt, P) {
    // hueco en la formación: detrás de ti; si caes, escoltan al bombardero líder
    const s = this.SLOTS[u.slot];
    let ax, ay, h, spd;
    if (P.alive) { ax = P.x; ay = P.y; h = P.ang; spd = P.plane.speed; }
    else { const b = this.bombers()[0] || this.lead; ax = b.x + 40; ay = b.y - 70; h = 0; spd = this.lead.spd + 40; }
    const sx = ax + Math.cos(h) * s[0] - Math.sin(h) * s[1], sy = ay + Math.sin(h) * s[0] + Math.cos(h) * s[1];
    const dx = sx - u.x, dy = sy - u.y, dist = Math.hypot(dx, dy);
    // dirección: hacia el hueco si está lejos; con el rumbo del líder cuando ya está en su sitio
    let want = dist > 34 ? Math.atan2(dy + Math.sin(h) * 40, dx + Math.cos(h) * 40) : h;
    const gy = BC.World.groundY(u.x);
    if (u.y > gy - 70) want = Math.cos(u.ang) >= 0 ? -0.5 : Math.PI + 0.5;
    u.ang += BC.clamp(BC.angDiff(u.ang, want), -3.4 * dt, 3.4 * dt);
    const v = BC.clamp(spd * (0.82 + dist / 260), spd * 0.6, spd * 1.55);
    u.vx = Math.cos(u.ang) * v; u.vy = Math.sin(u.ang) * v;
    u.x += u.vx * dt; u.y += u.vy * dt;
    if (u.y < BC.CEIL) u.y = BC.CEIL;
    const c = Math.cos(u.ang); if (c > 0.12) u.face = 1; else if (c < -0.12) u.face = -1;
    u.roll += BC.clamp(u.face - u.roll, -3.2 * dt, 3.2 * dt);
    // disparo automático a los enemigos que tiene delante
    u.cd -= dt;
    if (u.cd <= 0) {
      const e = this.nearestAir(u.x, u.y, 420, 0, u.ang, 0.36);
      if (!e) { u.cd = 0.2; return; }
      u.burst++; u.cd = u.burst >= 5 ? (u.burst = 0, BC.rand(0.7, 1.1)) : 0.1;
      const sp = 1100, t = Math.sqrt(BC.dist2(u.x, u.y, e.x, e.y)) / sp, a = Math.atan2(e.y + e.vy * t - u.y, e.x + e.vx * t - u.x) + BC.rand(-0.04, 0.04);
      BC.Weapons.spawn({ k: 'bullet', x: u.x + Math.cos(u.ang) * 12, y: u.y + Math.sin(u.ang) * 12, vx: Math.cos(a) * sp + u.vx * 0.3, vy: Math.sin(a) * sp + u.vy * 0.3, life: 0.55, dmg: 0.4, pad: 4, ally: true });
      this.sound('mg');
    }
  },

  // avión enemigo más cercano (side: 1 delante / -1 detrás para torretas; cone: cono frontal para cazas)
  nearestAir(x, y, range, side, ang, cone) {
    let best = null, bd = range * range;
    for (const e of BC.Enemies.list) {
      if (e.dying || e.dead || !e.d.air) continue;
      const d2 = BC.dist2(x, y, e.x, e.y);
      if (d2 > bd) continue;
      if (side && Math.sign(e.x - x) !== side) continue;
      if (cone && Math.abs(BC.angDiff(ang, Math.atan2(e.y - y, e.x - x))) > cone) continue;
      bd = d2; best = e;
    }
    return best;
  },
  sound(n) {
    const G = BC.Game;
    if (BC.Audio.throttle('ally' + n, 120)) BC.Audio.play(n);
  },

  // ---- daño ----
  hitSeg(x1, y1, x2, y2) {
    for (const u of this.list) {
      if (!u.alive || u.dying) continue;
      if (BC.segHit(x1, y1, x2, y2, u.x, u.y, u.r, u.ry * 1.4)) return u;
    }
    return null;
  },
  near(x, y, r) { return this.list.some(u => u.alive && !u.dying && BC.dist2(x, y, u.x, u.y) < (r + u.r * 0.5) ** 2); },
  splash(x, y, rad, dmg) {
    for (const u of this.list) {
      if (!u.alive || u.dying) continue;
      const d = Math.sqrt(BC.dist2(x, y, u.x, u.y));
      if (d < rad) this.damage(u, dmg * (1 - d / rad * 0.6));
    }
  },
  damage(u, n) {
    if (!u.alive || u.dying) return;
    u.hp -= n; u.hurtT = 0.12;
    if (u.hp <= 0) this.kill(u);
  },
  kill(u) {
    u.dying = true; BC.Crash.start(u, u.kind === 'bomber' ? 'bomber' : 'fighter');
    BC.FX.explosion(u.x, u.y, u.kind === 'bomber' ? 1.4 : 0.9, { debris: 6 });
    if (u.kind === 'bomber') {
      const left = this.bombers().length;
      BC.Game.alert(left ? 'BOMBER DOWN! ' + left + ' LEFT' : 'LAST BOMBER DOWN!', '#c0302a');
      if (BC.Audio.throttle('bomberDown', 1500)) BC.Audio.play('boom');
    } else BC.Game.toast('WINGMAN DOWN', '#c0302a');
  },
  fall(u, dt) {
    BC.Crash.update(u, dt);
    const gy = BC.World.groundY(u.x);
    if (u.y > gy - 4) {
      BC.Crash.landed(u);
      BC.FX.explosion(u.x, gy - 4, u.kind === 'bomber' ? 1.8 : 1, { debris: 8 });
      BC.World.addWreck(u.x, 'plane', u.kind === 'bomber' ? 1.4 : 0.9);
      BC.FX.emitter(u.x, gy - 4, 8, 0.9);
      u.gone = true;
    }
  },

  // objetivo de un caza enemigo: sobre todo los bombarderos, a veces tú o tu ala
  pickTarget(e, dt) {
    const P = BC.Player;
    e.tgtT = (e.tgtT || 0) - dt;
    if (e.tgt && (e.tgt === P ? P.alive : (e.tgt.alive && !e.tgt.dying)) && e.tgtT > 0) return e.tgt;
    const bs = this.bombers(), ws = this.wings(), r = Math.random();
    let t = null;
    if (bs.length && r < 0.62) t = bs[Math.floor(Math.random() * bs.length)];
    else if (P.alive && r < 0.88) t = P;
    else if (ws.length) t = ws[Math.floor(Math.random() * ws.length)];
    t = t || (P.alive ? P : bs[0]) || null;
    e.tgt = t; e.tgtT = BC.rand(4, 7);
    return t;
  },

  // ---- dibujo ----
  draw(c, x0, x1) {
    const P = BC.Player, look = P.plane.look;
    for (const u of this.list) {
      if (u.x < x0 - 120 || u.x > x1 + 120) continue;
      const col = u.dying ? '#3a3a3a' : u.hurtT > 0 ? '#7a7a7a' : '#1e1e1e';
      c.save(); c.translate(u.x, u.y); c.rotate(u.ang);
      const roll = u.dying ? BC.Crash.rollScale(u) : u.kind === 'bomber' ? 1 : u.roll;
      if (u.kind === 'bomber') BC.Player.shape(c, col, u.prop, roll, { id: 'b17', scale: 0.82 });
      else BC.Player.shape(c, col, u.prop, roll, { id: look.id, scale: look.scale * 0.88 });
      c.restore();
      if (u.dying || BC.CINE) continue;
      // marca verde de aliado y vida
      const top = u.y - (u.kind === 'bomber' ? 26 : 16);
      c.fillStyle = '#7fa83e';
      c.beginPath(); c.moveTo(u.x - 4, top - 6); c.lineTo(u.x + 4, top - 6); c.lineTo(u.x, top - 1); c.closePath(); c.fill();
      if (u.kind === 'bomber' || u.hp < u.max) {
        const w = u.kind === 'bomber' ? 40 : 22, r = Math.max(0, u.hp / u.max), by = top - 12;
        c.fillStyle = 'rgba(20,20,20,0.6)'; c.fillRect(u.x - w / 2, by, w, 3);
        c.fillStyle = r > 0.5 ? '#4fc75f' : r > 0.25 ? '#e3b23c' : '#d8443a'; c.fillRect(u.x - w / 2, by, w * r, 3);
      }
    }
    // zona de bombardeo marcada sobre la base enemiga
    if (this.lead && !this.done && x1 > this.BOMB_X0 && !BC.CINE) {
      const gy = BC.World.groundY(this.BOMB_X0);
      c.save(); c.strokeStyle = 'rgba(127,168,62,0.55)'; c.setLineDash([6, 6]); c.lineWidth = 1.5;
      for (const lx of [this.BOMB_X0, this.BOMB_X1]) { c.beginPath(); c.moveTo(lx, -200); c.lineTo(lx, BC.World.groundY(lx)); c.stroke(); }
      c.setLineDash([]); c.fillStyle = 'rgba(90,130,45,0.85)'; c.font = '10px "Lucida Console", monospace'; c.textAlign = 'center';
      c.fillText('BOMBING TARGET', (this.BOMB_X0 + this.BOMB_X1) / 2, -210); c.restore();
    }
  }
};

// ===== MODO ESCOLTA: atmósfera de guerra (solo decoración, no hace daño) =====
// cielo oscurecido por el humo, resplandor de incendios, reflectores, cortinas de trazadoras
// y cientos de estallidos de metralla alrededor de los bombarderos.
BC.Barrage = {
  bursts: [], guns: [], fires: [], t: 0, flashT: 0,
  mode: 'escort', oil: [],
  // modo puerto: caos sobre la bahía (metralla, trazadoras desde barcos y costa, petróleo ardiendo, columnas de agua)
  setupHarbor() {
    this.mode = 'harbor'; this.bursts = []; this.guns = []; this.fires = []; this.oil = []; this.t = 0; this.geyT = 1;
    const r = BC.seeded(41);
    for (const s of BC.Harbor.list) for (let i = 0; i < (s.art === 'battleship' ? 2 : 1); i++)
      this.guns.push({ x: s.x + (r() - 0.5) * s.rx, y: s.y - s.oy * 2.2, ship: s, seed: r() * 100, kind: 'tracer', rate: 0.8 + r() * 0.9, spread: 0.45 + r() * 0.35 });
    for (let x = 120; x < 880; x += 110 + r() * 90) this.guns.push({ x, seed: r() * 100, kind: 'tracer', rate: 0.7 + r() * 0.8, spread: 0.4 + r() * 0.3 });
    for (let x = 60; x < 600; x += 140 + r() * 160) this.fires.push({ x, s: 0.5 + r() * 0.7, seed: r() * 100, acc: 0 });
  },
  addOil(x, w) { if (this.mode !== 'harbor') return; for (let i = 0; i < 3; i++) this.oil.push({ x: x + BC.rand(-w, w) * 0.8, w: BC.rand(40, 90), seed: Math.random() * 100, acc: 0 }); },
  setup() {
    this.mode = 'escort';
    const r = BC.seeded(97 + BC.Game.wave);
    this.bursts = []; this.guns = []; this.fires = []; this.oil = []; this.t = 0;
    // emplazamientos decorativos de antiaéreos (trazadoras y reflectores)
    for (let x = 1100; x < BC.ENEMY_X + 260; x += 170 + r() * 260)
      this.guns.push({ x, seed: r() * 100, kind: r() < 0.28 ? 'light' : 'tracer', rate: 0.6 + r() * 0.8, spread: 0.25 + r() * 0.35 });
    // incendios en tierra, más densos cerca de la base enemiga
    for (let x = 900; x < BC.ENEMY_X + 300; x += 120 + r() * 420 * (x > BC.ENEMY_X - 1500 ? 0.4 : 1))
      this.fires.push({ x, s: 0.6 + r() * 1.1, seed: r() * 100, acc: 0 });
  },
  // intensidad: crece a lo largo de la ruta y es máxima sobre el objetivo
  level() {
    if (this.mode === 'harbor') return 0.55 + 0.45 * (1 - BC.Harbor.fleetHp()); // más caos cuanto más dañada está la flota
    const A = BC.Allies; return A.lead ? 0.45 + 0.55 * A.progress() : 0.5;
  },
  update(dt) {
    const G = BC.Game, A = BC.Allies;
    if (this.mode === 'harbor') return this.updateHarbor(dt);
    const L = A.lead;
    this.t += dt; this.flashT -= dt;
    if (!L || G.state === 'gameover') return;
    const lv = this.level(), x0 = G.camX - 150, x1 = G.camX + G.viewW + 150;
    // estallidos de metralla: la mayoría alrededor de la formación
    const rate = (A.done ? 6 : 21) * lv;
    for (let n = BC.rand(0, 1) < (rate * dt % 1) ? Math.ceil(rate * dt) : Math.floor(rate * dt); n > 0; n--) {
      let x, y;
      if (Math.random() < 0.6) { x = L.x + BC.rand(-460, 140); y = L.y + BC.rand(-170, 150); }
      else { x = BC.rand(x0, x1); y = L.y + BC.rand(-320, 320); }
      const b = { x, y, t: 0, s: BC.rand(0.6, 1.5), a: BC.rand(0, 6.28), dx: BC.rand(-8, 8) };
      this.bursts.push(b);
      if (x > x0 && x < x1) {
        if (BC.Audio.throttle('barrage', 70)) BC.Audio.play(Math.random() < 0.85 ? 'flak' : 'small');
        if (Math.abs(x - BC.Player.x) < 260 && Math.abs(y - BC.Player.y) < 200) BC.FX.shakeAdd(0.9);
      }
    }
    for (const b of this.bursts) { b.t += dt; b.y -= 4 * dt; b.x += b.dx * dt; }
    this.bursts = this.bursts.filter(b => b.t < 3.2);
    if (this.bursts.length > 340) this.bursts.splice(0, this.bursts.length - 340);
    // humo y fuego de los incendios visibles
    for (const f of this.fires) {
      if (f.x < x0 || f.x > x1) continue;
      f.acc += dt;
      if (f.acc > 0.12 / f.s) { f.acc = 0; const gy = BC.World.groundY(f.x); BC.FX.smoke(f.x + BC.rand(-10, 10) * f.s, gy - 10, 1.1 * f.s, 0.9, BC.rand(4, 12), -26); if (Math.random() < 0.6) BC.FX.fire(f.x + BC.rand(-8, 8) * f.s, gy - 6, 0.8 * f.s); }
    }
    // explosiones lejanas que iluminan el horizonte
    if (Math.random() < dt * 0.5 * lv) { this.flashT = 0.35; this.flashX = BC.rand(0.1, 0.9); if (BC.Audio.throttle('farboom', 900)) BC.Audio.play('boom'); }
  },

  updateHarbor(dt) {
    const G = BC.Game; this.t += dt; this.flashT -= dt;
    if (G.state === 'gameover') return;
    const lv = this.level(), x0 = G.camX - 150, x1 = G.camX + G.viewW + 150;
    // metralla sobre la bahía (fuego antiaéreo de toda la flota)
    const rate = 16 * lv * (G.state === 'build' ? 0.3 : 1);
    for (let n = Math.random() < (rate * dt % 1) ? Math.ceil(rate * dt) : Math.floor(rate * dt); n > 0; n--) {
      const b = { x: BC.rand(Math.max(0, x0), x1), y: BC.rand(-320, 330), t: 0, s: BC.rand(0.5, 1.3), a: BC.rand(0, 6.28), dx: BC.rand(-8, 8) };
      this.bursts.push(b);
      if (BC.Audio.throttle('barrage', 90)) BC.Audio.play(Math.random() < 0.8 ? 'flak' : 'small');
    }
    for (const b of this.bursts) { b.t += dt; b.y -= 4 * dt; b.x += b.dx * dt; }
    this.bursts = this.bursts.filter(b => b.t < 3.2);
    if (this.bursts.length > 300) this.bursts.splice(0, this.bursts.length - 300);
    // columnas de agua: bombas que caen cerca de los barcos
    this.geyT -= dt;
    if (this.geyT <= 0 && G.state === 'playing') {
      this.geyT = BC.rand(0.6, 1.8) / lv;
      const ships = BC.Harbor.list, s = ships[Math.floor(Math.random() * ships.length)];
      if (s) { const gx = s.x + BC.rand(-1, 1) * (s.rx + 90); if (BC.World.isWater(gx)) { for (let i = 0; i < 3; i++) BC.FX.splash(gx + BC.rand(-10, 10), BC.SEA_Y, BC.rand(1.2, 2)); if (gx > x0 && gx < x1 && BC.Audio.throttle('geyser', 400)) BC.Audio.play('small'); } }
    }
    // humo de incendios en tierra y del petróleo ardiendo en el agua
    for (const f of this.fires.concat(this.oil)) {
      if (f.x < x0 || f.x > x1) continue;
      f.acc += dt;
      const oil = !!f.w, gy = oil ? BC.SEA_Y : BC.World.groundY(f.x);
      if (f.acc > (oil ? 0.07 : 0.12 / f.s)) { f.acc = 0; BC.FX.smoke(f.x + BC.rand(-1, 1) * (oil ? f.w * 0.5 : 10), gy - 6, oil ? 1.5 : 1.1 * f.s, 0.95, BC.rand(4, 12), -26); if (Math.random() < 0.7) BC.FX.fire(f.x + BC.rand(-1, 1) * (oil ? f.w * 0.5 : 8), gy - 3, oil ? 1 : 0.8 * f.s); }
    }
    if (Math.random() < dt * 0.35 * lv) { this.flashT = 0.35; this.flashX = BC.rand(0.1, 0.9); if (BC.Audio.throttle('farboom', 1200)) BC.Audio.play('boom'); }
  },
  // capa de pantalla: humo que oscurece el cielo + resplandor rojizo de incendios en el horizonte
  drawSky(c, vw, vh) {
    const G = BC.Game, lv = this.level() * (this.mode === 'harbor' ? 0.7 : 1); // de día en el puerto: cielo menos oscuro
    const hy = BC.clamp((440 - G.camY) / vh, 0.2, 1.3) * vh; // altura del horizonte en pantalla
    let g = c.createLinearGradient(0, 0, 0, vh);
    g.addColorStop(0, `rgba(18,16,15,${0.6 * lv + 0.15})`);
    g.addColorStop(BC.clamp(hy / vh - 0.35, 0.05, 0.9), `rgba(40,34,30,${0.42 * lv + 0.1})`);
    g.addColorStop(BC.clamp(hy / vh, 0.1, 1), `rgba(140,62,26,${0.34 * lv + 0.06})`);
    c.fillStyle = g; c.fillRect(0, 0, vw, vh);
    // nubes de humo oscuras que se desplazan
    // (manchas suaves, hechas con degradados radiales aplastados)
    for (let i = 0; i < 9; i++) {
      const px = ((i * 337 - G.camX * 0.2 - this.t * 6) % (vw + 700) + vw + 700) % (vw + 700) - 350, py = vh * (0.08 + 0.1 * (i % 4));
      const rx = 220 + (i % 3) * 80;
      c.save(); c.translate(px, py); c.scale(1, 0.28);
      const sg = c.createRadialGradient(0, 0, 0, 0, 0, rx);
      sg.addColorStop(0, `rgba(16,14,13,${0.3 * lv})`); sg.addColorStop(0.6, `rgba(16,14,13,${0.14 * lv})`); sg.addColorStop(1, 'rgba(16,14,13,0)');
      c.fillStyle = sg; c.beginPath(); c.arc(0, 0, rx, 0, 6.283); c.fill(); c.restore();
    }
    if (this.flashT > 0) {
      const k = this.flashT / 0.35, fx = this.flashX * vw;
      const fg = c.createRadialGradient(fx, hy, 10, fx, hy, vw * 0.45);
      fg.addColorStop(0, `rgba(255,150,60,${0.35 * k})`); fg.addColorStop(1, 'rgba(255,120,40,0)');
      c.fillStyle = fg; c.fillRect(0, 0, vw, vh);
    }
  },

  // capa del mundo: reflectores, trazadoras, incendios y estallidos de metralla
  drawWorld(c, x0, x1) {
    const t = this.t, lv = this.level();
    c.save();
    // reflectores
    for (const g of this.guns) {
      if (g.kind !== 'light' || g.x < x0 - 900 || g.x > x1 + 900) continue;
      const gy = BC.World.groundY(g.x), a = -Math.PI / 2 + Math.sin(t * 0.25 + g.seed) * 0.55, L = 1500, w = 0.045;
      const gr = c.createLinearGradient(g.x, gy, g.x + Math.cos(a) * L, gy + Math.sin(a) * L);
      gr.addColorStop(0, 'rgba(255,250,230,0.26)'); gr.addColorStop(1, 'rgba(255,250,230,0)');
      c.fillStyle = gr; c.beginPath(); c.moveTo(g.x, gy - 4);
      c.lineTo(g.x + Math.cos(a - w) * L, gy + Math.sin(a - w) * L); c.lineTo(g.x + Math.cos(a + w) * L, gy + Math.sin(a + w) * L); c.closePath(); c.fill();
    }
    // incendios: resplandor en el suelo
    for (const f of this.fires) {
      if (f.x < x0 - 80 || f.x > x1 + 80) continue;
      const gy = BC.World.groundY(f.x), fl = 0.75 + 0.25 * Math.sin(t * 13 + f.seed) * Math.sin(t * 7.3 + f.seed * 2);
      const rg = c.createRadialGradient(f.x, gy - 6, 2, f.x, gy - 6, 70 * f.s);
      rg.addColorStop(0, `rgba(255,170,70,${0.55 * fl})`); rg.addColorStop(1, 'rgba(255,90,30,0)');
      c.fillStyle = rg; c.fillRect(f.x - 80 * f.s, gy - 80 * f.s, 160 * f.s, 90 * f.s);
    }
    // petróleo ardiendo sobre el agua
    for (const o of this.oil) {
      if (o.x < x0 - 120 || o.x > x1 + 120) continue;
      const fl = 0.7 + 0.3 * Math.sin(t * 11 + o.seed);
      const og = c.createRadialGradient(o.x, BC.SEA_Y, 2, o.x, BC.SEA_Y, o.w);
      og.addColorStop(0, `rgba(255,150,50,${0.6 * fl})`); og.addColorStop(1, 'rgba(255,80,20,0)');
      c.save(); c.translate(o.x, BC.SEA_Y); c.scale(1, 0.35); c.translate(-o.x, -BC.SEA_Y); c.fillStyle = og; c.beginPath(); c.arc(o.x, BC.SEA_Y, o.w, 0, 6.283); c.fill(); c.restore();
      c.fillStyle = `rgba(255,190,90,${0.8 * fl})`;
      for (let k = 0; k < 5; k++) { const fx = o.x + Math.sin(o.seed + k * 2.1) * o.w * 0.6, fh = 6 + 6 * Math.abs(Math.sin(t * 7 + k + o.seed)); c.beginPath(); c.moveTo(fx - 4, BC.SEA_Y); c.quadraticCurveTo(fx, BC.SEA_Y - fh * 2, fx + 4, BC.SEA_Y); c.fill(); }
    }
    // cortinas de trazadoras desde tierra
    c.lineWidth = 2; c.lineCap = 'round';
    for (const g of this.guns) {
      if (g.kind !== 'tracer' || g.x < x0 - 500 || g.x > x1 + 500 || (g.ship && g.ship.sunk)) continue;
      if (Math.sin(t * g.rate + g.seed) < -0.35) continue; // ráfagas intermitentes
      const gy = g.ship ? g.ship.y - g.ship.oy * 2.2 : BC.World.groundY(g.x), a = -Math.PI / 2 + Math.sin(t * 0.4 + g.seed) * g.spread, R = 1000 * (0.7 + lv * 0.4);
      for (let k = 0; k < 12; k++) {
        const d = (t * 820 + k * (R / 12) + g.seed * 37) % R, ja = a + Math.sin(k * 1.7 + g.seed) * 0.03;
        const px = g.x + Math.cos(ja) * d, py = gy - 6 + Math.sin(ja) * d, al = (1 - d / R) * 0.9;
        c.strokeStyle = `rgba(255,${150 + (k % 3) * 30},70,${al.toFixed(3)})`;
        c.beginPath(); c.moveTo(px, py); c.lineTo(px - Math.cos(ja) * 16, py - Math.sin(ja) * 16); c.stroke();
      }
    }
    c.lineCap = 'butt';
    // estallidos de metralla: destello naranja y luego una bola de humo negro que se deshace
    for (const b of this.bursts) {
      if (b.x < x0 - 60 || b.x > x1 + 60) continue;
      const k = b.t / 3.2;
      if (b.t < 0.09) {
        const r = 22 * b.s * (0.5 + b.t / 0.09);
        const fg = c.createRadialGradient(b.x, b.y, 1, b.x, b.y, r);
        fg.addColorStop(0, 'rgba(255,240,200,0.95)'); fg.addColorStop(0.4, 'rgba(255,150,50,0.8)'); fg.addColorStop(1, 'rgba(255,90,20,0)');
        c.fillStyle = fg; c.beginPath(); c.arc(b.x, b.y, r, 0, 6.283); c.fill();
      }
      const r = (7 + 20 * Math.sqrt(k)) * b.s, al = (b.t < 0.09 ? 0.6 : 0.5 * (1 - k)).toFixed(3);
      c.fillStyle = `rgba(48,45,42,${al})`;
      for (let i = 0; i < 4; i++) { const aa = b.a + i * 1.57; c.beginPath(); c.arc(b.x + Math.cos(aa) * r * 0.45, b.y + Math.sin(aa) * r * 0.35, r * (0.62 + 0.1 * i), 0, 6.283); c.fill(); }
    }
    c.restore();
  }
};
