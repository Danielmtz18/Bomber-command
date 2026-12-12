'use strict';
// ===== ENEMIES: tipos, IA, daño, muerte y dibujo =====
(function () {
  const P = () => BC.Player, P_ = P, W = () => BC.World, G = () => BC.Game;
  const diff = () => G().difficulty();

  function shoot(e, ang, spd, dmg, spread, opts) {
    const a = ang + BC.rand(-spread, spread);
    BC.Weapons.spawn(Object.assign({ k: 'ebullet', x: e.x + Math.cos(a) * 14, y: e.y + Math.sin(a) * 14, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, life: 1.3, dmg }, opts || {}));
    BC.Audio.play('emg');
  }
  function aimAt(x, y, tx, ty, tvx, tvy, spd) {
    const t = Math.sqrt(BC.dist2(x, y, tx, ty)) / spd;
    return Math.atan2(ty + tvy * t * 0.5 - y, tx + tvx * t - x);
  }
  // vuelo hacia un punto (bombardero en picada / torpedero)
  function steer(e, wx, wy, spd, turn, dt) {
    const want = Math.atan2(wy - e.y, wx - e.x), gy = W().groundY(e.x);
    let w = want;
    if (e.y > gy - 30 && Math.sin(e.ang) > -0.2) w = Math.cos(e.ang) >= 0 ? -0.7 : Math.PI + 0.7;
    e.ang += BC.clamp(BC.angDiff(e.ang, w), -turn * dt, turn * dt);
    e.cs = BC.lerp(e.cs || spd, spd, Math.min(1, dt * 1.5));
    e.vx = Math.cos(e.ang) * e.cs; e.vy = Math.sin(e.ang) * e.cs;
    e.x += e.vx * dt; e.y += e.vy * dt;
    if (e.y < BC.CEIL + 20) e.y = BC.CEIL + 20;
  }
  function overBase(e) { return e.x > 40 && e.x < BC.BASE_X + 30; }
  // todas las unidades salen del hangar de la base enemiga
  function groundSpawnX() { return BC.ENEMY_X + BC.rand(140, 220); }

  // --- dibujo de siluetas ---
  function drawFighter(c, col) {
    c.fillStyle = col;
    c.beginPath(); c.moveTo(15, 0); c.quadraticCurveTo(13, -4, 5, -4); c.lineTo(-12, -2); c.lineTo(-16, -1); c.lineTo(-16, 1.5); c.lineTo(-10, 2.5); c.lineTo(8, 3.5); c.quadraticCurveTo(14, 3, 15, 0); c.fill();
    c.beginPath(); c.moveTo(-10, -1); c.lineTo(-15, -9); c.lineTo(-18, -9); c.lineTo(-17, -1); c.fill();
    c.beginPath(); c.moveTo(6, 1); c.lineTo(-5, 1); c.lineTo(-7, 3.5); c.lineTo(7, 3.5); c.fill();
    c.fillStyle = '#8c8c8c'; c.beginPath(); c.ellipse(3, -4, 4, 1.8, 0, Math.PI, 0); c.fill();
    c.fillStyle = 'rgba(80,80,80,0.45)'; c.beginPath(); c.ellipse(15.5, 0, 1.2, 7, 0, 0, 6.283); c.fill();
  }
  function drawBomber(c, col) {
    c.fillStyle = col;
    c.beginPath(); c.moveTo(40, 0); c.quadraticCurveTo(38, -8, 24, -8); c.lineTo(-26, -5); c.lineTo(-40, -2); c.lineTo(-40, 3); c.lineTo(-24, 6); c.lineTo(26, 7); c.quadraticCurveTo(38, 7, 40, 0); c.fill();
    c.beginPath(); c.moveTo(-28, -4); c.lineTo(-38, -22); c.lineTo(-44, -22); c.lineTo(-42, -2); c.fill();
    c.fillRect(-46, -1, 14, 3);
    c.beginPath(); c.moveTo(14, 0); c.lineTo(-12, 0); c.lineTo(-16, 4); c.lineTo(16, 4); c.fill();
    c.beginPath(); c.ellipse(12, 5, 10, 3.5, 0, 0, 6.283); c.fill();
    c.beginPath(); c.ellipse(-4, 5, 9, 3.2, 0, 0, 6.283); c.fill();
    c.fillStyle = '#8c8c8c'; c.beginPath(); c.ellipse(28, -7, 6, 2.4, 0, Math.PI, 0); c.fill();
    c.fillStyle = 'rgba(80,80,80,0.45)';
    c.beginPath(); c.ellipse(22.5, 5, 1.2, 7, 0, 0, 6.283); c.fill(); c.beginPath(); c.ellipse(5.5, 5, 1.2, 7, 0, 0, 6.283); c.fill();
  }
  function drawZeppelin(c, col) {
    c.fillStyle = col;
    c.beginPath(); c.ellipse(0, 0, 78, 24, 0, 0, 6.283); c.fill();
    c.beginPath(); c.moveTo(-60, -6); c.lineTo(-88, -26); c.lineTo(-92, -26); c.lineTo(-80, 0); c.lineTo(-92, 26); c.lineTo(-88, 26); c.lineTo(-60, 6); c.fill();
    c.fillRect(-14, 20, 30, 10);
    c.strokeStyle = 'rgba(200,200,200,0.18)'; c.lineWidth = 1;
    for (let i = -60; i <= 60; i += 20) { c.beginPath(); c.moveTo(i, -Math.sqrt(1 - (i / 78) ** 2) * 24); c.lineTo(i, Math.sqrt(1 - (i / 78) ** 2) * 24); c.stroke(); }
    c.fillStyle = '#9a9a9a'; c.fillRect(-10, 23, 22, 3);
  }
  // tanque pesado (casco largo y torreta cuadrada)
  function drawHeavy(c, col, turretAng) {
    c.fillStyle = col;
    c.beginPath(); c.moveTo(-30, -5); c.lineTo(-28, -16); c.lineTo(20, -16); c.lineTo(30, -9); c.lineTo(30, -5); c.lineTo(25, 0); c.lineTo(-26, 0); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(-16, -16); c.lineTo(-15, -27); c.lineTo(10, -27); c.lineTo(13, -16); c.fill();
    c.fillRect(-12, -30, 8, 3);
    c.save(); c.translate(4, -22); c.rotate(turretAng); c.fillRect(0, -2, 36, 4); c.fillRect(33, -3, 6, 6); c.restore();
    c.fillStyle = '#3a3a3a';
    for (let i = -24; i <= 22; i += 6.6) { c.beginPath(); c.arc(i, -3, 3.4, 0, 6.283); c.fill(); }
  }
  // carro blindado ligero con ruedas y ametralladora
  function drawScout(c, col) {
    c.fillStyle = col;
    c.beginPath(); c.moveTo(-18, -5); c.lineTo(-17, -13); c.lineTo(6, -14); c.lineTo(17, -9); c.lineTo(18, -5); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(-8, -14); c.lineTo(-6, -19); c.lineTo(3, -19); c.lineTo(5, -14); c.fill();
    c.fillRect(3, -18, 11, 1.8);
    c.fillStyle = '#3a3a3a';
    for (const x of [-11, -3, 11]) { c.beginPath(); c.arc(x, -3, 3.6, 0, 6.283); c.fill(); }
  }
  function drawTank(c, col, turretAng) {
    c.fillStyle = col;
    c.beginPath(); c.moveTo(-22, -4); c.lineTo(-18, -13); c.lineTo(18, -13); c.lineTo(23, -4); c.lineTo(19, 0); c.lineTo(-19, 0); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(-10, -13); c.lineTo(-7, -20); c.lineTo(8, -20); c.lineTo(10, -13); c.fill();
    c.save(); c.translate(0, -17); c.rotate(turretAng); c.fillRect(0, -1.5, 24, 3); c.restore();
    c.fillStyle = '#3a3a3a';
    for (let i = -15; i <= 15; i += 7.5) { c.beginPath(); c.arc(i, -2.5, 3, 0, 6.283); c.fill(); }
  }
  function drawTruck(c, col) {
    c.fillStyle = col;
    c.fillRect(-20, -16, 26, 12); c.beginPath(); c.moveTo(-20, -16); c.quadraticCurveTo(-7, -24, 6, -16); c.fill();
    c.beginPath(); c.moveTo(8, -4); c.lineTo(8, -14); c.lineTo(16, -14); c.lineTo(21, -8); c.lineTo(21, -4); c.fill();
    c.fillStyle = '#9a9a9a'; c.fillRect(11, -12, 5, 4);
    c.fillStyle = col; c.fillRect(-20, -6, 41, 3);
    c.fillStyle = '#3a3a3a'; for (const x of [-14, -6, 14]) { c.beginPath(); c.arc(x, -2, 3.6, 0, 6.283); c.fill(); }
  }
  function drawArtillery(c, col, ang) {
    c.fillStyle = col;
    c.beginPath(); c.moveTo(-26, 0); c.lineTo(-16, -10); c.lineTo(16, -10); c.lineTo(26, 0); c.closePath(); c.fill();
    c.fillRect(-3, -18, 6, 10);
    c.save(); c.translate(0, -16); c.rotate(ang);
    c.fillRect(-6, -5, 14, 10); c.fillRect(0, -4.5, 40, 3); c.fillRect(0, 1.5, 40, 3);
    c.restore();
    c.fillStyle = '#3a3a3a'; c.fillRect(-30, -2, 8, 2); c.fillRect(22, -2, 8, 2);
  }

  // cañón antiaéreo doble sobre un emplazamiento de sacos terreros
  function drawAAGun(c, col, ang) {
    c.fillStyle = col;
    c.beginPath(); c.moveTo(-22, 0); c.quadraticCurveTo(-20, -8, -12, -9); c.lineTo(12, -9); c.quadraticCurveTo(20, -8, 22, 0); c.closePath(); c.fill();
    c.fillStyle = '#3a3a3a'; for (let i = -16; i <= 14; i += 7.5) { c.beginPath(); c.ellipse(i, -4, 3.6, 2.4, 0, 0, 6.283); c.fill(); }
    c.fillStyle = col;
    c.fillRect(-4, -16, 8, 8);
    c.save(); c.translate(0, -14); c.rotate(ang);
    c.fillRect(-5, -5, 12, 10); c.fillRect(2, -4, 28, 2.6); c.fillRect(2, 1.4, 28, 2.6); c.fillRect(28, -4.6, 4, 9.8);
    c.restore();
    c.fillRect(-9, -12, 4, 6);
  }
  // ---- barcos (dibujados mirando a la derecha; origen en la línea de flotación) ----
  function hull(c, L, H, bow) {
    c.beginPath(); c.moveTo(-L / 2, -H); c.lineTo(L / 2 - bow, -H); c.lineTo(L / 2, -H - H * 0.35);
    c.quadraticCurveTo(L / 2 - bow * 0.4, 0, L / 2 - bow * 1.2, H * 0.5); c.lineTo(-L / 2 + 6, H * 0.5); c.lineTo(-L / 2, -H * 0.2); c.closePath(); c.fill();
  }
  function gun(c, x, y, ang, len, w) {
    c.beginPath(); c.ellipse(x, y, w * 1.4, w * 0.9, 0, Math.PI, 0); c.fill();
    c.save(); c.translate(x, y - w * 0.4); c.rotate(ang); c.fillRect(0, -w * 0.22, len, w * 0.44); c.restore();
  }
  function drawGunboat(c, col, a) {
    c.fillStyle = col; hull(c, 70, 7, 14);
    c.fillRect(-14, -16, 18, 9); c.fillRect(-8, -22, 8, 6); c.fillRect(-4, -30, 1.5, 8);
    gun(c, 20, -7, a, 12, 3.5); gun(c, -26, -7, -Math.PI + 0.3, 7, 2.5);
  }
  function drawDestroyer(c, col, a) {
    c.fillStyle = col; hull(c, 150, 11, 26);
    c.fillRect(-22, -24, 40, 13); c.fillRect(-4, -36, 22, 12); c.fillRect(4, -44, 10, 8); c.fillRect(9, -62, 1.8, 18);
    c.fillRect(-40, -30, 9, 19); c.fillRect(-56, -27, 9, 16);
    gun(c, 42, -11, a, 22, 5); gun(c, 28, -11, a, 18, 4); gun(c, -66, -11, Math.PI - a, 18, 4.5);
    c.fillStyle = '#5a5a5a'; for (let i = -50; i < 50; i += 9) c.fillRect(i, -6, 3, 2);
  }
  function drawBattleship(c, col, a) {
    c.fillStyle = col; hull(c, 240, 15, 40);
    c.fillRect(-50, -32, 90, 17); c.fillRect(-20, -48, 46, 16); c.fillRect(-6, -64, 26, 16); c.fillRect(2, -78, 12, 14); c.fillRect(7, -104, 2.4, 26);
    c.fillRect(-36, -50, 14, 18); c.fillRect(-62, -44, 12, 12);
    gun(c, 78, -15, a, 36, 8); gun(c, 52, -15, a, 32, 7); gun(c, -92, -15, Math.PI - a, 32, 7.5);
    c.fillStyle = '#5a5a5a'; for (let i = -90; i < 80; i += 11) c.fillRect(i, -9, 4, 2.4);
  }
  // los barcos navegan hasta su distancia de tiro y bombardean la torreta y la base con tiro parabólico
  function shipUpdate(e, dt) {
    const pt = P();
    e.bob += dt;
    e.y = BC.SEA_Y + Math.sin(e.bob * 1.3) * 1.6; e.tilt = Math.sin(e.bob * 0.9) * 0.025;
    if (e.x > e.stopX) { e.x -= e.spd * dt; e.vx = -e.spd; } else e.vx = 0;
    const tx = pt.alive ? pt.x : BC.rand(80, 320), ty = pt.alive ? pt.y + 4 : W().groundY(200);
    const g = 420, dist = e.x - tx;
    e.gunA = Math.PI + 0.55;
    e.cd -= dt;
    if (dist < e.d.range && e.cd <= 0) {
      e.cd = e.d.rate * BC.rand(0.8, 1.25) / Math.max(1, 1 + diff() * 0.04);
      const x0 = e.x + e.d.muzzle * -1, y0 = e.y - e.d.gunY;
      const T = BC.clamp(dist / 340, 1.4, 4.2), vx = (tx - x0) / T, vy = (ty - y0 - 0.5 * g * T * T) / T;
      const spread = BC.rand(-30, 30) * (e.d.spreadK || 1);
      BC.Weapons.spawn({ k: 'shell', x: x0, y: y0, vx: vx + spread / T, vy, life: 8, dmg: e.d.dmg, atP: true });
      e.gunA = Math.atan2(vy, vx);
      BC.FX.flash(x0, y0, 14 * e.d.boom * 0.6); for (let i = 0; i < 3; i++) BC.FX.smoke(x0, y0, 0.7 * e.d.boom, 0.4);
      BC.Audio.play('ecannon');
    }
  }
  const ship = (o) => Object.assign({ air: false, armor: true, ship: true, init(e) { e.x = BC.WORLD_W + BC.rand(60, 260); e.y = BC.SEA_Y; e.bob = BC.rand(0, 6); e.tilt = 0;
    e.spd = o.speed * (1 + diff() * 0.02); e.stopX = BC.WATER_X + BC.rand(o.stop[0], o.stop[1]); e.gunA = Math.PI + 0.5; }, update: shipUpdate }, o);

  // --- definición de tipos ---
  const T = {
    fighter: {
      hp: 3, rx: 16, ry: 8, oy: 0, air: true, armor: false, score: 100, boom: 1, drop: 0.3, table: [['missile', 60], ['repair', 40]],
      init(e, o) {
        // despega de la pista enemiga y sube hacia la izquierda
        e.x = BC.ENEMY_X + BC.rand(180, 320); e.y = 455; e.ang = Math.PI + 0.45;
        if (o.x !== undefined) { e.x = o.x; e.y = o.y; e.ang = o.ang; if (o.boost) { e.boostT = o.boost; e.mode = 'attack'; } } // escolta: aparecen en el aire
        e.spd = Math.min(345, 235 + diff() * 9); e.mode = 'attack'; e.modeT = 0; e.burst = 0;
      },
      update(e, dt) {
        const pl = P(), gy = W().groundY(e.x), esc = G().escort;
        // en escolta persiguen sobre todo a los bombarderos aliados
        const p = esc ? (BC.Allies.pickTarget(e, dt) || pl) : G().harbor ? (BC.Harbor.pickTarget(e, dt) || pl) : pl, alive = p === pl ? pl.alive : true;
        const tx = alive ? p.x + p.vx * 0.3 : 200, ty = alive ? p.y : W().groundY(200) - 50;
        const d2 = BC.dist2(e.x, e.y, tx, ty);
        let want = Math.atan2(ty - e.y, tx - e.x);
        if (e.mode === 'attack' && d2 < 130 * 130) { e.mode = 'break'; e.modeT = BC.rand(1.1, 1.8); }
        if (e.mode === 'break') { if (e.breakAng === undefined) e.breakAng = e.ang - 0.5 * Math.sign(Math.cos(e.ang)); want = e.breakAng; e.modeT -= dt; if (e.modeT <= 0) { e.mode = 'attack'; e.breakAng = undefined; } }
        // evitar el suelo / el techo: la maniobra dura un momento, así no oscila de un fotograma a otro
        if (e.y > gy - 120) e.pullT = 0.9;
        if (e.y < BC.CEIL + 40) e.diveT = 0.7;
        if (e.pullT > 0) { e.pullT -= dt; want = Math.cos(e.ang) >= 0 ? -0.6 : Math.PI + 0.6; }
        else if (e.diveT > 0) { e.diveT -= dt; want = Math.cos(e.ang) >= 0 ? 0.35 : Math.PI - 0.35; }
        const tr = BC.clamp(BC.angDiff(e.ang, want), -2.2 * dt, 2.2 * dt);
        e.turn = BC.lerp(e.turn || 0, tr, Math.min(1, dt * 10));
        e.ang += e.turn;
        e.boostT = (e.boostT || 0) - dt; // picada desde arriba: más veloz al principio
        const sp = e.spd * (e.boostT > 0 ? 1.5 : 1);
        e.vx = Math.cos(e.ang) * sp; e.vy = Math.sin(e.ang) * sp;
        e.x += e.vx * dt; e.y += e.vy * dt;
        e.cd -= dt;
        const facing = Math.abs(BC.angDiff(e.ang, Math.atan2(ty - e.y, tx - e.x))) < 0.28;
        if (e.mode === 'attack' && facing && d2 < 520 * 520 && e.cd <= 0) {
          shoot(e, aimAt(e.x, e.y, tx, ty, p.vx, p.vy, 620), 620, 4, 0.05, { base: !alive && !esc && !G().harbor });
          e.burst++;
          if (e.burst >= 4) { e.burst = 0; e.cd = Math.max(0.7, BC.rand(1.4, 2.4) - diff() * 0.05); } else e.cd = 0.11;
        }
      },
      small: true,
      draw(c, e, col) { if (col) return drawFighter(c, col); c.rotate(e.ang); if (Math.cos(e.ang) < 0) c.scale(1, -1); drawFighter(c, e.col); }
    },
    // ---- MODO PUERTO: bombardero en picada y torpedero (atacan a los barcos anclados) ----
    divebomber: {
      hp: 5, rx: 17, ry: 8, oy: 0, air: true, armor: false, score: 180, boom: 1, drop: 0.35, table: [['missile', 50], ['repair', 50]], small: true,
      init(e, o) { e.x = BC.WORLD_W + BC.rand(60, 300); e.y = BC.rand(-300, -120); e.ang = Math.PI; e.spd = 190 + diff() * 4; e.st = 'approach'; e.armed = true; },
      update(e, dt) {
        const s = BC.Harbor.shipTarget(e);
        let wx, wy, spd = e.spd, turn = 1.6;
        if (!s) { wx = -400; wy = -200; }
        else if (e.st === 'approach') { // llega alto y se coloca encima del barco
          wx = s.x + 240; wy = BC.clamp(e.y, -320, -120);
          if (Math.abs(e.x - (s.x + 240)) < 60) { e.st = 'dive'; BC.Audio.throttle('stuka', 900) && BC.Audio.play('bomb'); }
        } else if (e.st === 'dive') { // picada casi vertical
          wx = s.x; wy = s.y - 20; spd = e.spd * 1.7; turn = 2.6;
          if (e.y > s.y - 250 && e.armed) {
            e.armed = false; e.st = 'pull';
            BC.Weapons.spawn({ k: 'ebomb', x: e.x, y: e.y + 8, vx: e.vx * 0.9, vy: e.vy * 0.9, life: 6, dmg: 16, ship: true });
          }
        } else if (e.st === 'pull') { wx = e.x - 400; wy = -260; spd = e.spd * 1.2; turn = 2.4; if (e.y < -140) { e.st = 'return'; } }
        else { wx = s.x + 1100; wy = -220; if (e.x > s.x + 900) { e.st = 'approach'; e.armed = true; e.ship = null; } }
        steer(e, wx, wy, spd, turn, dt);
      },
      draw(c, e, col) {
        if (!col) { c.rotate(e.ang); if (Math.cos(e.ang) < 0) c.scale(1, -1); }
        c.scale(1.12, 1.12); drawFighter(c, col || e.col);
        c.fillStyle = col || e.col; c.fillRect(1, 3, 1.4, 5); c.fillRect(7, 3, 1.4, 5); c.beginPath(); c.arc(1.7, 8.5, 1.8, 0, 6.283); c.arc(7.7, 8.5, 1.8, 0, 6.283); c.fill(); // tren fijo
        if (e.armed && !col) { c.beginPath(); c.ellipse(-1, 5.5, 5, 1.8, 0, 0, 6.283); c.fill(); }
      }
    },
    torpbomber: {
      hp: 6, rx: 20, ry: 8, oy: 0, air: true, armor: false, score: 220, boom: 1.1, drop: 0.4, table: [['repair', 50], ['missile', 50]], small: true,
      init(e, o) { e.x = BC.WORLD_W + BC.rand(60, 300); e.y = BC.SEA_Y - BC.rand(220, 320); e.ang = Math.PI; e.spd = 170 + diff() * 3; e.st = 'approach'; e.armed = true; },
      update(e, dt) {
        const s = BC.Harbor.shipTarget(e);
        let wx, wy, spd = e.spd, turn = 1.4;
        if (!s) { wx = -400; wy = -150; }
        else if (e.st === 'approach') { // baja casi al ras del agua y suelta el torpedo
          wx = s.x; wy = BC.SEA_Y - 42;
          const dx = e.x - s.x;
          if (e.armed && dx > 260 && dx < 520 && e.y > BC.SEA_Y - 70) {
            e.armed = false; e.st = 'pull';
            BC.Weapons.spawn({ k: 'torp', x: e.x, y: BC.SEA_Y + 3, vx: -210, vy: 0, life: 9, dmg: 24, ship: s });
            BC.FX.splash(e.x, BC.SEA_Y, 0.6);
          }
          if (dx < 200) { e.st = 'pull'; }
        } else if (e.st === 'pull') { wx = e.x - 500; wy = -120; turn = 1.8; if (e.y < BC.SEA_Y - 300) e.st = 'return'; }
        else { wx = s.x + 1300; wy = BC.SEA_Y - 260; if (e.x > s.x + 1100) { e.st = 'approach'; e.armed = true; e.ship = null; } }
        if (e.st === 'approach' && e.y > BC.SEA_Y - 38) wy = BC.SEA_Y - 80;
        steer(e, wx, wy, spd, turn, dt);
      },
      draw(c, e, col) {
        if (!col) { c.rotate(e.ang); if (Math.cos(e.ang) < 0) c.scale(1, -1); }
        c.scale(1.3, 1.15); drawFighter(c, col || e.col);
        if (e.armed && !col) { c.fillStyle = e.col; c.fillRect(-9, 4.5, 16, 2.6); c.beginPath(); c.arc(7, 5.8, 1.3, 0, 6.283); c.fill(); }
      }
    },
    bomber: {
      hp: 20, rx: 40, ry: 12, oy: 0, air: true, armor: false, score: 400, boom: 1.8, drop: 0.85, table: [['repair', 40], ['bomb', 35], ['missile', 25]],
      init(e) { e.x = BC.ENEMY_X + BC.rand(150, 300); e.y = BC.rand(-120, 300); e.dir = -1; e.spd = 72 + diff() * 2.5; e.bombCd = 0; e.y0 = e.y; e.ty = e.y; e.ph = BC.rand(0, 6); },
      update(e, dt) {
        e.vx = e.dir * e.spd; e.vy = 0;
        // cambia de altura poco a poco y ondula suavemente
        if (Math.random() < dt * 0.12) e.ty = BC.rand(-150, 300);
        e.y0 += BC.clamp(e.ty - e.y0, -22 * dt, 22 * dt);
        e.x += e.vx * dt; e.y = e.y0 + Math.sin(e.t * 0.45 + e.ph) * 26;
        if (e.dir < 0 && e.x < -260) { e.dir = 1; e.ty = BC.rand(-150, 300); }
        if (e.dir > 0 && e.x > BC.BASE_X + 1300) e.dir = -1;
        e.bombCd -= dt;
        const overDef = BC.Defenses.list.some(d => !d.sea && Math.abs(d.x - e.x) < 14) || (P().alive && P().isTank() && Math.abs(P().x - e.x) < 16);
        if (e.dir < 0 && (overBase(e) || overDef) && e.bombCd <= 0) { e.bombCd = 0.75; BC.Weapons.spawn({ k: 'ebomb', x: e.x, y: e.y + 8, vx: e.vx, vy: 20, life: 6, dmg: 4 }); }
        e.cd -= dt;
        const p = P();
        if (p.alive && e.cd <= 0 && BC.dist2(e.x, e.y, p.x, p.y) < 420 * 420) {
          e.cd = Math.max(0.6, 1.3 - diff() * 0.04);
          shoot(e, Math.atan2(p.y - e.y, p.x - e.x), 560, 4, 0.08);
        }
      },
      draw(c, e) { c.scale(e.dir < 0 ? -1 : 1, 1); drawBomber(c, e.col); }
    },
    tank: {
      hp: 9, rx: 22, ry: 11, oy: 10, air: false, armor: true, score: 150, boom: 1.2, drop: 0.45, table: [['bomb', 70], ['repair', 30]],
      init(e) { e.x = groundSpawnX(); e.spd = 40 + diff() * 1.2; e.stopX = BC.BASE_X + BC.rand(50, 170); e.tur = Math.PI + 0.3; },
      update(e, dt) {
        e.y = W().groundY(e.x);
        const pt = P();
        if (pt.alive && pt.isTank() && pt.x < e.x && e.x - pt.x < 560) { // duelo contra el tanque del jugador
          e.vx = 0; e.cd -= dt;
          if (e.cd <= 0) {
            e.cd = Math.max(1.8, 3.2 - diff() * 0.07) * (e.heavy ? 1.2 : 1);
            const x0 = e.x - 18 * (e.heavy ? 1.35 : 1), y0 = e.y - 20 * (e.heavy ? 1.35 : 1), vx = -BC.rand(250, 300), t = (pt.x - x0) / vx;
            const vy = (pt.y + 4 - y0 - 0.5 * 420 * t * t) / t;
            e.tur = Math.atan2(vy, vx);
            BC.Weapons.spawn({ k: 'shell', x: x0, y: y0, vx, vy, life: 6, dmg: e.heavy ? 22 : 14, atP: true });
            BC.FX.flash(x0, y0, 10); BC.FX.smoke(x0, y0, 0.6, 0.4); BC.Audio.play('ecannon');
          }
          return;
        }
        const near = BC.Defenses.ahead(e.x, 280), wl = BC.Defenses.wallAhead(e.x);
        const wall = near || wl, stop = near ? Math.max(e.stopX, near.x + 230) : wl ? Math.max(e.stopX, wl.x + 70) : e.stopX;
        if (e.x > stop) { e.x -= e.spd * dt; e.vx = -e.spd; e.tur = Math.PI + 0.35; return; }
        e.vx = 0; e.cd -= dt;
        if (e.cd <= 0) {
          e.cd = Math.max(1.6, 2.8 - diff() * 0.06);
          const atWall = wall && (stop === wall.x + 70 || stop === wall.x + 230);
          const tx = atWall ? wall.x : BC.rand(110, 300), x0 = e.x - 18, y0 = e.y - 20, vx = atWall ? -160 : -BC.rand(240, 290), t = (tx - x0) / vx;
          const vy = ((atWall ? wall.y - 10 : 470) - y0 - 0.5 * 420 * t * t) / t;
          e.tur = Math.atan2(vy, vx);
          BC.Weapons.spawn({ k: 'shell', x: x0, y: y0, vx, vy, life: 6, dmg: e.heavy ? 5 : 3 });
          BC.FX.flash(x0, y0, 10); BC.FX.smoke(x0, y0, 0.6, 0.4); BC.Audio.play('ecannon');
        }
      },
      draw(c, e) { c.rotate(Math.atan(W().slope(e.x))); c.scale(-1, 1); drawTank(c, e.col, Math.PI - e.tur); }
    },
    gunboat: ship({ hp: 8, rx: 34, ry: 10, oy: 8, score: 120, boom: 1, drop: 0.4, table: [['missile', 50], ['repair', 50]],
      speed: 70, stop: [180, 420], range: 1300, rate: 1.6, dmg: 7, muzzle: 22, gunY: 9, spreadK: 1.2,
      draw(c, e) { c.rotate(e.tilt); c.scale(-1, 1); drawGunboat(c, e.col, Math.PI - e.gunA); } }),
    destroyer: ship({ hp: 34, rx: 74, ry: 16, oy: 14, score: 450, boom: 1.8, drop: 0.8, table: [['bomb', 40], ['repair', 35], ['missile', 25]],
      speed: 38, stop: [500, 900], range: 1700, rate: 2.8, dmg: 13, muzzle: 50, gunY: 14,
      draw(c, e) { c.rotate(e.tilt); c.scale(-1, 1); drawDestroyer(c, e.col, Math.PI - e.gunA); } }),
    battleship: ship({ hp: 110, rx: 118, ry: 22, oy: 20, score: 1800, boom: 3, drop: 1, table: [['cluster', 1]], special: true,
      speed: 22, stop: [650, 950], range: 2200, rate: 3.6, dmg: 24, muzzle: 90, gunY: 20, spreadK: 0.7,
      draw(c, e) { c.rotate(e.tilt); c.scale(-1, 1); drawBattleship(c, e.col, Math.PI - e.gunA); } }),
    heavy: {
      hp: 24, rx: 30, ry: 14, oy: 13, air: false, armor: true, score: 450, boom: 1.7, drop: 0.8, table: [['bomb', 50], ['repair', 50]],
      init(e) { e.x = groundSpawnX(); e.spd = 24 + diff() * 0.8; e.stopX = BC.BASE_X + BC.rand(60, 180); e.tur = Math.PI + 0.3; e.heavy = true; },
      update(e, dt) { T.tank.update(e, dt); },
      draw(c, e) { c.rotate(Math.atan(W().slope(e.x))); c.scale(-1, 1); drawHeavy(c, e.col, Math.PI - e.tur); }
    },
    scout: {
      hp: 3, rx: 18, ry: 9, oy: 9, air: false, armor: false, score: 90, boom: 0.9, drop: 0.3, table: [['missile', 50], ['repair', 50]],
      init(e) { e.x = groundSpawnX(); e.spd = 82 + diff() * 2; e.stopX = BC.BASE_X + BC.rand(40, 150); e.burst = 0; },
      update(e, dt) {
        e.y = W().groundY(e.x);
        const pt = P(), near = pt.alive && pt.isTank() && pt.x < e.x && e.x - pt.x < 70;
        const wall = BC.Defenses.wallAhead(e.x), stop = wall ? Math.max(e.stopX, wall.x + 50) : e.stopX;
        if (e.x > stop && !near) { e.x -= e.spd * dt; e.vx = -e.spd; } else e.vx = 0;
        // ráfagas contra el jugador cercano (o contra la base al llegar)
        e.cd -= dt;
        const dn = BC.Defenses.ahead(e.x, 340);
        const target = pt.alive && BC.dist2(e.x, e.y, pt.x, pt.y) < 400 * 400 ? pt : dn ? { x: dn.x, y: dn.y - 12 } : (e.vx === 0 ? { x: BC.rand(120, 300), y: 460, base: true } : null);
        if (target && e.cd <= 0) {
          const a = Math.atan2(target.y - (e.y - 17), target.x - e.x) + BC.rand(-0.05, 0.05);
          BC.Weapons.spawn({ k: 'ebullet', x: e.x - 8, y: e.y - 17, vx: Math.cos(a) * 640, vy: Math.sin(a) * 640, life: 1, dmg: 2.5, base: !!target.base });
          BC.Audio.play('emg');
          e.burst++; if (e.burst >= 5) { e.burst = 0; e.cd = BC.rand(1.2, 2); } else e.cd = 0.1;
        }
      },
      draw(c, e) { c.rotate(Math.atan(W().slope(e.x))); c.scale(-1, 1); drawScout(c, e.col); }
    },
    truck: {
      hp: 4, rx: 20, ry: 10, oy: 10, air: false, armor: false, score: 80, boom: 0.9, drop: 0.35, table: [['bomb', 55], ['missile', 20], ['repair', 25]],
      init(e) { e.x = groundSpawnX(); e.spd = 58 + diff() * 1.6; },
      update(e, dt) {
        e.y = W().groundY(e.x); e.x -= e.spd * dt; e.vx = -e.spd;
        const pt = P();
        if (pt.alive && pt.isTank() && Math.abs(pt.x - e.x) < 30) { // camión bomba contra el tanque del jugador
          BC.Weapons.explode(e.x, e.y - 8, 70, 28, 'e', 1.1); e.dead = true; return;
        }
        const wall = BC.Defenses.wallAhead(e.x + 1);
        if (wall && e.x - wall.x < 24) { // el camión bomba revienta contra la barricada
          BC.Defenses.splash(e.x, 60, 30);
          BC.FX.explosion(e.x, e.y - 8, 1.1, { debris: 6 });
          e.dead = true; return;
        }
        if (e.x < BC.BASE_X + 5) { // camión bomba: se estrella contra la base
          BC.Base.damage(7, e.x, e.y - 8);
          BC.FX.explosion(e.x, e.y - 8, 1.1, { debris: 6 });
          e.dead = true;
        }
      },
      draw(c, e) { c.rotate(Math.atan(W().slope(e.x))); c.scale(-1, 1); drawTruck(c, e.col); }
    },
    artillery: {
      hp: 14, rx: 26, ry: 12, oy: 10, air: false, armor: true, score: 250, boom: 1.4, drop: 0.6, table: [['missile', 45], ['bomb', 30], ['repair', 25]],
      init(e, o) { e.x = o.x; e.y = W().groundY(e.x); e.ang = -2.3; e.cd = BC.rand(1, 3); },
      update(e, dt) {
        const p = P();
        e.y = W().groundY(e.x);
        if (!p.alive) return;
        const d2 = BC.dist2(e.x, e.y, p.x, p.y);
        const want = BC.clamp(Math.atan2(p.y - (e.y - 16), p.x - e.x), -Math.PI * 0.95, -Math.PI * 0.05);
        e.ang += BC.clamp(BC.angDiff(e.ang, want), -1.8 * dt, 1.8 * dt);
        e.cd -= dt;
        if (d2 < 720 * 720 && e.cd <= 0) {
          e.cd = Math.max(1.0, 2.7 - diff() * 0.11);
          const spd = 520, a = aimAt(e.x, e.y - 16, p.x, p.y, p.vx, p.vy, spd);
          const dist = Math.sqrt(d2);
          const mx = e.x + Math.cos(e.ang) * 40, my = e.y - 16 + Math.sin(e.ang) * 40;
          BC.Weapons.spawn({ k: 'flak', x: mx, y: my, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, life: 3, fuse: dist / spd + BC.rand(-0.05, 0.12), dmg: 10 });
          BC.FX.flash(mx, my, 12); BC.FX.smoke(mx, my, 0.7, 0.5); BC.Audio.play('ecannon');
        }
      },
      draw(c, e) { drawArtillery(c, e.col, e.ang); }
    },
    // cañón antiaéreo (modo escolta): dispara metralla a los aviones aliados y a ti
    aagun: {
      hp: 10, rx: 20, ry: 12, oy: 9, air: false, armor: true, score: 220, boom: 1.3, drop: 0.5, table: [['repair', 55], ['missile', 45]],
      init(e, o) { e.x = o.x; e.y = W().groundY(e.x); e.ang = -1.9; e.cd = BC.rand(1.5, 3.5); },
      update(e, dt) {
        e.y = W().groundY(e.x);
        // blanco: el avión aliado (o tú) más cercano dentro del alcance
        const p = P(), cand = BC.Allies.list.filter(u => u.alive && !u.dying);
        if (p.alive) cand.push(p);
        let t = null, bd = 980 * 980;
        for (const u of cand) { const d2 = BC.dist2(e.x, e.y - 14, u.x, u.y); if (d2 < bd) { bd = d2; t = u; } }
        if (!t) return;
        const spd = 560, a = aimAt(e.x, e.y - 14, t.x, t.y, t.vx, t.vy, spd);
        e.ang += BC.clamp(BC.angDiff(e.ang, BC.clamp(a, -Math.PI * 0.95, -Math.PI * 0.05)), -2 * dt, 2 * dt);
        e.cd -= dt;
        if (e.cd <= 0) {
          e.cd = Math.max(1.0, 2.7 - diff() * 0.09) * BC.rand(0.85, 1.2);
          const mx = e.x + Math.cos(e.ang) * 26, my = e.y - 14 + Math.sin(e.ang) * 26;
          BC.Weapons.spawn({ k: 'flak', x: mx, y: my, vx: Math.cos(e.ang) * spd, vy: Math.sin(e.ang) * spd, life: 3, fuse: Math.sqrt(bd) / spd + BC.rand(-0.06, 0.12), dmg: 7 });
          BC.FX.flash(mx, my, 10); BC.FX.smoke(mx, my, 0.6, 0.5); if (BC.Audio.throttle('aagun', 160)) BC.Audio.play('ecannon');
        }
      },
      draw(c, e) { drawAAGun(c, e.col, e.ang); }
    },
    zeppelin: {
      hp: 55, rx: 82, ry: 24, oy: 0, air: true, armor: false, score: 1500, boom: 3, drop: 1, table: [['cluster', 1]], special: true,
      init(e) { e.x = BC.ENEMY_X + 200; e.y = BC.rand(40, 230); e.y0 = e.y; e.spd = 44; e.dir = -1; e.bombCd = 0; },
      update(e, dt) {
        e.vx = e.dir * e.spd; e.vy = 0;
        e.x += e.vx * dt; e.y = e.y0 + Math.sin(e.t * 0.3) * 40;
        if (e.dir < 0 && e.x < -300) e.dir = 1;
        if (e.dir > 0 && e.x > BC.BASE_X + 1800) e.dir = -1;
        e.bombCd -= dt;
        if (overBase(e) && e.bombCd <= 0) { e.bombCd = 0.5; BC.Weapons.spawn({ k: 'ebomb', x: e.x + BC.rand(-20, 20), y: e.y + 30, vx: e.vx, vy: 10, life: 6, dmg: 4 }); }
        e.cd -= dt;
        const p = P();
        if (p.alive && e.cd <= 0 && BC.dist2(e.x, e.y + 25, p.x, p.y) < 460 * 460) {
          e.cd = 0.25; e.burst = (e.burst || 0) + 1;
          if (e.burst >= 5) { e.burst = 0; e.cd = 1.6; }
          shoot({ x: e.x, y: e.y + 26 }, Math.atan2(p.y - e.y - 26, p.x - e.x), 560, 4, 0.07);
        }
      },
      draw(c, e) { c.scale(e.dir < 0 ? -1 : 1, 1); drawZeppelin(c, e.col); }
    }
  };

  BC.ENEMY_TYPES = T;
  BC.ShipArt = { gunboat: drawGunboat, destroyer: drawDestroyer, battleship: drawBattleship };

  BC.Enemies = {
    list: [],
    reset() { this.list = []; },
    spawn(type, opts) {
      const d = T[type], m = G().hpMult();
      const e = { type, d, hp: d.hp * m, maxHp: d.hp * m, x: 0, y: 0, vx: 0, vy: 0, t: 0, cd: BC.rand(0.8, 2.2), dying: false, dead: false, hitT: 0, ang: 0, col: '#141414' };
      d.init(e, opts || {});
      this.list.push(e);
      return e;
    },
    active() { let n = 0; for (const e of this.list) if (!e.dead) n++; return n; },
    center(e) { return { x: e.x, y: e.y - e.d.oy }; },

    update(dt) {
      for (const e of this.list) {
        e.t += dt; e.hitT = Math.max(0, e.hitT - dt);
        e.col = e.hitT > 0 ? '#7a7a7a' : '#141414';
        if (e.dying) (e.d.ship ? this.sink(e, dt) : this.fall(e, dt)); else if (!e.dead) (e.kami ? this.kamiUpdate(e, dt) : e.d.update(e, dt));
        // alarma: un enemigo cruza la línea de defensa (límite de la zona de construcción)
        if (!e.alarmed && !e.dying && !e.dead && e.x < BC.Build.ZONE[1] && G().state === 'playing' && !G().escort && !G().harbor) {
          e.alarmed = true;
          if (BC.Audio.throttle('lineAlert', 9000)) { G().alert('ENEMY CROSSED THE DEFENSE LINE!'); BC.Audio.siren(); }
        }
        // colisión de aviones enemigos con el jugador
        const p = P();
        if (!e.dead && !e.dying && e.d.air && p.alive && BC.dist2(e.x, e.y, p.x, p.y) < (e.d.rx * 0.6 + p.r) ** 2) {
          p.damage(22); this.hit(e, 6, p.x, p.y, 0);
        }
      }
      this.list = this.list.filter(e => !e.dead);
    },
    fall(e, dt) {
      BC.Crash.update(e, dt);
      const gy = W().groundY(e.x);
      if (e.y > gy - 4) {
        BC.Crash.landed(e);
        BC.FX.explosion(e.x, gy - 4, e.d.boom, { debris: 8 });
        W().addWreck(e.x, e.type, e.d.boom * 0.8);
        BC.FX.emitter(e.x, gy - 4, 9, e.d.boom * 0.7);
        e.dead = true;
      }
    },

    sink(e, dt) {
      e.sinkT += dt; e.y += 9 * dt; e.tilt += e.spin * dt * 0.5;
      e.smk = (e.smk || 0) + dt;
      if (e.smk > 0.06) { e.smk = 0; BC.FX.smoke(e.x + BC.rand(-e.d.rx, e.d.rx) * 0.5, e.y - e.d.oy * 1.5, 1.1, 0.9, 0, -22); if (e.sinkT < 3) BC.FX.fire(e.x + BC.rand(-e.d.rx, e.d.rx) * 0.4, e.y - e.d.oy, 0.9); }
      if (Math.random() < dt * 6) BC.FX.splash(e.x + BC.rand(-e.d.rx, e.d.rx), BC.SEA_Y, 0.5);
      if (e.sinkT > 5.5) e.dead = true;
    },
    hitSeg(x1, y1, x2, y2, pad) {
      for (const e of this.list) {
        if (e.dying || e.dead) continue;
        const cy = e.y - e.d.oy;
        if (BC.segHit(x1, y1, x2, y2, e.x, cy, e.d.rx + pad, e.d.ry + pad)) return e;
      }
      return null;
    },
    hit(e, dmg, x, y, ang) {
      if (e.dying || e.dead) return;
      e.hp -= dmg; e.hitT = 0.08;
      if (e.d.armor) { for (let i = 0; i < 3; i++) BC.FX.spark(x, y, ang + Math.PI + BC.rand(-0.9, 0.9), BC.rand(150, 320), '#ffffff'); BC.Audio.play('hit'); }
      else { BC.FX.spark(x, y, ang + Math.PI + BC.rand(-0.6, 0.6), 160, '#ffd27a'); if (Math.random() < 0.5) BC.FX.debris(x, y, 0.4); BC.FX.smoke(x, y, 0.3, 0.6); }
      if (e.hp <= 0) this.kill(e);
      else if (G().harbor && e.d.small && !e.kami && e.hp < e.maxHp * 0.4) this.kamikaze(e);
    },
    // modo puerto: el avión muy dañado se lanza contra un barco (o contra la torreta)
    kamikaze(e) {
      const ships = BC.Harbor.afloat(), P = P_();
      let t = null;
      if (ships.length && (Math.random() < 0.75 || !P.alive)) { // el barco más cercano por delante
        let bd = 1e12; for (const s of ships) { const d = Math.abs(s.x - e.x) + Math.random() * 300; if (d < bd) { bd = d; t = s; } }
      }
      e.kami = { ship: t, turret: !t && P.alive, t: 0 };
      e.armed = false;
      e.kSnd = BC.Audio.fallStart(false);
      G().alert('KAMIKAZE!', '#c0302a');
    },
    kamiUpdate(e, dt) {
      const k = e.kami, P = P_();
      k.t += dt;
      if (k.ship && k.ship.sunk) { const sh = BC.Harbor.afloat(); k.ship = sh.length ? sh[0] : null; k.turret = !k.ship && P.alive; }
      const tx = k.ship ? k.ship.x + Math.sin(k.t * 3) * 6 : P.x, ty = k.ship ? k.ship.y - k.ship.oy * 1.2 : P.y - 6;
      const want = Math.atan2(ty - e.y, tx - e.x);
      e.ang += BC.clamp(BC.angDiff(e.ang, want), -2.8 * dt, 2.8 * dt);
      e.cs = Math.min(420, (e.cs || e.spd || 220) + 160 * dt);
      e.vx = Math.cos(e.ang) * e.cs; e.vy = Math.sin(e.ang) * e.cs;
      e.x += e.vx * dt; e.y += e.vy * dt;
      e.smk = (e.smk || 0) + dt;
      if (e.smk > 0.04) { e.smk = 0; BC.FX.smoke(e.x, e.y, 0.7, 0.9, 0, -6); BC.FX.fire(e.x, e.y, 0.7); }
      // impacto
      const sh = BC.Harbor.at(e.x, e.y), hitT = k.turret && P.alive && BC.dist2(e.x, e.y, P.x, P.y - 6) < 26 * 26;
      if (sh || hitT || e.y > W().groundY(e.x) - 2) {
        BC.Audio.fallStop(e.kSnd, true);
        BC.FX.explosion(e.x, e.y, 1.8, { debris: 10, shake: 7, ground: false }); BC.Audio.play('boom');
        if (sh) { BC.Harbor.damage(sh, 30, e.x); for (let i = 0; i < 3; i++) BC.FX.fire(e.x + BC.rand(-12, 12), e.y, 1.2); }
        else if (hitT) P.damage(28);
        else if (W().isWater(e.x)) for (let i = 0; i < 3; i++) BC.FX.splash(e.x + BC.rand(-10, 10), BC.SEA_Y, 1.4);
        e.dead = true;
      }
    },
    splash(x, y, rad, dmg) {
      for (const e of this.list) {
        if (e.dying || e.dead) continue;
        const d = Math.sqrt(BC.dist2(x, y, e.x, e.y - e.d.oy)) - e.d.ry;
        if (d < rad) this.hit(e, dmg * (1 - Math.max(0, d) / rad * 0.6), e.x, e.y - e.d.oy, -1.57);
      }
    },
    kill(e) {
      const d = e.d;
      if (e.kSnd) { BC.Audio.fallStop(e.kSnd, true); e.kSnd = null; }
      G().addScore(d.score, e.x, e.y - d.oy - 20);
      G().stats.kills++;
      if (d.special) {
        BC.Pickups.spawn(e.x - 30, e.y, 'cluster'); BC.Pickups.spawn(e.x, e.y, 'repair'); BC.Pickups.spawn(e.x + 30, e.y, 'missile');
      } else if (Math.random() < d.drop) BC.Pickups.spawn(e.x, e.y - d.oy - 10, BC.weighted(d.table));
      if (d.ship) { // el barco se inclina y se hunde entre humo y fuego
        e.dying = true; e.sinkT = 0; e.spin = BC.rand(0.05, 0.12) * (Math.random() < 0.5 ? -1 : 1);
        BC.FX.explosion(e.x, e.y - d.oy, d.boom, { debris: 10, ground: false });
        for (let i = 0; i < 3; i++) setTimeout(() => BC.FX.explosion(e.x + BC.rand(-d.rx, d.rx) * 0.6, e.y - d.oy, d.boom * 0.6, { debris: 4, ground: false }), 200 + i * 260);
        return;
      }
      if (d.air) {
        e.dying = true;
        if (!e.vx) e.vx = (e.dir || -1) * (e.spd || 40);
        BC.Crash.start(e, d.small ? 'fighter' : e.type === 'zeppelin' ? 'airship' : 'bomber');
        BC.FX.explosion(e.x, e.y, Math.min(1.4, d.boom * 0.6), { debris: 5 });
      } else {
        BC.FX.explosion(e.x, e.y - 10, d.boom, { debris: 9 });
        W().addWreck(e.x, e.type, d.boom * 0.8);
        BC.FX.emitter(e.x, e.y - 6, 10, d.boom * 0.7);
        e.dead = true;
      }
    },
    nearest(x, y, vx, maxD = 900) {
      let best = null, bd = Infinity;
      for (const e of this.list) {
        if (e.dying || e.dead) continue;
        const c = this.center(e);
        let d = BC.dist2(x, y, c.x, c.y);
        if (vx && Math.sign(c.x - x) !== Math.sign(vx)) d *= 3; // prefiere objetivos delante
        if (d < bd && d < maxD * maxD) { bd = d; best = e; }
      }
      return best;
    },
    // objetivo de misil: cerca del cursor si se usa el ratón, si no el más cercano delante del avión
    findTarget(p) {
      if (BC.Input.mouseAim()) { const m = G().mouseWorld(); return this.nearest(m.x, m.y, 0) || this.nearest(p.x, p.y, p.vx); }
      return this.nearest(p.x, p.y, p.face);
    },

    draw(c, x0, x1) {
      for (const e of this.list) {
        if (e.x < x0 - 120 || e.x > x1 + 120) continue;
        c.save();
        if (e.d.ship) { c.beginPath(); c.rect(e.x - 400, -2000, 800, 2000 + BC.SEA_Y + 3); c.clip(); }
        c.translate(e.x, e.y);
        if (e.dying && e.d.ship) e.d.draw(c, e);
        else if (e.dying) {
          // caída: morro hacia donde va, alabeo (se aplasta y voltea la silueta) y chamuscado
          c.rotate(e.ang);
          c.scale(1, BC.Crash.rollScale(e));
          const col = '#262626';
          if (e.d.small) e.d.draw(c, e, col); else if (e.type === 'bomber') drawBomber(c, col); else drawZeppelin(c, col);
        }
        else e.d.draw(c, e);
        c.restore();
        // barra de vida pequeña al recibir daño
        if (!BC.CINE && !e.dying && e.hp < e.maxHp && !(e.d.ship && e.dying)) {
          const w = Math.max(24, e.d.rx * 1.1), r = Math.max(0, e.hp / e.maxHp);
          const by = e.y - e.d.oy - e.d.ry - 12;
          c.fillStyle = 'rgba(20,20,20,0.6)'; c.fillRect(e.x - w / 2, by, w, 3);
          c.fillStyle = r > 0.5 ? '#4fc75f' : r > 0.25 ? '#e3b23c' : '#d8443a'; c.fillRect(e.x - w / 2, by, w * r, 3);
        }
        if (e.kami && !e.dying && !BC.CINE) { // aviso rojo sobre el kamikaze
          const pu = 0.5 + 0.5 * Math.sin(performance.now() / 90);
          c.strokeStyle = `rgba(216,68,58,${0.5 + 0.5 * pu})`; c.lineWidth = 1.5; c.beginPath(); c.arc(e.x, e.y, 18 + pu * 4, 0, 6.283); c.stroke();
          c.fillStyle = '#d8443a'; c.font = 'bold 9px "Lucida Console", monospace'; c.textAlign = 'center'; c.fillText('KAMIKAZE', e.x, e.y - 26);
        }
        if (e.d.special && !e.dying && !BC.CINE) {
          c.fillStyle = '#d8443a'; c.font = '9px "Lucida Console", monospace'; c.textAlign = 'center';
          c.fillText('SPECIAL TARGET', e.x, e.y - e.d.ry - 20);
        }
      }
    }
  };
})();
