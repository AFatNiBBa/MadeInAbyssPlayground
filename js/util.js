// Utilità condivise. Gli script sono "classici": così il gioco parte anche con doppio clic su index.html
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2, UP = V(0, 1, 0);
const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, l, dt) => lerp(a, b, 1 - Math.exp(-l * dt));
const pick = a => a[Math.floor(Math.random() * a.length)];
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const randDir = () => V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize();
const _cols = {};
const col = h => _cols[h] || (_cols[h] = new THREE.Color(h));

const G = {
  scene: null, camera: null, renderer: null, player: null, enemies: [], shots: [], rings: [], timers: [],
  time: 0, state: 'menu', shakeAmt: 0, stopT: 0, slowT: 0, slowK: 1, combo: 0, comboT: 0, kills: 0,
  shake(a) { this.shakeAmt = Math.min(1.6, Math.max(this.shakeAmt, a)); },
  stop(t) { this.stopT = Math.max(this.stopT, t); },
  slow(t, k = .3) { this.slowT = t; this.slowK = k; },
  after(t, fn) { this.timers.push({ t, fn }); }
};
