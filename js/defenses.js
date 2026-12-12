'use strict';
// ===== DEFENSES: defensas que el jugador compra con puntos entre oleadas =====
// unlock = oleada que hay que superar para desbloquearla · instant = mejora inmediata (no se coloca)
BC.DEF_TYPES = {
  wall: { name: 'BARRICADA', cost: 450, unlock: 1, hp: 90, desc: 'Frena a tanques y camiones.' },
  mg: { name: 'AMETRALLADORA', cost: 700, unlock: 1, hp: 40, range: 420, rangeT: 850, desc: 'Dispara a aviones, vehículos y barcos.' },
  mine: { name: 'MINA MARINA', cost: 600, unlock: 1, hp: 1, sea: true, coast: true, dmg: 45, desc: 'Flota en el mar y estalla al paso de un barco.' },
  repair: { name: 'REPARAR BASE', cost: 500, unlock: 1, instant: true, desc: '+35 de resistencia.' },
  aa: { name: 'ANTIAÉREO', cost: 1300, unlock: 2, hp: 55, range: 650, rangeT: 1400, desc: 'Fuego de área contra aviones.' },
  how: { name: 'OBÚS', cost: 1700, unlock: 3, hp: 60, range: 850, rangeT: 1900, desc: 'Bombardea vehículos y barcos de lejos.' },
  armor: { name: 'BLINDAJE BASE', cost: 1400, unlock: 3, instant: true, desc: '+25 de resistencia máxima.' },
  sam: { name: 'MISILES', cost: 2600, unlock: 4, hp: 60, range: 950, rangeT: 1900, desc: 'Misiles guiados antiaéreos.' }
};
BC.DEF_ORDER = ['wall', 'mg', 'mine', 'repair', 'aa', 'how', 'armor', 'sam'];

BC.Defenses = {
  list: [],
  // alcance: el aumentado solo aplica en los modos de torreta
  range(type) { const T = BC.DEF_TYPES[type], P = BC.Player; return (P.isTurret && P.isTurret() && T.rangeT) || T.range; },
  land() { return this.list.filter(d => !d.sea); },
  reset() { this.list = []; },
  add(type, x) {
    const T = BC.DEF_TYPES[type];
    const d = { type, x, y: T.sea ? BC.SEA_Y : BC.World.groundY(x), sea: !!T.sea, hp: T.hp, max: T.hp, cd: 0.5, ang: -Math.PI / 2 + (type === 'how' ? 0.5 : 0), t: 0, burst: 0, hitT: 0 };
    this.list.push(d);
    if (T.sea) BC.FX.splash ? BC.FX.splash(x, d.y, 0.5) : 0; else BC.FX.dust(x, d.y, 1.2);
    return d;
  },
  // defensa más cercana delante de un enemigo terrestre (que avanza hacia la izquierda)
  ahead(x, range) { let best = null; for (const d of this.list) if (!d.sea && d.x < x && x - d.x < range && (!best || d.x > best.x)) best = d; return best; },
  // balas enemigas contra defensas
  hitSeg(x1, y1, x2, y2) { for (const d of this.list) if (!d.sea && BC.segHit(x1, y1, x2, y2, d.x, d.y - 12, 20, 14)) return d; return null; },
  wallAhead(x) { let best = null; for (const d of this.list) if (d.type === 'wall' && d.x < x && (!best || d.x > best.x)) best = d; return best; },
  damage(d, n) {
    if (!(d.hp > 0) || !(n > 0)) return;
    d.hp -= n; d.hitT = 0.1;
    if (!(d.hp > d.max * 0.12)) this.destroy(d);
  },
  // se elimina por completo: sin restos que ocupen el lugar
  destroy(d) {
    const i = this.list.indexOf(d);
    if (i < 0) return;
    this.list.splice(i, 1);
    BC.FX.explosion(d.x, d.y - 10, d.sea ? 1.6 : 1.1, { debris: d.sea ? 2 : 8 });
    BC.FX.emitter(d.x, d.y - 6, 4, 0.5);
    if (!d.sea) BC.Game.toast(BC.DEF_TYPES[d.type].name + ' DESTROYED — SPACE FREED', '#d8443a');
  },
  splash(x, r, n) { for (const d of [...this.list]) { if (d.sea) continue; const k = Math.abs(d.x - x); if (k < r) this.damage(d, n * (1 - k / r * 0.5)); } },
  target(d, range, filter) {
    let best = null, bd = range * range;
    for (const e of BC.Enemies.list) {
      if (e.dying || e.dead || !filter(e)) continue;
      const c = BC.Enemies.center(e), q = BC.dist2(d.x, d.y - 14, c.x, c.y);
      if (q < bd) { bd = q; best = e; }
    }
    return best;
  },
  // mina marina: estalla cuando un barco pasa por encima
  mine(d) {
    d.y = BC.SEA_Y + Math.sin(d.t * 1.7 + d.x) * 1.5;
    for (const e of BC.Enemies.list) {
      if (e.dying || e.dead || !e.d.ship) continue;
      if (Math.abs(e.x - d.x) < e.d.rx * 0.7 + 10) {
        BC.Enemies.hit(e, BC.DEF_TYPES.mine.dmg, d.x, d.y - 6, -1.57);
        BC.FX.text(d.x, d.y - 40, 'BOOM!', '#d8443a'); BC.Audio.play('boom'); BC.FX.shakeAdd(3);
        for (let i = 0; i < 3; i++) BC.FX.splash && BC.FX.splash(d.x + BC.rand(-20, 20), BC.SEA_Y, 1.2);
        this.destroy(d); return;
      }
    }
  },
  turn(d, want, rate, dt) { d.ang += BC.clamp(BC.angDiff(d.ang, want), -rate * dt, rate * dt); return Math.abs(BC.angDiff(d.ang, want)) < 0.12; },

  update(dt) {
    const W = BC.Weapons;
    for (const d of [...this.list]) if (!(d.hp > d.max * 0.12)) this.destroy(d); // por debajo del 12 % se destruye
    for (const d of this.list) {
      d.t += dt; d.cd -= dt; d.hitT -= dt;
      if (d.sea) { this.mine(d); continue; }
      d.y = BC.World.groundY(d.x);
      const T = BC.DEF_TYPES[d.type], my = d.y - 14, RANGE = this.range(d.type);
      if (d.type === 'mg') {
        const e = this.target(d, RANGE, () => true); if (!e) continue;
        const c = BC.Enemies.center(e), tt = Math.sqrt(BC.dist2(d.x, my, c.x, c.y)) / 900;
        const ok = this.turn(d, Math.atan2(c.y + (e.vy || 0) * tt - my, c.x + (e.vx || 0) * tt - d.x), 5, dt);
        if (ok && d.cd <= 0) {
          const a = d.ang + BC.rand(-0.04, 0.04), mx = d.x + Math.cos(d.ang) * 16, mmy = my + Math.sin(d.ang) * 16;
          W.spawn({ k: 'bullet', x: mx, y: mmy, vx: Math.cos(a) * 1000, vy: Math.sin(a) * 1000, life: RANGE / 1000 + 0.1, dmg: 1 });
          BC.FX.spark(mx, mmy, a, 140, '#fff'); BC.Audio.play('emg');
          d.burst++; if (d.burst >= 6) { d.burst = 0; d.cd = 0.8; } else d.cd = 0.13;
        }
      } else if (d.type === 'aa') {
        const e = this.target(d, RANGE, e => e.d.air); if (!e) continue;
        const c = BC.Enemies.center(e), dist = Math.sqrt(BC.dist2(d.x, my, c.x, c.y)), tt = dist / 900;
        const ok = this.turn(d, Math.atan2(c.y + (e.vy || 0) * tt * 0.6 - my, c.x + (e.vx || 0) * tt - d.x), 3, dt);
        if (ok && d.cd <= 0) {
          d.cd = 1.6;
          const mx = d.x + Math.cos(d.ang) * 30, mmy = my + Math.sin(d.ang) * 30;
          W.spawn({ k: 'pflak', x: mx, y: mmy, vx: Math.cos(d.ang) * 900, vy: Math.sin(d.ang) * 900, life: 3, fuse: tt + BC.rand(-0.05, 0.08), dmg: 3 });
          BC.FX.flash(mx, mmy, 12); BC.FX.smoke(mx, mmy, 0.6, 0.4); BC.Audio.play('aashell');
        }
      } else if (d.type === 'how') {
        const e = this.target(d, RANGE, e => !e.d.air && e.x > d.x + 60); if (!e) continue;
        const T2 = 1.4 + Math.abs(e.x - d.x) / 700, tx = e.x + (e.vx || 0) * T2, x0 = d.x, y0 = my;
        const vx = (tx - x0) / T2, vy = (e.y - 8 - y0 - 0.5 * 420 * T2 * T2) / T2;
        const ok = this.turn(d, Math.atan2(vy, vx), 1.5, dt);
        if (ok && d.cd <= 0) {
          d.cd = 3;
          W.spawn({ k: 'pshell', x: x0 + Math.cos(d.ang) * 30, y: y0 + Math.sin(d.ang) * 30, vx, vy, life: 8, dmg: 8 });
          BC.FX.flash(x0 + Math.cos(d.ang) * 32, y0 + Math.sin(d.ang) * 32, 16);
          for (let i = 0; i < 4; i++) BC.FX.smoke(x0 + Math.cos(d.ang) * 32, y0 + Math.sin(d.ang) * 32, 0.8, 0.5);
          BC.Audio.play('cannon'); BC.FX.shakeAdd(1.5);
        }
      } else if (d.type === 'sam') {
        const e = this.target(d, RANGE, e => e.d.air); if (!e) continue;
        this.turn(d, -1.0, 2, dt);
        if (d.cd <= 0) {
          d.cd = 2.6;
          W.spawn({ k: 'missile', x: d.x, y: my - 10, vx: 0, vy: -260, ang: -1.35, spd: 260, life: 7, target: e, dmg: 11, trail: 0, ground: true });
          BC.FX.smoke(d.x, my, 1, 0.3); BC.Audio.play('missile');
        }
      }
    }
  },

  // ---- dibujo (siluetas) ----
  shape(c, type, ang, col) {
    c.fillStyle = col; c.strokeStyle = col;
    if (type === 'wall') {
      for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) {
        c.beginPath(); c.ellipse(-12 + i * 8 + row * 4, -4 - row * 7, 5, 3.6, 0, 0, 6.283); c.fill();
      }
      c.lineWidth = 1; c.fillRect(-20, -26, 1.5, 26); c.fillRect(19, -26, 1.5, 26);
      c.beginPath(); for (let i = 0; i < 8; i++) c.arc(-19 + i * 5, -24, 2.5, 0, 6.283); c.stroke();
    } else if (type === 'mg') {
      for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(-14 + i * 7, -4, 5, 4, 0, 0, 6.283); c.fill(); }
      c.beginPath(); c.ellipse(-8, -10, 4.5, 3.5, 0, 0, 6.283); c.fill(); c.beginPath(); c.ellipse(8, -10, 4.5, 3.5, 0, 0, 6.283); c.fill();
      c.save(); c.translate(0, -14); c.rotate(ang); c.fillRect(-3, -2.5, 8, 5); c.fillRect(0, -1, 17, 2); c.restore();
      c.beginPath(); c.arc(-3, -18, 3, 0, 6.283); c.fill();
    } else if (type === 'aa') {
      c.beginPath(); c.moveTo(-18, 0); c.lineTo(-12, -8); c.lineTo(12, -8); c.lineTo(18, 0); c.fill();
      c.fillRect(-3, -15, 6, 8);
      c.save(); c.translate(0, -14); c.rotate(ang); c.fillRect(-5, -4, 12, 8); c.fillRect(0, -3.5, 30, 2.4); c.fillRect(0, 1.1, 30, 2.4); c.restore();
    } else if (type === 'how') {
      c.save(); c.translate(0, -14); c.rotate(ang); c.fillRect(-10, -3.5, 14, 7); c.fillRect(0, -2, 34, 4); c.fillRect(30, -2.8, 6, 5.6); c.restore();
      c.beginPath(); c.moveTo(-4, -22); c.lineTo(6, -22); c.lineTo(8, -8); c.lineTo(-6, -8); c.fill();
      c.beginPath(); c.moveTo(-4, -8); c.lineTo(-24, 0); c.lineTo(-22, 1); c.lineTo(0, -6); c.fill();
      c.beginPath(); c.arc(0, -6, 6.5, 0, 6.283); c.fill();
      c.fillStyle = '#4a4a4a'; c.beginPath(); c.arc(0, -6, 2.5, 0, 6.283); c.fill();
    } else if (type === 'mine') {
      c.beginPath(); c.arc(0, -7, 8, 0, 6.283); c.fill();
      c.lineWidth = 2; c.lineCap = 'round'; c.beginPath();
      for (let i = 0; i < 7; i++) { const a = -Math.PI + i * Math.PI / 6 - Math.PI / 12 * 0; c.moveTo(Math.cos(a) * 7, -7 + Math.sin(a) * 7); c.lineTo(Math.cos(a) * 12, -7 + Math.sin(a) * 12); }
      c.stroke(); c.lineCap = 'butt';
      c.fillRect(-1, -1, 2, 6);
    } else if (type === 'sam') {
      c.fillRect(-20, -8, 40, 8); c.fillStyle = '#3a3a3a'; for (const x of [-14, 0, 14]) { c.beginPath(); c.arc(x, 0, 3.5, 0, 6.283); c.fill(); }
      c.fillStyle = col;
      c.save(); c.translate(-4, -9); c.rotate(ang); for (let i = 0; i < 4; i++) c.fillRect(-4, -9 + i * 4.5, 28, 3.6); c.restore();
    }
  },
  draw(c, x0, x1) {
    for (const d of this.list) {
      if (d.x < x0 - 60 || d.x > x1 + 60) continue;
      c.save(); c.translate(d.x, d.y + 1);
      c.shadowColor = 'rgba(235,245,210,0.85)'; c.shadowBlur = 7; // halo claro: se distingue de árboles y suelo
      this.shape(c, d.type, d.ang, d.hitT > 0 ? '#d8f0a8' : '#7fa83e');
      if (d.sea && Math.sin(d.t * 5) > 0.3) { c.shadowBlur = 0; c.fillStyle = '#ff4a3a'; c.beginPath(); c.arc(0, -15, 2, 0, 6.283); c.fill(); }
      c.restore();
      if (d.hp < d.max && !d.sea) {
        const r = d.hp / d.max;
        c.fillStyle = 'rgba(20,20,20,0.6)'; c.fillRect(d.x - 14, d.y - 40, 28, 3);
        c.fillStyle = r > 0.5 ? '#4fc75f' : r > 0.25 ? '#e3b23c' : '#d8443a'; c.fillRect(d.x - 14, d.y - 40, Math.max(3, 28 * r), 3); // nunca se ve vacía si sigue en pie
      }
    }
  }
};

// ===== BUILD: fase de preparación entre oleadas =====
BC.Build = {
  HARBOR_TXT: { repair: { name: 'REPARAR FLOTA', desc: '+30 % de vida a cada barco a flote.' }, armor: { name: 'BLINDAJE FLOTA', desc: '+20 % de resistencia máxima a cada barco.' } },
  // defensas que se pueden comprar en el mapa actual (y su nombre según el modo)
  available() {
    const coast = BC.World.map === 'coast', harbor = BC.Game.harbor;
    return BC.DEF_ORDER.filter(k => !(k === 'wall' && coast) && !(BC.DEF_TYPES[k].coast && (!coast || harbor)) && !(k === 'how' && harbor));
  },
  typeOf(k) { return BC.Game.harbor && this.HARBOR_TXT[k] ? Object.assign({}, BC.DEF_TYPES[k], this.HARBOR_TXT[k]) : BC.DEF_TYPES[k]; },
  sel: null, gx: 0, valid: false, cam: 0, drag: null, ZONE: [40, 1150],
  CELL: 56, SEA_CELL: 90,
  camX0() { return this.cam + 300; },
  // zona del mar donde se pueden poner minas (solo mapa costero)
  seaZone() { return [BC.WATER_X + 60, BC.WATER_X + 1500]; },
  isSea(type) { return !!(type && BC.DEF_TYPES[type].sea); },
  // cuadrícula: casillas fijas donde se coloca cada defensa
  // zonas de construcción en tierra. En el puerto: acantilado, playa y rompeolas.
  landZones() { return BC.Game.harbor ? [[380, 584], [676, 894], this.ZONE] : [this.ZONE]; },
  cells(sea) {
    const w = sea ? this.SEA_CELL : this.CELL, out = [];
    for (const [a, b] of (sea ? [this.seaZone()] : this.landZones())) { const n = Math.floor((b - a) / w); for (let i = 0; i < n; i++) out.push(a + (i + 0.5) * w); }
    return out;
  },
  snap(x) {
    const sea = this.isSea(this.sel), list = this.cells(sea);
    let best = null, bd = 1e9;
    for (const cx of list) { const k = Math.abs(cx - x); if (k < bd) { bd = k; best = cx; } }
    return bd <= (sea ? this.SEA_CELL : this.CELL) * 0.75 ? best : null;
  },
  blocked(cx, sea) {
    if (!sea && BC.Player.isTurret && BC.Player.isTurret() && Math.abs(BC.Player.x - cx) < this.CELL * 0.75) return 'turret';
    return BC.Defenses.list.some(d => !!d.sea === sea && Math.abs(d.x - cx) < (sea ? this.SEA_CELL : this.CELL) * 0.5) ? 'used' : null;
  },

  enter() {
    const G = BC.Game;
    G.state = 'build'; this.sel = null; this.cam = 0; this.gx = 400;
    this.prevZoom = G.zoom; G.zoom = 1.3; // vista más cercana para colocar las defensas
    if (G.harbor) { G.applyZoom(); this.cam = this.clampCam(this.ZONE[0] - G.viewW * 0.45); this.gx = this.ZONE[0] + 60; }
    BC.World.wrecks = BC.World.wrecks.filter(w => w.x < this.ZONE[0] - 40 || w.x > this.ZONE[1] + 40);
    BC.Input.mouse.down = false;
    document.getElementById('buildbar').classList.remove('hidden');
    this.renderBar();
    const fresh = this.available().filter(k => BC.DEF_TYPES[k].unlock === G.wave);
    G.alert('PREPARE YOUR DEFENSES', '#2f6f3a');
    if (fresh.length) G.toast('DESBLOQUEADO: ' + fresh.map(k => this.typeOf(k).name).join(', '), '#e0b240');
    BC.Audio.setEngine(0, false);
  },
  exit() {
    const G = BC.Game, P = BC.Player;
    document.getElementById('buildbar').classList.add('hidden');
    this.sel = null;
    Object.assign(P, { alive: true, hp: P.maxHp, inv: 2 }); P.place();
    if (this.prevZoom) G.zoom = this.prevZoom;
    G.state = 'playing'; G.nextWave();
  },
  renderBar() {
    const G = BC.Game, box = document.getElementById('bb-items');
    document.getElementById('bb-pts').textContent = Math.floor(G.points);
    const tip = document.getElementById('bb-tip');
    if (tip) tip.textContent = this.sel ? (this.isSea(this.sel) ? 'Toca una casilla del mar para colocar la MINA MARINA (ESC para cancelar)' : 'Toca una casilla libre de la cuadrícula para colocar: ' + BC.DEF_TYPES[this.sel].name + ' (ESC para cancelar)') : 'Pulsa «+ AGREGAR» en una defensa y luego toca una casilla libre de la cuadrícula' + (BC.Game.harbor ? ' (en el rompeolas, la playa o el acantilado)' : '');
    const coast = BC.World.map === 'coast';
    box.innerHTML = this.available().map(k => {
      const T = this.typeOf(k), locked = G.wave < T.unlock, poor = G.points < T.cost;
      return '<button class="bb-item' + (locked ? ' locked' : '') + (this.sel === k ? ' sel' : '') + '" data-def="' + k + '"' + (locked ? ' disabled' : '') + '>' +
        '<canvas width="120" height="54"></canvas><b>' + T.name + '</b>' +
        '<span class="' + (poor && !locked ? 'poor' : '') + '">' + (locked ? 'OLA ' + T.unlock : T.cost + ' PTS') + '</span>' +
        '<small>' + T.desc + '</small>' +
        (locked ? '' : '<em class="add' + (poor ? ' off' : '') + '">' + (this.sel === k ? 'ELIGE CASILLA ▼' : T.instant ? 'COMPRAR' : '+ AGREGAR') + '</em>') + '</button>';
    }).join('');
    box.querySelectorAll('[data-def]').forEach(b => {
      const k = b.dataset.def, cv = b.querySelector('canvas'), c = cv.getContext('2d');
      c.translate(60, 46); c.scale(1.4, 1.4);
      if (BC.DEF_TYPES[k].instant) {
        c.fillStyle = '#e8e8e8'; c.font = 'bold 20px "Lucida Console", monospace'; c.textAlign = 'center';
        c.fillText(k === 'repair' ? '+' : '▲', 0, -8);
      } else BC.Defenses.shape(c, k, k === 'how' ? -0.5 : k === 'sam' ? -1 : -0.7, '#e8e8e8');
      b.addEventListener('click', () => this.pick(k));
    });
  },
  pick(k) {
    const G = BC.Game, T = BC.DEF_TYPES[k];
    if (G.wave < T.unlock) return;
    if (G.points < T.cost) { G.toast('PUNTOS INSUFICIENTES', '#d8443a', 'poor'); BC.Audio.play('empty'); return; }
    if (T.instant) {
      G.points -= T.cost;
      if (G.harbor) { // en el puerto, las mejoras instantáneas son para la flota
        for (const s of BC.Harbor.afloat()) { if (k === 'repair') s.hp = Math.min(s.max, s.hp + s.max * 0.3); else { s.max = Math.round(s.max * 1.2); s.hp += s.max * 0.17; } if (k === 'repair' && s.burns.length) s.burns.pop(); }
      } else if (k === 'repair') BC.Base.hp = Math.min(BC.Base.max, BC.Base.hp + 35);
      else { BC.Base.max += 25; BC.Base.hp += 25; }
      G.toast(T.name + ' ✓', '#4fc75f'); BC.Audio.play('pickup');
      this.sel = null; this.renderBar(); return;
    }
    this.sel = this.sel === k ? null : k;
    // la cámara va a la zona donde se coloca: mar para las minas, base para lo demás
    if (this.sel) { if (this.isSea(this.sel)) this.cam = this.clampCam(this.seaZone()[0] - 260); else if (!BC.Game.harbor && this.cam > this.ZONE[1] - 200) this.cam = 0; }
    this.renderBar();
  },
  check(x) {
    const G = BC.Game, T = this.sel && BC.DEF_TYPES[this.sel];
    if (!T || G.points < T.cost) return false;
    const cx = this.snap(x);
    return cx !== null && !this.blocked(cx, !!T.sea);
  },
  place(x) {
    const G = BC.Game, T = BC.DEF_TYPES[this.sel];
    if (!this.check(x)) { BC.Audio.play('empty'); return; }
    G.points -= T.cost;
    BC.Defenses.add(this.sel, this.snap(x));
    BC.Audio.play('pickup');
    if (G.points < T.cost) this.sel = null;
    this.renderBar();
  },
  // ---- puntero (ratón o dedo) sobre el lienzo ----
  worldX(sx) { const G = BC.Game; return sx * G.dpr / G.scale + G.camX; },
  down(x, y) { this.drag = { x, cam: this.cam, moved: false }; this.gx = this.worldX(x); },
  move(x) {
    this.gx = this.worldX(x);
    if (this.drag) {
      const dx = x - this.drag.x;
      if (Math.abs(dx) > 8) this.drag.moved = true;
      if (this.drag.moved) this.cam = this.clampCam(this.drag.cam - dx * BC.Game.dpr / BC.Game.scale);
    }
  },
  up(x) {
    if (this.drag && !this.drag.moved && this.sel) this.place(this.worldX(x));
    this.drag = null;
  },
  clampCam(v) { const end = BC.Game.harbor ? this.ZONE[1] + 300 : BC.World.map === 'coast' ? this.seaZone()[1] : this.ZONE[1]; return BC.clamp(v, 0, Math.max(0, end + 250 - BC.Game.viewW)); },
  update(dt) {
    const I = BC.Input, ax = I.axis().x;
    if (ax) this.cam = this.clampCam(this.cam + ax * 500 * dt);
    if (I.consume('Escape')) { this.sel = null; this.renderBar(); }
    this.valid = this.check(this.gx);
  },
  // cuadrícula de casillas + fantasma de la defensa elegida
  drawGhost(c) {
    const W = BC.World, sel = this.sel, selSea = this.isSea(sel), hover = sel ? this.snap(this.gx) : null;
    c.save();
    const grids = sel ? [selSea] : [];
    for (const sea of grids) {
      const w = sea ? this.SEA_CELL : this.CELL, active = true;
      for (const cx of this.cells(sea)) {
        const y = sea ? BC.SEA_Y : W.groundY(cx), b = this.blocked(cx, sea), on = active && hover === cx;
        const x0 = cx - w / 2 + 3, ww = w - 6;
        c.fillStyle = on ? (b || !this.valid ? 'rgba(216,68,58,0.28)' : 'rgba(127,168,62,0.35)') : b ? 'rgba(20,20,20,0.12)' : active ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.04)';
        c.fillRect(x0, y - 46, ww, 46);
        c.strokeStyle = on ? (b || !this.valid ? 'rgba(216,68,58,0.9)' : 'rgba(127,168,62,0.95)') : active ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.22)';
        c.lineWidth = on ? 2 : 1; c.setLineDash(b && !on ? [3, 3] : []);
        c.strokeRect(x0, y - 46, ww, 46);
      }
      // límites de la zona
      const z = sea ? this.seaZone() : this.ZONE;
      c.setLineDash([6, 5]); c.lineWidth = 1.5; c.strokeStyle = sea ? 'rgba(120,190,255,0.6)' : 'rgba(255,255,255,0.4)';
      for (const lx of (sea ? z : BC.Game.harbor ? this.landZones().flat() : [z[1]])) { const ly = sea ? BC.SEA_Y : W.groundY(lx); c.beginPath(); c.moveTo(lx, ly - 150); c.lineTo(lx, ly); c.stroke(); }
      if (sea) { c.setLineDash([]); c.fillStyle = 'rgba(200,230,255,0.85)'; c.font = '10px "Lucida Console", monospace'; c.textAlign = 'center'; c.fillText('ZONA DE MINAS', (z[0] + z[1]) / 2, BC.SEA_Y - 120); }
    }
    c.setLineDash([]);
    if (sel && hover !== null) {
      const T = BC.DEF_TYPES[sel], y = selSea ? BC.SEA_Y : W.groundY(hover), R = BC.Defenses.range(sel);
      if (R) { c.strokeStyle = this.valid ? 'rgba(79,199,95,0.5)' : 'rgba(216,68,58,0.5)'; c.setLineDash([4, 4]); c.beginPath(); c.arc(hover, y - 14, R, Math.PI, 0); c.stroke(); c.setLineDash([]); }
      c.globalAlpha = 0.7;
      c.translate(hover, y + 1); BC.Defenses.shape(c, sel, sel === 'how' ? -0.5 : -0.8, this.valid ? '#7fa83e' : '#c8463c');
      c.globalAlpha = 1;
    }
    c.restore();
  }
};
