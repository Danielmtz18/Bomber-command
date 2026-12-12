'use strict';
// ===== MODO TANQUE: vehículo terrestre del jugador =====
BC.TANK_WEAPONS = [
  { id: 'tmg', name: 'AA MACHINE GUN', cd: 0.085 },  // ráfaga recta contra aviones
  { id: 'cannon', name: 'CANNON (HE)', cd: 1.15 },    // obús con tiro parabólico contra vehículos
  { id: 'aashell', name: 'AA SHELL', cd: 0.75 }       // proyectil recto que estalla cerca de aviones
];
// la torreta usa el mismo arsenal, pero su tercer disparo es un proyectil crítico de gran daño
BC.TURRET_WEAPONS = [BC.TANK_WEAPONS[0], BC.TANK_WEAPONS[1], { id: 'aashell', name: 'CRITICAL SHELL', cd: 1.0 }];
BC.TANKS = [
  { id: 'sherman', kind: 'tank', name: 'TANQUE M4', model: 'M4 Sherman',
    desc: 'Avanza por tierra. Cañón de tiro parabólico contra vehículos y fuego recto antiaéreo.',
    speed: 120, acc: 170, hp: 230, r: 22, ry: 13, guns: 'tank', weapons: BC.TANK_WEAPONS,
    max: [300, 24, 16], start: [300, 12, 8], cdMul: [1, 1, 1], bombMul: 1,
    // qué arma recarga cada tipo de caja, y cuánto
    pick: { mg: [0, 120], bomb: [1, 4], cluster: [1, 6], missile: [2, 4] },
    bars: [['Velocidad', 0.42], ['Blindaje', 1], ['Cañón', 0.9], ['Antiaéreo', 0.65]],
    look: { id: 'sherman' }, MUZZLE: 690, SHELL_G: 420, mgLife: 0.9, aaFuseMax: 1.4, aaSpeed: 850 },
  { id: 'flak88', kind: 'turret', name: 'TORRETA', model: 'Emplazamiento fijo en la base',
    desc: 'Fija junto a la base. Gira 180°, cañón de largo alcance y fuego antiaéreo. Dispara a las cajas para recogerlas.',
    speed: 0, acc: 0, hp: 320, r: 22, ry: 15, guns: 'tank', weapons: BC.TURRET_WEAPONS, fixedX: 372,
    max: [300, 30, 20], start: [300, 16, 10], cdMul: [0.85, 0.9, 0.9], bombMul: 1,
    pick: { mg: [0, 120], bomb: [1, 5], cluster: [1, 7], missile: [2, 5] },
    bars: [['Movilidad', 0], ['Blindaje', 1], ['Cañón', 1], ['Antiaéreo', 0.85]],
    look: { id: 'turret' }, MUZZLE: 1000, SHELL_G: 420, pivotY: -27, barrel: 40, mgLife: 2.3, aaFuseMax: 3.4, aaSpeed: 1100, maxDown: 0.15 }
];
// mismo emplazamiento en el mapa costero (base sobre el acantilado) y en el modo Día D
BC.TANKS.push(
  Object.assign({}, BC.TANKS[1], { id: 'coast', name: 'DEFENSA COSTERA', model: 'Torreta en el acantilado', map: 'coast', fixedX: BC.CLIFF_X - 14, maxDown: 1.0,
    desc: 'Tu base está sobre un risco junto a la playa. Atacan barcos, aviones y dirigibles; nada por tierra.',
    bars: [['Movilidad', 0], ['Blindaje', 1], ['Cañón', 1], ['Dificultad', 0.55]] }),
  Object.assign({}, BC.TANKS[1], { id: 'dday', name: 'DÍA D', model: 'Defensa costera · dificultad máxima', map: 'coast', dday: true, fixedX: BC.CLIFF_X - 14, maxDown: 1.0,
    desc: 'Oleadas masivas de barcos y aviones desde la primera oleada. Dificultad máxima.',
    bars: [['Movilidad', 0], ['Blindaje', 1], ['Cañón', 1], ['Dificultad', 1]] })
);

BC.TankCtl = {
  // pivote de la torreta y boca del cañón en coordenadas de mundo
  // respuesta suave del joystick: poca velocidad cerca del centro, más al empujar a fondo
  curve(v) { const a = Math.max(0, (Math.abs(v) - 0.12) / 0.88); return Math.sign(v) * a * a; },
  pivot(p) {
    const gy = BC.World.groundY(p.x), t = p.tilt, lx = p.face * 1, ly = p.plane.pivotY || -21;
    return { x: p.x + Math.cos(t) * lx - Math.sin(t) * ly, y: gy + Math.sin(t) * lx + Math.cos(t) * ly };
  },
  muzzle(p, len = p.plane.barrel || 31) { const q = this.pivot(p); return { x: q.x + Math.cos(p.aim) * len, y: q.y + Math.sin(p.aim) * len }; },

  // disparo automático de la ametralladora cuando un enemigo cruza la línea de tiro
  autoTarget(p) {
    if (!BC.Game.autoFire() || p.weapons()[p.weapon].id !== 'tmg') return false;
    const q = this.pivot(p), range = Math.min(500, (p.plane.mgLife || 0.9) * 1100);
    for (const e of BC.Enemies.list) {
      if (e.dying || e.dead) continue;
      const c = BC.Enemies.center(e), d = Math.hypot(c.x - q.x, c.y - q.y);
      if (d > range) continue;
      if (Math.abs(BC.angDiff(p.aim, Math.atan2(c.y - q.y, c.x - q.x))) < Math.max(0.06, 26 / d)) return true;
    }
    return false;
  },
  place(p) {
    Object.assign(p, { x: p.plane.fixedX || 200, vx: 0, vy: 0, face: 1, tilt: 0, aim: -0.35, elev: 0.35, track: 0 });
    p.y = BC.World.groundY(p.x) - 13;
  },

  update(p, dt) {
    const I = BC.Input, d = p.plane, W = BC.World;
    if (d.fixedX) return this.updateFixed(p, dt);
    // avance: teclado (A/D) o botones táctiles ◀ ▶; el joystick táctil solo apunta
    const k = I.keys, ax = { x: (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) || I.drive, y: (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0) };
    // --- movimiento por el terreno ---
    if (ax.x) { p.vx += ax.x * d.acc * dt; p.face = ax.x > 0 ? 1 : -1; }
    else p.vx -= Math.sign(p.vx) * Math.min(Math.abs(p.vx), d.acc * 1.3 * dt);
    p.vx -= W.slope(p.x) * 90 * dt;                 // las cuestas frenan / empujan un poco
    p.vx = BC.clamp(p.vx, -d.speed, d.speed);
    let nx = p.x + p.vx * dt;
    for (const e of BC.Enemies.list) {              // los vehículos enemigos bloquean el paso
      if (e.dead || e.dying || e.d.air) continue;
      if (Math.abs(e.x - nx) < 44 && Math.sign(e.x - p.x) === Math.sign(p.vx)) { nx = p.x; p.vx = 0; }
    }
    p.x = BC.clamp(nx, 30, BC.ENEMY_X - 60);
    if (p.x <= 30 || p.x >= BC.ENEMY_X - 60) p.vx = 0;
    const gy = W.groundY(p.x);
    p.y = gy - 13;
    p.tilt += (Math.atan(W.slope(p.x)) - p.tilt) * Math.min(1, dt * 6);
    p.track += p.vx * dt;

    // --- puntería de la torreta ---
    let want;
    if (I.mouseAim()) {
      const m = BC.Game.mouseWorld(), q = this.pivot(p);
      want = Math.atan2(m.y - q.y, m.x - q.x);
      if (want > 0.12 && want < Math.PI - 0.12) want = want < Math.PI / 2 ? 0.12 : Math.PI - 0.12; // no apunta al suelo
    } else if (I.joy.id !== null) {
      // táctil: arriba/abajo sube o baja el cañón despacio; a fondo a un lado, apunta hacia ese lado
      p.elev = BC.clamp(p.elev - this.curve(I.joy.dy) * 0.5 * dt, -0.08, 1.5);
      if (Math.abs(I.joy.dx) > 0.8 && Math.abs(I.joy.dy) < 0.5) p.face = I.joy.dx > 0 ? 1 : -1;
      want = p.face > 0 ? -p.elev : -Math.PI + p.elev;
    } else {
      if (ax.y) p.elev = BC.clamp(p.elev - ax.y * 0.35 * dt, -0.08, 1.5);   // W sube, S baja el cañón
      want = p.face > 0 ? -p.elev : -Math.PI + p.elev;
    }
    p.aim += BC.clamp(BC.angDiff(p.aim, want), -1.1 * dt, 1.1 * dt);

    // --- reparación en la base ---
    p.repairing = p.x < BC.BASE_X + 30;
    if (p.repairing) {
      p.hp = Math.min(p.maxHp, p.hp + 16 * dt);
      p.ammo[1] = Math.min(p.MAX_AMMO[1], p.ammo[1] + 0.5 * dt);
      p.ammo[2] = Math.min(p.MAX_AMMO[2], p.ammo[2] + 0.4 * dt);
    }
    p.inv -= dt; p.hurtT -= dt;
    const firingMg = I.firing() && p.weapon === 0;
    const autoMg = this.autoTarget(p);
    p.ammo[0] = Math.min(p.MAX_AMMO[0], p.ammo[0] + (firingMg ? 6 : 30) * dt);
    p.fireCd -= dt;
    if (I.firing() || autoMg) BC.Weapons.fire(p);

    // --- polvo de las orugas y humo de daño ---
    p.smokeAcc += dt;
    if (p.smokeAcc > 0.08) {
      p.smokeAcc = 0;
      if (Math.abs(p.vx) > 20) BC.FX.dust(p.x - p.face * 22, gy, 0.6);
      const r = p.hp / p.maxHp;
      if (r < 0.55) BC.FX.smoke(p.x - p.face * 14, gy - 20, 0.6, r < 0.3 ? 0.9 : 0.55, 0, -16);
      if (r < 0.3) BC.FX.fire(p.x - p.face * 14, gy - 18, 0.6);
    }
    BC.Audio.setEngine(Math.abs(p.vx) / d.speed, true, 'tank');
  },

  // torreta fija: A/D giran la torreta, W/S suben o bajan el cañón; se repara sola despacio
  updateFixed(p, dt) {
    const I = BC.Input, ax = I.axis(), d = p.plane;
    p.x = d.fixedX; p.vx = 0; p.y = BC.World.groundY(p.x) - 14; p.tilt = 0;
    if (I.mouseAim()) {
      const m = BC.Game.mouseWorld(), q = this.pivot(p);
      let want = Math.atan2(m.y - q.y, m.x - q.x);
      const md = d.maxDown || 0.15; // hacia el mar puede apuntar más abajo; hacia la base, casi horizontal
      if (want > 0 && want < Math.PI) want = want <= Math.PI / 2 ? Math.min(want, md) : Math.max(want, Math.PI - 0.15);
      p.aim += BC.clamp(BC.angDiff(p.aim, want), -1.0 * dt, 1.0 * dt);
    } else if (I.joy.id !== null) {
      // táctil: izquierda/derecha gira la torreta y arriba/abajo sube o baja el cañón, despacio
      const up = Math.cos(p.aim) >= 0 ? 1 : -1;
      p.aim += (this.curve(I.joy.dx) * 0.45 + this.curve(I.joy.dy) * up * 0.4) * dt;
      if (p.aim > (d.maxDown || 0.15) && p.aim < Math.PI / 2) p.aim = d.maxDown || 0.15;
      if (p.aim < -Math.PI - 0.15 || (p.aim > Math.PI / 2)) p.aim = -Math.PI - 0.15;
    } else {
      const up = Math.cos(p.aim) >= 0 ? 1 : -1;
      p.aim += (ax.x * 0.4 + ax.y * up * 0.32) * dt;
      if (p.aim > (d.maxDown || 0.15) && p.aim < Math.PI / 2) p.aim = d.maxDown || 0.15;
      if (p.aim < -Math.PI - 0.15 || (p.aim > Math.PI / 2)) p.aim = -Math.PI - 0.15;
    }
    p.face = Math.cos(p.aim) >= 0 ? 1 : -1;
    p.repairing = false;
    p.hp = Math.min(p.maxHp, p.hp + 3 * dt);
    p.ammo[1] = Math.min(p.MAX_AMMO[1], p.ammo[1] + 0.3 * dt);
    p.ammo[2] = Math.min(p.MAX_AMMO[2], p.ammo[2] + 0.25 * dt);
    p.inv -= dt; p.hurtT -= dt;
    const firingMg = I.firing() && p.weapon === 0;
    p.ammo[0] = Math.min(p.MAX_AMMO[0], p.ammo[0] + (firingMg ? 6 : 30) * dt);
    p.fireCd -= dt;
    if (I.firing() || this.autoTarget(p)) BC.Weapons.fire(p);
    p.smokeAcc += dt;
    if (p.smokeAcc > 0.1) {
      p.smokeAcc = 0; const r = p.hp / p.maxHp, gy = BC.World.groundY(p.x);
      if (r < 0.5) BC.FX.smoke(p.x, gy - 24, 0.7, 0.8, 0, -18);
      if (r < 0.25) BC.FX.fire(p.x + BC.rand(-8, 8), gy - 20, 0.7);
    }
    BC.Audio.setEngine(0, false);
  },

  fire(p, w) {
    const a = p.aim, m = this.muzzle(p), d = p.plane;
    if (w.id === 'tmg') {
      const q = this.muzzle(p, 18), aa = a + BC.rand(-0.03, 0.03);
      BC.Weapons.spawn({ k: 'bullet', x: q.x, y: q.y - 3, vx: Math.cos(aa) * 1100, vy: Math.sin(aa) * 1100, life: d.mgLife || 0.9, dmg: 1, pad: 4 });
      BC.FX.spark(q.x, q.y - 3, aa, 140, '#fff'); BC.Audio.play('mg');
    } else if (w.id === 'cannon') {
      BC.Weapons.spawn({ k: 'pshell', x: m.x, y: m.y, vx: Math.cos(a) * d.MUZZLE, vy: Math.sin(a) * d.MUZZLE, life: 8, dmg: 12, rad: 80, size: 1.15, g: d.SHELL_G });
      BC.FX.flash(m.x, m.y, 26);
      for (let i = 0; i < 6; i++) BC.FX.smoke(m.x, m.y, 0.9, 0.35, Math.cos(a) * 40, Math.sin(a) * 40 - 10);
      BC.FX.shakeAdd(3); BC.Audio.play('cannon');
      if (!d.fixedX) p.vx -= Math.cos(a) * 30; // retroceso
    } else if (w.id === 'aashell') {
      const sp = d.aaSpeed || 850, fmax = d.aaFuseMax || 1.4;
      let fuse = fmax * 0.8;
      if (BC.Input.mouseAim()) { const mw = BC.Game.mouseWorld(); fuse = BC.clamp(Math.hypot(mw.x - m.x, mw.y - m.y) / sp, 0.15, fmax); }
      if (d.fixedX) { // torreta: proyectil crítico (impacto directo de gran daño + onda expansiva amplia)
        BC.Weapons.spawn({ k: 'pflak', x: m.x, y: m.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: fmax + 0.5, fuse, dmg: 12, crit: 30, rad: 90 });
        BC.FX.flash(m.x, m.y, 24); for (let i = 0; i < 3; i++) BC.FX.smoke(m.x, m.y, 0.8, 0.4); BC.FX.shakeAdd(2); BC.Audio.play('cannon');
      } else {
        BC.Weapons.spawn({ k: 'pflak', x: m.x, y: m.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: fmax + 0.5, fuse, dmg: 5 });
        BC.FX.flash(m.x, m.y, 14); BC.FX.smoke(m.x, m.y, 0.6, 0.4); BC.Audio.play('aashell');
      }
    }
  },

  // curva del disparo del cañón (misma física que el proyectil): línea gruesa con borde, muy visible
  drawTrajectory(c, p) {
    const d = p.plane, m = this.muzzle(p), W = BC.World;
    let x = m.x, y = m.y, vx = Math.cos(p.aim) * d.MUZZLE, vy = Math.sin(p.aim) * d.MUZZLE;
    const pts = [[x, y]]; let hit = null;
    for (let i = 0; i < 320; i++) {
      const dt = 0.02;
      vy += d.SHELL_G * dt; x += vx * dt; y += vy * dt;
      if (y > W.groundY(x)) { hit = [x, W.groundY(x)]; break; }
      pts.push([x, y]);
    }
    // trayectoria: puntos de mira (gris claro con sombra) que se desvanecen, y marca de impacto con corchetes
    const s = 1 / Math.min(1, BC.Game.zoom);
    if (hit) pts.push(hit);
    this.dots(c, pts, s);
    if (hit) this.impact(c, hit[0], hit[1], s, 70);
  },
  // puntos espaciados a lo largo de una polilínea
  dots(c, pts, s) {
    const step = 15 * s, off = (performance.now() / 30) % step;
    let total = 0; for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    let acc = 0, next = off, k = 0;
    c.save();
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], L = Math.hypot(x1 - x0, y1 - y0);
      while (next <= acc + L) {
        const u = (next - acc) / L, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u, f = 1 - next / total, big = k % 6 === 0;
        c.globalAlpha = 0.25 + 0.7 * f;
        c.fillStyle = 'rgba(0,0,0,0.45)'; c.beginPath(); c.arc(x, y, (big ? 2.6 : 2) * s, 0, 6.283); c.fill();
        c.fillStyle = '#ecebe2'; c.beginPath(); c.arc(x, y, (big ? 1.6 : 1.1) * s, 0, 6.283); c.fill();
        next += step; k++;
      }
      acc += L;
    }
    c.restore();
  },
  // marca de impacto: corchetes en las esquinas, punto central y radio de la explosión
  impact(c, x, y, s, r) {
    c.save();
    c.strokeStyle = 'rgba(236,235,226,0.35)'; c.lineWidth = 1 * s; c.setLineDash([3 * s, 5 * s]);
    c.beginPath(); c.arc(x, y, r, Math.PI, 0); c.stroke(); c.setLineDash([]);
    const k = 9 * s, g = 4 * s;
    for (const [col, w] of [['rgba(0,0,0,0.55)', 3.2 * s], ['#ecebe2', 1.4 * s]]) {
      c.strokeStyle = col; c.lineWidth = w; c.beginPath();
      for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.moveTo(x + dx * k, y + dy * (k - g)); c.lineTo(x + dx * k, y + dy * k); c.lineTo(x + dx * (k - g), y + dy * k); }
      c.stroke();
    }
    c.fillStyle = '#d8443a'; c.beginPath(); c.arc(x, y, 1.6 * s, 0, 6.283); c.fill();
    c.restore();
  },
  // mira de tiro recto (ametralladora / antiaéreo): puntos con marcas de distancia y retícula al final
  drawLine(c, p, len) {
    const m = this.muzzle(p), s = 1 / Math.min(1, BC.Game.zoom), ca = Math.cos(p.aim), sa = Math.sin(p.aim), ex = m.x + ca * len, ey = m.y + sa * len;
    this.dots(c, [[m.x, m.y], [ex, ey]], s);
    c.save();
    // marcas de distancia perpendiculares cada 250
    for (let d = 250; d < len - 40; d += 250) {
      const x = m.x + ca * d, y = m.y + sa * d, f = 1 - d / len, w = 5 * s;
      c.globalAlpha = 0.3 + 0.6 * f;
      for (const [col, lw] of [['rgba(0,0,0,0.5)', 3 * s], ['#ecebe2', 1.2 * s]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(x - sa * w, y + ca * w); c.lineTo(x + sa * w, y - ca * w); c.stroke(); }
    }
    c.globalAlpha = 0.9;
    // retícula: círculo con cuatro huecos y marcas hacia dentro
    const R = 9 * s;
    for (const [col, lw] of [['rgba(0,0,0,0.5)', 3 * s], ['#ecebe2', 1.3 * s]]) {
      c.strokeStyle = col; c.lineWidth = lw;
      for (let q = 0; q < 4; q++) { c.beginPath(); c.arc(ex, ey, R, q * Math.PI / 2 + 0.3, q * Math.PI / 2 + Math.PI / 2 - 0.3); c.stroke(); }
      c.beginPath();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(ex + dx * (R + 4 * s), ey + dy * (R + 4 * s)); c.lineTo(ex + dx * (R - 3 * s), ey + dy * (R - 3 * s)); }
      c.stroke();
    }
    c.fillStyle = '#d8443a'; c.beginPath(); c.arc(ex, ey, 1.5 * s, 0, 6.283); c.fill();
    c.restore();
  },

  draw(c, p) {
    const gy = BC.World.groundY(p.x), col = p.hurtT > 0 ? '#6a6a6a' : '#151515';
    if (BC.Game.state === 'playing') {
      const id = p.weapons()[p.weapon].id, d = p.plane;
      if (id === 'cannon') this.drawTrajectory(c, p);
      else if (id === 'tmg') this.drawLine(c, p, Math.min(d.fixedX ? 1300 : 500, (d.mgLife || 0.9) * 1100));
      else this.drawLine(c, p, (d.aaSpeed || 850) * (d.aaFuseMax || 1.4) * 0.8);
    }
    // cañón (coordenadas de mundo)
    const q = this.pivot(p), a = p.aim;
    const bl = p.plane.barrel || 31;
    c.save(); c.translate(q.x, q.y); c.rotate(a);
    c.fillStyle = col; c.fillRect(-6, -2, bl + 6, 4); c.fillRect(bl - 4, -3, 7, 6);
    if (p.plane.fixedX) { c.fillRect(-10, -6, 14, 12); c.fillStyle = '#5a5a5a'; c.fillRect(-2, -6, 4, 12); }
    c.restore();
    c.save(); c.translate(p.x, gy); c.rotate(p.tilt); c.scale(p.face, 1);
    if (p.plane.fixedX) this.turretShape(c, col); else this.shape(c, col, p.track);
    c.restore();
  },
  // emplazamiento fijo: sacos terreros, plataforma de hormigón y escudo
  turretShape(c, col) {
    c.fillStyle = '#2c2c2c';
    c.beginPath(); c.moveTo(-30, 0); c.lineTo(-24, -12); c.lineTo(24, -12); c.lineTo(30, 0); c.closePath(); c.fill();
    c.fillStyle = col;
    for (let i = 0; i < 7; i++) { c.beginPath(); c.ellipse(-27 + i * 9, -4, 5.5, 4, 0, 0, 6.283); c.fill(); }
    for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(-22.5 + i * 9, -10.5, 5.5, 4, 0, 0, 6.283); c.fill(); }
    c.fillRect(-4, -27, 8, 16);
    c.beginPath(); c.moveTo(-14, -12); c.lineTo(-10, -20); c.lineTo(10, -20); c.lineTo(14, -12); c.fill();
    c.fillStyle = '#e8e8e8'; c.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 1.5 : 3.6; c.lineTo(Math.cos(a) * rr, -15.5 + Math.sin(a) * rr); }
    c.closePath(); c.fill();
  },
  // silueta del M4 Sherman mirando a la derecha (origen en el suelo, centro del casco)
  shape(c, col, track = 0) {
    // orugas
    c.fillStyle = '#101010';
    c.beginPath(); c.moveTo(-27, -5); c.quadraticCurveTo(-28, 0, -23, 0); c.lineTo(23, 0); c.quadraticCurveTo(29, 0, 28, -6);
    c.lineTo(25, -10); c.lineTo(-24, -10); c.closePath(); c.fill();
    c.fillStyle = '#3c3c3c';
    for (const x of [-18, -9, 0, 9, 18]) { c.beginPath(); c.arc(x, -4, 3.4, 0, 6.283); c.fill(); }
    c.fillStyle = '#5a5a5a';
    for (const x of [-18, -9, 0, 9, 18]) { const r = track * 0.3; c.fillRect(x + Math.cos(r) * 2 - 0.6, -4 + Math.sin(r) * 2 - 0.6, 1.2, 1.2); }
    // casco
    c.fillStyle = col;
    c.beginPath(); c.moveTo(-26, -9); c.lineTo(-25, -16); c.lineTo(10, -17.5); c.lineTo(25, -10); c.lineTo(27, -8); c.lineTo(-26, -8); c.closePath(); c.fill();
    // torreta
    c.beginPath(); c.moveTo(-13, -17); c.quadraticCurveTo(-14, -24, -8, -25.5); c.lineTo(4, -26); c.quadraticCurveTo(10, -25, 11, -19); c.lineTo(11, -17); c.closePath(); c.fill();
    c.fillRect(-7, -28.5, 7, 3);                       // escotilla del comandante
    c.fillRect(-4, -31, 1.4, 4); c.fillRect(-4, -31, 9, 1.4); // ametralladora antiaérea
    c.fillStyle = '#5a5a5a'; c.fillRect(-20, -13, 9, 1.2); c.fillRect(-2, -13, 8, 1.2);
    // estrella blanca: distingue el tanque del jugador de los enemigos
    c.fillStyle = '#e8e8e8'; c.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 1.5 : 3.6; c.lineTo(-1 + Math.cos(a) * rr, -21 + Math.sin(a) * rr); }
    c.closePath(); c.fill();
  }
};
