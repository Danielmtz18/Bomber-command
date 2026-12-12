'use strict';
// ===== AVIONES SELECCIONABLES =====
// speed: velocidad constante · turnT: segundos que tarda el giro · cdMul: multiplica la cadencia de cada arma
BC.PLANES = [
  { id: 'spitfire', name: 'SPITFIRE', model: 'Supermarine Mk. IX', desc: 'Caza rápido y ágil. Ametralladoras fijas en las alas: solo dispara hacia delante.', guns: 'wings',
    speed: 258, vacc: 960, maxvy: 300, turnT: 0.75, hp: 65, r: 12, ry: 6,
    max: [300, 10, 4, 2], start: [300, 5, 2, 0], cdMul: [0.7, 0.8, 1.2, 1], bombMul: 1,
    look: { id: 'spitfire', scale: 1.18, ts: 1 } },
  { id: 'corsair', name: 'CORSAIR', model: 'Vought F4U-4', desc: 'Cazabombardero robusto: más blindaje, cohetes y bombas. Armas fijas en las alas.', guns: 'wings',
    speed: 240, vacc: 880, maxvy: 285, turnT: 0.9, hp: 95, r: 13, ry: 7,
    max: [300, 14, 12, 4], start: [300, 6, 4, 0], cdMul: [0.8, 0.85, 1, 1], bombMul: 1,
    look: { id: 'corsair', scale: 1.15, ts: 1 } },
  { id: 'b17', name: 'B-17', model: 'Boeing B-17G Flying Fortress', desc: 'Bombardero pesado muy resistente. Torretas delantera y trasera que apuntan solas.', guns: 'turrets',
    speed: 175, vacc: 580, maxvy: 205, turnT: 1.6, hp: 170, r: 24, ry: 12,
    max: [300, 8, 32, 10], start: [300, 3, 12, 1], cdMul: [1.15, 1.2, 0.75, 0.8], bombMul: 1.3,
    look: { id: 'b17', scale: 1, ts: 1.3, mounts: [[48, 1], [-51.5, -0.5]] } },
  { id: 'lancaster', name: 'LANCASTER', model: 'Avro Lancaster B. I', desc: 'El más lento, con la mayor carga de bombas y las más potentes. Torretas.', guns: 'turrets',
    speed: 165, vacc: 540, maxvy: 195, turnT: 1.75, hp: 150, r: 23, ry: 10,
    max: [300, 6, 44, 14], start: [300, 3, 18, 2], cdMul: [1.2, 1.25, 0.65, 0.75], bombMul: 1.5,
    look: { id: 'lancaster', scale: 1, ts: 1.3, mounts: [[49, -0.5], [-52, -1]] } }
];

// ===== PLAYER: física de vuelo =====
BC.Player = {
  reset() {
    const pl = BC.Game.vehicle();
    Object.assign(this, {
      plane: pl, r: pl.r, ry: pl.ry, MAX_AMMO: pl.max.slice(),
      x: 190, y: 360, vx: pl.speed, vy: 0, face: 1, pitch: 0, hp: pl.hp, maxHp: pl.hp, alive: true, respawnT: 0,
      inv: 2, turn: null, roll: 1, ang: 0, gunT: 0, gunAng: 0, gunSide: 1, gunAlt: 1, rearCd: 0, rearT: 0, rearAng: 0, fireCd: 0, weapon: 0, repairing: false, hurtT: 0, smokeAcc: 0, prop: 0,
      ammo: pl.start.slice(), tilt: 0, aim: 0, elev: 0.35, track: 0, trail: []
    });
    if (pl.kind === 'tank' || pl.kind === 'turret') BC.TankCtl.place(this);
  },
  isTank() { return this.plane.kind === 'tank' || this.plane.kind === 'turret'; },
  isTurret() { return this.plane.kind === 'turret'; },
  weapons() { return this.plane.weapons || BC.WEAPONS; },
  // posición inicial al empezar o tras la fase de preparación
  place() {
    if (this.isTank()) BC.TankCtl.place(this);
    else if (BC.Game.escort && BC.Allies.lead) { // escolta: reaparece detrás del escuadrón
      const L = BC.Allies.lead;
      Object.assign(this, { x: Math.max(120, L.x - 260), y: L.y - 40, vx: this.plane.speed, vy: 0, face: 1, turn: null, roll: 1, pitch: 0, ang: 0, trail: [] });
    }
    else Object.assign(this, { x: 170, y: BC.World.groundY(170) - 110, vx: this.plane.speed, vy: 0, face: 1, turn: null, roll: 1, pitch: 0, ang: 0, trail: [] });
  },
  // posición en el mundo de un punto local del avión (x hacia el morro, y hacia abajo)
  local(lx, ly) {
    const h = this.heading(), k = this.plane.look.scale, sg = this.roll < 0 ? -1 : 1;
    lx *= k; ly *= k * sg;
    return { x: this.x + Math.cos(h) * lx - Math.sin(h) * ly, y: this.y + Math.sin(h) * lx + Math.cos(h) * ly };
  },
  // torreta delantera (1) o trasera (-1)
  mount(side) { const m = this.plane.look.mounts || [[45, -4], [-50, -2]], f = BC.PLANE_SHAPES[this.plane.look.id].L / 100, q = side > 0 ? m[0] : m[1]; return this.local(q[0] * f, q[1] * f); },
  // elige ángulo y torreta: ratón si se usa; si no, apunta sola al enemigo más cercano
  // enemigo más cercano en el semicírculo delantero (side 1) o trasero (side -1)
  turretTarget(side, range) {
    const h = this.heading(); let best = null, bd = range * range;
    for (const e of BC.Enemies.list) {
      if (e.dying || e.dead) continue;
      const c = BC.Enemies.center(e), d2 = BC.dist2(this.x, this.y, c.x, c.y);
      if (d2 > bd) continue;
      const front = Math.cos(BC.angDiff(h, Math.atan2(c.y - this.y, c.x - this.x))) >= 0;
      if (front === (side > 0)) { bd = d2; best = e; }
    }
    return best;
  },
  leadAngle(e) {
    const c = BC.Enemies.center(e), d = Math.sqrt(BC.dist2(this.x, this.y, c.x, c.y)), t = d / 950;
    return Math.atan2(c.y + (e.vy || 0) * t - this.y, c.x + (e.vx || 0) * t - this.x);
  },
  // torreta delantera (la controla el jugador): ratón o puntería automática, siempre hacia delante
  turretAim() {
    const h = this.heading();
    let a = h;
    if (BC.Input.mouseAim()) a = h + BC.clamp(BC.angDiff(h, this.aimAngle()), -1.45, 1.45);
    else { const e = this.turretTarget(1, 640); if (e) a = this.leadAngle(e); }
    return { a, side: 1 };
  },
  // torreta trasera automática: dispara sola a enemigos que vengan por detrás
  rearGunner(dt) {
    this.rearCd -= dt; this.rearT -= dt;
    if (this.rearCd > 0) return;
    const e = this.turretTarget(-1, 520);
    if (!e) { this.rearCd = 0.2; return; }
    const a = this.leadAngle(e) + BC.rand(-0.04, 0.04), m = this.mount(-1), k = this.plane.look.ts || 1;
    this.rearAng = a; this.rearT = 0.5;
    const nx = m.x + Math.cos(a) * 10 * k, ny = m.y + Math.sin(a) * 10 * k;
    BC.Weapons.spawn({ k: 'bullet', x: nx, y: ny, vx: Math.cos(a) * 950 + this.vx * 0.4, vy: Math.sin(a) * 950 + this.vy * 0.4, life: 0.8, dmg: 1, pad: 2 });
    BC.FX.spark(nx, ny, a, 140, '#fff'); BC.FX.flash(nx, ny, 4); BC.Audio.play('emg');
    this.rearBurst = (this.rearBurst || 0) + 1;
    if (this.rearBurst >= 5) { this.rearBurst = 0; this.rearCd = 0.55; } else this.rearCd = 0.11;
  },
  // caza: busca un blanco dentro de un cono frontal y calcula el punto de impacto anticipado
  gunLock() {
    const h = this.heading(), CONE = BC.Input.touchUsed ? 0.65 : 0.5, RANGE = 760;
    let best = null, bs = Infinity;
    for (const e of BC.Enemies.list) {
      if (e.dying || e.dead) continue;
      const c = BC.Enemies.center(e), dx = c.x - this.x, dy = c.y - this.y, d = Math.hypot(dx, dy);
      if (d > RANGE) continue;
      const off = Math.abs(BC.angDiff(h, Math.atan2(dy, dx)));
      if (off > CONE) continue;
      const sc = off * 600 + d * 0.4;
      if (sc < bs) { bs = sc; best = e; }
    }
    if (!best) return null;
    const c = BC.Enemies.center(best), t = Math.hypot(c.x - this.x, c.y - this.y) / 1150;
    const lx = c.x + ((best.vx || 0) - this.vx * 0.4) * t, ly = c.y + ((best.vy || 0) - this.vy * 0.4) * t;
    const a = Math.atan2(ly - this.y, lx - this.x);
    return { e: best, x: lx, y: ly, a: h + BC.clamp(BC.angDiff(h, a), -0.45, 0.45) };
  },
  heading() { if (this.isTank()) return this.aim; return this.ang; },
  // ángulo de disparo: ratón si se está usando, si no la dirección del morro
  aimAngle() {
    if (BC.Input.mouseAim()) { const m = BC.Game.mouseWorld(); return Math.atan2(m.y - this.y, m.x - this.x); }
    return this.heading();
  },

  update(dt) {
    if (!this.alive) {
      this.respawnT -= dt;
      if (this.respawnT <= 0) this.respawn();
      return;
    }
    if (this.isTank()) return BC.TankCtl.update(this, dt);
    // ---- vuelo libre en 360°: el avión gira hacia la dirección del joystick / teclas ----
    const pl = this.plane, SPEED = pl.speed, TURN = 2.3 / pl.turnT, d = BC.Input.dir();
    let want = null;
    if (d.active) want = Math.atan2(d.y, d.x);
    if (this.x < 70 && Math.cos(this.ang) < 0) want = 0;                 // bordes del mapa: da la vuelta solo
    if (this.x > BC.WORLD_W - 70 && Math.cos(this.ang) > 0) want = Math.PI;
    if (this.y < BC.CEIL + 30 && Math.sin(this.ang) < 0.2) want = Math.cos(this.ang) >= 0 ? 0.35 : Math.PI - 0.35; // techo
    const turn = TURN * (d.mag !== undefined ? BC.clamp(d.mag * 1.25, 0.35, 1) : 1);
    if (want !== null) this.ang += BC.clamp(BC.angDiff(this.ang, want), -turn * dt, turn * dt);
    this.ang = Math.atan2(Math.sin(this.ang), Math.cos(this.ang));
    this.vx = Math.cos(this.ang) * SPEED; this.vy = Math.sin(this.ang) * SPEED;
    // alabeo: al cambiar de sentido el avión rueda sobre su eje (se ven las alas) y queda derecho
    const c = Math.cos(this.ang);
    if (c > 0.12) this.face = 1; else if (c < -0.12) this.face = -1;
    this.roll += BC.clamp(this.face - this.roll, -3.2 * dt, 3.2 * dt);
    const spd = SPEED;

    this.x += this.vx * dt; this.y += this.vy * dt;
    this.x = BC.clamp(this.x, 20, BC.WORLD_W - 20);
    if (this.y < BC.CEIL) this.y = BC.CEIL;
    // estela
    this.trail.push(this.x - Math.cos(this.ang) * 14, this.y - Math.sin(this.ang) * 14);
    if (this.trail.length > 140) this.trail.splice(0, 2);

    const gy = BC.World.groundY(this.x);
    this.repairing = false;
    if (this.y > gy - this.ry - 2) {
      if (this.x < BC.BASE_X + 10 && Math.sin(this.ang) < 0.6) { this.y = gy - this.ry - 2; if (Math.sin(this.ang) > 0) this.ang = this.face > 0 ? 0 : Math.PI; }
      else {
        // choque contra el suelo: el avión se destruye
        this.y = gy - this.ry;
        BC.FX.dust(this.x, gy, 2);
        for (let i = 0; i < 8; i++) BC.FX.spark(this.x, gy, BC.rand(3.4, 6), BC.rand(100, 250));
        BC.World.addWreck(this.x, 'plane', 1.1); BC.FX.emitter(this.x, gy - 4, 8, 0.9);
        this.hp = 0; this.kill(); return;
      }
    }
    // reparación al volar bajo sobre la base
    if (this.x < BC.BASE_X + 10 && this.y > gy - 95) {
      this.repairing = true;
      this.hp = Math.min(this.maxHp, this.hp + 12 * dt);
      this.ammo[0] = Math.min(this.MAX_AMMO[0], this.ammo[0] + 45 * dt);
    }

    this.prop += dt * 40;
    this.inv -= dt; this.hurtT -= dt; this.gunT -= dt;

    // la ametralladora recarga sola (más rápido cuando no se dispara)
    const firingMg = BC.Input.firing() && this.weapon === 0;
    this.ammo[0] = Math.min(this.MAX_AMMO[0], this.ammo[0] + (firingMg ? 6 : 30) * dt);
    this.fireCd -= dt;
    this.lock = this.plane.guns === 'wings' ? this.gunLock() : null;
    if (this.plane.guns === 'turrets') this.rearGunner(dt);
    // disparo automático: la ametralladora dispara sola cuando hay un blanco en la mira
    if (BC.Input.firing()) BC.Weapons.fire(this);

    // humo de daño
    const r = this.hp / this.maxHp;
    this.smokeAcc += dt;
    if (r < 0.55 && this.smokeAcc > 0.06) {
      this.smokeAcc = 0;
      const h = this.heading(), tx = this.x - Math.cos(h) * 10, ty = this.y - Math.sin(h) * 10;
      BC.FX.smoke(tx, ty, 0.55, r < 0.3 ? 0.9 : 0.5, -this.vx * 0.2, -10);
      if (r < 0.3) BC.FX.fire(tx, ty, 0.6);
    }
    BC.Audio.setEngine(0.7, true, this.plane.guns === 'wings' ? 'fighter' : 'bomber');
  },

  damage(n) {
    if (!this.alive || this.inv > 0) return;
    this.hp -= n; this.hurtT = 0.15;
    BC.Audio.play('hurt');
    if (this.hp <= 0) this.kill();
  },
  kill() {
    this.alive = false; this.hp = 0; this.respawnT = 3.5;
    BC.FX.explosion(this.x, this.y, 2, { debris: 14, shake: 8 });
    for (let i = 0; i < 6; i++) BC.FX.debris(this.x, this.y, 1.4, this.vx * 0.4, this.vy * 0.4);
    if (this.isTank()) { BC.World.addWreck(this.x, 'tank', 1.2); BC.FX.emitter(this.x, BC.World.groundY(this.x) - 8, 8, 1); }
    BC.Game.alert(this.isTank() ? 'TANK DESTROYED' : 'AIRCRAFT DOWN');
    BC.Game.stats.deaths++;
    // al reaparecer conserva al menos la munición inicial
    for (let i = 0; i < this.ammo.length; i++) this.ammo[i] = Math.max(this.ammo[i], Math.ceil(this.plane.start[i] * 0.5));
    BC.Audio.setEngine(0, false);
  },
  respawn() {
    Object.assign(this, { hp: this.maxHp, alive: true, inv: 2.5 });
    this.place();
    BC.Game.alert('REDEPLOYED', '#2f6f3a');
  },

  draw(c) {
    if (!this.alive) return;
    if (this.inv > 0 && Math.floor(this.inv * 10) % 2 === 0) c.globalAlpha = 0.45;
    if (this.isTank()) { BC.TankCtl.draw(c, this); c.globalAlpha = 1; return; }
    // estela fina que se desvanece
    const tr = this.trail, n = tr.length / 2;
    c.lineWidth = 1;
    for (let i = 1; i < n; i++) {
      c.strokeStyle = `rgba(70,70,70,${(i / n * 0.45).toFixed(3)})`;
      c.beginPath(); c.moveTo(tr[i * 2 - 2], tr[i * 2 - 1]); c.lineTo(tr[i * 2], tr[i * 2 + 1]); c.stroke();
    }
    c.save(); c.translate(this.x, this.y);
    c.rotate(this.heading());
    BC.Player.shape(c, this.hurtT > 0 ? '#6a6a6a' : '#151515', this.prop, this.roll, this.plane.look);
    c.restore();
    if (this.plane.guns === 'wings' && BC.Game.state === 'playing') {
      // mira del caza: punto fijo delante del morro + rombo sobre el punto de impacto anticipado
      const h = this.heading(), gx = this.x + Math.cos(h) * 150, gy = this.y + Math.sin(h) * 150;
      c.strokeStyle = 'rgba(30,30,30,0.55)'; c.lineWidth = 1;
      c.beginPath(); c.arc(gx, gy, 7, 0, 6.283); c.moveTo(gx - 11, gy); c.lineTo(gx - 4, gy); c.moveTo(gx + 4, gy); c.lineTo(gx + 11, gy); c.stroke();
      const L = this.lock;
      if (L) {
        c.strokeStyle = '#d8443a'; c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(L.x, L.y - 8); c.lineTo(L.x + 8, L.y); c.lineTo(L.x, L.y + 8); c.lineTo(L.x - 8, L.y); c.closePath(); c.stroke();
        c.setLineDash([3, 4]); c.strokeStyle = 'rgba(216,68,58,0.45)';
        c.beginPath(); c.moveTo(this.x + Math.cos(L.a) * 30, this.y + Math.sin(L.a) * 30); c.lineTo(L.x, L.y); c.stroke(); c.setLineDash([]);
      }
    }
    if (this.plane.guns === 'turrets') {
      const h = this.heading(), k = this.plane.look.ts || 1;
      for (const side of [1, -1]) {
        const m = this.mount(side), a = side > 0 ? (this.gunT > 0 ? this.gunAng : h) : (this.rearT > 0 ? this.rearAng : h + Math.PI);
        c.strokeStyle = '#151515'; c.lineWidth = 1.8 * k; c.lineCap = 'round';
        c.beginPath(); c.moveTo(m.x, m.y); c.lineTo(m.x + Math.cos(a) * 9 * k, m.y + Math.sin(a) * 9 * k); c.stroke();
        c.fillStyle = '#2b2b2b'; c.beginPath(); c.arc(m.x, m.y, 3 * k, 0, 6.283); c.fill();
        c.fillStyle = '#9a9a9a'; c.beginPath(); c.arc(m.x - 0.8 * k, m.y - 0.8 * k, 1.1 * k, 0, 6.283); c.fill();
      }
      c.lineCap = 'butt';
    }
    c.globalAlpha = 1;
  },
  // silueta del bombardero mirando a la derecha.
  // roll = cos(ángulo de alabeo): 1 = derecho, -1 = invertido, 0 = de canto (se ven las alas desplegadas).
  // El fuselaje es redondo y conserva su grosor; alas, cola y motores se proyectan según el alabeo.
  // dibuja el avión con alabeo: roll = cos(ángulo) (1 derecho, -1 invertido, 0 de canto).
  // Mezcla la vista lateral (aplastada por |roll|) con la vista en planta (aplastada por el seno):
  // al rodar aparecen las alas reales y nunca se ve plano.
  shape(c, col, prop, roll = 1, look = BC.PLANES[0].look) {
    const S = BC.PLANE_SHAPES[look.id], k = S.L / 100 * (look.scale || 1);
    const r = BC.clamp(roll, -1, 1), s = Math.sqrt(1 - r * r), ar = Math.abs(r);
    const hurt = col !== '#151515';
    c.save(); c.scale(k, k);
    if (s > 0.03) {
      c.save(); c.scale(1, s);
      c.fillStyle = hurt ? col : '#202020';
      for (const p of S.topP) c.fill(p);
      if (s > 0.5) { c.fillStyle = 'rgba(150,150,150,0.8)'; for (const p of S.topGlassP) c.fill(p); }
      if (s > 0.25) {
        c.fillStyle = 'rgba(100,100,100,0.45)';
        for (const [x, y, rr] of S.props.top) { c.beginPath(); c.ellipse(x + 1, y, 1.1, rr, 0, 0, 6.283); c.fill(); }
      }
      c.restore();
    }
    if (ar > 0.03) {
      c.save(); c.scale(1, r);
      c.fillStyle = col;
      for (const p of S.sideP) c.fill(p);
      if (ar > 0.5) { c.fillStyle = 'rgba(150,150,150,0.85)'; for (const p of S.glassP) c.fill(p); }
      c.fillStyle = 'rgba(100,100,100,0.45)';
      for (const [x, y, rr] of S.props.side) { c.beginPath(); c.ellipse(x + 1, y, 1.4, rr * (0.92 + 0.08 * Math.sin(prop)), 0, 0, 6.283); c.fill(); }
      c.restore();
    }
    c.restore();
  }
};
