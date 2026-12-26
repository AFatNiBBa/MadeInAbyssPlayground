function legaReg(p,h,corto){
  h.legato=true;
  h.st='stuck';
  h.kind='attach';
  h.braccio=p.tiro;
  h.min=h.e?h.e.radius+p.hw+.32:1.2;
  h.len=corto?h.min:Math.max(h.min,p.center().sub(p.hookPoint(h)).length());
  if(p.mode==='swing')p.mode='norm';
  Snd.play(corto?'reel':'latch');
}

// A terra la locomozione rimane quella normale. In volo il vincolo
// elimina la componente radiale della velocità e conserva la tangente.
function inputCavo(p,input,dt){
  if(p.held?.mesh){
    if(p.held.lancioAuto)p.held.lancioAuto-=dt;
    return {...input,pV:input.pV || p.held.lancioAuto<=0,pHeavy:false,pC:false,pE:false,light:false,pF:false};
  }
  const h=p.hook;
  if(input.pV && !p.held && !p.faro && !h){
    return {...input,pV:false,pQ:true,lancioAuto:true};
  }
  if(!h || h.st==='back')return input;
  const i={...input};
  if(i.pV && h.e && !h.e.dead && (h.legato || h.giro!=null || h.st==='out') && p.mode!=='zip'){
    i.pV=false;
    h.lancioAuto=true;
    if(!h.legato)h.kind='pull';
    else i.pQ=true;
  }
  const delta=(Number(!!Input.k[Input.tasti.estendi])-Number(!!Input.k[Input.tasti.ritrai]))*dt*14;
  if(h.st==='pend'){
    if(delta)h.len=clamp((h.len??p.hand(p.tiro).sub(h.pos).length())+delta,1,46);
    return i;
  }
  if(h.giro!=null && h.giro<1 && h.st==='stuck'){
    if(i.pQ || i.pC){
      h.kind=i.pC?'zip':'pull';
      i.pQ=i.pC=false;
    }
    if(i.pE){p.release();i.pE=false;}
    return i;
  }
  if(!h.legato || h.e?.dead)return i;
  if(i.pE){
    p.release();
    i.pE=false;
    return i;
  }
  if(i.pC){
    h.lancioAuto=false;
    i.pC=false;
    h.legato=false;
    h.kind='zip';
    p.mode='zip';
    p.zipT=1.6;
    p.balzoReg=null;
    Snd.play('reel');
    return i;
  }
  if(i.pQ && h.e){
    i.pQ=false;
    h.len=h.min;
    Snd.play('reel');
  }
  if(h.lancioAuto && h.e && !h.e.light)h.lancioAuto=false;
  if(h.lancioAuto && h.e && p.center().sub(h.e.center()).length()<=h.min+.45){
    p.release();
    p.held={e:h.e};
    p.lanciando=h.e;
    try {p.throwHeld();}
    finally {p.lanciando=null;}
    return i;
  }
  if(delta && !h.lancioAuto)h.len=clamp(h.len+delta,h.min,46);
  // Solo superfici e nemici pesanti possono sostenere il peso di Reg.
  if(h.e?.light)return i;
  if(p.mode==='norm' && !p.ground){
    p.lunge=Math.max(p.lunge,dt+.03);
    const yaw=Cam.yaw-Math.atan2(i.mx,i.my);
    if(Math.hypot(i.mx,i.my)>.1){
      p.vel.x+=Math.sin(yaw)*dt*16;
      p.vel.z+=Math.cos(yaw)*dt*16;
    }
  }
  if(p.sovraccarico && p.balzoReg?.aggancio && p.balzoReg.tempo===0){
    const d=p.center().sub(p.hookPoint(h));
    const lato=V().crossVectors(UP,d).normalize();
    if(lato.lengthSq()>.01){
      const verso=p.vel.dot(lato)<0?-1:1;
      const speed=Math.hypot(p.vel.x,p.vel.z);
      p.vel.x=lato.x*speed*verso;
      p.vel.z=lato.z*speed*verso;
      p.face=Math.atan2(p.vel.x,p.vel.z);
    }
  }
  return i;
}

function tensioneReg(p,dt){
  const h=p.hook;
  if(!h?.legato || h.st!=='stuck' || h.e?.dead || dt<=0)return;
  const e=h.e, d=p.center().sub(p.hookPoint(h));
  // Sulla parete il vincolo si risolve dopo la gravità del bersaglio.
  if(e?.light && p.mode==='hang'){
    e.stagger(.12);
    return;
  }
  // Trascina sul terreno anche durante il salto, senza sollevare la preda.
  const limite=e?.light?Math.max(h.min,Math.sqrt(Math.max(0,h.len*h.len-d.y*d.y))):h.len;
  if(e?.light)d.y=0;
  const distanza=d.length();
  if(distanza<.001)return;
  d.multiplyScalar(1/distanza);
  const extra=distanza-limite;
  if(e?.light){
    if(extra>0){
      const v=Math.min(48,extra/dt);
      e.vel.x=d.x*v;
      e.vel.z=d.z*v;
      e.stagger(.12);
      if(e.fly)e.vel.y=Math.min(e.vel.y,-6);
    }else if(h.len<=h.min+.1 || distanza<h.min){
      const v=Math.min(14,(h.min-distanza)/dt);
      e.vel.x=v*d.x;
      e.vel.z=v*d.z;
    }
    return;
  }
  if(extra<=0)return;
  const radiale=p.vel.dot(d);
  if(radiale>0)p.vel.addScaledVector(d,-radiale);
  // Correzione con collisioni, senza teletrasportarsi attraverso una parete.
  const prova={pos:p.pos.clone(),hw:p.hw,h:p.h,ground:p.ground,
    vel:d.clone().multiplyScalar(-Math.min(extra/dt,38))};
  World.move(prova,dt);
  p.pos.copy(prova.pos);
  if(p.sovraccarico && !p.ground)p.face=Math.atan2(p.vel.x,p.vel.z);
}

// Misura una volta i due punti di contatto sulla faccia inferiore del masso.
// I punti sono locali al masso, quindi non scivolano quando Reg si gira.
function massoReg(p,parts,scale){
  const h=p.held,m=h.mesh, root=p.rig.root;
  if(!h.appoggi){
    const g=m.geometry;
    if(!g.boundingBox)g.computeBoundingBox();
    const box=g.boundingBox, c=box.getCenter(V());
    const larghezza=Math.min(.31,(box.max.x-box.min.x)*m.scale.x*.24);
    const fondo=box.min.y*m.scale.y;
    m.position.set(0,0,0);
    m.quaternion.identity();
    m.updateMatrixWorld(true);
    h.appoggi={fondo};
    for(const s of ['L','R']){
      const da=V(c.x*m.scale.x+(s==='L'?1:-1)*larghezza,fondo-1,c.z*m.scale.z);
      const hit=new THREE.Raycaster(da,UP).intersectObject(m,false)[0];
      h.appoggi[s]=hit?hit.point.clone():da.setY(fondo);
    }
  }
  m.quaternion.copy(root.quaternion);
  // Limite comune ai due polsi, tenendo conto dell'asimmetria della pietra.
  let quota=Infinity;
  for(const {s,upper,f,hand,home} of parts){
    f.position.copy(home);
    const spalla=root.worldToLocal(upper.getWorldPosition(V()));
    const gomito=root.worldToLocal(f.getWorldPosition(V()));
    const polso=root.worldToLocal(hand.getWorldPosition(V()));
    const lunghezza=(spalla.distanceTo(gomito)+gomito.distanceTo(polso))*.987;
    const punto=h.appoggi[s];
    const dx=punto.x-spalla.x,dz=punto.z+.12-.0705*scale-spalla.z;
    const verticale=Math.sqrt(Math.max(0,lunghezza**2-dx**2-dz**2));
    quota=Math.min(quota,spalla.y+verticale+.028*scale-punto.y);
  }
  m.position.copy(V(0,quota,.12).applyMatrix4(root.matrixWorld));
  m.updateMatrixWorld(true);
  return h.appoggi;
}

function sorreggiReg(p,parte,cavo,appoggi,scale){
  const {s,f,home,axis,hand,socket,upper}=parte;
  const root=p.rig.root, q=root.quaternion, segno=s==='L'?1:-1;
  const up=UP.clone().applyQuaternion(q);
  const fuori=V(segno,0,0).applyQuaternion(q);
  const avanti=V(0,0,1).applyQuaternion(q);
  const contatto=appoggi[s].clone().applyQuaternion(q).add(p.held.mesh.position);
  f.position.copy(home);
  socket.visible=false;
  cavo.hide();
  const polso=contatto.addScaledVector(up,-.028*scale).addScaledVector(avanti,-.0705*scale);
  IK.arto(upper,f,hand.position,polso,fuori.addScaledVector(avanti,.35));
  // Palmi rivolti in alto, dita in avanti.
  const x=up.clone().multiplyScalar(segno);
  const palm=new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(x,avanti,V().crossVectors(x,avanti)));
  hand.quaternion.copy(f.getWorldQuaternion(new THREE.Quaternion()).invert()).multiply(palm);
  f.updateMatrixWorld(true);
}

function pugnoInGroppa(p){
  const e=p.rideE;
  if(!e || e.dead)return;
  function colpo(forte){
    const impatto=forte?.22:.13;
    p.attack('pugnoSella',forte?.56:.35,[[impatto,()=>{
      if(p.mode!=='ride' || p.rideE!==e || e.dead)return;
      const at=e.near(p.center());
      p.deal(e,forte?32:14,{at,heavy:forte,knock:0});
      Snd.play(forte?'heavy':'hit');
      G.shake(forte?.38:.13);
    }]],{impatto,forte});
  }
  p.chainCombo([()=>colpo(false),()=>colpo(false),()=>colpo(true)]);
}

function posaInGroppa(p){
  const j=p.rig.j;
  j.hips.rotation.set(0,0,0);
  const a=p.atk?.name==='pugnoSella'?p.atk:null;
  const u=a?a.t/a.impatto:0;
  const carica=a?smooth(0,.42,u)*(1-smooth(.42,.82,u)):0;
  const colpo=a?smooth(.42,1,u)*(1-smooth(1,1.92,u)):0;
  const vincolato=p.legaturaSella?.braccio || p.tiro;
  const latoLibero=vincolato==='L'?-1:1;
  j.torso.rotation.set(.36-.23*carica+colpo*(a?.forte?.9:.73),latoLibero*(.36*carica-.29*colpo),0);
  j.head.rotation.set(-.27,0,0);
  for(const s of ['L','R']){
    const lato=s==='L'?1:-1;
    const presa=vincolato===s;
    j['a'+s].rotation.set(presa?-.48:-.15+.62*carica-.84*colpo,0,lato*(presa?.16:.32+.42*carica-.28*colpo));
    j['e'+s].rotation.set(presa?-.24:-.93-1.18*carica+.88*colpo,0,0);
    j['l'+s].rotation.set(-.64,0,lato*.34);
    j['k'+s].rotation.set(1.13,0,0);
  }
  p.rig.root.updateMatrixWorld(true);
}

// Mantieni separati i due corpi anche quando il bersaglio si muove
// dopo Reg. Se è contro un muro, arretra Reg della distanza residua.
function separaPresa(p,e,dt){
  if(e.pos.y>=p.pos.y+p.h || p.pos.y>=e.pos.y+e.h || dt<=0)return;
  const d=e.pos.clone().sub(p.pos).setY(0);
  const distanza=d.length(), min=p.hook.min;
  if(distanza>=min)return;
  if(distanza<.001)d.copy(p.fwd());
  else d.multiplyScalar(1/distanza);
  function sposta(corpo,metri){
    const prova={pos:corpo.pos.clone(),hw:corpo.hw,h:corpo.h,fly:true,vel:d.clone().multiplyScalar(metri/dt)};
    World.move(prova,dt);
    const delta=prova.pos.sub(corpo.pos);
    corpo.pos.add(delta);
    corpo.rig.root.position.add(delta);
    if(corpo===p)p.vp?.add(delta);
    return delta.dot(d);
  }
  const manca=min-distanza;
  if(!e.light){
    sposta(p,-manca);
    return;
  }
  const residuo=manca-sposta(e,manca);
  if(residuo>.001)sposta(p,-residuo);
  const verso=e.vel.dot(d);
  if(verso<0)e.vel.addScaledVector(d,-verso);
}

function sospendiReg(p,e,dt){
  if(dt<=0)return;
  const h=p.hook, d=e.center().sub(p.center()), distanza=d.length();
  if(distanza<.001)d.set(0,-1,0);
  else d.multiplyScalar(1/distanza);
  const errore=clamp(distanza,h.min,h.len)-distanza;
  if(errore!==0){
    // Usa le collisioni del mondo anche durante il richiamo rapido con Q.
    const prova={pos:e.pos.clone(),hw:e.hw,h:e.h,fly:true,
      vel:d.clone().multiplyScalar(clamp(errore/dt,-48,48))};
    World.move(prova,dt);
    e.rig.root.position.add(prova.pos.clone().sub(e.pos));
    e.pos.copy(prova.pos);
    if(prova.vel.y>0)e.ground=false;
  }
  const v=e.vel.dot(d);
  if((distanza>=h.len && v>0) || (distanza<=h.min && v<0))e.vel.addScaledVector(d,-v);
}

function installaContattoReg(pp){
  // Il motore chiama release subito dopo aver accettato la schivata.
  const ready=pp.ready, release=pp.release;
  pp.ready=function(k,...args){
    const ok=ready.call(this,k,...args);
    if(k==='dash')this.dashLegato=ok && this.id==='brina' && this.hook?.legato && this.hook.st==='stuck';
    return ok;
  };
  pp.release=function(){
    if(this.dashLegato){this.dashLegato=false;return;}
    return release.call(this);
  };
  const aim=pp.aim;
  pp.aim=function(...args){
    if(!this.lanciando)return aim.apply(this,args);
    // throwHeld libera la presa prima di mirare: escludi il proiettile stesso.
    const prima=this.held;
    this.held={e:this.lanciando};
    try{return aim.apply(this,args);}
    finally{this.held=prima;}
  };
  const update=Enemy.prototype.update;
  Enemy.prototype.update=function(dt){
    update.call(this,dt);
    const p=G.player,h=p?.hook;
    if(this.dead || !h?.legato || h.st!=='stuck' || h.e!==this)return;
    if(p.mode==='hang' && this.light)sospendiReg(p,this,dt);
    else separaPresa(p,this,dt);
    h.pos.copy(this.center());
    p.rig.lancio?.(p);
  };
}
