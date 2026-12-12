'use strict';
// ===== WEAPONS: armas del jugador y todos los proyectiles =====
BC.WEAPONS = [
  { id: 'mg', name: 'MACHINE GUN', cd: 0.075 },
  { id: 'missile', name: 'MISSILES', cd: 0.55 },
  { id: 'bomb', name: 'BOMBS', cd: 0.32 },
  { id: 'cluster', name: 'CLUSTER', cd: 0.9 }
];

BC.Weapons = {
  list: [],
  reset() { this.list = []; },
  spawn(o) { o.t = 0; o.px = o.x; o.py = o.y; this.list.push(o); return o; },

  fire(p) {
    if (p.fireCd > 0) return;
    const w = p.weapons()[p.weapon];
    if (p.ammo[p.weapon] < 1) {
      BC.Audio.play('empty'); p.fireCd = 0.3;
      BC.Game.toast('NO ' + w.name + ' — Q/E TO SWITCH', '#c0302a', 'noammo');
      return;
    }
    p.ammo[p.weapon]--; p.fireCd = w.cd * p.plane.cdMul[p.weapon];
    if (p.isTank()) return BC.TankCtl.fire(p, w);
    const h = p.heading();
    if (w.id === 'mg') {
      const sp = p.plane.guns === 'wings' ? 1150 : 950;
      let a, nx, ny;
      if (p.plane.guns === 'wings') {
        // caza: ametralladoras de las alas, solo hacia delante, con convergencia automática
        // hacia el blanco que esté dentro del cono frontal (hasta ±17°)
        p.gunAlt = -p.gunAlt;
        const m = p.local(8, p.gunAlt > 0 ? 3 : -1.5), L = p.lock;
        a = (L ? L.a : h) + BC.rand(-0.015, 0.015); nx = m.x + Math.cos(h) * 6; ny = m.y + Math.sin(h) * 6;
      } else {
        // bombardero: torreta delantera si el blanco está delante, trasera si está detrás
        const t = p.turretAim(), m = p.mount(t.side), k = p.plane.look.scale;
        p.gunAng = t.a; p.gunSide = t.side; p.gunT = 0.4;
        a = t.a + BC.rand(-0.03, 0.03); nx = m.x + Math.cos(t.a) * 10 * k; ny = m.y + Math.sin(t.a) * 10 * k;
      }
      this.spawn({ k: 'bullet', x: nx, y: ny, vx: Math.cos(a) * sp + p.vx * 0.4, vy: Math.sin(a) * sp + p.vy * 0.4, life: 0.85, dmg: 1, pad: p.plane.guns === 'wings' ? 7 : 2 });
      BC.FX.spark(nx, ny, a, 160, '#fff');
      BC.FX.flash(nx, ny, 5);
      BC.Audio.play('mg');
    } else if (w.id === 'missile') {
      const target = BC.Enemies.findTarget(p);
      this.spawn({ k: 'missile', x: p.x, y: p.y + 7, vx: p.vx + Math.cos(h) * 90, vy: p.vy + 60, ang: Math.atan2(p.vy + 60, p.vx + Math.cos(h) * 90),
        spd: Math.max(150, Math.hypot(p.vx, p.vy)), life: 4.5, target, dmg: 11, trail: 0 });
      BC.Audio.play('missile');
    } else if (w.id === 'bomb') {
      this.spawn({ k: 'bomb', x: p.x, y: p.y + 9, vx: p.vx * 0.85, vy: Math.max(p.vy, 0) + 30, life: 9, dmg: 16 * p.plane.bombMul, rad: 105 * Math.sqrt(p.plane.bombMul), size: 1.4 * p.plane.bombMul });
      BC.Audio.play('drop');
    } else {
      this.spawn({ k: 'cluster', x: p.x, y: p.y + 9, vx: p.vx * 0.85, vy: Math.max(p.vy, 0) + 30, life: 9 });
      BC.Audio.play('drop');
    }
  },

  // explosión con daño de área; owner 'p' daña enemigos, 'e' daña al jugador
  explode(x, y, rad, dmg, owner, size) {
    BC.FX.explosion(x, y, size);
    if (owner === 'p') BC.Enemies.splash(x, y, rad, dmg);
    else {
      const P = BC.Player;
      if (P.alive) { const d = Math.sqrt(BC.dist2(x, y, P.x, P.y)); if (d < rad) P.damage(dmg * (1 - d / rad * 0.6)); }
    }
  },

  update(dt) {
    const W = BC.World, P = BC.Player, E = BC.Enemies;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const o = this.list[i];
      o.t += dt; o.px = o.x; o.py = o.y;
      let kill = o.t > o.life;
      switch (o.k) {
        case 'bullet': {
          o.x += o.vx * dt; o.y += o.vy * dt;
          const e = E.hitSeg(o.px, o.py, o.x, o.y, o.pad || 2);
          if (BC.Pickups.shoot(o.px, o.py, o.x, o.y)) { kill = true; break; }
          if (e) { E.hit(e, o.dmg, o.x, o.y, Math.atan2(o.vy, o.vx)); kill = true; }
          else if (o.y > W.groundY(o.x)) { BC.FX.impact(o.x, W.groundY(o.x)); kill = true; }
          break;
        }
        case 'missile': {
          if (!o.target || o.target.dying || o.target.dead) o.target = E.nearest(o.x, o.y, o.vx);
          o.spd = Math.min(720, o.spd + 950 * dt);
          const arm = o.ground ? 0.05 : 0.18;
          if (o.target && o.t > arm) {
            const c = E.center(o.target);
            const want = Math.atan2(c.y - o.y, c.x - o.x);
            o.ang += BC.clamp(BC.angDiff(o.ang, want), -3.6 * dt, 3.6 * dt);
          } else if (o.t <= arm && !o.ground) o.ang = Math.atan2(o.vy, o.vx);
          o.vx = Math.cos(o.ang) * o.spd; o.vy = Math.sin(o.ang) * o.spd;
          if (o.t < arm && !o.ground) o.vy += 380 * dt * (0.18 / Math.max(0.18, o.t + dt)); // pequeña caída al soltarlo del avión
          if (o.ground) { o.vx = Math.cos(o.ang) * o.spd; o.vy = Math.sin(o.ang) * o.spd; }
          o.x += o.vx * dt; o.y += o.vy * dt;
          o.trail += dt;
          if (o.trail > 0.025) { o.trail = 0; BC.FX.smoke(o.x, o.y, 0.35, 0.15, 0, -4); }
          const e = E.hitSeg(o.px, o.py, o.x, o.y, 6);
          if (e || (o.y > W.groundY(o.x) && o.t > 0.2) || kill) { this.explode(o.x, o.y, 60, o.dmg, 'p', 0.9); if (e) E.hit(e, o.dmg * 0.4, o.x, o.y, o.ang); kill = true; }
          break;
        }
        case 'bomb': case 'cluster': {
          o.vy += BC.GRAV * dt; o.vx *= Math.exp(-0.25 * dt);
          o.x += o.vx * dt; o.y += o.vy * dt;
          const gy = W.groundY(o.x);
          if (o.k === 'cluster' && (o.t > 0.6 || o.y > gy - 150)) {
            BC.FX.flash(o.x, o.y, 18); BC.FX.ring(o.x, o.y, 40, 'rgba(197,139,255,'); BC.Audio.play('small');
            for (let j = 0; j < 7; j++) this.spawn({ k: 'bomb', x: o.x, y: o.y, vx: o.vx + BC.rand(-170, 170), vy: o.vy * 0.5 + BC.rand(-140, 20), life: 6, dmg: 9, rad: 70, size: 0.8, small: true });
            kill = true; break;
          }
          const e = E.hitSeg(o.px, o.py, o.x, o.y, 3);
          if (e || o.y > gy) { this.explode(o.x, Math.min(o.y, gy), o.rad, o.dmg, 'p', o.size); if (e) E.hit(e, o.dmg * 0.4, o.x, o.y, 1.57); kill = true; }
          break;
        }
        case 'ebullet': {
          let au = null;
          o.x += o.vx * dt; o.y += o.vy * dt;
          const dh = BC.Defenses.hitSeg(o.px, o.py, o.x, o.y);
          if (P.alive && BC.segHit(o.px, o.py, o.x, o.y, P.x, P.y, P.r * 1.6, P.ry)) { P.damage(o.dmg); BC.FX.spark(o.x, o.y, BC.rand(0, 6.28), 150); kill = true; }
          else if (dh) { BC.Defenses.damage(dh, o.dmg * 0.5); BC.FX.spark(o.x, o.y, BC.rand(0, 6.28), 150, '#ffffff'); kill = true; }
          else if (BC.Harbor.list.length && (au = BC.Harbor.hitSeg(o.px, o.py, o.x, o.y))) { BC.Harbor.damage(au, o.dmg * 0.3, o.x); BC.FX.spark(o.x, o.y, BC.rand(3.4, 6), 140, '#ffffff'); kill = true; }
          else if (BC.Allies.list.length && (au = BC.Allies.hitSeg(o.px, o.py, o.x, o.y))) { BC.Allies.damage(au, o.dmg); BC.FX.spark(o.x, o.y, BC.rand(0, 6.28), 150); kill = true; }
          else if (o.y > W.groundY(o.x)) { BC.FX.impact(o.x, W.groundY(o.x)); if (o.base && o.x < BC.BASE_X) BC.Base.damage(o.dmg * 0.25, o.x, o.y); kill = true; }
          break;
        }
        case 'flak': {
          o.x += o.vx * dt; o.y += o.vy * dt;
          const near = (P.alive && BC.dist2(o.x, o.y, P.x, P.y) < 40 * 40) || (BC.Allies.list.length && BC.Allies.near(o.x, o.y, 34));
          if (near || o.t > o.fuse) { BC.FX.flak(o.x, o.y); if (P.alive) { const d = Math.sqrt(BC.dist2(o.x, o.y, P.x, P.y)); if (d < 60) P.damage(o.dmg * (1 - d / 60 * 0.6)); } BC.Allies.splash(o.x, o.y, 55, o.dmg * 0.6); kill = true; }
          break;
        }
        case 'torp': { // torpedo: corre bajo la superficie hacia el barco
          o.x += o.vx * dt; o.y = BC.SEA_Y + 3;
          if (Math.random() < dt * 14) BC.FX.splash(o.x + 8, BC.SEA_Y, 0.15);
          const sh = BC.Harbor.at(o.x, BC.SEA_Y - 2);
          if (sh) {
            BC.Harbor.damage(sh, o.dmg, o.x);
            BC.FX.explosion(o.x, BC.SEA_Y - 6, 1.5, { debris: 6, ground: false });
            for (let j = 0; j < 4; j++) BC.FX.splash(o.x + BC.rand(-14, 14), BC.SEA_Y, 1.6);
            BC.Audio.play('boom'); BC.FX.shakeAdd(4); kill = true;
          }
          break;
        }
        case 'pflak': {
          o.x += o.vx * dt; o.y += o.vy * dt;
          const e = E.hitSeg(o.px, o.py, o.x, o.y, 26);
          if (BC.Pickups.shoot(o.px, o.py, o.x, o.y)) { BC.FX.flak(o.x, o.y); kill = true; break; }
          if (e || o.t > o.fuse || o.y > W.groundY(o.x)) {
            const ey = Math.min(o.y, W.groundY(o.x));
            if (o.crit) { // disparo crítico de la torreta
              if (e) { const c = E.center(e); BC.FX.text(c.x, c.y - 30, '¡CRÍTICO!', '#d8443a'); E.hit(e, o.crit, o.x, o.y, Math.atan2(o.vy, o.vx)); }
              BC.FX.explosion(o.x, ey, 1.1, { debris: 4 }); BC.FX.flak(o.x, ey); BC.FX.shakeAdd(2.5); BC.Audio.play('boom');
              E.splash(o.x, o.y, o.rad || 90, o.dmg);
            } else { BC.FX.flak(o.x, ey); E.splash(o.x, o.y, 55, o.dmg); }
            kill = true;
          }
          break;
        }
        case 'pshell': {
          o.vy += (o.g || 420) * dt; o.x += o.vx * dt; o.y += o.vy * dt;
          const gy = W.groundY(o.x), e = E.hitSeg(o.px, o.py, o.x, o.y, 3);
          if (e || o.y > gy) { this.explode(o.x, Math.min(o.y, gy), o.rad || 70, o.dmg, 'p', o.size || 0.9); kill = true; }
          break;
        }
        case 'ebomb': case 'shell': {
          o.vy += (o.k === 'shell' ? 420 : BC.GRAV) * dt;
          o.x += o.vx * dt; o.y += o.vy * dt;
          const gy = W.groundY(o.x);
          const sh = o.ship && BC.Harbor.at(o.x, o.y);
          if (sh) { BC.Harbor.damage(sh, o.dmg, o.x); BC.FX.explosion(o.x, o.y, 1.2, { debris: 6, ground: false }); BC.Audio.play('boom'); kill = true; }
          else if (P.alive && BC.segHit(o.px, o.py, o.x, o.y, P.x, P.y, P.r * 1.6, P.ry)) { this.explode(o.x, o.y, 50, 10, 'e', 0.8); kill = true; }
          else if (o.y > gy) {
            if (o.atP) { this.explode(o.x, gy, 55, o.dmg, 'e', 0.8); if (o.x < BC.BASE_X + 20) BC.Base.damage(o.dmg * 0.4, o.x, gy); }
            else if (o.x < BC.BASE_X + 20) BC.Base.damage(o.dmg, o.x, gy);
            else BC.FX.explosion(o.x, gy, 0.7, { debris: 2, shake: 2 });
            BC.Defenses.splash(o.x, 45, o.k === 'shell' ? 7 : 10);
            kill = true;
          }
          break;
        }
      }
      if (kill || o.x < -400 || o.x > BC.WORLD_W + 400 || o.y < BC.CEIL - 1200) { this.list[i] = this.list[this.list.length - 1]; this.list.pop(); }
    }
  },

  draw(c, x0, x1) {
    for (const o of this.list) {
      if (o.x < x0 - 40 || o.x > x1 + 40) continue;
      switch (o.k) {
        case 'bullet': { // trazadora: borde oscuro + núcleo ámbar, visible sobre cielo claro y suelo negro
          const k = 0.028, tx = o.x - o.vx * k, ty = o.y - o.vy * k;
          c.lineCap = 'round';
          c.strokeStyle = 'rgba(20,20,20,0.6)'; c.lineWidth = 1.6;
          c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(tx, ty); c.stroke();
          c.strokeStyle = '#ffc94a'; c.lineWidth = 0.8;
          c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(tx, ty); c.stroke();
          c.fillStyle = '#fff4d0'; c.beginPath(); c.arc(o.x, o.y, 0.9, 0, 6.283); c.fill();
          c.lineCap = 'butt';
          break;
        }
        case 'torp': { // torpedo con estela blanca
          c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 2; c.beginPath(); c.moveTo(o.x + 8, BC.SEA_Y + 1); c.lineTo(o.x + 70, BC.SEA_Y + 1); c.stroke();
          c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 4; c.beginPath(); c.moveTo(o.x + 20, BC.SEA_Y + 1); c.lineTo(o.x + 110, BC.SEA_Y + 1); c.stroke();
          c.fillStyle = '#151515'; c.fillRect(o.x - 6, BC.SEA_Y + 1.5, 12, 2.4);
          break;
        }
        case 'ebullet': { // balas enemigas: trazadora roja
          const k = 0.02;
          c.lineCap = 'round';
          c.strokeStyle = 'rgba(20,20,20,0.7)'; c.lineWidth = 3;
          c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(o.x - o.vx * k, o.y - o.vy * k); c.stroke();
          c.strokeStyle = '#e0483c'; c.lineWidth = 1.5;
          c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(o.x - o.vx * k, o.y - o.vy * k); c.stroke();
          c.lineCap = 'butt';
          break;
        }
        case 'flak': case 'pflak':
          if (o.crit) { // proyectil crítico: más grande, con estela roja
            c.strokeStyle = 'rgba(216,68,58,0.75)'; c.lineWidth = 3; c.lineCap = 'round';
            c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(o.x - o.vx * 0.03, o.y - o.vy * 0.03); c.stroke(); c.lineCap = 'butt';
            c.fillStyle = '#111'; c.beginPath(); c.arc(o.x, o.y, 4.2, 0, 6.283); c.fill();
            c.fillStyle = '#ff6a3a'; c.beginPath(); c.arc(o.x, o.y, 2.2, 0, 6.283); c.fill();
            break;
          }
          c.fillStyle = '#111'; c.beginPath(); c.arc(o.x, o.y, 2.6, 0, 6.283); c.fill();
          c.fillStyle = o.k === 'pflak' ? '#ffc94a' : '#e0483c'; c.beginPath(); c.arc(o.x, o.y, 1.3, 0, 6.283); c.fill();
          break;
        case 'missile':
          c.save(); c.translate(o.x, o.y); c.rotate(o.ang);
          c.fillStyle = '#151515'; c.fillRect(-9, -1.8, 16, 3.6); c.beginPath(); c.moveTo(7, -1.8); c.lineTo(11, 0); c.lineTo(7, 1.8); c.fill();
          c.fillRect(-9, -4, 3, 8);
          c.fillStyle = '#ffcf6b'; c.beginPath(); c.arc(-11, 0, 2.4 + Math.random(), 0, 6.283); c.fill();
          c.restore(); break;
        case 'bomb': case 'cluster': case 'ebomb': case 'shell': case 'pshell': {
          const s = o.small ? 0.65 : (o.k === 'shell' || o.k === 'pshell') ? 0.5 : 1;
          c.save(); c.translate(o.x, o.y); c.rotate(Math.atan2(o.vy, o.vx)); c.scale(s, s);
          c.fillStyle = o.k === 'cluster' ? '#3a2a4a' : '#141414';
          c.beginPath(); c.ellipse(0, 0, 8, 3.4, 0, 0, 6.283); c.fill();
          c.fillRect(-12, -4, 4, 8);
          c.restore(); break;
        }
      }
    }
  }
};
