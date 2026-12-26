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
  if(i.pJump && p.sovraccarico && p.balzoReg){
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
