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
  if(p.held?.mesh)return {...input,pHeavy:false,pC:false,pE:false,light:false,pF:false};
  const h=p.hook;
  if(!h || h.st==='back')return input;
  const i={...input};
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
  if(i.pV && h.e && h.len<=h.min+.1){
    i.pV=false;
    p.release();
    p.held={e:h.e};
    p.throwHeld();
    return i;
  }
  if(delta)h.len=clamp(h.len+delta,h.min,46);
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
  if(e && p.ground)d.y=0;
  const distanza=d.length();
  if(distanza<.001)return;
  d.multiplyScalar(1/distanza);
  const extra=distanza-h.len;
  if(e && p.ground){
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
function massoReg(p){
  const h=p.held,m=h.mesh, root=p.rig.root;
  if(!h.appoggi){
    const g=m.geometry;
    if(!g.boundingBox)g.computeBoundingBox();
    const box=g.boundingBox, c=box.getCenter(V());
    const larghezza=Math.min(.39,(box.max.x-box.min.x)*m.scale.x*.24);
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
  m.position.copy(V(0,2.24-h.appoggi.fondo,.12).applyMatrix4(root.matrixWorld));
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
  const gomito=up.clone().addScaledVector(fuori,.8).addScaledVector(avanti,.25).normalize();
  const da=f.parent.localToWorld(home.clone()).sub(upper.getWorldPosition(V())).normalize();
  IK.ruota(upper,da,gomito,1);
  const start=f.parent.localToWorld(home.clone());
  const direzione=up.clone().addScaledVector(fuori,-.21).normalize();
  const rot=f.getWorldQuaternion(new THREE.Quaternion());
  const parent=f.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
  f.quaternion.setFromUnitVectors(axis.clone().applyQuaternion(rot),direzione).multiply(rot).premultiply(parent);
  // Palmi rivolti in alto, dita in avanti.
  const x=up.clone().multiplyScalar(segno);
  const palm=new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(x,avanti,V().crossVectors(x,avanti)));
  hand.quaternion.copy(f.getWorldQuaternion(new THREE.Quaternion()).invert()).multiply(palm);
  const polso=contatto.addScaledVector(up,-.028*scale).addScaledVector(avanti,-.0705*scale);
  const end=polso.addScaledVector(direzione,-hand.position.length()*scale);
  f.parent.worldToLocal(f.position.copy(end));
  socket.visible=true;
  f.updateMatrixWorld(true);
  cavo.set(start,end,.035);
  cavo.draw(start,end,.054*scale,null,!!p.sovraccarico);
}
