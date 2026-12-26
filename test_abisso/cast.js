/* Pagina di prova isolata: le chiavi originali mantengono compatibili input,
   telecamera, inventario, IK e modalità Esplora. */
function configuraProvaLibera() {
  const instant = $('senzaRicarica');
  instant.checked = store.get('abisso_senzaRicarica', false);
  instant.onchange = () => store.set('abisso_senzaRicarica', instant.checked);
  const updatePlayer = Player.prototype.update;
  Player.prototype.update = function(...args) {
    if(box.checked && G.state==='play' && this===G.player && !this.faro?.sfera)allenaReg(this,args[0]);
    const result = updatePlayer.apply(this,args);
    if (instant.checked) {
      // Conserva la cadenza dei singoli proiettili, indipendente dagli FPS.
      for (const key in this.cd) if (key !== 'tur') this.cd[key] = 0;
      this.cooling = 0;
      this.en = 100;
    }
    return result;
  };
  const box = $('senzaNemici');
  box.checked = store.get('abisso_senzaNemici', false);
  box.onchange = () => store.set('abisso_senzaNemici', box.checked);
  const next = Game.next, hud = UI.update;
  Game.next = function(...args) {
    if (!box.checked) return next.apply(this,args);
    this.queue = [];
    this.wave = 0;
    this.clear = true;
  };
  UI.update = function(...args) {
    hud.apply(this,args);
    if (box.checked && !World.aperto) {
      $('wave').textContent = 'Prova libera';
      $('left').textContent = 'Manichini';
    }
  };
  // entra() azzera il tempo di riattivazione delle tane a ogni partita.
  for (const map of [Massiccio,Selva]) {
    const enter = map.entra;
    map.entra = async function(...args) {
      const result = await enter.apply(this,args);
      if (box.checked) for (const nest of this.tane) nest.fine = Infinity;
      return result;
    };
  }
}

function configuraZoom() {
  const base = Cam.dist;
  const menu = {target:1, scale:1}, play = {target:1, scale:1};
  addEventListener('wheel', ev => {
    if (ev.ctrlKey || ev.metaKey || !ev.deltaY || Comandi.aperto) return;
    const zoom = G.state === 'menu' ? menu : G.state === 'play' ? play : null;
    if (!zoom) return;
    // Lascia scorrere i comandi se il menu non entra nello schermo.
    const panel = $('menu');
    if (zoom === menu && panel.scrollHeight > panel.clientHeight + 1 &&
        ev.clientX < panel.getBoundingClientRect().left + panel.clientWidth*.04 + 530) return;
    ev.preventDefault();
    const units = ev.deltaMode === 1 ? 32 : ev.deltaMode === 2 ? 100 : 1;
    const value = zoom.target * Math.exp(clamp(ev.deltaY*units,-160,160)*.0015);
    zoom.target = clamp(value,zoom === menu ? .28 : .34,zoom === menu ? 1.4 : 2);
  },{passive:false});
  const update = Cam.update, preview = Cam.menu;
  Cam.update = function(dt,real) {
    play.scale = damp(play.scale,play.target,14,real);
    const sfera=G.player?.faro?.sfera;
    const apertura=sfera?smooth(0,1.9,sfera.tempo)*(1-smooth(2.94,3.32,sfera.tempo)):0;
    play.extra=damp(play.extra||0,(RAGGIO_SFERA*2.1-base)*apertura,apertura?12:5,real);
    this.dist = base * Math.max(1,play.scale)+play.extra;
    update.call(this,dt,real);
    // Avvicina anche l'offset di spalla lungo il segmento già libero da ostacoli.
    if (play.scale < 1 && this.f && play.extra<.1) {
      const camera = G.camera, distance = camera.position.distanceTo(this.f);
      if (distance > 1.1) {
        camera.position.lerp(this.f,1-Math.max(play.scale,1.1/distance));
        camera.updateMatrixWorld();
      }
    }
  };
  let prev;
  Cam.menu = function(t) {
    preview.call(this,t);
    menu.scale = damp(menu.scale,menu.target,14,Math.min(.1,t-(prev??t)));
    prev=t;
    const camera=G.camera;
    camera.position.lerp(V(0,G.player.id==='ottone'?1.5:1.16,0),1-menu.scale);
    camera.updateMatrixWorld();
  };
}

function configuraOrbita() {
  AZIONI.push(['orbita','Collega / scollega telecamera','KeyT',10]);
  const turn=Cam.turn, update=Cam.update, aim=Player.prototype.aim;
  const press=Input.premi, lock=Cam.toggleLock, menu=Game.menu;
  const badge=document.createElement('span');
  badge.style.cssText='position:absolute;top:14px;left:50%;transform:translateX(-50%);padding:6px 12px;border-radius:6px;background:#082033da;color:#ffe9bd;font-size:13px';
  $('hud').append(badge);
  let orbit=null;
  function setOrbit(on) {
    if(on) {
      orbit={yaw:Cam.yaw,pitch:Cam.pitch};
      Cam.target=null;
      Cam.yaw=G.player.face;
      Cam.dir.set(Math.sin(Cam.yaw)*Math.cos(Cam.pitch),Math.sin(Cam.pitch),Math.cos(Cam.yaw)*Math.cos(Cam.pitch));
      badge.textContent='Telecamera libera · '+Input.nome('orbita')+' per ricollegare';
    } else if(orbit) {
      Object.assign(Cam,orbit);
      Cam.dir.copy(G.camera.getWorldDirection(V()));
      orbit=null;
    }
    badge.hidden=!on;
    $('cross').style.visibility=on?'hidden':'';
  }
  setOrbit(false);
  Input.premi=function(code){
    if(this.azione(code)==='orbita' && G.state==='play'){
      this.dispositivo(false);
      return setOrbit(!orbit);
    }
    return press.call(this,code);
  };
  const read=Input.read;
  Input.read=function(dt){
    const down=this.prev.orbita;
    const result=read.call(this,dt);
    if(!down && this.prev.orbita && G.state==='play')setOrbit(!orbit);
    return result;
  };
  Game.menu=function(...args){setOrbit(false);return menu.apply(this,args);};
  Cam.toggleLock=function(){if(orbit)setOrbit(false);return lock.call(this);};
  Cam.turn=function(x,y){return turn.call(orbit||this,x,y);};
  Cam.update=function(dt,real){
    if(!orbit)return update.call(this,dt,real);
    // L'orbita cambia solo l'inquadratura, mai gli assi di gioco.
    const {yaw,pitch,dir}=this;
    Object.assign(this,orbit,{dir:V(),kick:0});
    try {update.call(this,dt,real);}
    finally {
      Object.assign(this,{yaw,pitch,dir});
      const face=G.player.face;
      dir.set(Math.sin(face)*Math.cos(pitch),Math.sin(pitch),Math.cos(face)*Math.cos(pitch));
    }
  };
  Player.prototype.aim=function(...args){
    if(!orbit)return aim.apply(this,args);
    const pos=G.camera.position, saved=pos.clone();
    pos.copy(this.center());
    try {return aim.apply(this,args);}
    finally {pos.copy(saved);}
  };
}

async function avviaAbisso() {
  AZIONI.push(['ritrai','Reg · Accorcia cavo','KeyZ'],['estendi','Reg · Allunga cavo','KeyX']);
  configuraOrbita();
  configuraZoom();
  configuraProvaLibera();
  installaInceneritore();
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const { clone } = await import('three/addons/utils/SkeletonUtils.js');
  const T = THREE, Q = () => new T.Quaternion();
  const cast = {
    brina: ['Reg', 'Cyborg · braccia estensibili', 1.94,
      'In sovraccarico avanzi a balzi. Tieni premuto l’attacco leggero per allargare i cavi. L’Inceneritore genera una sfera distruttiva.',
      'Tieni {heavy} per lasciare il braccio disteso. {ritrai} accorcia il cavo, {estendi} lo allunga. {e} lega o sgancia, {q} tira, {c} ti porta alla presa, {v} afferra e lancia.',
      ['Pugni meccanici','Pugno telescopico','Presa e oscillazione','Richiamo del braccio','Afferra / lascia','Lancio','Sovraccarico (attiva / disattiva)','Inceneritore']],
    ottone: ['Bondrewd', 'Fischietto bianco · reliquie', 2.45,
      'Combina il colpo di coda con le armi degli avambracci. Sparagmos concentra il danno in un raggio continuo.',
      'Premi {e} per spingere il bersaglio contro terra o un muro con Far Caress. Premi di nuovo {e} per stringere e staccare la rete. Tieni {f} per mantenere il raggio.',
      ['Pugni / fendenti','Spazzata di coda','Far Caress','Raffica di reliquie','Lame degli avambracci','Sparagmos']],
    sciro: ['Faputa', 'Principessa degli Hollow · assalto', 1.87,
      'Attacca con quattro braccia e rigenerati divorando i nemici. Il grido colpisce chi ti circonda.',
      'Faputa si abbassa prima di muoversi. Tieni {c} per restare bassa da ferma, {dash} per correre su pareti e soffitti. Con {q} balzi nella direzione dello sguardo.',
      ['Raffica a quattro braccia','Artigli','Morso rigenerante','Balzo','Grido di Faputa']]
  };
  delete CHARS.scheggia;
  for (const [id, [name,role,height,desc,tip,labels]] of Object.entries(cast)) {
    const [directions,data] = window.abisso[id];
    const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
    const {scene} = await new GLTFLoader().parseAsync(bytes.buffer,'');
    delete window.abisso[id];
    const def = CHARS[id], build = def.build;
    Object.assign(def,{name,role,desc,tip});
    def.moves.forEach((m,i) => m[1] = labels[i]);
    if (id==='sciro') def.moves.push(['','Abbassati (tieni)','c']);
    if (id === 'brina') def.moves.at(-1)[3] = 18;
    const lord = id === 'ottone';
    const joints = group => {
      const map = new Map();
      group.traverse(o => { if (o.isBone) map.set(o.userData.name || o.name,o); });
      return map;
    };
    const restBones = joints(scene);
    if (id==='brina') separaTessuto(scene,restBones);
    const point = n => restBones.get(n).getWorldPosition(V());
    const thigh = s => lord ? 'leg '+(s==='L'?'left':'right')+' thigh' : 'thigh.'+s;
    if (id === 'sciro') {
      // I vincoli IK del .blend non passano in glTF. Mantieni la posa di
      // riposo e le matrici inverse mentre ripristini la catena deformante.
      for (const s of ['L','R']) {
        for (const [child,parent] of [['hand.'+s,'forearm.'+s],
          ['hand2.'+s,'forearm2.'+s],['shin.'+s+'.001','shin.'+s]]) {
          restBones.get(parent).attach(restBones.get(child));
        }
      }
      scene.rotation.y = Math.PI;
    }
    if (id === 'brina') {
      // Il modello di Reg è inclinato anche in posa di riposo.
      const right = point(thigh('L')).sub(point(thigh('R'))).normalize();
      const up = point('spine.006').sub(point('spine'));
      const front = V().crossVectors(right,up).normalize();
      up.crossVectors(front,right).normalize();
      scene.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right,up,front)).invert();
    }
    scene.updateMatrixWorld(true);
    // Il centro della scatola include la coda e il mantello. Usa il bacino.
    const center = point(thigh('L')).lerp(point(thigh('R')),.5);
    let fit;
    scene.traverse(o => {
      if (!o.isMesh) return;
      o.frustumCulled = false;
      o.castShadow = true;
      if (id === 'sciro') {
        // Il guscio nero duplicato per il contorno non segue bene le pieghe.
        if (o.material.name === 'outline') { o.visible = false; return; }
        o.material = new T.MeshBasicMaterial({name:o.material.name,map:o.material.map,side:o.material.side});
      }
      if (o.material.name.startsWith('38_mesh')) {
        o.material.emissive.setHex(0xb347ff);
        o.material.emissiveIntensity = 1.8;
      }
    });
    def.build = () => {
      const rig = build(), j = rig.j, model = clone(scene);
      // Conserva i giunti di controllo, rendendo invisibili solo le vecchie superfici.
      rig.root.traverse(o => { if (o.isMesh || o.isSprite || o.isLine) o.layers.disableAll(); });
      rig.root.add(model);
      model.updateWorldMatrix(true,true);
      const bones = joints(model);
      const crawl = id === 'sciro' && preparaAppoggi(rig,model,bones);
      const coat = lord && preparaMantello(bones);
      if(lord)rig.farCaress=preparaFarCaress(bones);
      const links = [];
      function bind(key,n,axis) {
        const bone = bones.get(n);
        if (!bone || !j[key]) throw Error(name+' / '+key+' / '+n);
        const next = {a:'forearm',e:'hand',l:'shin',k:'foot'}[key[0]];
        const dir = id==='brina'
          ? bones.get(next+'.'+key[1]).getWorldPosition(V()).sub(bone.getWorldPosition(V())).normalize()
          : V(...directions[n]).normalize().applyQuaternion(scene.quaternion);
        // Lascia spazio per i guanti di Reg e separa le due paia di
        // braccia di Faputa. Le correzioni sono relative alla posa del gioco.
        const spread = id==='brina' ? {a:.23,e:.12,l:.055,k:.025}
          : lord ? {a:.1,e:.09} : {a:.34,e:.27,b:.025,f:.01};
        axis.x=(key[1]==='L'?1:-1)*(spread[key[0]]||0);
        if (id==='sciro' && 'ae'.includes(key[0])) axis.z=.19;
        const offset = Q().setFromUnitVectors(dir,axis.normalize()).multiply(bone.getWorldQuaternion(Q()));
        links.push({bone,source:j[key],offset});
      }
      const parent = Q(), goal = Q();
      for (const s of ['L','R']) {
        const side = s==='L'?'left':'right';
        const names = lord ? ['arm '+side+' shoulder 2','arm '+side+' elbow','leg '+side+' thigh','leg '+side+' knee']
          : ['upper_arm.'+s,'forearm.'+s,'thigh.'+s,'shin.'+s];
        if (id==='sciro') names.push('upper_arm2.'+s,'forearm2.'+s);
        names.forEach((n,i) => bind('aelkbf'[i]+s,n,V(0,-1,0)));
      }
      // Salva prima TUTTI gli orientamenti di riposo. Muovere una spalla
      // prima di leggere il gomito falserebbe la correzione dell'avambraccio.
      for (const {bone,offset} of links) {
        bone.parent.getWorldQuaternion(parent);
        bone.quaternion.copy(parent.invert().multiply(offset));
      }
      // Misura una volta sola, con le gambe distese e i piedi in appoggio.
      if (!fit) {
        model.updateMatrixWorld(true);
        const box = new T.Box3().setFromObject(model,true);
        fit = {scale:height/(box.max.y-box.min.y), floor:box.min.y};
      }
      model.scale.setScalar(fit.scale);
      model.position.set(-center.x,-fit.floor,-center.z).multiplyScalar(fit.scale);
      // Usa la prima vertebra sopra il bacino, senza trascinare le cosce.
      const spine = bones.get(lord?'spine lower':'spine.001');
      const head = bones.get(lord?'head neck upper':'spine.006');
      const torsoRest = spine.getWorldQuaternion(Q()), headRest = head.getWorldQuaternion(Q());
      const hipRest = j.hips.position.clone(), pivot = new T.Group();
      const base = V(0,(center.y-fit.floor)*fit.scale,0);
      pivot.position.copy(base);
      rig.root.add(pivot); pivot.add(model); model.position.sub(base);
      links.unshift({bone:spine,source:j.torso,offset:torsoRest},
                    {bone:head,source:j.head,offset:headRest});
      const reset = id==='brina' && bracciaReg(rig,bones,fit.scale);
      const ombra = id==='brina' && aspettoReg(model,bones,base,pivot,rig);
      const cannon = id==='brina' && cannoneReg(bones);
      rig.retarget = (player,dt) => {
        if (reset) reset();
        if (crawl) crawl.reset();
        pivot.position.copy(j.hips.position).sub(hipRest).multiply(j.hips.parent.scale).add(base);
        pivot.quaternion.copy(j.hips.quaternion);
        const stride = player.ground ? clamp(Math.hypot(player.vel.x,player.vel.z)/9) : 0;
        if (lord) {
          pivot.position.x += .048*stride*Math.sin(player.phase);
          pivot.rotation.y += .14*stride*Math.sin(player.phase);
          pivot.rotation.z += .06*stride*Math.cos(player.phase);
        }
        for (const {bone,source,offset} of links) {
          source.getWorldQuaternion(goal).multiply(offset);
          bone.parent.getWorldQuaternion(parent);
          bone.quaternion.copy(parent.invert().multiply(goal));
        }
        if (lord) coat(player,stride,dt);
        if (lord) rig.farCaress.aggiorna(player,dt);
        if (crawl) crawl(player,pivot,dt);
        if (ombra) ombra(player,dt);
        if (cannon) cannon(player,dt);
      };
      return rig;
    };
  }
  // Gli oggetti di mira restano riferimenti logici per la fisica di Brina.
  anchorMesh = () => {};
  Chain = CavoReg;
  installaLegatura(Player.prototype);
  installaVincoloCaress();
  const foto=document.getElementById('foto');
  let fotoAttiva=false;
  function mostraFoto(on){
    fotoAttiva=on;
    document.body.classList.toggle('foto',on);
    if(on)foto.blur();
  }
  foto.onclick=()=>mostraFoto(true);
  window.addEventListener('keydown',ev=>{
    if(!fotoAttiva)return;
    ev.stopImmediatePropagation();
    if(ev.code==='Escape')mostraFoto(false);
  },true);
  window.addEventListener('mousedown',ev=>{
    if(!fotoAttiva)return;
    ev.stopImmediatePropagation();
    mostraFoto(false);
  },true);
  const riprendiFoto=Game.resume;
  Game.resume=function(...args){
    if(fotoAttiva){mostraFoto(false);return;}
    return riprendiFoto.apply(this,args);
  };
  installaContattoReg(Player.prototype);
  const dispose = Player.prototype.dispose;
  Player.prototype.dispose = function(){
    if(this.faro?.sfera)eliminaGuscio(this.faro.sfera);
    this.beamA?.auraReg?.dispose();
    this.rig.liberaOmbra?.();
    this.rig.farCaress?.dispose();
    return dispose.call(this);
  };
  const draw = Player.prototype.drawHook;
  Player.prototype.drawHook = function(dt) {
    draw.call(this,dt);
    this.rig.lancio?.(this);
  };
  const lordAttack = Player.prototype.ottone;
  Player.prototype.ottone = function(dt,input) {
    // Raffiche di tre colpi, poi pausa di raffreddamento.
    this.cooling = Math.max(0,(this.cooling || 0)-dt);
    const previous = this.cd.tur;
    comandoFarCaress(this,input);
    lordAttack.call(this,dt,{...input,pE:false,q:input.q && !this.cooling});
    if (!previous && this.cd.tur) {
      this.volley = (this.volley || 0)+1;
      if (this.volley===3) { this.volley=0; this.cooling=.52; }
    }
    if (!input.q) this.volley=0;
  };
  const pp = Player.prototype, animate = pp.animate, reg = pp.brina, beast = pp.sciro;
  const fire = pp.faroStep;
  pp.faroStep = function(dt) {
    const F=this.faro;
    if(this.id!=='brina'||F.fired)return fire.call(this,dt);
    // Durante la carica la posizione del palmo sarà nota dopo la posa.
    F.t+=dt;
    this.beaming=true;
    F.target=this.aim(60).point.clone();
    F.d=F.target.clone().sub(this.center()).normalize();
    this.turn(F.d);
    const k=clamp(F.t/.6);
    Cam.kick=-k*.55;
    G.shake(.1+k*.22);
    G.dark=k;
    if(!this.ground && this.mode==='norm')this.vel.y=Math.max(this.vel.y,-2);
  };
  const update = pp.update;
  pp.update = function(dt,input) {
    if(this.faro?.sovraccarico)input={mx:0,my:0,f:input.f};
    else if(this.id==='brina')input=inputCavo(this,comandiReg(this,input,dt),dt);
    if(this.id==='sciro')input=partenzaFaputa(this,input);
    return update.call(this,dt,input);
  };
  pp.animate = function(...args) {
    // Usa la posa a sei zampe senza attivare lo scatto o la scalata.
    const crouch = this.id==='sciro' && G.state==='play' && this.ground &&
      this.mode==='norm' && this.hp>0 && (Input.I.c || this.primoPasso ||
        args[2]>.1 || Math.hypot(this.vel.x,this.vel.z)>.22);
    const running=this.gallop;
    if(crouch)this.gallop=true;
    try { animate.apply(this,args); }
    finally { if(crouch)this.gallop=running; }
    if(this.faro?.sfera && this.hp>0)this.rig.root.visible=true;
    if(this.id==='brina' && this.mode==='ride' && this.hp>0)posaInGroppa(this);
    else if(this.sovraccarico && this.hp>0) posaScarica(this);
    this.rig.retarget?.(this,args[0]);
  };
  pp.brina = function(dt,input,dir) {
    if(this.mode==='ride' && input.light && !this.faro && !this.held){
      pugnoInGroppa(this);
      input={...input,light:false};
    }
    const firing = this.faro;
    this.tieniFascio = !!input.f && $('senzaRicarica').checked;
    reg.call(this,dt,input,dir);
    if(input.lancioAuto && this.hook?.kind==='pull')this.hook.lancioAuto=true;
    tensioneReg(this,dt);
    if(this.sovraccarico) aggiornaScarica(this,dt);
    if (!firing && this.faro) {
      this.faro.sovraccarico=!!this.sovraccarico;
      this.en=0; this.cd.f=18*this.m.cd;
    }
  };
  pp.sciro = function(dt,input,dir) {
    if (input.pR && this.ready('r',6)) {
      this.attack('sputo',.45,[[.14,()=>{
        const c = this.center();
        this.area(c,6,26,{from:c,heavy:true});
        FX.burst(c,36,0xff653b,9); G.shake(.32); Snd.play('claw');
      }]]);
    }
    beast.call(this,dt,{...input,pR:false},dir);
  };
}


// Gli assi locali delle ossa di Bondrewd non coincidono con quelli del gioco.
// Riporta gli assi del personaggio nello spazio del genitore in posa neutra.
function preparaMantello(bones) {
  const T=THREE, q=new T.Quaternion(), e=new T.Euler(0,0,0,'YXZ');
  function channel(name) {
    const bone=bones.get(name), rest=bone.quaternion.clone();
    const frame=bone.parent.getWorldQuaternion(new T.Quaternion()), inv=frame.clone().invert();
    return (x,y,z=0) => {
      q.setFromEuler(e.set(x,y,z,'YXZ'));
      bone.quaternion.copy(inv).multiply(q).multiply(frame).multiply(rest);
    };
  }
  const tail=Array.from({length:8},(_,i)=>channel('tail 0'+(i+1)));
  const panels=[];
  for(const side of ['left','right']) for(const strip of ['a','b','c'])
    for(let i=1;i<=3;i++) panels.push({rotate:channel('skirt '+side+' '+strip+' '+i),
      sign:side==='left'?1:-1,depth:i,weight:strip==='b'?.72:1});
  let turn=0,last,whip=0;
  return (p,speed,dt) => {
    const t=G.time, phase=p.phase;
    turn=damp(turn,clamp(angDiff(last??p.face,p.face)/Math.max(.001,dt),-5,5),9,dt);
    last=p.face;
    const hit=p.atk?.name==='tail' ? Math.sin(Math.PI*clamp(p.atk.t/p.atk.dur)) : 0;
    whip=damp(whip,hit,22,dt);
    tail.forEach((rotate,i)=>{
      const wave=t*2.25+phase*.14-i*.68;
      const yaw=(.12+speed*.04)*Math.sin(wave)+.038*turn+whip*.26*Math.cos(i*.38);
      // Solleva la punta e piega la catena lateralmente anziché torcerla.
      rotate((i===0?.12:.032)+.023*Math.cos(wave)+whip*.036,yaw);
    });
    for(const {rotate,sign,depth,weight} of panels) {
      const step=Math.sin(phase-.24*(depth-1))*speed*sign;
      rotate(weight*step*(depth===1?.60:.14)-.035*speed,
        sign*.03*speed,sign*(.025+.055*Math.abs(step)));
    }
  };
}

function partenzaFaputa(p,input) {
  // Attendi che la posa sia quasi completa, indipendentemente dagli FPS.
  // Salti, scatti e balzi conservano direzione e risposta immediata.
  if(G.state!=='play' || !p.ground || p.mode!=='norm' || p.hp<=0 ||
     p.dashT>0 || p.leaping || input.pDash || input.pJump || input.pQ) {
    p.primoPasso=null;
    return input;
  }
  const move=Math.hypot(input.mx,input.my)>.1;
  if((p.Z?.q||0)<.82 && (move || p.primoPasso)){
    if(move)p.primoPasso={mx:input.mx,my:input.my};
    return {...input,mx:0,my:0};
  }
  // Anche un tocco breve deve produrre un passo.
  const first=p.primoPasso;
  p.primoPasso=null;
  return first && !move ? {...input,...first} : input;
}

function preparaAppoggi(rig,model,bones) {
  const T=THREE,root=rig.root,pose=window.abisso.posa,Q=()=>new T.Quaternion();
  const tracks=Object.entries(pose.bones).map(([name,data])=>{
    const b=bones.get(name);
    // I Damped Track degli occhi non sono esportati nel glTF.
    if(pose.eyes[name])b.quaternion.fromArray(pose.eyes[name]).normalize();
    return {b,tail:name.startsWith('tail'),pos:V().fromArray(data),
      rot:Q().fromArray(data,3).normalize(),size:V().fromArray(data,7),
      rest:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()};
  });
  const tail=bones.get('tail'),head=bones.get('spine.006');
  const tailFrame=model.quaternion.clone().multiply(Q().fromArray(pose.tail,3));
  const neutral=Q();
  // Spalla, gomito, polso, x/z di appoggio, fase, alzata, apertura del gomito.
  // Le zampe centrali sostengono il busto mentre le posteriori spingono.
  const limbs=[
    ['upper_arm.L','forearm.L','hand.L', .16,.76,.04,.143,-.40],
    ['upper_arm2.L','forearm2.L','hand2.L', .30,.33,.62,.093,.05],
    ['thigh.L','shin.L','shin.L.001', .32,-.24,.21,.115,.37],
    ['upper_arm.R','forearm.R','hand.R',-.265,.67,.54,.164,-.40],
    ['upper_arm2.R','forearm2.R','hand2.R',-.335,.24,.12,.098,.05],
    ['thigh.R','shin.R','shin.R.001',-.31,-.29,.71,.123,.37]
  ].map(([a,e,w,x,z,phase,h,bend],i)=>{
    const [rot,drop]=pose.feet[w];
    return {a:bones.get(a),e:bones.get(e),w:bones.get(w),x,z,phase,h,bend,
      paw:model.quaternion.clone().multiply(Q().fromArray(rot)),drop,kind:i%3};
  });
  let motion=0,cycle=0,body=0,offset;
  const crawl=(p,pivot,dt)=>{
    offset ??= model.position.clone();
    const z=p.Z;
    if(!z || z.q<.01){motion=body=cycle=0;return;}
    const normal=UP.clone().applyQuaternion(root.quaternion);
    const tangent=p.vel.clone().addScaledVector(normal,-p.vel.dot(normal));
    const speed=tangent.length(),run=smooth(5,18,speed);
    motion=damp(motion,smooth(.15,2.4,speed),16,dt);
    body=damp(body,p.atk?0:1,p.atk?36:20,dt);
    const low=smooth(.03,.98,z.q), crouch=low*body, walk=crouch*motion;
    const rate=Math.min(4.7,speed/(1.25+run*.85));
    cycle=(cycle+dt*rate)%1;
    const wave=cycle*TAU, bounce=-Math.cos(2*wave)*(.019+.023*run)*walk;
    const scale=model.scale.x;
    // Conserva l'intera posa di partenza, comprese le asimmetrie del busto.
    pivot.quaternion.slerp(neutral,crouch);
    pivot.position.lerp(V(0,pose.center[1]*scale,0),crouch);
    model.position.lerp(V(pose.center[0],.035-pose.center[1],pose.center[2]).multiplyScalar(scale),crouch);
    pivot.position.x+=.037*Math.sin(wave)*walk;
    pivot.position.y+=bounce-.055*walk;
    pivot.rotation.z+=.047*Math.sin(wave+.4)*walk;
    pivot.rotation.y+=.087*Math.sin(wave-.5)*walk;
    for(const t of tracks){
      const mix=t.tail?low:crouch;
      t.b.position.lerp(t.pos,mix);
      t.b.quaternion.slerp(t.rot,mix);
      t.b.scale.lerp(t.size,mix);
    }
    head.rotation.z-=.038*Math.sin(wave+.4)*walk;
    head.rotation.x+=.035*Math.cos(2*wave-.6)*walk;
    const goal=root.getWorldQuaternion(Q()).multiply(tailFrame);
    const parent=tail.parent.getWorldQuaternion(Q());
    tail.quaternion.slerp(parent.invert().multiply(goal),low);
    tail.rotation.z+=.055*Math.sin(wave-1.1)*walk;
    if(walk<.001)return;
    const forward=V(0,0,1).applyQuaternion(root.quaternion);
    const right=V(1,0,0).applyQuaternion(root.quaternion);
    const travel=speed>.12?tangent.normalize():forward;
    const base=root.getWorldPosition(V()), probe=base.clone().addScaledVector(normal,.52);
    root.updateMatrixWorld(true);
    for(const l of limbs){
      const step=passoFaputa(cycle,l.phase,l.kind,run);
      const side=Math.sign(l.x);
      const off=right.clone().multiplyScalar(l.x+side*.04*step.lift)
        .addScaledVector(forward,l.z).addScaledVector(travel,step.reach);
      const hit=p.appoggio(probe,off,normal);
      const surface=hit?.n || normal;
      const target=(hit?.p || base.clone().add(off)).clone()
        .addScaledVector(surface,l.drop*scale+.005)
        .addScaledVector(normal,step.lift*l.h*(1+.36*run));
      // Quando si gira o cambia la pendenza, accorcia il passo sul piano
      // d'appoggio prima che l'IK sollevi una zampa fuori portata.
      const shoulder=l.a.getWorldPosition(V()), elbow=l.e.getWorldPosition(V());
      const reach=.988*(shoulder.distanceTo(elbow)+elbow.distanceTo(l.w.getWorldPosition(V())));
      const flat=target.clone().sub(shoulder), altitude=flat.dot(surface);
      flat.addScaledVector(surface,-altitude);
      const span=Math.sqrt(Math.max(0,reach*reach-altitude*altitude));
      if(flat.lengthSq()>span*span)target.addScaledVector(flat,span/flat.length()-1);
      const pole=right.clone().multiplyScalar(side).addScaledVector(normal,.64)
        .addScaledVector(forward,l.bend);
      // Risolvi fino al polso. Il palmo resta orientato verso la superficie
      // invece di ruotare con il gomito e piantare le dita nel pavimento.
      IK.arto(l.a,l.e,l.w.position,target,pole,walk);
      const paw=Q().setFromUnitVectors(normal,surface).multiply(root.quaternion).multiply(l.paw);
      const local=l.w.parent.getWorldQuaternion(Q()).invert().multiply(paw);
      l.w.quaternion.slerp(local,walk);
    }
  };
  crawl.reset=()=>{
    if(offset)model.position.copy(offset);
    for(const t of tracks){
      t.b.position.copy(t.rest);
      t.b.quaternion.copy(t.q);
      t.b.scale.copy(t.s);
    }
  };
  return crawl;
}

// Fase di appoggio più lunga per le mani centrali, recupero ad arco.
function passoFaputa(cycle,phase,kind,run){
  const u=(cycle+phase)%1;
  const support=[.65,.71,.67][kind]-.115*run;
  const length=[.175,.155,.19][kind]*(1+.23*run);
  if(u<support)return {reach:length*(1-2*u/support),lift:0};
  const t=(u-support)/(1-support);
  return {reach:length*(2*smooth(0,1,t)-1),lift:Math.sin(Math.PI*t)**2};
}

// La tuta di Reg ha alcuni pesi residui sul braccio sinistro. Trasferiscili
// all'omero prima di clonare il modello. Nessuna modifica al .blend.
function separaTessuto(scene,bones) {
  scene.traverse(m=>{
    if(!m.isSkinnedMesh || !/^Cloth/.test(m.material.name))return;
    const joints=m.skeleton.bones, ids=m.geometry.attributes.skinIndex;
    for(const s of ['L','R']){
      const fore=bones.get('forearm.'+s), upper=joints.indexOf(bones.get('upper_arm.'+s));
      const moves=joints.map(b=>{
        for(let n=b;n;n=n.parent)if(n===fore)return true;
        return false;
      });
      for(let i=0;i<ids.count;i++)for(let c=0;c<4;c++){
        if(moves[ids.getComponent(i,c)])ids.setComponent(i,c,upper);
      }
    }
    ids.needsUpdate=true;
  });
}

// Trasla l'osso insieme a tutti i suoi discendenti (polso, dita e sportelli).
// La fisica fornisce il punto di contatto della mano, non quello del gomito.
function bracciaReg(rig,bones,scale) {
  const T=THREE;
  const parts=['L','R'].map(s=>{
    const f=bones.get('forearm.'+s), hand=bones.get('hand.'+s);
    // Il perno è dentro la forcella del gomito. Un passacavo arrotondato
    // riempie la forcella anche quando il filo arriva di sbieco.
    const socket=new T.Group();
    const steel=new T.MeshStandardMaterial({color:0x938776,metalness:.65,roughness:.31});
    socket.add(new T.Mesh(new T.SphereGeometry(.084,16,12),steel));
    const neck=new T.Mesh(new T.CylinderGeometry(.076,.056,.16,16),steel);
    neck.position.y=.045;
    socket.add(neck);
    f.add(socket);
    socket.visible=false;
    return {s,f,hand,upper:bones.get('upper_arm.'+s),home:f.position.clone(),axis:hand.position.clone().normalize(),
      socket,reach:scale*(hand.position.length()+.30)};
  });
  const start=V(),dir=V(),end=V(),axis=V(),world=new T.Quaternion(),parent=new T.Quaternion();
  rig.lancio=p=>{
    rig.root.updateMatrixWorld(true);
    const appoggi=p.held?.mesh && massoReg(p,parts,scale);
    for(const parte of parts){
      const {s,f,home,axis:local,reach,socket}=parte;
      socket.visible=false;
      const cable=p.chains[s];
      if(appoggi){
        sorreggiReg(p,parte,cable,appoggi,scale);
        continue;
      }
      const inAttacco=(p.hook && p.tiro===s) || p.corda?.arm===s;
      const presa=presaReg(p,s);
      if(p.hp>0 && (presa || (p.sovraccarico && p.mode!=='ride' && !p.faro && !inAttacco))){
        f.parent.localToWorld(start.copy(home));
        const path=presa?avvolgiReg(presa,start,reach,cable.n,dir):spiraleReg(p,s,start,cable.n);
        end.copy(path[cable.n]);
        if(!presa)dir.subVectors(end,path[cable.n-1]).normalize();
        f.getWorldQuaternion(world);
        axis.copy(local).applyQuaternion(world);
        f.parent.getWorldQuaternion(parent);
        f.quaternion.setFromUnitVectors(axis,dir).multiply(world).premultiply(parent.invert());
        f.parent.worldToLocal(f.position.copy(end));
        socket.visible=true;
        f.updateMatrixWorld(true);
        cable.draw(start,end,(p.sovraccarico?.064:.054)*scale,path,!!p.sovraccarico);
        continue;
      }
      const target=p.spinning ? p.spinM[s==='L'?1:0].position :
        p.corda?.arm===s ? p.corda.pos : p.tiro===s ? p.hook?.pos : null;
      if(!target){cable.hide();continue;}
      f.parent.localToWorld(start.copy(home));
      dir.subVectors(target,start);
      const distance=dir.length();
      if(distance<=reach+.001){cable.hide();continue;}
      dir.divideScalar(distance);
      end.copy(target).addScaledVector(dir,-reach);
      f.getWorldQuaternion(world);
      axis.copy(local).applyQuaternion(world);
      f.parent.getWorldQuaternion(parent);
      f.quaternion.setFromUnitVectors(axis,dir).multiply(world).premultiply(parent.invert());
      f.parent.worldToLocal(f.position.copy(end));
      socket.visible=true;
      f.updateMatrixWorld(true);
      cable.draw(start,socket.getWorldPosition(end),.054*scale);
      if(p.sovraccarico)aloneReg(cable,true);
    }
  };
  return ()=>{for(const {f,home,socket} of parts){f.position.copy(home);socket.visible=false;}};
}

// Treccia d'acciaio periodica: due famiglie di fili diagonali si alternano
// sopra e sotto agli incroci. La stessa trama genera il rilievo speculare.
function tramaAcciaio(){
  const N=256, data=new Uint8Array(N*N*4);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const a=4*(x+y)/N,b=4*(x-y)/N;
    const u=a-Math.floor(a),v=b-Math.floor(b);
    const t=(Math.floor(a)+Math.floor(b))&1 ? u : v;
    const edge=Math.min(u,1-u,v,1-v);
    const val=110+85*Math.sin(Math.PI*t)+28*Math.sin(6*Math.PI*t)-56*Math.max(0,1-edge*16);
    const i=4*(y*N+x);
    data[i]=val;data[i+1]=val+5;data[i+2]=val+10;data[i+3]=255;
  }
  const tex=new THREE.DataTexture(data,N,N);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.magFilter=THREE.LinearFilter;
  tex.minFilter=THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;
  tex.anisotropy=4;
  tex.needsUpdate=true;
  return tex;
}

// Tubo continuo, con sezione circolare e flessione variabile durante il recupero.
class CavoReg {
  constructor(){
    const T=THREE, n=96, sides=16, geo=this.geo=new T.BufferGeometry(), idx=[];
    this.n=n; this.sides=sides; this.sag=0;
    const stride=sides+1;
    const uv=new T.BufferAttribute(new Float32Array((n+1)*stride*2),2);
    for(let i=0;i<=n;i++)for(let j=0;j<=sides;j++)uv.setXY(i*stride+j,j/sides,i/n);
    geo.setAttribute('uv',uv);
    for(const key of ['position','normal'])geo.setAttribute(key,
      new T.BufferAttribute(new Float32Array((n+1)*stride*3),3).setUsage(T.DynamicDrawUsage));
    for(let i=0;i<n;i++)for(let j=0;j<sides;j++){
      const a=i*stride+j,b=a+1;
      idx.push(a,b,a+stride,b,b+stride,a+stride);
    }
    geo.setIndex(idx);
    this.tex=tramaAcciaio();
    this.m=new T.Mesh(geo,new T.MeshStandardMaterial({color:0x909aa4,map:this.tex,
      bumpMap:this.tex,bumpScale:.0018,metalness:.56,roughness:.33}));
    this.m.frustumCulled=false;
    this.hide();
    G.scene.add(this.m);
  }
  set(a,b,sag=0){this.sag=sag;}
  draw(a,b,r,path,ombra=false){
    if(ombra || this.alone) aloneReg(this,ombra);
    const d=b.clone().sub(a),len=d.length();
    this.tex.repeat.y=len/(2*Math.PI*r);
    const sag=Math.min(this.sag,len*.1)*Math.min(1,Math.hypot(d.x,d.z)/len*3);
    const x=V(-d.z,0,d.x);
    if(x.lengthSq()<1e-12)x.set(1,0,0);
    x.normalize();
    const p=V(),t=V(),y=V(),normal=V(),{position,normal:normals}=this.geo.attributes;
    for(let i=0;i<=this.n;i++){
      const u=i/this.n;
      p.lerpVectors(a,b,u);p.y-=16*sag*u*u*(1-u)*(1-u);
      t.copy(d);t.y-=32*sag*u*(1-u)*(1-2*u);
      if(path){
        p.copy(path[i]);
        t.subVectors(path[Math.min(i+1,this.n)],path[Math.max(0,i-1)]).normalize();
        if(!i)x.crossVectors(t,Math.abs(t.y)>.95?V(1,0,0):UP).normalize();
        else x.addScaledVector(t,-x.dot(t)).normalize();
      }
      y.crossVectors(t,x).normalize();
      for(let j=0;j<=this.sides;j++){
        const angle=2*Math.PI*j/this.sides,k=i*(this.sides+1)+j;
        normal.copy(x).multiplyScalar(Math.cos(angle)).addScaledVector(y,Math.sin(angle));
        position.setXYZ(k,p.x+r*normal.x,p.y+r*normal.y,p.z+r*normal.z);
        normals.setXYZ(k,normal.x,normal.y,normal.z);
      }
    }
    position.needsUpdate=normals.needsUpdate=true;
    this.m.visible=true;
  }
  hide(){this.m.visible=false;this.sag=0;}
  free(){this.alone?.material.dispose();this.m.removeFromParent();this.geo.dispose();this.m.material.dispose();this.tex.dispose();}
}

// L'asse della canna è -X nel sistema locale di hand.R. Il centro della
// superficie HandCannon è misurato nel GLB, indipendentemente dalla scala.
function cannoneReg(bones) {
  const T=THREE, Q=()=>new T.Quaternion();
  const arm=bones.get('upper_arm.R'), elbow=bones.get('forearm.R'), hand=bones.get('hand.R');
  const left=bones.get('hand.L'), leftElbow=bones.get('forearm.L');
  const aperture=V(-.028,.0705,.002), glow=new T.Mesh(
    new T.SphereGeometry(.037,16,10),new T.MeshBasicMaterial({color:0xffcb58,toneMapped:false}));
  glow.position.copy(aperture);
  glow.visible=false;
  hand.add(glow);
  const rest=hand.quaternion.clone(), supportRest=left.quaternion.clone();
  const fingers=['thumb','index','middle','ring','pinky'].flatMap((name,i)=>
    [1,2,3].map(n=>{
      const bone=bones.get(name+n+'.R');
      if(!bone)return null;
      const child=bone.children.find(c=>c.isBone);
      if(!child)return null;
      const axis=child.position.clone().normalize();
      const direction=V(-.12,1,n===1?[1.65,.58,.17,-.23,-.76][i]:0).normalize();
      return {bone,axis,direction,rest:bone.quaternion.clone()};
    }).filter(Boolean));
  const wp=b=>b.getWorldPosition(V());
  function pointBone(b,tip,dir,k){
    const from=wp(tip).sub(wp(b)).normalize();
    IK.ruota(b,from,dir,k);
  }
  function worldRotation(b,q,k){
    const parent=b.parent.getWorldQuaternion(Q());
    b.quaternion.slerp(parent.invert().multiply(q),k);
    b.updateWorldMatrix(false,true);
  }
  return (p,dt)=>{
    const F=p.faro;
    hand.quaternion.copy(rest);
    left.quaternion.copy(supportRest);
    for(const f of fingers)f.bone.quaternion.copy(f.rest);
    glow.visible=!!F;
    if(!F?.d)return;
    const k=F.fired?1:smooth(0,.19,F.t);
    const d=F.d.clone();
    const right=V().crossVectors(d,UP).normalize(), up=V().crossVectors(right,d).normalize();
    // Lieve flessione del gomito, con il braccio destro davanti alla spalla.
    pointBone(arm,elbow,d.clone().addScaledVector(up,-.18).addScaledVector(right,-.13).normalize(),k);
    pointBone(elbow,hand,d.clone().addScaledVector(up,.17).normalize(),k);
    const palm=Q().setFromRotationMatrix(new T.Matrix4().makeBasis(d.clone().negate(),up,right.clone().negate()));
    worldRotation(hand,palm,k);
    for(const f of fingers){
      const from=f.axis.clone().applyQuaternion(f.bone.getWorldQuaternion(Q()));
      IK.ruota(f.bone,from,f.direction.clone().applyQuaternion(palm),k);
    }
    const brace=wp(elbow).lerp(wp(hand),.19).addScaledVector(up,-.074);
    IK.arto(bones.get('upper_arm.L'),leftElbow,left.position,brace,
      right.clone().negate().addScaledVector(up,-.65),k);
    // Palmo sinistro sotto l'avambraccio, dita rivolte verso l'esterno.
    worldRotation(left,Q().setFromRotationMatrix(new T.Matrix4().makeBasis(up,right,d)),k);
    const o=hand.localToWorld(aperture.clone());
    if(F.fired){
      // Il rinculo sposta Reg: mantieni la base del raggio sulla mano.
      for(const [mesh,width] of [[p.beamA,.073],[p.beamB,.037]]){
        mesh.position.copy(o);
        mesh.material.uniforms.r0.value=width;
      }
      return;
    }
    const charge=clamp(F.t/.6);
    glow.scale.setScalar(1+charge*.65);
    for(let i=0;i<4;i++){
      const delta=randDir().multiplyScalar(rand(.45,1.8));
      FX.glow.emit(o.clone().add(delta),delta.clone().multiplyScalar(-4.5),.22,.04+charge*.07,0xffbb43);
    }
    FX.sprite(o,.18+charge*.52,0xffae30,.05,'glow');
    if(F.t<.6)return;
    F.fired=true;F.t=0;F.o=o;F.d=F.target.clone().sub(o).normalize();
    F.hit=new Set();F.front=0;F.i=0;
    F.len=World.aperto?Esplora.uscita(o,F.d)+30:420;
    F.vel=Math.max(340,F.len/.32);
    const limit=World.aperto?120:1e9;
    p.faroVia(o,F.d,1.25,.085,limit,t=>1.25+Math.min(t,limit)*.085);
  };
}

