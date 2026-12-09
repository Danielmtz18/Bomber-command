'use strict';
// ===== CORE: constantes, utilidades y ajustes =====
const BC = window.BC = {};

BC.VIEW_H = 600;      // altura visible en unidades de mundo
BC.WORLD_W = 4600;    // ancho del mundo
BC.ENEMY_X = BC.WORLD_W - 360; // borde izquierdo de la base enemiga
BC.BASE_X = 330;      // borde derecho de la zona de la base
BC.GRAV = 600;
BC.CEIL = -420;       // altura máxima de vuelo (la cámara sube con el avión)

BC.rand = (a, b) => a + Math.random() * (b - a);
BC.randi = (a, b) => Math.floor(BC.rand(a, b + 1));
BC.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
BC.lerp = (a, b, t) => a + (b - a) * t;
BC.dist2 = (ax, ay, bx, by) => { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; };
BC.angDiff = (a, b) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
};
BC.pick = arr => arr[Math.floor(Math.random() * arr.length)];
BC.weighted = table => {
  let s = 0; for (const t of table) s += t[1];
  let r = Math.random() * s;
  for (const t of table) { r -= t[1]; if (r <= 0) return t[0]; }
  return table[table.length - 1][0];
};
// Segmento contra elipse (rx, ry) centrada en cx, cy. Evita que los proyectiles rápidos atraviesen objetivos.
BC.segHit = (x1, y1, x2, y2, cx, cy, rx, ry) => {
  const k = rx / (ry || rx);
  y1 = (y1 - cy) * k; y2 = (y2 - cy) * k; x1 -= cx; x2 -= cx;
  const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
  let t = l2 ? -(x1 * dx + y1 * dy) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const px = x1 + dx * t, py = y1 + dy * t;
  return px * px + py * py <= rx * rx;
};
// ruido 1D suave (relieve de montañas y colinas)
BC.vnoise = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return BC.hash(i) * (1 - u) + BC.hash(i + 1) * u; };
BC.fbm = (x, o = 5) => { let a = 0.5, s = 0, n = 0; for (let k = 0; k < o; k++) { s += a * BC.vnoise(x); n += a; x *= 2.03; a *= 0.5; } return s / n; };
BC.ridged = (x, o = 5) => { let a = 0.5, s = 0, n = 0; for (let k = 0; k < o; k++) { s += a * (1 - Math.abs(BC.vnoise(x) * 2 - 1)); n += a; x *= 2.1; a *= 0.5; } return s / n; };
BC.seeded = seed => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
BC.hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

BC.settings = { sound: true, music: true, shake: true, touch: 'auto', autofire: 'auto', volSfx: 80, volMusic: 70 };
try { const s = JSON.parse(localStorage.getItem('bc_settings') || 'null'); if (s) Object.assign(BC.settings, s); } catch (e) {}
BC.saveSettings = () => { try { localStorage.setItem('bc_settings', JSON.stringify(BC.settings)); } catch (e) {} };
BC.loadBest = () => { try { return +localStorage.getItem('bc_best') || 0; } catch (e) { return 0; } };
BC.saveBest = v => { try { localStorage.setItem('bc_best', String(v)); } catch (e) {} };
