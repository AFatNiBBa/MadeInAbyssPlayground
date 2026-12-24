const $ = id => document.getElementById(id);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('sottomarea_' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('sottomarea_' + k, JSON.stringify(v)); } catch { } } };
const Cfg = Object.assign({ quality: 'alta', vol: .6, sens: 1 }, store.get('cfg', {}));

// ---------- comandi: tastiera + mouse e controller ----------
const Input = {
  k: {}, edge: {}, I: {}, pad: null, prev: {}, lock: false,
  init() {
    const map = { Space: 'jump', ShiftLeft: 'dash', ShiftRight: 'dash', KeyE: 'e', KeyC: 'c', KeyQ: 'q', KeyV: 'v', KeyR: 'r', KeyF: 'f' };
    addEventListener('keydown', e => { if (e.repeat) return; if (['Space', 'Tab'].includes(e.code) && G.state === 'play') e.preventDefault(); this.k[e.code] = true; if (map[e.code]) this.edge[map[e.code]] = true; if (e.code === 'Tab') Cam.toggleLock(); if (e.code === 'Escape' || e.code === 'KeyP') Game.pause(); this.usePad = false; });
    addEventListener('keyup', e => this.k[e.code] = false); addEventListener('blur', () => { this.k = {}; if (G.state === 'play') Game.pause(true); });
    const cv = G.renderer.domElement; cv.addEventListener('mousedown', e => { if (G.state !== 'play') return; if (!document.pointerLockElement) this.grab(); this.k['m' + e.button] = true; if (e.button === 2) this.edge.heavy = true; if (e.button === 1) { e.preventDefault(); Cam.toggleLock(); } this.usePad = false; });
    addEventListener('mouseup', e => this.k['m' + e.button] = false); addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('mousemove', e => { if (G.state === 'play' && (document.pointerLockElement || this.k.m0 || this.k.m2)) Cam.turn(e.movementX * .0023 * Cfg.sens, e.movementY * .0023 * Cfg.sens); });
    document.addEventListener('pointerlockchange', () => { const l = !!document.pointerLockElement; if (this.lock && !l && G.state === 'play') Game.pause(true); this.lock = l; });
  },
  grab() { try { const p = G.renderer.domElement.requestPointerLock(); p?.catch?.(() => { }); } catch { } },
  read(dt) {
    const k = this.k, h = c => !!k[c], I = this.I; I.mx = (h('KeyD') || h('ArrowRight')) - (h('KeyA') || h('ArrowLeft')); I.my = (h('KeyW') || h('ArrowUp')) - (h('KeyS') || h('ArrowDown'));
    const H = { jump: h('Space'), dash: h('ShiftLeft') || h('ShiftRight'), light: h('m0'), heavy: h('m2'), e: h('KeyE'), c: h('KeyC'), q: h('KeyQ'), v: h('KeyV'), r: h('KeyR'), f: h('KeyF') };
    const p = [...(navigator.getGamepads?.() || [])].find(Boolean); if (p) {
      const dz = v => Math.abs(v) < .16 ? 0 : v, b = i => p.buttons[i]?.pressed; if (dz(p.axes[0]) || dz(p.axes[1])) { I.mx = p.axes[0]; I.my = -p.axes[1]; } Cam.turn(dz(p.axes[2]) * dt * 3.3 * Cfg.sens, dz(p.axes[3]) * dt * 2.3 * Cfg.sens);
      const M = { jump: 0, dash: 1, light: 2, heavy: 3, q: 4, e: 5, r: 6, f: 7, c: 12, v: 15 }; for (const n in M) { const d = b(M[n]); if (d) H[n] = true; if (d && !this.prev[n]) this.edge[n] = true; this.prev[n] = d; } for (const [n, i, f] of [['lk', 11, () => Cam.toggleLock()], ['st', 9, () => Game.pause()]]) { const d = b(i); if (d && !this.prev[n]) f(); this.prev[n] = d; }
    }
    Object.assign(I, H); for (const [n, q] of [['jump', 'pJump'], ['dash', 'pDash'], ['heavy', 'pHeavy'], ['e', 'pE'], ['c', 'pC'], ['q', 'pQ'], ['v', 'pV'], ['r', 'pR'], ['f', 'pF']]) I[q] = !!this.edge[n]; this.edge = {}; return I;
  }
};

const Cam = {
  yaw: 0, pitch: -.12, dist: 7.2, dir: null, target: null, fov: 68, kick: 0,
  turn(x, y) { if (this.target) { x *= .2; y *= .2; } this.yaw -= x; this.pitch = clamp(this.pitch - y, -1.35, 1.25); },
  toggleLock() { if (this.target) { this.target = null; return; } let b = null, s = 1e9; for (const e of G.enemies) { if (e.dead) continue; const d = e.center().sub(G.camera.position), L = d.length(), a = d.normalize().angleTo(this.dir); if (a < 1.1 && a * 25 + L < s) { s = a * 25 + L; b = e; } } this.target = b; if (b) Snd.play('ui'); },
  update(dt, real) {
    const P = G.player, c = G.camera; if (this.target?.dead) this.target = null; const f0 = P.center();
    if (this.target) { const d = this.target.center().sub(f0), y = Math.atan2(d.x, d.z), p = Math.atan2(d.y - .4, Math.hypot(d.x, d.z)); this.yaw += angDiff(this.yaw, y) * (1 - Math.exp(-7 * real)); this.pitch = damp(this.pitch, clamp(p - .05, -.9, .9), 7, real); }
    this.dir.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch)); this.f = this.f || f0.clone(); this.f.lerp(f0, 1 - Math.exp(-20 * real)); if (this.f.distanceTo(f0) > 6) this.f.copy(f0);
    const right = V(-Math.cos(this.yaw), 0, Math.sin(this.yaw)), so = right.clone().multiplyScalar(1.9).add(V(0, 1.15, 0)), sl = so.length(), sd = so.clone().divideScalar(sl), sh = World.ray(this.f, sd, sl + .5);
    this.sl = sh && sh.block >= 0 ? Math.max(0, sh.dist - .5) : damp(this.sl ?? sl, sl, 6, real); const t = this.f.clone().addScaledVector(sd, this.sl); let L = this.dist + clamp(P.vel.length() / 32) * 1.6; const back = this.dir.clone().negate(), h = World.ray(t, back, L + .5); if (h && h.block >= 0) L = Math.max(1.1, h.dist - .45); this.L = L < (this.L || L) ? L : damp(this.L || L, L, 5, real);
    c.position.copy(t).addScaledVector(back, this.L); c.position.y = Math.max(World.y0 + .35, c.position.y); { const e = c.position.clone().sub(this.f), n = e.length(), w = World.ray(this.f, e.divideScalar(n), n + .4); if (w && w.block >= 0) c.position.copy(this.f).addScaledVector(e, Math.max(.6, w.dist - .4)); } G.shakeAmt = Math.max(0, G.shakeAmt - real * 2.4); const s = G.shakeAmt ** 1.5 * .32, T = performance.now() / 1000; c.lookAt(c.position.clone().add(this.dir)); c.position.add(V(Math.sin(T * 71) * s, Math.sin(T * 83 + 1) * s, Math.sin(T * 67 + 2) * s)); c.rotateZ(Math.sin(T * 59) * s * .05);
    const fv = this.fov + clamp((P.vel.length() - 13) / 25) * 16; this.kick = damp(this.kick, 0, 3.2, real); c.fov = damp(c.fov, fv + this.kick * 26, this.kick > .3 ? 22 : 7, real); c.updateProjectionMatrix(); c.updateMatrixWorld(); $('speed').style.opacity = clamp((P.vel.length() - 20) / 18) * .75;
  },
  menu(t) { const a = Math.sin(t * .15) * .22, c = G.camera; c.fov = 42; c.position.set(Math.sin(a) * 7.6, 1.9, Math.cos(a) * 7.6); c.lookAt(-Math.cos(a) * 1.7, 1.35, Math.sin(a) * 1.7); c.updateProjectionMatrix(); c.updateMatrixWorld(); this.dir.copy(c.getWorldDirection(V())); }
};

const UPG = [
  ['Ferro temprato', '+18% danni', m => m.dmg *= 1.18], ['Cuore d’abisso', '+30 vita massima e cura', (m, p) => { p.maxhp += 30; p.heal(45, true); }], ['Mani svelte', '−18% tempi di ricarica', m => m.cd *= .82], ['Bombola piena', '+35% recupero energia', m => m.en *= 1.35],
  ['Corrente a favore', '+10% velocità', m => m.spd *= 1.1], ['Sanguisuga', 'Recuperi il 3% dei danni inflitti', m => m.steal += .03], ['Occhio del palombaro', '+9% colpi critici', m => m.crit += .09], ['Lente perfetta', '+35% danni dei raggi', m => m.beam *= 1.35, p => p.id !== 'sciro'], ['Istinto', '+25% danni, −15 vita massima', (m, p) => { m.dmg *= 1.25; p.maxhp -= 15; p.hp = Math.min(p.hp, p.maxhp); }, p => p.maxhp > 60]
];

const Game = {
  wave: 0, queue: [], orbs: [], sel: 'brina', best: store.get('best', 0),
  menu() { this.clean(); G.state = 'menu'; UI.show('menu'); this.preview(this.sel); Snd.intensity = 0; document.exitPointerLock?.(); $('best').textContent = this.best ? `Record: ondata ${this.best}` : ''; },
  preview(id) { this.sel = id; G.player?.dispose(); G.player = new Player(id); G.player.ground = true; UI.cards(); },
  clean() { G.enemies.forEach(e => e.dead || e.remove()); G.enemies = []; Shots.clear(); FX.clear(); this.orbs.forEach(o => G.scene.remove(o.m)); this.orbs = []; G.timers = []; this.queue = []; Cam.target = null; G.slowT = G.stopT = 0; G.combo = 0; Snd.stopLoops(); },
  start() { Snd.init(); this.clean(); G.player.dispose(); G.player = new Player(this.sel); World.restore(); this.wave = 0; G.kills = 0; G.state = 'play'; Cam.yaw = 0; Cam.pitch = -.1; Cam.f = null; UI.show('hud'); UI.skills(); Input.edge = {}; Input.k = {}; Input.grab(); this.next(); },
  next() {
    const n = ++this.wave, q = []; if (n % 5 === 0) { q.push('cam'); for (let i = 0; i < n / 5 - 1; i++) q.push('lan', 'tes'); UI.banner('Il Campanaro', `Ondata ${n}`); }
    else { const add = (k, c) => { for (let i = 0; i < c; i++) q.push(k); }; add('tes', n === 1 ? 2 : 1 + Math.floor(n * .6)); add('lan', 1 + Math.floor(n * .55)); add('spa', n < 2 ? 0 : Math.floor((n + 2) / 3)); q.sort(() => Math.random() - .5); UI.banner(`Ondata ${n}`, pick(['La marea si agita', 'Qualcosa si muove tra le rovine', 'I rintocchi si avvicinano', 'Tieni il fiato'])); }
    this.queue = q; this.spT = 1.8; this.clear = false; Snd.play('wave');
  },
  posto() { let p, i = 0; do { const a = rand(TAU), r = rand(16, 30); p = V(G.player.pos.x + Math.cos(a) * r, 0, G.player.pos.z + Math.sin(a) * r); } while (++i < 80 && (Math.hypot(p.x, p.z) > World.R - 6 || World.box({ pos: p, hw: 1.7, h: 3 }))); if (i >= 80) p.set(0, 0, 0); return p; },
  spawn(k) { const e = new KIND[k](this.posto(), this.wave); G.enemies.push(e); return e; },
  orb(p) { const m = new THREE.Mesh(GEO.ico1, new THREE.MeshBasicMaterial({ color: new THREE.Color(0x60ff98).multiplyScalar(1.8) })); m.scale.setScalar(.3); m.position.copy(p); G.scene.add(m); this.orbs.push({ m, v: V(rand(-3, 3), 7, rand(-3, 3)), t: 0 }); },
  update(dt) {
    if (this.queue.length) { this.spT -= dt; if (this.spT <= 0 && G.enemies.length < 9) { this.spawn(this.queue.shift()); this.spT = .7; } } else if (!G.enemies.length && !this.clear && this.wave) { this.clear = true; if (this.wave > this.best) { this.best = this.wave; store.set('best', this.best); } UI.banner('Ondata superata', this.wave % 5 ? '' : 'La marea ricompone le rovine'); if (this.wave % 5 === 0) World.restore(); G.player.heal(G.player.maxhp * .3); G.after(2.2, () => G.state === 'play' && this.upgrade()); }
    this.orbs = this.orbs.filter(o => { o.t += dt; const c = G.player.center(), d = c.clone().sub(o.m.position), L = d.length(); if (o.t > .6 && L < 9) o.v.lerp(d.normalize().multiplyScalar(24), 1 - Math.exp(-6 * dt)); else { o.v.y -= 18 * dt; } o.m.position.addScaledVector(o.v, dt); if (o.m.position.y < World.y0 + .5) { o.m.position.y = World.y0 + .5; o.v.multiplyScalar(.5); } else if (World.solid(o.m.position.x, o.m.position.y - .4, o.m.position.z)) { o.m.position.y += .15; o.v.multiplyScalar(.5); o.v.y = Math.max(0, o.v.y); } FX.glow.emit(o.m.position, V(0, .6, 0), .5, .28, 0x60ff98); if (L < 1.3 && o.t > .4) { G.player.heal(16); G.scene.remove(o.m); return false; } if (o.t > 22) { G.scene.remove(o.m); return false; } return true; });
  },
  upgrade() { G.state = 'upgrade'; Snd.stopLoops(); document.exitPointerLock?.(); const p = G.player, o = UPG.filter(u => !u[3] || u[3](p)).sort(() => Math.random() - .5).slice(0, 3), b = $('upg'); b.innerHTML = ''; o.forEach((u, i) => { const e = document.createElement('button'); e.className = 'ucard'; e.innerHTML = `<h3>${u[0]}</h3><p>${u[1]}</p>`; e.onclick = () => { u[2](p.m, p); Snd.play('heal'); this.resume(); this.next(); }; b.appendChild(e); }); UI.show('upgrade'); b.firstChild.focus(); },
  resume() { G.state = 'play'; UI.show('hud'); Input.edge = {}; Input.k = {}; Input.grab(); },
  pause(force) { if (G.state === 'play') { G.state = 'pause'; Snd.stopLoops(); UI.show('pause'); document.exitPointerLock?.(); } else if (G.state === 'pause' && !force) this.resume(); },
  over() { G.player.release(); G.player.mode = 'norm'; Snd.stopLoops(); G.slow(1.4, .25); Snd.play('toll'); G.state = 'over'; setTimeout(() => { if (G.state !== 'over') return; document.exitPointerLock?.(); $('ores').innerHTML = `Ondata raggiunta: <b>${this.wave}</b>. Creature abbattute: <b>${G.kills}</b>.`; UI.show('over'); }, 2200); }
};

const UI = {
  show(id) { document.querySelectorAll('.scr').forEach(e => e.classList.toggle('on', e.id === id || (e.id === 'hud' && ['pause', 'upgrade'].includes(id)))); },
  cards() { const b = $('cards'); b.innerHTML = ''; for (const id in CHARS) { const c = CHARS[id], e = document.createElement('button'); e.className = 'card' + (id === Game.sel ? ' sel' : ''); e.innerHTML = `<b>${c.name}</b><span>${c.role}</span>`; e.onclick = () => { Snd.init(); Snd.play('ui'); Game.preview(id); }; b.appendChild(e); } const c = CHARS[Game.sel]; $('desc').innerHTML = `<p>${c.desc}</p><ul>${c.moves.map(m => `<li><kbd>${m[0]}</kbd>${m[1]}</li>`).join('')}</ul><p class="tip">${c.tip}</p>`; },
  skills() { const p = G.player; $('skills').innerHTML = p.def.moves.map(m => `<div class="sk" data-k="${m[2]}" data-cd="${m[3] || 0}"><i></i><kbd>${m[0]}</kbd><span>${m[1].replace(/ \(.*/, '')}</span></div>`).join(''); this.sk = [...document.querySelectorAll('.sk')]; $('pname').textContent = p.def.name; },
  banner(a, b) { const e = $('banner'); e.innerHTML = `<h2>${a}</h2><p>${b || ''}</p>`; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); },
  toast(t) { const e = $('toast'); e.textContent = t; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }, flash() { const e = $('flash'); e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }, hurt() { const e = $('hurtv'); e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); },
  update() {
    const p = G.player; $('hp').style.width = p.hp / p.maxhp * 100 + '%'; $('hpt').textContent = `${Math.ceil(p.hp)} / ${p.maxhp}`; $('en').style.width = p.en + '%'; $('wave').textContent = `Ondata ${Game.wave}`; $('left').textContent = `${G.enemies.length + Game.queue.length} creature`; const c = $('combo'); c.style.opacity = G.combo > 2 ? Math.min(1, G.comboT) : 0; c.innerHTML = `${G.combo}<small>colpi</small>`;
    for (const e of this.sk || []) { const k = e.dataset.k, cd = +e.dataset.cd * p.m.cd; e.firstChild.style.height = cd ? clamp((p.cd[k] || 0) / cd) * 100 + '%' : 0; e.classList.toggle('act', (k === 'v' && !!p.held) || (k === 'r' && (p.blade > 0 || p.spinning)) || (k === 'f' && p.beaming)); }
    const b = G.enemies.find(e => e.boss); $('boss').style.opacity = b ? 1 : 0; if (b) $('bossb').style.width = b.hp / b.maxhp * 100 + '%'; const a = p.aim(46), x = $('cross'); x.className = a.type; const t = Cam.target, l = $('lockm'); if (t) { const v = t.center().project(G.camera); l.style.opacity = v.z < 1 ? 1 : 0; l.style.transform = `translate(${(v.x + 1) * innerWidth / 2}px,${(1 - v.y) * innerHeight / 2}px)`; } else l.style.opacity = 0;
  }
};

function applyQuality() {
  const q = Cfg.quality, r = G.renderer; G.pr = Math.min(devicePixelRatio, q === 'alta' ? 1.5 : q === 'media' ? 1 : .75); r.setPixelRatio(G.pr); r.setSize(innerWidth, innerHeight); G.comp.setPixelRatio(G.pr); G.comp.setSize(innerWidth, innerHeight); G.bloom.enabled = q !== 'bassa'; G.sun.castShadow = q !== 'bassa'; G.camera.aspect = innerWidth / innerHeight; G.camera.updateProjectionMatrix();
}
function step(real) {
  let dt = real; if (G.stopT > 0) { G.stopT -= real; dt *= .06; } else if (G.slowT > 0) { G.slowT -= real; dt *= G.slowK; } const P = G.player;
  if (G.state === 'play' || G.state === 'over') {
    G.time += dt; const I = Input.read(real); if (G.state === 'over') { for (const k in I) I[k] = 0; P.vel.x *= .9; P.vel.z *= .9; }
    P.update(dt, I); for (const e of [...G.enemies]) if (!e.dead) e.update(dt); G.enemies = G.enemies.filter(e => !e.dead); Shots.update(dt); if (G.state === 'play') Game.update(dt); G.timers = G.timers.filter(t => { t.t -= dt; if (t.t <= 0) { t.fn(); return false; } return true; }); G.comboT -= dt; if (G.comboT <= 0) G.combo = 0;
    World.update(dt); Cam.update(dt, real); FX.update(dt); UI.update(); Snd.intensity = damp(Snd.intensity, G.enemies.length ? clamp(.4 + G.enemies.length * .07 + (G.enemies.some(e => e.boss) ? .5 : 0)) : .1, .6, real);
  } else if (G.state === 'menu') { G.time += dt; P.animate(dt, V(), 0); World.update(dt); FX.update(dt); Cam.menu(G.time); }
  G.dk = damp(G.dk || 0, G.dark || 0, 16, real); G.rd = damp(G.rd || 0, G.red || 0, 16, real); G.dark = G.red = 0; G.sun.intensity = 2.4 * (1 - G.dk * .75); G.hemi.intensity = 1.75 * (1 - G.dk * .45 + G.rd * .5); G.hemi.color.set(0xd8f4ff).lerp(col(0xff3018), G.rd * .8); $('dim').style.opacity = G.dk * .7;
  const f = P.pos; G.sun.position.set(f.x + 22, f.y + 60, f.z + 26); G.sun.target.position.copy(f); G.sun.target.updateMatrixWorld(); Snd.music();
}
function init() {
  const r = G.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); document.body.prepend(r.domElement); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NoToneMapping;
  const S = G.scene = new THREE.Scene(); S.fog = new THREE.Fog(FOGC, 32, 150); G.camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, .1, 900); Cam.dir = V(0, 0, 1); S.add(G.hemi = new THREE.HemisphereLight(0xd8f4ff, 0x86a0a4, 1.75)); const s = G.sun = new THREE.DirectionalLight(0xfff0cf, 2.4); s.castShadow = true; s.shadow.mapSize.set(2048, 2048); Object.assign(s.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 150 }); s.shadow.bias = -.0006; s.shadow.normalBias = .06; S.add(s, s.target);
  initGeo(); FX.init(); World.build(); const { EffectComposer, RenderPass, UnrealBloomPass, OutputPass } = POST; const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4 }); const c = G.comp = new EffectComposer(r, rt); c.addPass(new RenderPass(S, G.camera)); G.bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), .55, .5, 1); c.addPass(G.bloom); c.addPass(new OutputPass());
  Input.init(); addEventListener('resize', applyQuality); $('play').onclick = () => Game.start(); $('resume').onclick = () => Game.resume(); $('retry').onclick = () => Game.start(); document.querySelectorAll('.tomenu').forEach(b => b.onclick = () => Game.menu());
  document.querySelectorAll('.opts').forEach(o => { o.innerHTML = `<label>Qualità<select class="oq"><option>alta</option><option>media</option><option>bassa</option></select></label><label>Volume<input class="ov" type="range" min="0" max="1" step=".05"></label><label>Sensibilità<input class="os" type="range" min=".3" max="2.5" step=".1"></label>`; }); const sync = () => { document.querySelectorAll('.oq').forEach(e => e.value = Cfg.quality); document.querySelectorAll('.ov').forEach(e => e.value = Cfg.vol); document.querySelectorAll('.os').forEach(e => e.value = Cfg.sens); Snd.setVol(+Cfg.vol); store.set('cfg', Cfg); }; for (const [cl, k] of [['oq', 'quality'], ['ov', 'vol'], ['os', 'sens']]) document.querySelectorAll('.' + cl).forEach(e => e.oninput = () => { Cfg[k] = k === 'quality' ? e.value : +e.value; sync(); if (k === 'quality') applyQuality(); }); sync(); applyQuality(); Game.menu(); $('load').remove();
  let last = performance.now(); r.setAnimationLoop(t => { if (G.manual) return; const dt = Math.min(.034, Math.max(.001, (t - last) / 1000)); last = t; step(dt); c.render(); });
}
