'use strict';
// ===== INPUT: teclado, ratón y táctil =====
BC.Input = {
  keys: {}, pressed: {},
  mouse: { x: 0, y: 0, down: false, lastMove: -99, inside: false },
  touchUsed: false,
  joy: { id: null, cx: 0, cy: 0, dx: 0, dy: 0 },
  slotId: null, driveId: null, drive: 0,

  init(canvas) {
    const prevent = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
    addEventListener('keydown', e => {
      if (prevent.includes(e.code) && (BC.Game.state === 'playing' || BC.Game.state === 'build')) e.preventDefault();
      if (!e.repeat) this.pressed[e.code] = true;
      this.keys[e.code] = true;
      BC.Audio.init();
    });
    addEventListener('keyup', e => { this.keys[e.code] = false; });
    addEventListener('blur', () => { this.keys = {}; this.mouse.down = false; this.joy.id = null; this.slotId = null; this.driveId = null; this.drive = 0; });

    canvas.addEventListener('pointerdown', e => this.down(e, canvas));
    canvas.addEventListener('pointermove', e => this.move(e));
    canvas.addEventListener('pointerup', e => this.up(e));
    canvas.addEventListener('pointercancel', e => this.up(e));
    canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') this.mouse.inside = false; });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    // iPhone / itch.io: evita que una pulsación larga abra la lupa o el menú, o que la página se desplace,
    // cosas que cancelaban el joystick y el disparo
    for (const ev of ['touchstart', 'touchmove', 'touchend']) canvas.addEventListener(ev, e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    document.addEventListener('gesturestart', e => e.preventDefault());
  },

  down(e, canvas) {
    BC.Audio.init();
    const x = e.clientX, y = e.clientY;
    if (e.pointerType === 'touch') this.touchUsed = true;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    const hit = BC.HUD.hitTest(x, y);
    if (hit) {
      // botón FIRE: dispara mientras se mantiene pulsado (los iconos de arma solo cambian de arma)
      if (hit.type === 'fire') { if (this.slotId === null) this.slotId = e.pointerId; return; }
      if (hit.type === 'drive') { this.driveId = e.pointerId; this.drive = hit.d; return; }
      BC.Game.hudAction(hit); return;
    }
    if (BC.Game.state === 'build') { if (e.pointerType !== 'mouse' || e.button === 0) BC.Build.down(x, y); return; }
    if (BC.Game.state !== 'playing') return;
    if (e.pointerType === 'mouse') {
      this.mouse.x = x; this.mouse.y = y; this.mouse.inside = true;
      if (e.button === 0) this.mouse.down = true;
      return;
    }
    // táctil: el resto de la pantalla es un joystick flotante (dirección de vuelo / movimiento)
    if (this.joy.id === null && x > innerWidth * 0.3) { this.joy.id = e.pointerId; this.joy.cx = x; this.joy.cy = y; this.joy.dx = 0; this.joy.dy = 0; }
  },
  move(e) {
    if (BC.Game.state === 'build') BC.Build.move(e.clientX);
    if (e.pointerType === 'mouse') {
      this.mouse.x = e.clientX; this.mouse.y = e.clientY; this.mouse.inside = true;
      this.mouse.lastMove = performance.now() / 1000;
      return;
    }
    if (e.pointerId === this.joy.id) {
      const R = 66; // joystick más grande: más precisión con el dedo
      let dx = e.clientX - this.joy.cx, dy = e.clientY - this.joy.cy;
      const l = Math.hypot(dx, dy);
      if (l > R) { dx *= R / l; dy *= R / l; }
      this.joy.dx = dx / R; this.joy.dy = dy / R;
    }
  },
  up(e) {
    if (BC.Game.state === 'build') BC.Build.up(e.clientX);
    if (e.pointerType === 'mouse') { if (e.button === 0) this.mouse.down = false; return; }
    if (e.pointerId === this.joy.id) { this.joy.id = null; this.joy.dx = 0; this.joy.dy = 0; }
    if (e.pointerId === this.slotId) this.slotId = null;
    if (e.pointerId === this.driveId) { this.driveId = null; this.drive = 0; }
  },

  consume(code) { const v = !!this.pressed[code]; this.pressed[code] = false; return v; },
  endFrame() { this.pressed = {}; },

  axis() {
    const k = this.keys;
    let x = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
    let y = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0);
    if (this.joy.id !== null) {
      const dz = v => (Math.abs(v) < 0.18 ? 0 : v);
      if (!x) x = dz(this.joy.dx);
      if (!y) y = dz(this.joy.dy);
    }
    return { x, y };
  },
  firing() { return !!this.keys.Space || this.mouse.down || this.slotId !== null; },
  // dirección deseada (vuelo libre 360°): teclas WASD / flechas o joystick
  dir() {
    const k = this.keys;
    let x = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
    let y = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0);
    let active = !!(x || y);
    let mag;
    if (!active && this.joy.id !== null && (mag = Math.hypot(this.joy.dx, this.joy.dy)) > 0.25) { x = this.joy.dx; y = this.joy.dy; active = true; }
    return { x, y, active, mag };
  },
  // El ratón apunta si se ha movido en los últimos segundos
  mouseAim() { return !this.touchUsed && this.mouse.inside && performance.now() / 1000 - this.mouse.lastMove < 3; },
  showTouch() { return BC.settings.touch === 'on' || (BC.settings.touch === 'auto' && this.touchUsed); }
};
