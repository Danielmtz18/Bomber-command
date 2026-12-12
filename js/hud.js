'use strict';
// ===== HUD: interfaz en pantalla (coordenadas CSS) =====
BC.HUD = {
  L: null,
  font(px, bold) { return (bold ? 'bold ' : '') + px + 'px "Lucida Console", ui-monospace, Menlo, monospace'; },

  layout(w, h) {
    const u = BC.clamp(Math.min(w / 900, h / 560), BC.Input.showTouch() ? 0.86 : 0.72, 1.15); // en celular, botones más grandes
    // en táctil, los botones de arma terminan por encima del botón FIRE
    const fr = Math.max(42, 54 * u), touch = BC.Input.showTouch(), y0 = 52 * u;
    const bottom = touch ? h - 2 * fr - 18 * u - 14 * u : h - 30 * u;
    const slot = Math.min(46 * u, (bottom - y0) / 4.5), gap = slot * 0.16;
    const slots = [];
    for (let i = 0; i < 4; i++) slots.push({ x: 10 * u, y: y0 + i * (slot + gap), s: slot });
    const ps = 34 * u;
    this.L = { w, h, u, slots, pause: { x: w - ps - 10 * u, y: 10 * u, s: ps },
      fs: { x: w - ps - 10 * u, y: 10 * u + (BC.Game.canZoom() ? 3 : 1) * (ps + 7 * u), s: ps },
      zin: { x: w - ps - 10 * u, y: 10 * u + ps + 8 * u, s: ps }, zout: { x: w - ps - 10 * u, y: 10 * u + 2 * (ps + 6 * u) + 2 * u, s: ps }, compass: { x: w - ps - 24 * u - 46 * u, y: 12 * u + 46 * u, r: 44 * u } };
    return this.L;
  },
  hitTest(x, y) {
    const L = this.L; if (!L) return null;
    const inR = (r) => x >= r.x && x <= r.x + r.s && y >= r.y && y <= r.y + r.s;
    if (BC.Game.state === 'playing' || BC.Game.state === 'paused') if (inR(L.pause)) return { type: 'pause' };
    if (BC.Game.state === 'playing' && BC.Game.canZoom()) { if (inR(L.zin)) return { type: 'zoom', d: 1 }; if (inR(L.zout)) return { type: 'zoom', d: -1 }; }
    if ((BC.Game.state === 'playing' || BC.Game.state === 'paused') && BC.Game.fsSupported() && inR(L.fs)) return { type: 'fs' };
    if (BC.Game.state === 'playing' && BC.Input.showTouch()) {
      const f = this.fireBtn(); if ((x - f.x) ** 2 + (y - f.y) ** 2 < (f.r * 1.15) ** 2) return { type: 'fire' };
      if (BC.Player.isTank() && !BC.Player.isTurret()) for (const b of this.driveBtns()) if (Math.abs(x - b.x) < b.s * 0.6 && Math.abs(y - b.y) < b.s * 0.6) return { type: 'drive', d: b.d };
    }
    if (BC.Game.state === 'playing') for (let i = 0; i < BC.Player.weapons().length; i++) if (inR(L.slots[i])) return { type: 'weapon', i };
    return null;
  },

  bar(c, x, y, w, h, r, col) {
    c.fillStyle = 'rgba(255,255,255,0.75)'; c.fillRect(x, y, w, h);
    c.fillStyle = col; c.fillRect(x + 1, y + 1, (w - 2) * BC.clamp(r, 0, 1), h - 2);
    c.strokeStyle = '#1c1c1c'; c.lineWidth = 1; c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  },
  barCol(r) { return r > 0.5 ? '#6cbf6f' : r > 0.25 ? '#e0b240' : '#d8443a'; },

  draw(c, w, h) {
    const G = BC.Game, P = BC.Player, L = this.layout(w, h), u = L.u;
    if (G.state === 'menu') return;
    const now = performance.now() / 1000;
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';

    // --- barra superior ---
    const cw = 104 * u, cx = w / 2, top = 8 * u, lab = 9 * u;
    const cols = [cx - cw * 1.55, cx - cw * 0.5, cx + cw * 0.55, cx + cw * 1.55];
    if (G.escort) { // fondo claro para leer la barra sobre el cielo oscuro
      c.fillStyle = 'rgba(235,235,235,0.72)'; this.rrect(c, cols[0] - cw * 0.55, top - 3 * u, cols[3] - cols[0] + cw * 1.1, 47 * u, 6 * u); c.fill();
    }
    c.font = this.font(lab); c.fillStyle = '#2a2a2a';
    const esc = G.escort;
    (esc ? ['HEALTH', 'SCORE', 'BOMBERS', 'MISSION'] : ['HEALTH', 'SCORE', G.harbor ? 'FLEET' : 'BASE', 'WAVE']).forEach((t, i) => c.fillText(t, cols[i], top + lab));
    const by = top + lab + 4 * u, bh = 12 * u, bw = cw * 0.86;
    const hr = P.hp / P.maxHp;
    this.bar(c, cols[0] - bw / 2, by, bw, bh, hr, P.hurtT > 0 ? '#ffffff' : this.barCol(hr));
    if (esc) { const br = BC.Allies.bomberHp(); this.bar(c, cols[2] - bw / 2, by, bw, bh, br, this.barCol(br)); }
    else if (G.harbor) { const fr = BC.Harbor.fleetHp(); this.bar(c, cols[2] - bw / 2, by, bw, bh, fr, this.barCol(fr)); }
    else this.bar(c, cols[2] - bw / 2, by, bw, bh, BC.Base.hp / BC.Base.max, BC.Base.flash > 0 ? '#ffffff' : this.barCol(BC.Base.hp / BC.Base.max));
    c.fillStyle = 'rgba(255,255,255,0.75)'; c.fillRect(cols[1] - bw / 2, by, bw, bh); c.strokeStyle = '#1c1c1c'; c.strokeRect(cols[1] - bw / 2 + 0.5, by + 0.5, bw - 1, bh - 1);
    c.fillRect(cols[3] - bw / 2, by, bw, bh); c.strokeRect(cols[3] - bw / 2 + 0.5, by + 0.5, bw - 1, bh - 1);
    c.fillStyle = '#111'; c.font = this.font(10 * u, true);
    c.fillText(String(Math.floor(G.score)), cols[1], by + bh - 3 * u);
    c.fillText(esc ? G.wave + '  ·  ' + Math.round(BC.Allies.progress() * 100) + '%' : G.wave + '  ·  ' + G.remaining() + ' LEFT', cols[3], by + bh - 3 * u);
    c.font = this.font(8 * u); c.fillStyle = '#444';
    c.fillText('best ' + G.best, cols[1], by + bh + 10 * u);
    c.fillStyle = '#2f7a3a'; c.font = this.font(9 * u, true);
    c.fillText(esc ? BC.Allies.bombers().length + '/' + BC.Allies.total() + ' · ALA ' + BC.Allies.wings().length + '/' + BC.Allies.SLOTS.length : G.harbor ? BC.Harbor.afloat().length + '/' + BC.Harbor.list.length + ' SHIPS · PTS ' + Math.floor(G.points) : 'PTS ' + Math.floor(G.points), cols[2], by + bh + 10 * u);
    c.font = this.font(8 * u); c.fillStyle = '#444';
    if (P.repairing && P.alive) { c.fillStyle = '#2f7a3a'; c.fillText('REPAIRING', cols[0], by + bh + 10 * u); }
    else if (hr < 0.3 && P.alive && Math.sin(now * 8) > 0) { c.fillStyle = '#c0302a'; c.fillText('LOW HEALTH', cols[0], by + bh + 10 * u); }

    // --- alerta y notificaciones ---
    if (G.alertT > 0) {
      const a = Math.min(1, G.alertT * 2) * (0.75 + 0.25 * Math.sin(now * 12));
      c.globalAlpha = a; c.fillStyle = G.alertCol; c.font = this.font(15 * u, true);
      c.fillText(G.alertText, w / 2, by + bh + 32 * u); c.globalAlpha = 1;
    }
    c.font = this.font(10 * u);
    G.toasts.forEach((t, i) => {
      c.globalAlpha = Math.min(1, t.t * 1.5);
      const ty = by + bh + 52 * u + i * 14 * u, tw = c.measureText(t.text).width + 14 * u;
      c.fillStyle = 'rgba(20,20,20,0.55)'; c.fillRect(w / 2 - tw / 2, ty - 10 * u, tw, 14 * u);
      c.fillStyle = t.col; c.fillText(t.text, w / 2, ty);
    });
    c.globalAlpha = 1;

    // --- armas (lateral izquierdo) ---
    if (G.state !== 'build') P.weapons().forEach((w, i) => this.slot(c, L.slots[i], w.id, P.weapon === i, P.ammo[i], u, i));

    // --- pausa ---
    const p = L.pause;
    c.fillStyle = 'rgba(30,30,30,0.35)'; c.fillRect(p.x, p.y, p.s, p.s);
    c.strokeStyle = '#f2f2f2'; c.lineWidth = 1.5; c.strokeRect(p.x + 0.5, p.y + 0.5, p.s - 1, p.s - 1);
    c.fillStyle = '#f2f2f2';
    for (let i = 0; i < 3; i++) c.fillRect(p.x + p.s * 0.25, p.y + p.s * (0.3 + i * 0.2) - 1, p.s * 0.5, 2);
    if (G.state === 'playing' && G.fsSupported()) { // pantalla completa: cuatro esquinas
      const f = L.fs, k = f.s * 0.22, a = f.s * 0.2, on = G.isFs();
      c.fillStyle = 'rgba(30,30,30,0.35)'; c.fillRect(f.x, f.y, f.s, f.s);
      c.strokeStyle = '#f2f2f2'; c.lineWidth = 1.5; c.strokeRect(f.x + 0.5, f.y + 0.5, f.s - 1, f.s - 1);
      c.lineWidth = 2; c.beginPath();
      for (const [cx, cy, sx, sy] of [[f.x + a, f.y + a, 1, 1], [f.x + f.s - a, f.y + a, -1, 1], [f.x + a, f.y + f.s - a, 1, -1], [f.x + f.s - a, f.y + f.s - a, -1, -1]]) {
        const d = on ? -1 : 1, px = on ? cx + sx * k : cx, py = on ? cy + sy * k : cy;
        c.moveTo(px + sx * k * d, py); c.lineTo(px, py); c.lineTo(px, py + sy * k * d);
      }
      c.stroke();
    }
    if (G.state === 'playing' && G.canZoom()) for (const [z, plus] of [[L.zin, true], [L.zout, false]]) { // acercar / alejar
      c.fillStyle = 'rgba(30,30,30,0.35)'; c.fillRect(z.x, z.y, z.s, z.s);
      c.strokeStyle = '#f2f2f2'; c.lineWidth = 1.5; c.strokeRect(z.x + 0.5, z.y + 0.5, z.s - 1, z.s - 1);
      c.fillStyle = '#f2f2f2'; c.fillRect(z.x + z.s * 0.27, z.y + z.s / 2 - 1.2, z.s * 0.46, 2.4);
      if (plus) c.fillRect(z.x + z.s / 2 - 1.2, z.y + z.s * 0.27, 2.4, z.s * 0.46);
    }

    if (G.state !== 'build') this.compass(c, L.compass, u, now);
    if (G.state !== 'build') {
      this.minimap(c, w, h, u);
      this.bomberArrow(c, w, h, u);
      if (BC.Input.showTouch()) this.touch(c, w, h, u);
    }
    if (BC.Input.mouseAim() && G.state === 'playing' && P.alive) this.crosshair(c, BC.Input.mouse.x, BC.Input.mouse.y, u);

    if (!P.alive && G.state === 'playing') {
      c.fillStyle = '#111'; c.font = this.font(13 * u, true);
      c.fillText('REDEPLOYING IN ' + Math.max(0, P.respawnT).toFixed(1), w / 2, h * 0.45);
    }
    if (G.breakT > 0 && G.state === 'playing') {
      c.fillStyle = '#222'; c.font = this.font(11 * u);
      c.fillText('RETURNING TO BASE…', w / 2, h * 0.32);
    }
  },

  rrect(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r); c.lineTo(x + w, y + h - r);
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  },
  // icono de cada arma (dibujado en un cuadro de 46 unidades centrado en 0,0)
  icon(c, id, col = '#f4f4f4') {
    c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 2.2; c.lineCap = 'round';
    if (id === 'mg') { for (let j = -1; j <= 1; j++) { c.beginPath(); c.moveTo(j * 9 - 4, 4); c.lineTo(j * 9 + 3, -4); c.stroke(); } }
    else if (id === 'tmg') { for (let j = -1; j <= 1; j++) { c.beginPath(); c.moveTo(j * 7 - 2, 9); c.lineTo(j * 7 + 4, -9); c.stroke(); } }
    else if (id === 'cannon') { c.lineWidth = 1.6; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(-14, 10); c.quadraticCurveTo(0, -22, 14, 10); c.stroke(); c.setLineDash([]); c.beginPath(); c.arc(14, 9, 3.6, 0, 6.283); c.fill(); }
    else if (id === 'aashell') { c.beginPath(); c.moveTo(-12, 12); c.lineTo(5, -5); c.stroke(); for (let j = 0; j < 8; j++) { const a = j * 0.785; c.beginPath(); c.moveTo(8 + Math.cos(a) * 3, -8 + Math.sin(a) * 3); c.lineTo(8 + Math.cos(a) * 8, -8 + Math.sin(a) * 8); c.stroke(); } }
    else if (id === 'missile') { c.rotate(-0.8); c.fillRect(-12, -2.2, 19, 4.4); c.beginPath(); c.moveTo(7, -2.2); c.lineTo(13, 0); c.lineTo(7, 2.2); c.fill(); c.fillRect(-12, -5.5, 3.4, 11); }
    else if (id === 'bomb') { c.rotate(1.2); c.beginPath(); c.ellipse(0, 0, 10.5, 6.2, 0, 0, 6.283); c.fill(); c.fillRect(-16, -5, 5, 10); }
    else { for (let j = 0; j < 6; j++) { const a = j * 1.047; c.beginPath(); c.arc(Math.cos(a) * 8.5, Math.sin(a) * 8.5, 2.7, 0, 6.283); c.fill(); } c.beginPath(); c.arc(0, 0, 3.6, 0, 6.283); c.fill(); }
    c.lineCap = 'butt';
  },
  // botón de munición: placa metálica militar con remaches, piloto de selección,
  // icono con relieve, medidor por segmentos y número estarcido
  CODES: { mg: 'MG', tmg: 'MG', missile: 'RKT', bomb: 'BMB', cluster: 'CLS', cannon: 'CAN', aashell: 'FLAK' },
  slot(c, s, id, sel, ammo, u, i) {
    const P = BC.Player, w = P.weapons()[i], max = P.MAX_AMMO[i] || 1, frac = BC.clamp(ammo / max, 0, 1), empty = ammo < 1;
    const held = sel && BC.Input.slotId !== null, r = 6 * u, x = s.x, y = s.y, S = s.s, now = performance.now() / 1000;
    const amber = '#e8b44a', low = !empty && frac < 0.25;
    c.save();
    // sombra exterior y resplandor ámbar si está elegida
    c.shadowColor = sel ? 'rgba(232,180,74,0.75)' : 'rgba(0,0,0,0.45)'; c.shadowBlur = sel ? 12 * u : 4 * u; c.shadowOffsetY = sel ? 0 : 2 * u;
    const g = c.createLinearGradient(x, y, x + S * 0.4, y + S);
    g.addColorStop(0, held ? '#6d705f' : sel ? '#4b4e40' : '#3a3c33'); g.addColorStop(0.55, held ? '#4a4c40' : sel ? '#2e3027' : '#25271f'); g.addColorStop(1, '#16170f');
    this.rrect(c, x, y, S, S, r); c.fillStyle = g; c.fill();
    c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0;
    // textura de chapa: rayas diagonales muy suaves
    c.save(); this.rrect(c, x, y, S, S, r); c.clip();
    c.strokeStyle = 'rgba(255,255,255,0.035)'; c.lineWidth = 1;
    for (let k = -S; k < S; k += 4 * u) { c.beginPath(); c.moveTo(x + k, y + S); c.lineTo(x + k + S, y); c.stroke(); }
    // franja superior con el código del arma
    c.fillStyle = sel ? 'rgba(232,180,74,0.18)' : 'rgba(0,0,0,0.28)'; c.fillRect(x, y, S, 11 * u);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x, y + 11 * u, S, 1);
    // aviso de vacío: rayas rojas diagonales
    if (empty) {
      c.strokeStyle = 'rgba(216,68,58,0.28)'; c.lineWidth = 3 * u;
      for (let k = -S; k < S * 1.2; k += 9 * u) { c.beginPath(); c.moveTo(x + k, y + S); c.lineTo(x + k + S * 0.7, y + 11 * u); c.stroke(); }
    }
    c.restore();
    // bisel: luz arriba-izquierda, sombra abajo-derecha
    c.lineWidth = 1;
    c.strokeStyle = 'rgba(255,255,255,0.22)'; c.beginPath(); c.moveTo(x + r, y + 1); c.lineTo(x + S - r, y + 1); c.moveTo(x + 1, y + r); c.lineTo(x + 1, y + S - r); c.stroke();
    c.strokeStyle = 'rgba(0,0,0,0.6)'; c.beginPath(); c.moveTo(x + r, y + S - 1); c.lineTo(x + S - r, y + S - 1); c.moveTo(x + S - 1, y + r); c.lineTo(x + S - 1, y + S - r); c.stroke();
    // borde
    this.rrect(c, x + 0.5, y + 0.5, S - 1, S - 1, r);
    c.strokeStyle = empty ? (Math.sin(now * 6) > 0 ? '#d8443a' : 'rgba(216,68,58,0.5)') : sel ? amber : 'rgba(150,150,130,0.45)'; c.lineWidth = sel ? 2 : 1; c.stroke();
    // remaches en las esquinas
    for (const [rx, ry] of [[x + 4 * u, y + S - 4 * u], [x + S - 4 * u, y + S - 4 * u]]) {
      c.fillStyle = 'rgba(0,0,0,0.55)'; c.beginPath(); c.arc(rx + 0.6, ry + 0.6, 1.6 * u, 0, 6.283); c.fill();
      c.fillStyle = '#9c9e90'; c.beginPath(); c.arc(rx, ry, 1.4 * u, 0, 6.283); c.fill();
    }
    // número y código estarcidos
    c.textAlign = 'left'; c.font = this.font(7 * u, true);
    c.fillStyle = sel ? amber : 'rgba(230,230,215,0.7)'; c.fillText(String(i + 1), x + 4 * u, y + 8.5 * u);
    let code = this.CODES[id] || id.toUpperCase(); if (/CRITICAL/.test(w.name)) code = 'CRIT';
    c.font = this.font(6.5 * u); c.fillStyle = sel ? '#f5dfa8' : 'rgba(220,220,205,0.55)'; c.fillText(code, x + 12 * u, y + 8.5 * u);
    // piloto de selección (luz ámbar encendida / apagada)
    const lx = x + S - 6 * u, ly = y + 5.5 * u;
    if (sel) { const lg = c.createRadialGradient(lx, ly, 0, lx, ly, 5 * u); lg.addColorStop(0, 'rgba(255,214,120,0.9)'); lg.addColorStop(1, 'rgba(255,190,80,0)'); c.fillStyle = lg; c.beginPath(); c.arc(lx, ly, 5 * u, 0, 6.283); c.fill(); }
    c.fillStyle = sel ? '#ffd27a' : '#4a4a3e'; c.beginPath(); c.arc(lx, ly, 2 * u, 0, 6.283); c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 0.8; c.stroke();
    // icono con relieve (sombra oscura desplazada)
    const icy = y + S * 0.47, kk = S / 56;
    c.globalAlpha = empty ? 0.35 : 1;
    c.save(); c.translate(x + S / 2 + 1.3 * u, icy + 1.6 * u); c.scale(kk, kk); this.icon(c, id, 'rgba(0,0,0,0.55)'); c.restore();
    c.save(); c.translate(x + S / 2, icy); c.scale(kk, kk); this.icon(c, id, sel ? '#fff6e0' : '#e4e4da'); c.restore();
    c.globalAlpha = 1;
    // enfriamiento: barrido oscuro mientras recarga el disparo
    const cdTot = w.cd * (P.plane.cdMul[i] || 1);
    if (sel && cdTot > 0.3 && P.fireCd > 0) {
      const f = BC.clamp(P.fireCd / cdTot, 0, 1), cx = x + S / 2;
      c.fillStyle = 'rgba(0,0,0,0.5)'; c.beginPath(); c.moveTo(cx, icy); c.arc(cx, icy, S * 0.3, -Math.PI / 2, -Math.PI / 2 + f * 6.283); c.closePath(); c.fill();
    }
    // medidor por segmentos (como cargador)
    const nSeg = 8, bx = x + 4 * u, bw = S - 8 * u, by = y + S - 10.5 * u, bh = 3.2 * u, sw = (bw - (nSeg - 1) * 1.2 * u) / nSeg;
    const lit = Math.ceil(frac * nSeg - 0.001), segCol = empty ? '#d8443a' : low ? (Math.sin(now * 8) > -0.2 ? '#e0a040' : '#8a6a30') : sel ? '#f2e2b0' : '#cfcfc2';
    for (let k = 0; k < nSeg; k++) {
      const sx = bx + k * (sw + 1.2 * u);
      c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(sx, by, sw, bh);
      if (k < lit) { c.fillStyle = segCol; c.fillRect(sx, by, sw, bh); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(sx, by, sw, bh * 0.35); }
    }
    // cantidad en una plaquita
    const txt = String(Math.floor(ammo)); c.font = this.font(8 * u, true);
    const tw = c.measureText(txt).width + 5 * u, tx = x + S - tw - 3 * u, ty = by - 10.5 * u;
    c.fillStyle = 'rgba(0,0,0,0.55)'; this.rrect(c, tx, ty, tw, 9.5 * u, 2 * u); c.fill();
    c.textAlign = 'center'; c.fillStyle = empty ? '#ff7a6e' : low ? '#f0c060' : '#f4f4ea'; c.fillText(txt, tx + tw / 2, ty + 7.6 * u);
    // etiqueta con el nombre del arma elegida (con muesca, como chapa militar)
    if (sel) {
      const name = empty ? w.name + ' · EMPTY' : w.name, lx2 = x + S + 7 * u, cy = y + S / 2;
      c.font = this.font(8.5 * u, true); const lw = c.measureText(name).width + 18 * u, hh = 9 * u;
      c.beginPath(); c.moveTo(lx2, cy); c.lineTo(lx2 + 6 * u, cy - hh); c.lineTo(lx2 + lw, cy - hh); c.lineTo(lx2 + lw, cy + hh); c.lineTo(lx2 + 6 * u, cy + hh); c.closePath();
      const tg = c.createLinearGradient(0, cy - hh, 0, cy + hh); tg.addColorStop(0, 'rgba(58,60,50,0.92)'); tg.addColorStop(1, 'rgba(24,25,19,0.92)');
      c.fillStyle = tg; c.fill(); c.strokeStyle = empty ? '#d8443a' : amber; c.lineWidth = 1; c.stroke();
      c.fillStyle = empty ? '#d8443a' : amber; c.fillRect(lx2 + 8 * u, cy - hh + 3 * u, 2 * u, hh * 2 - 6 * u);
      c.textAlign = 'left'; c.fillStyle = empty ? '#ff8a7e' : '#f5e6c0'; c.fillText(name, lx2 + 13 * u, cy + 3 * u);
    }
    c.restore(); c.textAlign = 'center';
  },

  // brújula: aguja = rumbo del avión; triángulo rojo = dirección de la base; puntos = enemigos cercanos
  compass(c, k, u, now) {
    const P = BC.Player;
    c.save(); c.translate(k.x, k.y);
    c.fillStyle = 'rgba(255,255,255,0.25)'; c.beginPath(); c.arc(0, 0, k.r, 0, 6.283); c.fill();
    c.strokeStyle = 'rgba(40,40,40,0.75)'; c.lineWidth = 1; c.beginPath(); c.arc(0, 0, k.r, 0, 6.283); c.stroke();
    c.beginPath(); c.arc(0, 0, k.r * 0.7, 0, 6.283); c.stroke();
    for (let i = 0; i < 36; i++) {
      const a = i * Math.PI / 18, l = i % 3 === 0 ? 6 : 3;
      c.beginPath(); c.moveTo(Math.cos(a) * k.r, Math.sin(a) * k.r); c.lineTo(Math.cos(a) * (k.r - l * u), Math.sin(a) * (k.r - l * u)); c.stroke();
    }
    c.fillStyle = '#333'; c.font = this.font(7 * u);
    [['0', 0], ['90', 1.5708], ['180', 3.1416], ['270', -1.5708]].forEach(([t, a]) => c.fillText(t, Math.cos(a) * k.r * 0.82, Math.sin(a) * k.r * 0.82 + 3 * u));
    if (P.alive) {
      let n = 0;
      for (const e of BC.Enemies.list) {
        if (e.dying || n > 10) continue;
        const a = Math.atan2(e.y - P.y, e.x - P.x);
        c.fillStyle = e.d.special ? '#d8443a' : '#222';
        c.beginPath(); c.arc(Math.cos(a) * (k.r - 4 * u), Math.sin(a) * (k.r - 4 * u), 1.8 * u, 0, 6.283); c.fill(); n++;
      }
      const ba = Math.atan2(440 - P.y, 180 - P.x);
      c.save(); c.rotate(ba); c.fillStyle = '#d8443a';
      c.beginPath(); c.moveTo(k.r + 2, 0); c.lineTo(k.r - 7 * u, -4 * u); c.lineTo(k.r - 7 * u, 4 * u); c.fill(); c.restore();
      const h = P.heading();
      c.strokeStyle = '#111'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(-Math.cos(h) * k.r * 0.25, -Math.sin(h) * k.r * 0.25); c.lineTo(Math.cos(h) * k.r * 0.62, Math.sin(h) * k.r * 0.62); c.stroke();
      c.fillStyle = '#111'; c.font = this.font(7 * u);
      c.fillText('ALT ' + Math.max(0, Math.round(BC.World.groundY(P.x) - P.y)), 0, k.r * 0.38);
      c.fillText('SPD ' + Math.round(Math.abs(P.vx)), 0, -k.r * 0.26);
    }
    c.restore();
  },

  // modo escolta: flecha en el borde de la pantalla hacia los bombarderos cuando no se ven
  bomberArrow(c, w, h, u) {
    const G = BC.Game, bs = BC.Allies.bombers();
    if (!G.escort || !bs.length || G.state !== 'playing') return;
    let mx = 0, my = 0; for (const b of bs) { mx += b.x; my += b.y; } mx /= bs.length; my /= bs.length;
    const k = G.scale / G.dpr, sx = (mx - G.camX) * k, sy = (my - G.camY) * k, m = 40 * u;
    if (sx > m && sx < w - m && sy > 70 * u && sy < h - m) return;
    const cx = w / 2, cy = h / 2, a = Math.atan2(sy - cy, sx - cx);
    const t = Math.min((w / 2 - m) / Math.abs(Math.cos(a) || 1e-6), (h / 2 - m - 30 * u) / Math.abs(Math.sin(a) || 1e-6));
    const ax = cx + Math.cos(a) * t, ay = cy + Math.sin(a) * t + 15 * u;
    const pulse = 0.75 + 0.25 * Math.sin(performance.now() / 180);
    c.save(); c.translate(ax, ay); c.rotate(a);
    c.globalAlpha = pulse; c.fillStyle = '#7fa83e'; c.strokeStyle = '#1c1c1c'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(16 * u, 0); c.lineTo(-8 * u, -11 * u); c.lineTo(-3 * u, 0); c.lineTo(-8 * u, 11 * u); c.closePath(); c.fill(); c.stroke();
    c.restore();
    const dist = Math.round(Math.hypot(mx - BC.Player.x, my - BC.Player.y) / 10) * 10;
    c.globalAlpha = 1; c.font = this.font(9 * u, true); c.textAlign = 'center';
    const tx = ax - Math.cos(a) * 30 * u, ty = ay - Math.sin(a) * 26 * u;
    c.fillStyle = 'rgba(20,20,20,0.7)'; const tw = c.measureText('BOMBERS ' + dist + 'm').width + 10 * u; c.fillRect(tx - tw / 2, ty - 10 * u, tw, 14 * u);
    c.fillStyle = '#b9e07f'; c.fillText('BOMBERS ' + dist + 'm', tx, ty);
  },
  minimap(c, w, h, u) {
    const mw = Math.min(380 * u, w * 0.42), x = w / 2 - mw / 2, y = h - 14 * u, sx = mw / BC.WORLD_W;
    const G = BC.Game;
    c.fillStyle = 'rgba(240,240,240,0.25)'; c.fillRect(x, y - 5 * u, mw, 10 * u);
    c.strokeStyle = 'rgba(240,240,240,0.6)'; c.lineWidth = 1; c.strokeRect(x, y - 5 * u, mw, 10 * u);
    c.strokeStyle = 'rgba(255,255,255,0.8)'; c.strokeRect(x + G.camX * sx, y - 7 * u, G.viewW * sx, 14 * u);
    c.fillStyle = '#6cbf6f'; c.fillRect(x, y - 4 * u, BC.BASE_X * sx, 8 * u);
    c.fillStyle = '#b8443c'; c.fillRect(x + BC.ENEMY_X * sx, y - 4 * u, (BC.WORLD_W - BC.ENEMY_X) * sx, 8 * u);
    for (const k of BC.Pickups.list) { c.fillStyle = BC.PICKUP_TYPES[k.type].col; c.fillRect(x + k.x * sx - 1.5, y - 1.5, 3, 3); }
    for (const e of BC.Enemies.list) {
      if (e.dying) continue;
      c.fillStyle = e.d.special ? '#d8443a' : e.d.air ? '#cfcfcf' : '#f2f2f2';
      const ex = BC.clamp(x + e.x * sx, x, x + mw);
      if (e.d.air) c.fillRect(ex - 1, y - 4 * u, 2, 2); else c.fillRect(ex - 1.5, y + 1 * u, 3, 3);
    }
    for (const sh of BC.Harbor.list) { c.fillStyle = sh.sunk ? '#7a3a30' : '#9fd36a'; c.fillRect(BC.clamp(x + sh.x * sx, x, x + mw) - 3, y + 0.5 * u, 6, 3); }
    for (const a of BC.Allies.list) { if (a.dying) continue; c.fillStyle = a.kind === 'bomber' ? '#9fd36a' : '#6cbf6f'; const ax = BC.clamp(x + a.x * sx, x, x + mw); c.fillRect(ax - (a.kind === 'bomber' ? 2 : 1), y - 4 * u, a.kind === 'bomber' ? 4 : 2, a.kind === 'bomber' ? 4 : 2); }
    if (BC.Player.alive) { c.fillStyle = '#ffffff'; const px = x + BC.Player.x * sx; c.beginPath(); c.moveTo(px, y - 6 * u); c.lineTo(px - 3, y + 2); c.lineTo(px + 3, y + 2); c.fill(); }
  },

  // botón FIRE grande abajo a la izquierda (el joystick queda abajo a la derecha)
  fireBtn() {
    const L = this.L, u = L.u, r = Math.max(42, 54 * u);
    return { x: Math.max(r + 14, 26 * u + r), y: L.h - r - 18 * u, r };
  },
  // tanque en táctil: botones ◀ ▶ para avanzar, a la derecha del FIRE
  driveBtns() {
    const f = this.fireBtn(), u = this.L.u, s = Math.max(50, 62 * u), y = f.y + f.r - s / 2;
    return [{ x: f.x + f.r + 18 * u + s / 2, y, s, d: -1 }, { x: f.x + f.r + 26 * u + s * 1.5, y, s, d: 1 }];
  },
  // burbuja de ayuda
  tip(c, x, y, text, u) {
    c.font = this.font(10 * u, true); const tw = c.measureText(text).width + 16 * u, th = 20 * u;
    this.rrect(c, x - tw / 2, y - th / 2, tw, th, 6 * u); c.fillStyle = 'rgba(224,178,64,0.95)'; c.fill();
    c.fillStyle = '#1a1300'; c.textAlign = 'center'; c.fillText(text, x, y + 3.5 * u);
  },
  touch(c, w, h, u) {
    if (BC.Player.isTank() && !BC.Player.isTurret()) for (const b of this.driveBtns()) {
      const on = BC.Input.drive === b.d;
      this.rrect(c, b.x - b.s / 2, b.y - b.s / 2, b.s, b.s, 10 * u);
      c.fillStyle = on ? 'rgba(255,255,255,0.5)' : 'rgba(25,25,25,0.5)'; c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 1.5; c.stroke();
      c.fillStyle = '#f2f2f2'; c.beginPath();
      c.moveTo(b.x + b.d * b.s * 0.22, b.y); c.lineTo(b.x - b.d * b.s * 0.16, b.y - b.s * 0.24); c.lineTo(b.x - b.d * b.s * 0.16, b.y + b.s * 0.24); c.fill();
    }
    const I = BC.Input, R = 66 * u, P = BC.Player;
    const jx = I.joy.id !== null ? I.joy.cx : w - 120 * u, jy = I.joy.id !== null ? I.joy.cy : h - 105 * u;
    c.strokeStyle = 'rgba(240,240,240,0.75)'; c.lineWidth = 1.5;
    c.beginPath(); c.arc(jx, jy, R, 0, 6.283); c.stroke();
    if (I.joy.id !== null) { c.fillStyle = 'rgba(240,240,240,0.35)'; c.beginPath(); c.arc(jx + I.joy.dx * R, jy + I.joy.dy * R, 22 * u, 0, 6.283); c.fill(); }
    else { c.fillStyle = 'rgba(240,240,240,0.55)'; c.font = this.font(9 * u); c.textAlign = 'center'; c.fillText(P.isTurret() || P.isTank() ? 'APUNTAR' : 'DIRECCIÓN', jx, jy + 3 * u); }

    // botón FIRE con el icono del arma elegida
    const f = this.fireBtn(), on = I.slotId !== null, w0 = P.weapons()[P.weapon], empty = P.ammo[P.weapon] < 1;
    c.save();
    const g = c.createRadialGradient(f.x, f.y - f.r * 0.3, f.r * 0.1, f.x, f.y, f.r);
    g.addColorStop(0, on ? 'rgba(255,220,140,0.85)' : 'rgba(80,80,80,0.6)'); g.addColorStop(1, on ? 'rgba(200,120,40,0.75)' : 'rgba(15,15,15,0.6)');
    c.fillStyle = g; c.beginPath(); c.arc(f.x, f.y, f.r * (on ? 0.94 : 1), 0, 6.283); c.fill();
    c.strokeStyle = empty ? '#d8443a' : 'rgba(255,255,255,0.85)'; c.lineWidth = 2.5; c.stroke();
    c.globalAlpha = empty ? 0.4 : 1;
    c.save(); c.translate(f.x, f.y - f.r * 0.16); c.scale(f.r / 40, f.r / 40); this.icon(c, w0.id); c.restore();
    c.globalAlpha = 1;
    c.fillStyle = '#ffffff'; c.font = this.font(Math.max(10, 12 * u), true); c.textAlign = 'center';
    c.fillText('FIRE', f.x, f.y + f.r * 0.62);
    c.restore();
    const G = BC.Game;
    if (G.tipT > 0) { // guía de controles (primeras partidas)
      c.save(); c.globalAlpha = Math.min(1, G.tipT);
      this.tip(c, f.x + 40 * u, f.y - f.r - 22 * u, 'MANTÉN PARA DISPARAR', u);
      this.tip(c, w - 120 * u, h - 105 * u - 66 * u - 20 * u, P.isTank() ? 'APUNTA EL CAÑÓN' : 'DIRIGE EL AVIÓN', u);
      const s0 = this.L.slots[0]; this.tip(c, s0.x + s0.s + 105 * u, s0.y + s0.s * 0.5, 'TOCA PARA CAMBIAR DE ARMA', u);
      if (P.isTank() && !P.isTurret()) { const b = this.driveBtns()[1]; this.tip(c, b.x + 30 * u, b.y - b.s / 2 - 16 * u, 'AVANZA / RETROCEDE', u); }
      c.restore();
    }
  },
  crosshair(c, x, y, u) {
    c.strokeStyle = 'rgba(20,20,20,0.85)'; c.lineWidth = 1.2;
    c.beginPath(); c.arc(x, y, 9 * u, 0, 6.283);
    c.moveTo(x - 15 * u, y); c.lineTo(x - 5 * u, y); c.moveTo(x + 5 * u, y); c.lineTo(x + 15 * u, y);
    c.moveTo(x, y - 15 * u); c.lineTo(x, y - 5 * u); c.moveTo(x, y + 5 * u); c.lineTo(x, y + 15 * u); c.stroke();
  }
};
