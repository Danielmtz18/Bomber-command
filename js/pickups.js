'use strict';
// ===== PICKUPS: cajas de suministros (caen con paracaídas y se recogen volando cerca) =====
BC.PICKUP_TYPES = {
  mg: { label: 'MG AMMO', w: 0, amt: 120, col: '#e2b84c', ch: 'M' },
  missile: { label: 'MISSILES', w: 1, amt: 3, col: '#f07a45', ch: 'R' },
  bomb: { label: 'BOMBS', w: 2, amt: 4, col: '#d9d9d9', ch: 'B' },
  cluster: { label: 'CLUSTER BOMBS', w: 3, amt: 2, col: '#b58cff', ch: 'C' },
  repair: { label: 'REPAIR', w: -1, amt: 40, col: '#4fc75f', ch: '+' }
};

BC.Pickups = {
  list: [], LIFE: 16, R: 52,
  reset() { this.list = []; },
  spawn(x, y, type, sky) {
    // en modo tanque las cajas bajan en paracaídas hasta el suelo, para poder recogerlas
    const tank = BC.Player.isTank && BC.Player.isTank();
    if (BC.Player.isTurret && BC.Player.isTurret()) { // modo torreta: llegan del cielo justo sobre la torreta
      x = BC.Player.x + BC.rand(-4, 4); y = BC.World.groundY(x) - 430; sky = true;
    }
    this.list.push({ x: BC.clamp(x, 30, BC.ENEMY_X - 80), y: tank ? Math.min(y, BC.World.groundY(x) - 60) : y, vy: sky ? 40 : -60, type, state: 'fall', t: 0, chute: 0, balloon: 0,
      sky: !!sky || tank, ground: tank, alt: tank ? 9 : BC.rand(150, 240) });
  },
  update(dt) {
    const P = BC.Player, W = BC.World;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const k = this.list[i];
      k.t += dt;
      const hoverY = Math.max(110, W.groundY(k.x) - k.alt);
      if (k.state === 'fall') {
        if (k.sky) { // lanzamiento aéreo: baja en paracaídas hasta su altura y se infla el globo
          k.chute = Math.min(1, k.chute + dt * 2.5);
          k.y += (k.ground ? (BC.Player.isTurret() ? 95 : 120) : 45) * dt; k.x += Math.sin(k.t * 1.7) * 14 * dt;
          if (k.y >= hoverY) { k.state = 'float'; k.t = 0; BC.FX.ring(k.x, k.y - 20, 22, 'rgba(255,255,255,'); }
        } else {   // soltada por un enemigo: un globo la eleva
          k.balloon = Math.min(1, k.balloon + dt * 1.8);
          k.vy += (-70 * k.balloon - k.vy) * 3 * dt + (1 - k.balloon) * BC.GRAV * 0.4 * dt;
          k.y += k.vy * dt;
          const gy = W.groundY(k.x);
          if (k.y > gy - 10) { k.y = gy - 10; k.vy = Math.min(0, k.vy); }
          if (k.y <= hoverY && k.balloon >= 1) { k.state = 'float'; k.t = 0; }
        }
      } else if (k.ground) {
        k.chute = Math.max(0, k.chute - dt * 3); k.y = hoverY;
        if (k.t > this.LIFE + 6) { this.list.splice(i, 1); continue; }
      } else {
        k.balloon = 1; k.chute = Math.max(0, k.chute - dt * 3);
        if (k.t < this.LIFE) { k.y += (hoverY + Math.sin(k.t * 1.6 + k.x) * 6 - k.y) * Math.min(1, dt * 2); k.x += Math.sin(k.t * 0.7 + k.x) * 8 * dt; }
        else { k.y -= 60 * dt; if (k.t > this.LIFE + 3) { this.list.splice(i, 1); continue; } } // se va volando
      }
      if (P.alive && BC.dist2(k.x, k.y, P.x, P.y) < this.R * this.R) { this.collect(k); this.list.splice(i, 1); }
    }
  },
  // modo torreta: un proyectil que atraviesa una caja la recoge
  shoot(x1, y1, x2, y2) {
    if (!BC.Player.isTurret || !BC.Player.isTurret()) return false;
    for (let i = 0; i < this.list.length; i++) {
      const k = this.list[i];
      if (BC.segHit(x1, y1, x2, y2, k.x, k.y - (k.chute > 0.3 ? 6 : 0), 24, 24)) { this.collect(k); this.list.splice(i, 1); return true; }
    }
    return false;
  },
  collect(k) {
    const T = BC.PICKUP_TYPES[k.type], P = BC.Player;
    let w = T.w, amt = T.amt, label = T.label;
    if (P.plane.pick && T.w >= 0) { [w, amt] = P.plane.pick[k.type]; label = P.weapons()[w].name; }
    if (w < 0) { P.hp = Math.min(P.maxHp, P.hp + T.amt); BC.Base.hp = Math.min(BC.Base.max, BC.Base.hp + 6); }
    else P.ammo[w] = Math.min(P.MAX_AMMO[w], P.ammo[w] + amt);
    const txt = w < 0 ? '+40 HP  +6 BASE' : '+' + amt + ' ' + label;
    BC.FX.ring(k.x, k.y, 46, 'rgba(255,255,255,');
    BC.FX.ring(k.x, k.y, 28, 'rgba(255,255,255,');
    for (let i = 0; i < 8; i++) BC.FX.spark(k.x, k.y, i * 0.785, 160, T.col);
    BC.FX.text(k.x, k.y - 18, txt, '#111');
    BC.Game.toast('PICKED UP: ' + txt, T.col);
    BC.Game.addScore(25);
    BC.Game.stats.picks++;
    BC.Audio.play('pickup');
  },
  draw(c, x0, x1) {
    const now = performance.now() / 1000;
    for (const k of this.list) {
      if (k.x < x0 - 40 || k.x > x1 + 40) continue;
      if (k.state === 'float' && k.t > this.LIFE - 3 && k.t < this.LIFE && Math.floor(k.t * 8) % 2 === 0) continue;
      const T = BC.PICKUP_TYPES[k.type];
      if (k.state === 'fall' && k.chute > 0.05) {
        const s = k.chute;
        c.strokeStyle = 'rgba(40,40,40,0.7)'; c.lineWidth = 0.8;
        c.beginPath(); c.moveTo(k.x - 7, k.y - 5); c.lineTo(k.x - 15 * s, k.y - 26 * s); c.moveTo(k.x + 7, k.y - 5); c.lineTo(k.x + 15 * s, k.y - 26 * s);
        c.moveTo(k.x, k.y - 5); c.lineTo(k.x, k.y - 30 * s); c.stroke();
        c.fillStyle = '#ededed'; c.strokeStyle = '#333';
        c.beginPath(); c.ellipse(k.x, k.y - 26 * s, 17 * s, 10 * s, 0, Math.PI, 0); c.closePath(); c.fill(); c.stroke();
      }
      if (k.balloon > 0.05) {
        const b = k.balloon, by = k.y - 14 - 18 * b;
        c.strokeStyle = 'rgba(40,40,40,0.8)'; c.lineWidth = 0.8;
        c.beginPath(); c.moveTo(k.x, k.y - 6); c.lineTo(k.x, by + 9 * b); c.stroke();
        c.fillStyle = '#e8e8e8'; c.strokeStyle = '#333';
        c.beginPath(); c.ellipse(k.x, by, 8 * b, 10 * b, 0, 0, 6.283); c.fill(); c.stroke();
        c.fillStyle = T.col; c.beginPath(); c.ellipse(k.x - 2.5 * b, by - 3 * b, 2 * b, 3 * b, 0, 0, 6.283); c.fill();
      }
      // anillo pulsante para que se vea sobre el suelo negro
      const pul = 0.5 + 0.5 * Math.sin(now * 5 + k.x);
      c.strokeStyle = T.col; c.globalAlpha = 0.35 + 0.4 * pul; c.lineWidth = 1.5;
      c.beginPath(); c.arc(k.x, k.y, 14 + pul * 3, 0, 6.283); c.stroke(); c.globalAlpha = 1;
      c.fillStyle = '#5d5540'; c.fillRect(k.x - 8, k.y - 6, 16, 12);
      c.fillStyle = T.col; c.fillRect(k.x - 8, k.y - 1.5, 16, 3);
      c.strokeStyle = '#1a1a1a'; c.lineWidth = 1; c.strokeRect(k.x - 8, k.y - 6, 16, 12);
      c.fillStyle = '#111'; c.font = 'bold 8px "Lucida Console", monospace'; c.textAlign = 'center'; c.fillText(T.ch, k.x, k.y - 2);
    }
  }
};
