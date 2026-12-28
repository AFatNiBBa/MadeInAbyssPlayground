// Opzioni di prova del menu: manichini al posto dei nemici, ricarica istantanea
const Allenamento = {
  manichini: false, istantaneo: false, attesa: 0,
  init() {
    for (const [id, campo] of [['senzaNemici', 'manichini'], ['senzaRicarica', 'istantaneo']] as const) {
      const box = $(id) as HTMLInputElement;
      this[campo] = box.checked = store.get('abisso_' + id, false);
      box.onchange = () => store.set('abisso_' + id, this[campo] = box.checked);
    }
  },
  prima(p, dt) { if (this.manichini && G.state === 'play' && !(p as Reg).sparo?.sfera) this.disponi(p, dt); },
  dopo(p) {
    if (!this.istantaneo) return;
    for (const k in p.cd) if (k !== 'tur') p.cd[k] = 0; // 'tur' = cadenza delle raffiche, indipendente dagli FPS
    p.cooling = 0;
    p.en = 100;
  },
  disponi(p, dt) { // tiene tre boe attorno al personaggio
    if (this.per !== p) { this.per = p; this.attesa = 0; } // partita nuova
    this.attesa -= dt;
    if (this.attesa > 0) return;
    this.attesa = 1;
    const vicine = [];
    for (const e of G.enemies) if (e instanceof BoaAllenamento && !e.dead) {
      if (!(e.thrown > 0) && e.pos.distanceTo(p.pos) > 65) e.remove(); else vicine.push(e);
    }
    for (const [a, d] of [[0, 10], [-.65, 14], [.65, 14], [1.3, 9], [-1.3, 9], [Math.PI, 12]]) {
      if (vicine.length >= 3) break;
      const pos = p.pos.clone().add(V(Math.sin(Cam.yaw + a) * d, 5, Math.cos(Cam.yaw + a) * d)), hit = World.ray(pos, V(0, -1, 0), 12);
      if (!hit && World.aperto) continue;
      pos.y = (hit ? hit.point.y : World.y0) + .03;
      if (World.box({ pos, hw: .85, h: 2.2 }) || vicine.some(e => e.pos.distanceTo(pos) < 4)) continue;
      const boa = new BoaAllenamento(pos);
      G.enemies.push(boa);
      vicine.push(boa);
    }
  }
} as ModoAllenamento;

function costruisciBoa() {
  const rig = new Rig(), b = rig.joint('boa', null, 0, 1, 0), rosso = rig.mat(0xd94e31), panna = rig.mat(0xffedc4), ferro = rig.mat(0x243546);
  rig.add(b, GEO.sph, rosso, [0, 0, 0], [.86, .94, .86]);
  rig.add(b, GEO.cyl, panna, [0, 0, 0], [.88, .32, .88]);
  rig.add(b, GEO.cyl, ferro, [0, -.83, 0], [.57, .28, .57]);
  rig.add(b, GEO.tor, ferro, [0, .99, 0], .25);
  for (const s of [-1, 1]) {
    rig.add(b, GEO.cyl, ferro, [0, 0, .865 * s], [.32, .08, .32], [Math.PI / 2, 0, 0]);
    rig.add(b, GEO.cyl, rosso, [0, 0, .92 * s], [.17, .06, .17], [Math.PI / 2, 0, 0]);
  }
  return rig;
}

class BoaAllenamento extends Enemy { // bersaglio che si può trascinare e non muore
  constructor(pos: V3) {
    super({ name: 'Manichino', build: costruisciBoa, hp: 300, light: true, hc: 1, radius: .9, hw: .82, h: 2, color: 0xff8645 }, pos, 1);
    this.yaw = Cam.yaw;
  }
  ai(dt: number) {
    this.vel.x = damp(this.vel.x, 0, 4, dt);
    this.vel.z = damp(this.vel.z, 0, 4, dt);
  }
  anim() {
    this.rig.j.boa.rotation.z = Math.sin(G.time * 3 + this.ph) * (.04 + Math.min(.4, this.speed * .05));
    if (this.showT <= 0) this.hp = this.maxhp;
  }
  die() {
    this.hp = this.maxhp;
    FX.puff(this.center(), 8, this.color);
  }
  dissolvi() { this.remove(); } // ne arriva un'altra
}
