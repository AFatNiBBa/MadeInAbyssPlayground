// Lo Splitjaw sul terreno: quote raggiungibili, gradini superati con il collo, correnti che lo sollevano.
const Terreno = {
  // quota della cella piena più alta sotto y, entro Catena.PORTATA; null se sotto c'è il vuoto
  sotto(x: number, z: number, y: number, r: number): number | null {
    const fondo = Math.max(World.y0, y - (Catena.PORTATA + .01));
    for (let k = Math.floor((y + .02 - .001) / CELL); (k + 1) * CELL >= fondo && k >= 0; k--)
      for (let i = World.c(x - r); i <= World.c(x + r); i++) for (let j = World.c(z - r); j <= World.c(z + r); j++) {
        const id = World.id(i, k, j);
        if (id >= 0 && World.grid[id] >= 0) return (k + 1) * CELL + .001;
      }
    return !World.aperto && fondo <= World.y0 ? World.y0 : null;
  },
  // come sotto, ma se il punto è dentro una parete risale fino alla cima; oltre la portata resta alla quota y
  raggiungibile(x: number, z: number, y: number, r: number): number | null {
    let cima = this.sotto(x, z, y, r);
    if (cima == null || cima < y - .1) return cima;
    const pos = V(x, cima + .02, z);
    while (World.box({ pos, hw: r, h: .08 })) {
      cima += CELL;
      if (cima > y + (Catena.PORTATA + .01)) return y;
      pos.y = cima + .02;
    }
    return cima;
  },
  // primo ripiano sopra p su cui il corpo sta per intero; null se è troppo alto o coperto
  ripiano(p: V3, { hw, h }: Ingombro): number | null {
    const prova = { pos: p.clone(), hw, h };
    while (World.box(prova)) {
      if (!World.box({ ...prova, h: .15 })) return null; // libero ai piedi ma non alla testa
      prova.pos.y = (Math.floor(prova.pos.y / CELL) + 1) * CELL + .001;
      if (prova.pos.y - p.y > Catena.PORTATA + .01) return null;
    }
    return prova.pos.y;
  },

  // Sostituisce World.move per lo Splitjaw: cammina in piano, sale sui gradini e ne scende.
  striscia(c: Catena, dt: number) {
    const { e } = c, p = e.pos;
    if (!e.ground || e.vel.y > 0 || e.thrown > 0 || c.inVolo || e.st === 'rise') return World.move(e, dt);
    const da = p.clone(), dir = e.vel.clone().setY(0), fermo = e.st === 'sweep', rapidita = dir.length(), avanza = rapidita > .035 && !fermo;
    if (avanza) c.verso = dir.normalize().clone(); else if (c.verso) dir.copy(c.verso);
    c.gradino = c.quotaTesta = null;
    const { bordo = null, chiuso = false } = dir.lengthSq() > .9 && !fermo ? this.guardaAvanti(c, dir, avanza ? rapidita : 0, dt) : {};
    const { x: vx, z: vz } = e.vel;
    World.move(e, dt);
    if (e.hitN && avanza) {
      const passo = Math.hypot(vx, vz) * dt;
      this.scavalca(c, da, da.clone().addScaledVector(dir, bordo == null ? passo : Math.min(passo, bordo + .025)), V(vx, 0, vz));
    }
    if (!e.ground) { // scende accompagnando il dislivello, senza cadere
      const y = this.sotto(p.x, p.z, da.y, e.hw);
      if (y != null && da.y - y <= Catena.PORTATA + .01 && !World.box({ pos: p.clone().setY(y), hw: e.hw, h: e.h })) {
        p.y = y;
        e.ground = true;
        e.vel.y = 0;
      }
    }
    if (chiuso && !e.hitN) e.hitN = dir.clone().negate();
  },
  /* Cerca il primo ostacolo entro sei metri. Se si può salire alza la testa per tempo e rallenta quanto serve
     (bordo: distanza del gradino), altrimenti si ferma prima di infilare il muso nel muro (chiuso). */
  guardaAvanti(c: Catena, dir: V3, rapidita: number, dt: number): { bordo?: number; chiuso?: boolean } {
    const { e } = c, p = e.pos, prova = { pos: V(), hw: e.hw, h: e.h };
    const urta = (d: number) => { prova.pos.copy(p).addScaledVector(dir, d); return World.box(prova); };
    let lontano = .05;
    while (lontano < 6.4 && !urta(lontano)) lontano += .22;
    if (lontano >= 6.4) return {};
    let vicino = Math.max(0, lontano - .22);
    for (let i = 0; i < 6; i++) { const meta = (vicino + lontano) * .5; if (urta(meta)) lontano = meta; else vicino = meta; }
    urta(lontano);
    const cima = this.ripiano(prova.pos, e);
    if (cima == null) {
      if (!rapidita || !World.solid(prova.pos.x + dir.x * e.hw, p.y + .15, prova.pos.z + dir.z * e.hw)) return {}; // si può scivolare lungo la parete
      const k = clamp((lontano - Math.max(0, c.testa.dot(dir)) - .7) / Math.max(.001, dt * rapidita));
      e.vel.x *= k;
      e.vel.z *= k;
      return { chiuso: k < .01 };
    }
    if (cima <= p.y + .1) return {};
    const salita = cima - p.y, tratto = Math.min(3.9, 1.5 + salita * .25);
    const manca = Math.max(0, cima - (p.y + c.testa.y - Catena.MENTO)); // quanto deve ancora alzarsi il mento
    const iniziata = c.fronte > p.y + .02 && c.fronte < cima + .1;
    c.quotaTesta = p.y + salita * (1 - smooth(3.9, 6.4, vicino));
    if (vicino < tratto && (manca < .025 || iniziata) && !World.box({ pos: p, hw: e.hw, h: e.h + salita }))
      c.gradino = p.y + salita * (1 - smooth(.35, tratto, vicino)); // l'appoggio passa sopra solo a testa libera
    const attesa = manca / 8.5 + Math.max(0, cima - c.fronte) / 11.5;
    if (rapidita && attesa > .03) {
      const k = Math.min(1, Math.max(1.65, (vicino + .22) / attesa) / rapidita);
      e.vel.x *= k;
      e.vel.z *= k;
    }
    return { bordo: vicino };
  },
  // Contro un gradino: prima prepara testa e appoggio, poi porta il corpo in cima (q = dove sarebbe arrivato).
  scavalca(c: Catena, da: V3, q: V3, vel: V3) {
    const { e } = c, cima = this.ripiano(q, e);
    if (cima == null || cima <= da.y + .1 || Math.hypot(q.x, q.z) > World.R) return;
    q.y = cima;
    if (World.box({ pos: da, hw: e.hw, h: e.h + cima - da.y }) || World.box({ pos: q, hw: e.hw, h: e.h })) return;
    e.pos.copy(da);
    e.hitN = null;
    e.vel.copy(vel);
    e.ground = true;
    c.quotaTesta = cima;
    if (da.y + c.testa.y >= cima + Catena.MENTO || c.collo >= c.colloMax - .035 || c.fronte > da.y + .025) c.gradino = cima;
    if (c.fronte < cima - .035) return;
    e.pos.copy(q);
    c.gradino = c.quotaTesta = null;
  },

  correnti() { return World.aperto ? Esplora.correnti : ZONE.correnti; },
  // Ciò che solleva lo Splitjaw in p: una corrente ascensionale o, in Esplora, il vuoto senza fondo. cima = quota massima
  ascesa(p: V3): { cima: number; corrente?: Corrente } | null {
    for (const q of this.correnti()) {
      const y = q.y || 0;
      if (p.y > y - 1 && p.y < y + q.h && Math.hypot(p.x - q.x, p.z - q.z) < q.r) return { cima: y + q.h, corrente: q };
    }
    if (!World.aperto) return null;
    for (let y = Math.floor((p.y - .001) / CELL); y >= 0; y--) if (World.solid(p.x, CELL * y + 1, p.z)) return null;
    return { cima: G.player.pos.y + 12 };
  }
};
