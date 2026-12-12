'use strict';
// ===== MODO PUERTO (torreta): defiende la flota anclada en el puerto del ataque aéreo =====
// Inspirado en el ataque a Pearl Harbor (1941), del lado estadounidense.
BC.TANKS.push(Object.assign({}, BC.TANKS.find(t => t.id === 'coast'), {
  id: 'harbor', name: 'PUERTO', model: 'Defensa del puerto · 1941', harbor: true, fixedX: 2920, maxDown: 1.1,
  desc: 'Tu torreta está en el rompeolas, entre los aviones y la flota anclada. Derriba cazas, bombarderos en picada y torpederos antes de que hundan los barcos.',
  bars: [['Movilidad', 0], ['Blindaje', 1], ['Cañón', 1], ['Dificultad', 0.7]]
}));

BC.Harbor = {
  list: [],
  // bahía llena de barcos de distintos tamaños, muy juntos. Fila trasera: más pequeños y claros (más lejos).
  // [tipo, x, escala, fila]
  LAYOUT: [
    ['cruiser', 1120, 0.62, 1], ['battleship', 1420, 0.62, 1], ['destroyer', 1700, 0.62, 1], ['battleship', 1960, 0.62, 1], ['cruiser', 2250, 0.62, 1], ['destroyer', 2520, 0.62, 1],
    ['gunboat', 980, 1, 0], ['destroyer', 1110, 1, 0], ['battleship', 1320, 1, 0], ['cruiser', 1545, 1, 0], ['battleship', 1770, 1, 0], ['gunboat', 1935, 1, 0],
    ['battleship', 2110, 1, 0], ['destroyer', 2330, 1, 0], ['battleship', 2540, 1, 0], ['gunboat', 2705, 1, 0]
  ],
  PIER: [2810, 3220], // rompeolas donde está la torreta (y donde se colocan las defensas)
  HP: { battleship: 70, cruiser: 48, destroyer: 32, gunboat: 16 },
  ART: { battleship: 'battleship', cruiser: 'destroyer', destroyer: 'destroyer', gunboat: 'gunboat' },
  SIZE: { cruiser: 1.28 },
  reset() { this.list = []; },
  setup() {
    const cnt = {};
    this.list = this.LAYOUT.map(([type, x, k, row]) => {
      const d = BC.ENEMY_TYPES[this.ART[type]], sz = (this.SIZE[type] || 1) * k, hp = Math.round(this.HP[type] * (row ? 0.8 : 1));
      cnt[type] = (cnt[type] || 0) + 1;
      const name = { battleship: 'BB', cruiser: 'CA', destroyer: 'DD', gunboat: 'PT' }[type] + '-' + cnt[type];
      return { type, name, art: this.ART[type], k: sz, row, d, x, y: BC.SEA_Y, hp, max: hp, rx: d.rx * sz, oy: d.oy * sz, ry: d.ry * sz,
        bob: Math.random() * 6, tilt: 0, sunk: false, sinkT: 0, hurtT: 0, burns: [], cd: Math.random() * 2, gunA: -0.6, smk: 0 };
    });
    // la fila trasera se dibuja primero (queda detrás)
    this.list.sort((a, b) => b.row - a.row);
  },
  afloat() { return this.list.filter(s => !s.sunk); },
  fleetHp() { let h = 0, m = 0; for (const s of this.list) { m += s.max; if (!s.sunk) h += Math.max(0, s.hp); } return m ? h / m : 0; },

  update(dt) {
    for (const s of this.list) {
      s.bob += dt; s.hurtT -= dt;
      if (s.sunk) { // hundiéndose: se inclina y queda a medias bajo el agua, ardiendo
        s.sinkT += dt; s.y = BC.SEA_Y + Math.min(s.oy * 1.6 + 8, s.sinkT * 7); s.tilt += (s.tiltTo - s.tilt) * Math.min(1, dt * 0.4);
      } else { s.y = BC.SEA_Y + Math.sin(s.bob * 0.9) * 1.2; s.tilt = Math.sin(s.bob * 0.6) * 0.008; }
      // humo y fuego de los daños
      s.smk += dt;
      if (s.smk > 0.09 && s.burns.length) {
        s.smk = 0;
        const b = s.burns[Math.floor(Math.random() * s.burns.length)], bx = s.x + b.dx, by = s.y - s.oy * b.h;
        BC.FX.smoke(bx, by, s.sunk ? 1.6 : 1.1, 0.95, BC.rand(2, 10), -24); if (Math.random() < 0.7) BC.FX.fire(bx, by, s.sunk ? 1.1 : 0.8);
      }
      if (s.sunk) continue;
      // antiaéreos del barco contra los aviones cercanos
      s.cd -= dt;
      const e = this.nearestAir(s.x, s.y - s.oy * 2, 700);
      if (e) s.gunA += BC.clamp(BC.angDiff(s.gunA, Math.atan2(e.y - (s.y - s.oy * 2), e.x - s.x)), -2 * dt, 2 * dt);
      if (s.cd <= 0) {
        if (!e) { s.cd = 0.4; continue; }
        s.cd = (s.type === 'battleship' ? BC.rand(0.2, 0.35) : BC.rand(0.3, 0.5)) * (s.row ? 1.4 : 1);
        const mx = s.x + BC.rand(-s.rx, s.rx) * 0.5, my = s.y - s.oy * 2, sp = 900;
        const t = Math.sqrt(BC.dist2(mx, my, e.x, e.y)) / sp, a = Math.atan2(e.y + e.vy * t - my, e.x + e.vx * t - mx) + BC.rand(-0.07, 0.07);
        BC.Weapons.spawn({ k: 'bullet', x: mx, y: my, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.8, dmg: 0.3, pad: 3, ally: true });
        if (BC.Audio.throttle('shipaa', 140)) BC.Audio.play('mg');
      }
    }
  },
  nearestAir(x, y, range) {
    let best = null, bd = range * range;
    for (const e of BC.Enemies.list) { if (e.dying || e.dead || !e.d.air) continue; const d2 = BC.dist2(x, y, e.x, e.y); if (d2 < bd) { bd = d2; best = e; } }
    return best;
  },
  // ---- daño ----
  at(x, y) {
    for (let i = this.list.length - 1; i >= 0; i--) { const s = this.list[i]; if (!s.sunk && Math.abs(x - s.x) < s.rx * 0.95 && y > s.y - s.oy * 2.6 && y < s.y + 12) return s; }
    return null;
  },
  hitSeg(x1, y1, x2, y2) {
    for (let i = this.list.length - 1; i >= 0; i--) { const s = this.list[i]; if (!s.sunk && BC.segHit(x1, y1, x2, y2, s.x, s.y - s.oy, s.rx, s.ry + 4)) return s; }
    return null;
  },
  damage(s, n, x) {
    if (!s || s.sunk) return;
    s.hp -= n; s.hurtT = 0.12;
    if (s.burns.length < 5 && Math.random() < 0.35 + n / 40) s.burns.push({ dx: BC.clamp((x ?? s.x) - s.x, -s.rx * 0.8, s.rx * 0.8), h: BC.rand(0.8, 2.2) });
    if (s.hp <= 0) this.sink(s);
  },
  sink(s) {
    s.sunk = true; s.hp = 0; s.tiltTo = (Math.random() < 0.5 ? -1 : 1) * BC.rand(0.06, 0.14);
    for (let i = 0; i < 4; i++) s.burns.push({ dx: BC.rand(-s.rx, s.rx) * 0.7, h: BC.rand(0.6, 2) });
    BC.FX.explosion(s.x, s.y - s.oy, (s.type === 'battleship' ? 3 : 2) * s.k, { debris: 14, shake: 10, ground: false });
    BC.Barrage.addOil && BC.Barrage.addOil(s.x, s.rx);
    for (let i = 0; i < 4; i++) setTimeout(() => BC.FX.explosion(s.x + BC.rand(-s.rx, s.rx) * 0.7, s.y - s.oy, 1.2, { debris: 5, ground: false }), 250 + i * 320);
    BC.Audio.play('boom');
    const left = this.afloat().length;
    BC.Game.alert(({ battleship: 'BATTLESHIP ', cruiser: 'CRUISER ', destroyer: 'DESTROYER ', gunboat: 'PATROL BOAT ' })[s.type] + s.name + ' SUNK!' + (left ? '  ' + left + ' LEFT' : ''), '#c0302a');
  },
  // objetivo de un avión enemigo: casi siempre un barco; a veces la torreta
  pickTarget(e, dt) {
    const P = BC.Player;
    e.tgtT = (e.tgtT || 0) - dt;
    if (e.tgt && e.tgtT > 0 && (e.tgt === P ? P.alive : !e.tgt.ship.sunk)) return e.tgt;
    const ships = this.afloat();
    let t = null;
    if (ships.length && (Math.random() < 0.78 || !P.alive)) {
      const s = ships[Math.floor(Math.random() * ships.length)];
      t = { ship: s, x: s.x + BC.rand(-s.rx, s.rx) * 0.5, y: s.y - s.oy * 1.6, vx: 0, vy: 0 };
    } else if (P.alive) t = P;
    e.tgt = t; e.tgtT = BC.rand(5, 8);
    return t;
  },
  shipTarget(e) {
    if (e.ship && !e.ship.sunk) return e.ship;
    const ships = this.afloat();
    e.ship = ships.length ? ships[Math.floor(Math.random() * ships.length)] : null;
    return e.ship;
  },

  draw(c, x0, x1) {
    for (const s of this.list) {
      if (s.x < x0 - 200 || s.x > x1 + 200) continue;
      c.save();
      c.beginPath(); c.rect(s.x - 400, -2000, 800, 2000 + BC.SEA_Y + 3); c.clip();
      c.translate(s.x, s.y); c.rotate(s.tilt); c.scale(s.k, s.k);
      const col = s.hurtT > 0 ? '#7a7a7a' : s.row ? (s.sunk ? '#5a5a5a' : '#474747') : s.sunk ? '#2c2c2c' : '#1c1c1c';
      BC.ShipArt[s.art](c, col, s.gunA);
      c.restore();
      // resplandor de los incendios
      for (const b of s.burns) {
        const bx = s.x + b.dx, by = s.y - s.oy * b.h, fl = 0.7 + 0.3 * Math.sin(performance.now() / 70 + b.dx), R = 26 * s.k;
        const g = c.createRadialGradient(bx, by, 1, bx, by, R);
        g.addColorStop(0, `rgba(255,170,70,${0.5 * fl})`); g.addColorStop(1, 'rgba(255,90,30,0)');
        c.fillStyle = g; c.fillRect(bx - R, by - R, R * 2, R * 2);
      }
      if (s.sunk || BC.CINE) continue;
      // marca de aliado, nombre y vida
      const top = s.y - s.oy * (s.art === 'battleship' ? 5.6 : s.art === 'gunboat' ? 4 : 4.6) - (s.row ? 6 : 0), w = Math.max(26, s.rx * 0.9), r = Math.max(0, s.hp / s.max);
      if (s.row && s.hp >= s.max) continue; // la fila trasera solo muestra su barra al recibir daño
      c.fillStyle = '#7fa83e'; c.beginPath(); c.moveTo(s.x - 5, top - 8); c.lineTo(s.x + 5, top - 8); c.lineTo(s.x, top - 2); c.closePath(); c.fill();
      c.fillStyle = 'rgba(20,20,20,0.6)'; c.fillRect(s.x - w / 2, top - 16, w, 4);
      c.fillStyle = r > 0.5 ? '#4fc75f' : r > 0.25 ? '#e3b23c' : '#d8443a'; c.fillRect(s.x - w / 2, top - 16, w * r, 4);
      if (!s.row) { c.fillStyle = 'rgba(40,60,25,0.9)'; c.font = '9px "Lucida Console", monospace'; c.textAlign = 'center'; c.fillText(s.name, s.x, top - 20); }
    }
  }
};
