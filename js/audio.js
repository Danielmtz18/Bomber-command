'use strict';
// ===== AUDIO: sonidos del juego (archivos en /sfx) con respaldo sintetizado mientras cargan =====
BC.Audio = {
  ctx: null, master: null, sfx: null, musicBus: null, noiseBuf: null, last: {}, buf: {},
  engineSrc: null, engineGain: null, engineRate: 1, musicSrc: null, musicOn: false, sirenSrc: null,
  FILES: {
    mg: 'sfx/mg.mp3', medium: 'sfx/medium.mp3', bomb: 'sfx/bomb_fall.mp3', boom: 'sfx/explosion.mp3',
    pickup: 'sfx/pickup.mp3', siren: 'sfx/siren.mp3', engine: 'sfx/engine_loop.wav', music: 'sfx/menu_music.mp3'
  },

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.6; this.master.connect(this.ctx.destination);
      this.sfx = this.ctx.createGain(); this.sfx.gain.value = 1; this.sfx.connect(this.master);
      this.musicVol = this.ctx.createGain(); this.musicVol.gain.value = 1; this.musicVol.connect(this.master);
      this.musicBus = this.ctx.createGain(); this.musicBus.gain.value = 0; this.musicBus.connect(this.musicVol);
      this.applyVolume();
      const len = this.ctx.sampleRate, b = this.ctx.createBuffer(1, len, len), d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = b;
      this.load();
    } catch (e) { this.ctx = null; }
  },
  // carga y decodifica los archivos; si falla alguno, se usa el sonido sintetizado
  load() {
    for (const [k, url] of Object.entries(this.FILES)) {
      fetch(url).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); })
        .then(ab => new Promise((res, rej) => this.ctx.decodeAudioData(ab, res, rej)))
        .then(buf => { this.buf[k] = buf; if (k === 'music') this.music(this.musicOn, true); })
        .catch(() => {});
    }
  },
  ok() { return this.ctx && BC.settings.sound && this.ctx.state === 'running'; },
  throttle(n, ms) { const t = performance.now(); if (this.last[n] && t - this.last[n] < ms) return false; this.last[n] = t; return true; },
  sample(name, vol = 1, rate = 1) {
    const b = this.buf[name]; if (!b) return null;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol;
    s.connect(g); g.connect(this.sfx); s.start();
    return s;
  },
  noise(dur, freq, type, vol) {
    const c = this.ctx, t = c.currentTime;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.sfx);
    s.start(t, Math.random() * 0.4); s.stop(t + dur + 0.05);
  },
  tone(freq, dur, type, vol, to) {
    const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + dur + 0.05);
  },
  play(name, p = 1) {
    if (!this.ok()) return;
    const r = (a, b) => a + Math.random() * (b - a);
    try {
      switch (name) {
        case 'mg': if (this.throttle('mg', 55)) this.sample('mg', 0.45, r(0.95, 1.06)) || this.noise(0.05, 2600, 'bandpass', 0.14); break;
        case 'emg': if (this.throttle('emg', 90)) this.sample('mg', 0.14, r(1.1, 1.25)) || this.noise(0.05, 1800, 'bandpass', 0.06); break;
        case 'boom': if (this.throttle('boom', 60)) this.sample('boom', 0.45 + 0.5 * p, r(1.05, 1.15) - 0.3 * p) || this.noise(0.5 + 0.9 * p, 300 + 200 * (1 - p), 'lowpass', 0.35 + 0.35 * p); break;
        case 'small': if (this.throttle('small', 50)) this.sample('boom', 0.25, r(1.4, 1.6)) || this.noise(0.25, 700, 'lowpass', 0.22); break;
        case 'flak': if (this.throttle('flak', 90)) this.sample('boom', 0.22, r(1.6, 1.8)) || this.noise(0.35, 500, 'lowpass', 0.25); break;
        case 'cannon': this.sample('medium', 0.7, r(0.95, 1.02)) || this.noise(0.6, 400, 'lowpass', 0.4); break;
        case 'aashell': if (this.throttle('aashell', 80)) this.sample('medium', 0.4, r(1.3, 1.4)) || this.noise(0.3, 900, 'lowpass', 0.25); break;
        case 'ecannon': if (this.throttle('ecannon', 80)) this.sample('medium', 0.25, r(0.85, 0.95)) || this.noise(0.25, 700, 'lowpass', 0.2); break;
        case 'missile': this.sample('medium', 0.35, 1.3) || this.noise(0.6, 1400, 'bandpass', 0.18); break;
        case 'drop': if (this.throttle('drop', 250)) this.sample('bomb', 0.55, r(0.97, 1.04)) || this.tone(420, 0.35, 'sine', 0.06, 180); break;
        case 'pickup':
          if (!this.sample('pickup', 0.9)) { this.tone(660, 0.08, 'square', 0.05); setTimeout(() => this.ok() && this.tone(990, 0.12, 'square', 0.05), 80); }
          break;
        case 'alert': if (this.throttle('alert', 600)) { this.tone(880, 0.13, 'square', 0.04); setTimeout(() => this.ok() && this.tone(880, 0.13, 'square', 0.04), 200); } break;
        case 'hit': if (this.throttle('hit', 45)) this.noise(0.04, 3800, 'highpass', 0.08); break;
        case 'hurt': if (this.throttle('hurt', 120)) this.tone(160, 0.12, 'square', 0.06, 90); break;
        case 'empty': if (this.throttle('empty', 250)) this.tone(210, 0.05, 'square', 0.05); break;
        case 'switch': this.tone(520, 0.04, 'square', 0.03); break;
      }
    } catch (e) {}
  },
  // alarma: suena unos segundos cuando un enemigo cruza la línea de defensa
  siren() {
    if (!this.ok() || !this.throttle('siren', 9000)) return;
    try {
      if (this.sirenSrc) { try { this.sirenSrc.stop(); } catch (e) {} }
      this.sirenSrc = this.sample('siren', 0.55);
      if (!this.sirenSrc) for (let i = 0; i < 4; i++) setTimeout(() => this.ok() && this.tone(700, 0.45, 'sawtooth', 0.04, 1100), i * 500);
    } catch (e) {}
  },
  // motor en bucle: profile = 'fighter' | 'bomber' | 'tank'; v = 0..1 (intensidad)
  setEngine(v, on, profile) {
    if (!this.ctx || !this.buf.engine) return;
    const t = this.ctx.currentTime, want = on && BC.settings.sound;
    if (want && !this.engineSrc) {
      this.engineSrc = this.ctx.createBufferSource(); this.engineSrc.buffer = this.buf.engine; this.engineSrc.loop = true;
      this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0;
      this.engineSrc.connect(this.engineGain); this.engineGain.connect(this.sfx); this.engineSrc.start();
    }
    if (!this.engineSrc) return;
    const base = profile === 'fighter' ? 1.18 : profile === 'tank' ? 0.6 : 0.85;
    this.engineSrc.playbackRate.setTargetAtTime(base * (0.92 + 0.16 * v), t, 0.2);
    this.engineGain.gain.setTargetAtTime(want ? 0.16 + 0.12 * v : 0, t, 0.25);
  },
  // volumen de efectos y de música (0..100, desde Opciones)
  applyVolume() {
    if (!this.ctx) return;
    const v = k => { const n = BC.settings[k]; return Math.pow(BC.clamp((n == null ? 80 : n) / 100, 0, 1), 1.6) * 1.25; };
    this.sfx.gain.setTargetAtTime(v('volSfx'), this.ctx.currentTime, 0.03);
    this.musicVol.gain.setTargetAtTime(v('volMusic'), this.ctx.currentTime, 0.03);
  },
  // banda sonora del menú principal (en bucle, con fundido)
  music(on, force) {
    if (on === this.musicOn && !force) return;
    this.musicOn = on;
    if (!this.ctx || !this.buf.music) return;
    const t = this.ctx.currentTime, play = on && BC.settings.music !== false;
    if (play && !this.musicSrc) {
      this.musicSrc = this.ctx.createBufferSource(); this.musicSrc.buffer = this.buf.music; this.musicSrc.loop = true;
      this.musicSrc.connect(this.musicBus); this.musicSrc.start();
    }
    this.musicBus.gain.cancelScheduledValues(t);
    this.musicBus.gain.setTargetAtTime(play ? 0.55 : 0, t, play ? 0.6 : 0.35);
    if (!play && this.musicSrc) { const s = this.musicSrc; this.musicSrc = null; setTimeout(() => { try { s.stop(); } catch (e) {} }, 1800); }
  }
};
