'use strict';
// ===== GAME: estados, oleadas, bucle principal, cámara, render y pantallas =====
BC.Game = {
  state: 'menu', score: 0, wave: 0, best: 0, camX: 0, camY: 0, zoom: 1, viewH: 600, viewW: 1000, scale: 1, dpr: 1,
  alertText: '', alertT: 0, alertCol: '#c0302a', toasts: [], queue: [], waveT: 0, breakT: 0,
  stats: { kills: 0, picks: 0, deaths: 0 }, points: 0, planeIdx: 0, dropT: 40, survAcc: 0, endT: 0, optReturn: 'scr-menu',

  init() {
    this.canvas = document.getElementById('game');
    this.ctx = this.canvas.getContext('2d');
    this.best = BC.loadBest();
    try { const v = localStorage.getItem('bc_plane2'); if (v !== null && +v >= 0 && +v < BC.PLANES.length + BC.TANKS.length) this.planeIdx = +v; } catch (e) {}
    document.getElementById('best-menu').textContent = this.best;
    BC.FX.initSprites();
    BC.World.init(); BC.World.reset(); BC.Base.reset(); BC.Player.reset();
    BC.Input.init(this.canvas);
    addEventListener('resize', () => this.resize()); this.resize();
    // el audio solo puede arrancar tras un toque o una tecla (regla de los navegadores)
    addEventListener('pointerdown', () => BC.Audio.init());
    addEventListener('keydown', () => BC.Audio.init());
    addEventListener('orientationchange', () => setTimeout(() => this.resize(), 300));
    if (window.visualViewport) visualViewport.addEventListener('resize', () => this.resize());
    document.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => this.menuAction(b.dataset.act)));
    document.querySelectorAll('[data-opt]').forEach(b => b.addEventListener('click', () => this.toggleOpt(b.dataset.opt)));
    document.querySelectorAll('[data-vol]').forEach(r => r.addEventListener('input', () => {
      BC.settings[r.dataset.vol] = +r.value; BC.saveSettings(); this.refreshOpts(); BC.Audio.applyVolume();
      if (r.dataset.vol === 'volSfx') { const now = performance.now(); if (!this._volT || now - this._volT > 180) { this._volT = now; BC.Audio.play('pickup'); } }
    }));
    // el botón de pantalla completa solo aparece donde el navegador lo permite
    if (!this.fsSupported()) document.querySelectorAll('[data-act=fullscreen]').forEach(b => b.style.display = 'none');
    addEventListener('touchstart', () => { BC.Input.touchUsed = true; }, { once: true, passive: true });
    this.refreshOpts();
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'playing') this.pause(); });
    this.last = performance.now();
    requestAnimationFrame(t => this.frame(t));
  },
  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.canvas.width = Math.round(innerWidth * this.dpr);
    this.canvas.height = Math.round(innerHeight * this.dpr);
    this.applyZoom();
  },
  // zoom de cámara: <1 aleja la vista (se ve más mapa), 1 = vista normal
  ZOOMS: [0.36, 0.42, 0.5, 0.6, 0.72, 0.85, 1],
  canZoom() { return this.vehicle().kind === 'turret'; },
  applyZoom() {
    const z = this.state === 'menu' || this.state === 'gameover' ? 1 : this.zoom;
    this.scale = this.canvas.height / BC.VIEW_H * z;
    this.viewW = this.canvas.width / this.scale;
    this.viewH = BC.VIEW_H / z;
  },
  zoomStep(d) {
    if (!this.canZoom()) return;
    const Z = this.ZOOMS; let i = Z.findIndex(v => Math.abs(v - this.zoom) < 0.01); if (i < 0) i = Z.length - 1;
    i = BC.clamp(i + d, 0, Z.length - 1);
    if (Z[i] !== this.zoom) { this.zoom = Z[i]; this.toast('ZOOM ×' + this.zoom.toFixed(2), '#eeeeee', 'zoom'); }
  },

  // ---------- pantallas ----------
  show(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
    if (id) document.getElementById(id).classList.remove('hidden');
  },
  menuAction(a) {
    BC.Audio.init();
    if (a === 'fullscreen') this.toggleFullscreen();
    else if (a === 'play') { if (BC.Input.touchUsed && this.fsSupported() && !this.isFs()) this.toggleFullscreen(); this.showHangar(); }
    else if (a === 'fly') this.start();
    else if (a === 'replay') this.start();
    else if (a === 'options') { this.optReturn = this.state === 'paused' ? 'scr-pause' : 'scr-menu'; this.show('scr-options'); }
    else if (a === 'help') this.show('scr-help');
    else if (a === 'back') this.show(this.state === 'paused' ? 'scr-pause' : this.state === 'gameover' ? 'scr-over' : 'scr-menu');
    else if (a === 'hangar') this.showHangar();
    else if (a === 'resume') this.resume();
    else if (a === 'ready') { if (this.state === 'build') BC.Build.exit(); }
    else if (a === 'restart') this.start();
    else if (a === 'menu') { this.state = 'menu'; BC.Audio.setEngine(0, false); document.getElementById('best-menu').textContent = this.best; this.show('scr-menu'); }
  },
  toggleOpt(k) {
    const s = BC.settings;
    if (k === 'touch') s.touch = s.touch === 'auto' ? 'on' : s.touch === 'on' ? 'off' : 'auto';
    else if (k === 'autofire') s.autofire = s.autofire === 'auto' ? 'on' : s.autofire === 'on' ? 'off' : 'auto';
    else s[k] = !s[k];
    BC.saveSettings(); this.refreshOpts();
    if (k === 'music' || k === 'sound') BC.Audio.music(this.state === 'menu', true);
  },
  refreshOpts() {
    const s = BC.settings, lab = { auto: 'AUTO', on: 'SÍ', off: 'NO' };
    document.querySelectorAll('[data-opt]').forEach(b => {
      const k = b.dataset.opt; b.textContent = k === 'touch' ? lab[s.touch] : k === 'autofire' ? lab[s.autofire] : s[k] ? 'SÍ' : 'NO';
    });
    document.querySelectorAll('[data-vol]').forEach(r => { r.value = s[r.dataset.vol]; });
    document.querySelectorAll('[data-volv]').forEach(b => { b.textContent = s[b.dataset.volv] + '%'; });
  },
  // ---------- hangar: elección de avión o tanque ----------
  vehicles() { for (const p of BC.PLANES) p.kind = 'plane'; return BC.PLANES.concat(BC.TANKS, BC.ESCORTS); },
  vehicle() { const v = this.vehicles(); return v[this.planeIdx] || v[0]; },
  showHangar(mode) {
    const all = this.vehicles();
    this.hMode = mode || this.vehicle().kind;
    if (this.vehicle().kind !== this.hMode) this.planeIdx = all.findIndex(v => v.kind === this.hMode);
    document.querySelectorAll('[data-mode]').forEach(b => { b.classList.toggle('on', b.dataset.mode === this.hMode); b.onclick = () => this.showHangar(b.dataset.mode); });
    const box = document.getElementById('planes');
    const mx = { speed: 270, hp: 170, agil: 1 / 0.75, bombs: 44 };
    box.innerHTML = all.map((p, i) => {
      if (p.kind !== this.hMode) return '';
      const bars = p.bars || [['Velocidad', p.speed / mx.speed], ['Blindaje', p.hp / mx.hp], ['Agilidad', (1 / p.turnT) / mx.agil], ['Bombas', p.max[2] / mx.bombs]];
      return '<button class="plane' + (i === this.planeIdx ? ' sel' : '') + '" data-plane="' + i + '"><canvas width="300" height="130"></canvas>' +
        '<b>' + p.name + '</b><span class="model">' + p.model + '</span><span class="desc">' + p.desc + '</span>' +
        bars.map(b => '<span class="stat"><span>' + b[0] + '</span><i><em style="width:' + Math.round(Math.min(1, b[1]) * 100) + '%"></em></i></span>').join('') + '</button>';
    }).join('');
    box.querySelectorAll('[data-plane]').forEach(b => {
      b.addEventListener('click', () => {
        this.planeIdx = +b.dataset.plane;
        try { localStorage.setItem('bc_plane2', String(this.planeIdx)); } catch (e) {}
        box.querySelectorAll('.plane').forEach(x => x.classList.toggle('sel', x === b));
      });
      const cv = b.querySelector('canvas'), c = cv.getContext('2d'), p = all[+b.dataset.plane];
      if (p.kind === 'tank') { c.translate(150, 100); c.scale(3.4, 3.4); c.fillStyle = '#151515'; c.save(); c.translate(1, -21); c.rotate(-0.25); c.fillRect(0, -1.7, 31, 3.4); c.fillRect(27, -2.6, 6, 5.2); c.restore(); BC.TankCtl.shape(c, '#151515'); }
      else if (p.kind === 'turret') { c.translate(130, 116); c.scale(2.8, 2.8); c.fillStyle = '#151515'; c.save(); c.translate(0, -27); c.rotate(-0.55); c.fillRect(-6, -2, 46, 4); c.fillRect(36, -3, 7, 6); c.fillRect(-10, -6, 14, 12); c.restore(); BC.TankCtl.turretShape(c, '#151515'); }
      else { const k = Math.min(3.2, 220 / (BC.PLANE_SHAPES[p.look.id].L * (p.look.scale || 1))); c.translate(150, 66); c.scale(k, k); BC.Player.shape(c, '#151515', 0.6, 1, p.look); }
    });
    this.show('scr-hangar');
  },
  // ---------- pantalla completa ----------
  fsSupported() { const d = document; return !!(d.fullscreenEnabled || d.webkitFullscreenEnabled); },
  isFs() { return !!(document.fullscreenElement || document.webkitFullscreenElement); },
  toggleFullscreen() {
    const d = document, el = d.documentElement;
    try {
      if (this.isFs()) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
      const p = (el.requestFullscreen || el.webkitRequestFullscreen).call(el, { navigationUI: 'hide' });
      const lock = () => { try { screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} };
      if (p && p.then) p.then(lock).catch(() => {}); else lock();
    } catch (e) {}
  },
  // disparo automático de ametralladora: AUTO = solo en pantallas táctiles
  autoFire() { return false; }, // el jugador siempre dispara a mano; solo la torreta trasera es automática
  hudAction(h) {
    if (h.type === 'pause') { this.state === 'paused' ? this.resume() : this.pause(); }
    else if (h.type === 'weapon') this.selectWeapon(h.i);
    else if (h.type === 'zoom') this.zoomStep(h.d);
    else if (h.type === 'fs') this.toggleFullscreen();
  },
  pause() { if (this.state !== 'playing') return; this.state = 'paused'; BC.Audio.setEngine(0, false); BC.Input.mouse.down = false; this.show('scr-pause'); },
  resume() { if (this.state !== 'paused') return; this.state = 'playing'; this.show(null); this.last = performance.now(); },

  start() {
    Object.assign(this, { state: 'playing', score: 0, points: 0, wave: 0, queue: [], waveT: 0, breakT: 0, toasts: [], alertT: 0, dropT: 25, medT: 0, survAcc: 0, endT: 0 });
    this.stats = { kills: 0, picks: 0, deaths: 0 };
    const V = this.vehicle();
    BC.World.setPier(V.harbor ? BC.Harbor.PIER : null);
    BC.World.setMap(V.map || 'land');
    BC.Build.ZONE = V.harbor ? [BC.Harbor.PIER[0] + 6, BC.Harbor.PIER[1] - 6] : V.map === 'coast' ? [40, BC.CLIFF_X - 20] : [40, 1150];
    this.escort = V.kind === 'escort'; this.harbor = !!V.harbor;
    // escolta: mapa mucho más largo (la base enemiga queda el doble de lejos)
    const WW = this.escort ? 9800 : 4600;
    if (BC.WORLD_W !== WW) { BC.WORLD_W = WW; BC.ENEMY_X = WW - 360; BC.World.ground = null; BC.World.setMap(V.map || 'land'); }
    BC.World.reset(); BC.Base.reset(); BC.Player.reset(); BC.Enemies.reset(); BC.Allies.reset(); BC.Crash.reset(); BC.Harbor.reset(); if (this.harbor) { BC.Harbor.setup(); BC.Barrage.setupHarbor(); } BC.Weapons.reset(); BC.Pickups.reset(); BC.FX.reset(); BC.Defenses.reset(); BC.Build.cam = 0;
    document.getElementById('buildbar').classList.add('hidden');
    this.camX = 0;
    // vista más lejana por defecto en tanque y torreta, para apuntar a enemigos lejanos
    const kind = this.vehicle().kind;
    this.zoom = this.harbor ? (BC.Input.touchUsed ? 0.42 : 0.36) : kind === 'turret' ? (BC.Input.touchUsed ? 0.6 : 0.5) : kind === 'tank' ? 0.85 : 1;
    this.applyZoom();
    this.camY = BC.VIEW_H - this.viewH;
    // guía de controles táctiles en las dos primeras partidas
    this.tipT = 0;
    if (BC.Input.touchUsed) { let n = 0; try { n = +localStorage.getItem('bc_tips') || 0; localStorage.setItem('bc_tips', String(n + 1)); } catch (e) {} if (n < 2) this.tipT = 8; }
    this.show(null);
    this.nextWave();
  },

  // ---------- puntuación, dificultad, mensajes ----------
  difficulty() { return (this.wave - 1) + this.score / 6000 + (this.vehicle().dday ? 6 : 0); }, // Día D: dificultad máxima desde el inicio
  hpMult() { return 1 + 0.11 * Math.max(0, this.difficulty()); },
  addScore(n, x, y) { this.score += n; this.points += n; if (x !== undefined) BC.FX.text(x, y, '+' + n, '#111'); },
  alert(t, col) { this.alertText = t; this.alertT = 2.6; this.alertCol = col || '#c0302a'; BC.Audio.play('alert'); },
  toast(text, col, key) {
    if (key) { const ex = this.toasts.find(t => t.key === key); if (ex) { ex.life = 1.6; ex.t = 1; return; } }
    this.toasts.unshift({ text, col: col || '#eee', t: 0, life: 2.6, key });
    if (this.toasts.length > 4) this.toasts.pop();
  },
  remaining() { return this.escort ? BC.Allies.bombers().length : this.queue.length + BC.Enemies.active(); },
  mouseWorld() { const m = BC.Input.mouse; return { x: m.x * this.dpr / this.scale + this.camX, y: m.y * this.dpr / this.scale + this.camY }; },
  selectWeapon(i) { const P = BC.Player, ws = P.weapons(); if (i < ws.length && P.weapon !== i) { P.weapon = i; BC.Audio.play('switch'); this.toast(ws[i].name + ' SELECTED', '#eeeeee', 'sel'); } },

  // ---------- oleadas ----------
  nextWave() {
    this.wave++;
    if (this.escort) return this.startMission();
    if (this.harbor) return this.harborWave();
    const n = this.wave, q = [];
    const add = (type, t, opts) => q.push({ type, t, opts });
    const V = this.vehicle();
    if (V.map === 'coast') { // defensa costera / Día D: solo barcos, aviones y dirigibles
      const dd = !!V.dday, K = dd ? 1.75 : 1, C = v => Math.ceil(v * 1.35 * K), fast = dd ? 0.7 : 1;
      const fighters = C(1 + Math.floor(n * 0.9)), bombers = C(Math.floor((n + 1) / 2));
      const boats = C(2 + Math.floor(n * 0.8)), destroyers = C(1 + Math.floor(n * 0.5));
      const battle = (n % 3 === 0 || (dd && n % 2 === 0)) ? 1 + Math.floor(n / 6) : 0;
      for (let i = 0; i < boats; i++) add('gunboat', (2 + i * BC.rand(3, 5)) * fast);
      for (let i = 0; i < destroyers; i++) add('destroyer', (7 + i * BC.rand(8, 12)) * fast);
      for (let i = 0; i < battle; i++) add('battleship', (16 + i * 20) * fast);
      for (let i = 0; i < fighters; i++) add('fighter', (4 + Math.floor(i / 2) * BC.rand(6, 9) + (i % 2) * 0.5) * fast);
      for (let i = 0; i < bombers; i++) add('bomber', (12 + i * BC.rand(12, 18)) * fast);
      if (n % (dd ? 3 : 4) === 0) add('zeppelin', 20 * fast);
      q.sort((a, b) => a.t - b.t);
      this.queue = q; this.waveT = 0;
      this.alert((dd ? 'D-DAY · ' : '') + 'WAVE ' + n, dd ? '#c0302a' : '#222');
      if (battle) setTimeout(() => this.state === 'playing' && this.wave === n && this.toast('INTEL: BATTLESHIP APPROACHING', '#e0b240'), 1500);
      return;
    }
    // modo avión: igual que antes. Modos tanque y torreta: sin cañones fijos y con más enemigos terrestres
    const ground = this.vehicle().kind === 'tank' || this.vehicle().kind === 'turret';
    const M = v => Math.ceil(v * 1.35); // dificultad: unos 35 % más enemigos por oleada
    const fighters = M(ground ? 1 + Math.floor(n * 0.8) : 2 + Math.floor(n * 1.2));
    const tanks = M(ground ? 2 + Math.floor(n * 0.9) : 1 + Math.floor(n * 0.6)), trucks = M(ground ? 1 + Math.floor(n * 0.9) : 1 + Math.floor(n * 0.7));
    const bombers = M(Math.floor(n / 2)), arty = ground ? 0 : (n >= 3 ? Math.min(5, Math.floor((n - 1) / 2)) : 0);
    if (ground) {
      const scouts = M(2 + Math.floor(n * 0.8)), heavies = n >= 2 ? M(Math.floor(n / 2)) : 0;
      for (let i = 0; i < scouts; i++) add('scout', 3 + i * BC.rand(3, 5));
      for (let i = 0; i < heavies; i++) add('heavy', 10 + i * BC.rand(10, 14));
    }
    for (let i = 0; i < fighters; i++) add('fighter', 3 + Math.floor(i / 2) * BC.rand(6, 9) + (i % 2) * 0.5);
    for (let i = 0; i < tanks; i++) add('tank', 2 + i * BC.rand(5, 8));
    for (let i = 0; i < trucks; i++) add('truck', 5 + i * BC.rand(4, 7));
    for (let i = 0; i < bombers; i++) add('bomber', 12 + i * BC.rand(12, 18));
    const used = BC.Enemies.list.filter(e => e.type === 'artillery').map(e => e.x);
    for (let i = 0; i < arty; i++) {
      let x = 0, tries = 0;
      do { x = BC.rand(BC.WORLD_W * 0.55, BC.ENEMY_X - 120); tries++; } while (tries < 20 && used.some(u => Math.abs(u - x) < 220));
      used.push(x); add('artillery', 0.5 + i * 0.3, { x });
    }
    if (n % 4 === 0) add('zeppelin', 18);
    q.sort((a, b) => a.t - b.t);
    this.queue = q; this.waveT = 0;
    this.alert('WAVE ' + n, '#222');
    if (bombers) setTimeout(() => this.state === 'playing' && this.wave === n && this.toast('INTEL: ' + bombers + ' BOMBER' + (bombers > 1 ? 'S' : '') + ' EXPECTED', '#e0b240'), 1500);
  },
  // ---------- modo puerto ----------
  harborWave() {
    const n = this.wave, q = [], add = (type, t, opts) => q.push({ type, t, opts });
    const C = v => Math.ceil(v * 1.75);
    const fighters = C(2 + n), dive = C(2 + n * 0.9), torp = C(Math.max(1, n * 0.7));
    const air = () => ({ x: BC.WORLD_W + BC.rand(60, 300), y: BC.rand(-260, 80), ang: Math.PI });
    // primera oleada: ataque sorpresa casi simultáneo; después, en grupos
    const span = n === 1 ? 14 : 34;
    for (let i = 0; i < fighters; i++) add('fighter', 2 + (i / fighters) * span + (i % 2) * 0.4, air());
    for (let i = 0; i < dive; i++) add('divebomber', 4 + (i / dive) * span + (i % 3) * 0.6);
    for (let i = 0; i < torp; i++) add('torpbomber', 6 + (i / torp) * span + (i % 2) * 0.8);
    q.sort((a, b) => a.t - b.t);
    this.queue = q; this.waveT = 0;
    this.alert(n === 1 ? 'AIR RAID! THIS IS NO DRILL' : 'WAVE ' + n + ' · AIR RAID', '#c0302a');
    setTimeout(() => this.state === 'playing' && this.wave === n && this.toast('INTEL: ' + dive + ' DIVE BOMBERS · ' + torp + ' TORPEDO PLANES', '#e0b240'), 1600);
  },
  // ---------- modo escolta ----------
  startMission() {
    const n = this.wave, P = BC.Player;
    BC.Enemies.reset(); BC.Weapons.reset(); BC.Pickups.reset(); BC.Crash.reset();
    Object.assign(P, { x: 300, y: -200, ang: 0, vx: P.plane.speed, vy: 0, face: 1, roll: 1, trail: [], inv: 2 });
    if (!P.alive) Object.assign(P, { alive: true, hp: P.maxHp });
    P.hp = Math.min(P.maxHp, P.hp + P.maxHp * 0.5);
    BC.Allies.setup(); BC.Allies.bombAlert = false;
    // cañones antiaéreos a lo largo de la ruta (y alrededor del objetivo)
    BC.Barrage.setup();
    const nAA = Math.min(24, 11 + n * 2), used = [];
    for (let i = 0; i < nAA; i++) {
      let x = 0, k = 0;
      do { x = i < (n < 3 ? 2 : 3) ? BC.rand(BC.ENEMY_X - 160, BC.ENEMY_X + 200) : BC.rand(1400, BC.ENEMY_X - 200); k++; } while (k < 40 && used.some(u => Math.abs(u - x) < 260));
      used.push(x); BC.Enemies.spawn('aagun', { x });
    }
    // oleadas de cazas enemigos durante el vuelo
    const nF = Math.ceil(28 + n * 6), q = [], D = (BC.Allies.BOMB_X0 - 420) / 64 - 8;
    const grp = n < 3 ? 4 : 5; // llegan en grupos grandes
    // se calcula cuándo despega cada grupo para que LLEGUEN repartidos a lo largo de la ruta (vienen desde muy lejos)
    const nG = Math.ceil(nF / grp), A0 = 24;
    for (let i = 0; i < nF; i++) {
      const arrive = A0 + Math.floor(i / grp) * ((D - A0) / nG) * BC.rand(0.9, 1.1), lx = 420 + 64 * arrive;
      const travel = Math.max(0, (BC.WORLD_W + 200 - lx) / 334);
      q.push({ type: 'fighter', t: Math.max(0.5, arrive - travel) + (i % grp) * 0.5 });
    }
    // ataques sorpresa: grupos que caen en picada desde arriba, justo sobre la formación
    const nB = 2 + n;
    for (let i = 0; i < nB; i++) q.push({ type: 'bounce', t: 30 + (i + BC.rand(0.2, 0.8)) * ((D - 34) / nB), n: n < 3 ? 2 : 3 });
    q.sort((a, b) => a.t - b.t);
    this.queue = q; this.waveT = 0; this.breakT = 0; this.missionEnd = false;
    this.alert('MISSION ' + n + ' · ESCORT THE BOMBERS', '#222');
    setTimeout(() => this.state === 'playing' && this.wave === n && this.toast('INTEL: ' + nAA + ' FLAK GUNS ON THE ROUTE', '#e0b240'), 1600);
  },
  updateEscort(dt) {
    if (this.breakT > 0) { this.breakT -= dt; if (this.breakT <= 0) this.nextWave(); return; }
    const A = BC.Allies, L = A.lead;
    this.waveT += dt;
    while (this.queue.length && this.queue[0].t <= this.waveT) {
      const it = this.queue.shift();
      if (it.type === 'bounce') { // salen de entre las nubes, por encima de la pantalla, y se lanzan en picada
        const top = Math.min(this.camY - 80, L.y - 380);
        for (let k = 0; k < it.n; k++) BC.Enemies.spawn('fighter', { x: L.x + BC.rand(-380, 220) + k * 40, y: top - k * 50, ang: Math.PI / 2 + BC.rand(-0.35, 0.35), boost: 2.6 });
        BC.Audio.stuka(3, 0.075);
        this.alert('BANDITS ABOVE! SURPRISE ATTACK!', '#c0302a');
        continue;
      }
      // todos vienen de la base enemiga: unos despegan de su pista y otros llegan volando desde más allá del mapa
      if (Math.random() < 0.45) BC.Enemies.spawn('fighter');
      else BC.Enemies.spawn('fighter', { x: BC.WORLD_W + BC.rand(80, 320), y: BC.clamp(L.y + BC.rand(-150, 260), BC.CEIL + 60, 300), ang: Math.PI });
      if (Math.random() < 0.25) this.alert('ENEMY FIGHTERS INBOUND FROM THE ENEMY BASE!');
    }
    if (this.missionEnd) return;
    if (!A.bombers().length && !A.list.some(u => u.kind === 'bomber' && u.dying)) {
      this.missionEnd = true; this.state = 'ending'; this.endT = 3.2;
      this.alert('BOMBER SQUADRON LOST', '#c0302a'); BC.Audio.setEngine(0, false);
      return;
    }
    if (A.done) {
      this.missionEnd = true;
      const alive = A.bombers().length, wings = A.wings().length, bonus = 1500 * this.wave + alive * 300 + wings * 250;
      this.addScore(bonus);
      this.alert('MISSION ' + this.wave + ' COMPLETE  +' + bonus, '#2f6f3a');
      this.toast(alive + '/' + A.total() + ' BOMBERS · ' + wings + '/' + A.SLOTS.length + ' WINGMEN RETURNED', '#eeeeee');
      for (const e of BC.Enemies.list) if (!e.d.air) e.dead = true;
      this.breakT = 5;
    }
  },
  updateWaves(dt) {
    if (this.escort) return this.updateEscort(dt);
    if (this.breakT > 0) { this.breakT -= dt; if (this.breakT <= 0) BC.Build.enter(); return; }
    this.waveT += dt;
    while (this.queue.length && this.queue[0].t <= this.waveT) {
      const s = this.queue.shift();
      BC.Enemies.spawn(s.type, s.opts);
      if (s.type === 'bomber') this.alert('BOMBERS INCOMING!');
      if (s.type === 'zeppelin') this.alert('SPECIAL TARGET: AIRSHIP', '#c0302a');
      if (s.type === 'heavy') this.alert('HEAVY ARMOR INCOMING!');
      if (s.type === 'destroyer' && Math.random() < 0.5) this.alert('ENEMY SHIPS SPOTTED!');
      if (s.type === 'battleship') this.alert('BATTLESHIP INCOMING!', '#c0302a');
      if (s.type === 'fighter' && Math.random() < 0.3) this.alert('AIRCRAFT INCOMING!');
      if (s.type === 'divebomber' && Math.random() < 0.35) this.alert('DIVE BOMBERS ABOVE THE FLEET!');
      if (s.type === 'torpbomber' && Math.random() < 0.4) this.alert('TORPEDO PLANES — LOW OVER THE WATER!');
    }
    if (!this.queue.length && BC.Enemies.list.length === 0) {
      const bonus = 300 * this.wave + (this.harbor ? Math.round(BC.Harbor.fleetHp() * 800) : Math.round(BC.Base.hp) * 5);
      this.addScore(bonus);
      this.alert('WAVE ' + this.wave + ' CLEARED  +' + bonus, '#2f6f3a');
      this.breakT = 2.5;
    }
  },
  updateDrops(dt) {
    const P = BC.Player;
    // lanzamiento normal: más frecuente y con más cajas de salud
    this.dropT -= dt;
    if (this.dropT <= 0) {
      this.dropT = BC.rand(22, 32);
      this.airDrop(BC.weighted([['repair', 45], ['missile', 22], ['bomb', 22], ['cluster', 11]]));
    }
    // ayuda extra: con poca vida llega una caja de salud enseguida
    this.medT = (this.medT ?? 0) - dt;
    const hasRepair = BC.Pickups.list.some(k => k.type === 'repair');
    if (P.alive && P.hp < P.maxHp * 0.45 && !hasRepair && this.medT <= 0) {
      this.medT = 18;
      this.airDrop('repair');
    }
  },
  airDrop(type) {
    const P = BC.Player, x = P.isTurret() ? P.x : BC.clamp(P.x + P.face * BC.rand(200, 420), 400, BC.ENEMY_X - 100);
    BC.Pickups.spawn(x, -20, type, true);
    this.alert(type === 'repair' ? 'MEDICAL SUPPLY DROP' : 'SUPPLY DROP', '#2f6f3a');
  },
  baseDestroyed() {
    if (this.state !== 'playing') return;
    BC.Base.dead = true; this.state = 'ending'; this.endT = 3.2;
    this.alert('BASE DESTROYED');
    BC.Audio.setEngine(0, false);
  },
  gameOver() {
    this.state = 'gameover';
    const s = Math.floor(this.score);
    if (s > this.best) { this.best = s; BC.saveBest(s); }
    document.getElementById('go-score').textContent = s;
    document.getElementById('go-wave').textContent = this.wave;
    document.getElementById('go-kills').textContent = this.stats.kills;
    document.getElementById('go-picks').textContent = this.stats.picks;
    document.getElementById('go-best').textContent = this.best;
    this.show('scr-over');
  },

  // ---------- bucle ----------
  frame(t) {
    const dt = Math.min(0.033, (t - this.last) / 1000); this.last = t;
    try { this.update(dt); this.render(); } catch (err) { console.error(err); }
    BC.Audio.music(this.state === 'menu');
    BC.Audio.ambient(this.state === 'playing' || this.state === 'build' || this.state === 'ending', this.escort ? 'escort' : this.harbor ? 'harbor' : '', Math.min(0.1, (t - (this._ambT || t)) / 1000)); this._ambT = t;
    BC.Input.endFrame();
    requestAnimationFrame(tt => this.frame(tt));
  },
  update(dt) {
    const I = BC.Input;
    if (this.state === 'playing' || this.state === 'paused') {
      if (I.consume('KeyP') || I.consume('Escape')) { this.state === 'playing' ? this.pause() : this.resume(); return; }
    }
    if (this.state === 'menu' || this.state === 'gameover') {
      this.camX = (this.camX + dt * 25) % (BC.WORLD_W - this.viewW);
      this.camY += (0 - this.camY) * Math.min(1, dt * 5);
      BC.FX.update(dt);
      return;
    }
    if (this.state === 'paused') return;
    if (this.state === 'build') {
      BC.Build.update(dt);
      BC.Weapons.update(dt); BC.Pickups.list.length = 0; BC.Base.update(dt); if (this.harbor) BC.Harbor.update(dt); BC.EnemyBase.update(dt); BC.FX.update(dt);
      this.alertT -= dt; for (const t of this.toasts) t.t += dt; this.toasts = this.toasts.filter(t => t.t < t.life);
      this.camX += (BC.Build.cam - this.camX) * Math.min(1, dt * 4);
      // subir la vista para que el suelo quede por encima de la barra de construcción
      const bar = document.getElementById('buildbar').offsetHeight || 0;
      const ref = BC.World.map === 'coast' && BC.Build.camX0() > BC.CLIFF_X ? BC.SEA_Y + 15 : 480; // en el mar, la vista baja hasta el agua
      const ty = ref - (innerHeight - bar - 50) * this.dpr / this.scale;
      this.camY += (ty - this.camY) * Math.min(1, dt * 4);
      this.canvas.classList.remove('aim');
      return;
    }

    if (this.state === 'playing') {
      if (I.consume('Minus') || I.consume('KeyZ')) this.zoomStep(-1);
      if (I.consume('Equal') || I.consume('KeyX')) this.zoomStep(1);
      const nW = BC.Player.weapons().length;
      if (I.consume('KeyQ')) this.selectWeapon((BC.Player.weapon + nW - 1) % nW);
      if (I.consume('KeyE')) this.selectWeapon((BC.Player.weapon + 1) % nW);
      for (let i = 0; i < 4; i++) if (I.consume('Digit' + (i + 1))) this.selectWeapon(i);
      BC.Player.update(dt);
      this.updateWaves(dt);
      this.updateDrops(dt);
      if (this.harbor && (!BC.Harbor.afloat().length || BC.Harbor.fleetHp() < 0.12)) { // la flota está perdida
        this.state = 'ending'; this.endT = 3.6; this.alert('THE FLEET HAS BEEN SUNK', '#c0302a'); BC.Audio.setEngine(0, false);
      }
      this.survAcc += dt;
      if (this.survAcc >= 1) { this.survAcc -= 1; if (BC.Player.alive) { this.score += 2; this.points += 2; } }
    }
    if (this.state === 'ending') {
      this.endT -= dt;
      if (!this.escort && !this.harbor && Math.random() < dt * 9) BC.FX.explosion(BC.rand(60, 320), BC.rand(400, 480), BC.rand(0.8, 2.2), { debris: 6, shake: 4 });
      if (this.endT <= 0) { this.gameOver(); return; }
    }
    BC.Enemies.update(dt);
    BC.Crash.updateChutes(dt);
    BC.Allies.update(dt);
    if (this.escort || this.harbor) BC.Barrage.update(dt);
    if (this.harbor) BC.Harbor.update(dt);
    BC.Defenses.update(dt);
    BC.Weapons.update(dt);
    BC.Pickups.update(dt);
    BC.Base.update(dt);
    BC.EnemyBase.update(dt);
    BC.FX.update(dt);
    this.alertT -= dt; if (this.tipT > 0) this.tipT -= dt;
    for (const t of this.toasts) t.t += dt;
    this.toasts = this.toasts.filter(t => t.t < t.life);

    // la cámara sigue al avión también en vertical (al subir, el suelo sale de la pantalla)
    const PP = BC.Player, floor = BC.VIEW_H - this.viewH;
    // tanque/torreta: el suelo queda más arriba en pantalla (en celular, por encima de los controles)
    const groundCam = BC.World.groundY(PP.x) - this.viewH * (BC.Input.showTouch() ? 0.6 : 0.76);
    const camTY = PP.isTank() ? Math.max(floor, groundCam) : (!PP.alive || this.state === 'ending') ? floor : Math.min(floor, PP.y - this.viewH * 0.42);
    this.camY += (camTY - this.camY) * Math.min(1, dt * 4);
    // cámara: sigue al avión con anticipación en la dirección de vuelo
    const P = BC.Player;
    let target = this.state === 'ending' ? 0 : P.x - this.viewW * 0.45 + P.vx * 0.55 + (P.isTank() ? Math.cos(P.aim) * this.viewW * 0.18 : 0);
    if (P.isTurret() && this.harbor) target = P.x - this.viewW * 0.8; // puerto: la flota queda detrás (a la izquierda) de la torreta
    else if (P.isTurret() && this.state !== 'ending') target = P.x - this.viewW * (BC.Input.showTouch() ? 0.26 : 0.3) + Math.max(0, Math.cos(P.aim)) * this.viewW * (BC.Input.showTouch() ? 0.05 : 0.2);
    if (!P.alive && this.state !== 'ending') target = P.x - this.viewW * 0.45;
    target = BC.clamp(target, P.isTurret() ? -500 : 0, Math.max(0, BC.WORLD_W - this.viewW));
    this.camX += (target - this.camX) * Math.min(1, dt * 3);
    this.canvas.classList.toggle('aim', this.state === 'playing' && !I.touchUsed);
  },

  render() {
    this.applyZoom();
    const c = this.ctx, s = this.scale, vw = this.viewW, vh = this.viewH;
    c.imageSmoothingQuality = 'high';
    const sh = BC.FX.shake, sx = (Math.random() - 0.5) * sh, sy = (Math.random() - 0.5) * sh;
    const cy = this.camY;
    c.setTransform(s, 0, 0, s, 0, 0);
    BC.World.drawSky(c, vw, vh);
    c.setTransform(s, 0, 0, s, 0, -cy * s);
    BC.World.drawBackground(c, this.camX, vw);
    if ((this.escort || this.harbor) && this.state !== 'menu') { c.setTransform(s, 0, 0, s, 0, 0); BC.Barrage.drawSky(c, vw, vh); }
    c.setTransform(s, 0, 0, s, (-this.camX + sx) * s, (sy - cy) * s);
    const x0 = this.camX, x1 = this.camX + vw;
    BC.World.drawGround(c, x0, x1);
    if ((this.escort || this.harbor) && this.state !== 'menu') BC.Barrage.drawWorld(c, x0, x1);
    if (x0 < 400) BC.Base.draw(c);
    const LX = BC.Build.ZONE[1];
    if (this.state === 'playing' && !this.escort && !this.harbor && LX > x0 - 10 && LX < x1 + 10) { // línea de defensa
      const gy = BC.World.groundY(LX);
      c.save(); c.strokeStyle = 'rgba(216,68,58,0.35)'; c.lineWidth = 1.5; c.setLineDash([6, 6]);
      c.beginPath(); c.moveTo(LX, gy - 260); c.lineTo(LX, gy); c.stroke(); c.setLineDash([]);
      c.fillStyle = 'rgba(160,40,35,0.6)'; c.font = '9px "Lucida Console", monospace'; c.textAlign = 'center';
      c.fillText('DEFENSE LINE', LX, gy - 266); c.restore();
    }
    if (x1 > BC.ENEMY_X - 100 && BC.World.map !== 'coast') BC.EnemyBase.draw(c);
    if (this.state !== 'menu') {
      BC.Pickups.draw(c, x0, x1);
      BC.Harbor.draw(c, x0, x1);
      BC.Defenses.draw(c, x0, x1);
      if (this.state === 'build') BC.Build.drawGhost(c);
      BC.Enemies.draw(c, x0, x1);
      BC.Allies.draw(c, x0, x1);
      BC.Crash.draw(c, x0, x1);
      if (this.state === 'playing' || this.state === 'paused' || this.state === 'ending') BC.Player.draw(c);
      BC.Weapons.draw(c, x0, x1);
      this.drawLock(c);
    }
    BC.FX.draw(c, x0, x1);
    // viñeta
    c.setTransform(s, 0, 0, s, 0, 0);
    const g = c.createRadialGradient(vw / 2, vh * 0.45, vh * 0.35, vw / 2, vh * 0.45, Math.max(vw, vh) * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.28)');
    c.fillStyle = g; c.fillRect(0, 0, vw, vh);
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    BC.HUD.draw(c, this.canvas.width / this.dpr, this.canvas.height / this.dpr);
  },
  // marca del objetivo que seguirá el misil
  drawLock(c) {
    const P = BC.Player;
    if (this.state !== 'playing' || !P.alive || P.weapons()[P.weapon].id !== 'missile' || P.ammo[P.weapon] < 1) return;
    const e = BC.Enemies.findTarget(P); if (!e) return;
    const ctr = BC.Enemies.center(e), r = Math.max(e.d.rx, 18) + 6, k = 7;
    c.strokeStyle = '#d8443a'; c.lineWidth = 1.5;
    for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      c.beginPath(); c.moveTo(ctr.x + dx * r, ctr.y + dy * (r * 0.6) - dy * k); c.lineTo(ctr.x + dx * r, ctr.y + dy * r * 0.6); c.lineTo(ctr.x + dx * r - dx * k, ctr.y + dy * r * 0.6); c.stroke();
    }
  }
};

window.addEventListener('load', () => BC.Game.init());
