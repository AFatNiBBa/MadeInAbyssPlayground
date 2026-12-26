/* Sovraccarico di Reg. Il tasto R cambia stato solo sul fronte di pressione. */
function comandiReg(p,input,dt){
  const i={...input,r:false};
  if(input.pR && p.hp>0 && G.state==='play'){
    p.sovraccarico=!p.sovraccarico;
    p.inclinazioneReg=0;
    p.aperturaReg=0;
    p.balzoReg=null;
    p.recuperoReg=0;
    p.disteso=0;
    p.lunge=0;
    p.orbitaReg=0;
    p.impulsoReg=p.arcoReg=0;
    if(p.sovraccarico){
      if(p.held)p.posa();
      p.release();
      p.hook=p.corda=p.atk=null;
      p.hookM.visible=p.cordaM.visible=false;
      p.dashT=0;
    }
    Snd.play(p.sovraccarico?'ignite':'reel');
    UI.toast(p.sovraccarico?'Sovraccarico':'Sovraccarico disattivato');
  }
  if(!p.sovraccarico || p.hp<=0)return i;
  if(p.mode==='ride'){p.aperturaReg=0;return i;}
  p.aperturaReg=damp(p.aperturaReg,i.light?1:0,12,dt);
  i.light=i.pDash=false;
  const muro=p.mode==='hang';
  if(!muro && p.mode!=='norm'){
    p.balzoReg=null;
    return i;
  }
  const salto=i.pJump && (muro || p.ground || p.jumps>0);
  i.pJump=i.jump=false;
  p.recuperoReg=Math.max(0,p.recuperoReg-dt);
  if(muro && !salto){
    i.mx=i.my=0;
    return i;
  }
  if(salto || (p.ground && !p.recuperoReg && Math.hypot(i.mx,i.my)>.1)){
    let yaw=Cam.yaw-Math.atan2(i.mx,i.my);
    let speed=p.def.speed*p.m.spd*(i.dash?3.15:2.45)*(p.slowed>0?.45:1);
    let vy=i.dash?14.5:12.8;
    if(salto){
      const d=Cam.dir.clone().normalize();
      // Guardando il muro di partenza, rimbalza verso l'esterno.
      if(muro){
        const dot=d.dot(p.wn);
        if(dot<.24)d.addScaledVector(p.wn,Math.max(.24,-dot)-dot);
        p.mode='norm';
      }
      d.y=clamp(d.y,0,.72);
      d.normalize();
      yaw=Math.atan2(d.x,d.z);
      const h=World.ray(p.center(),d,42);
      if(h && Math.abs(h.normal.y)<.4){
        // Mantieni l'arco di un balzo normale e aggiungi la quota del bersaglio.
        const distanza=h.dist*Math.hypot(d.x,d.z);
        speed=Math.max(speed,distanza/(2*vy/38-.05));
        vy+=speed*d.y/Math.max(.1,Math.hypot(d.x,d.z));
      }else{
        speed*=1.32;
        vy+=5;
      }
      p.jumps=muro || p.ground?1:p.jumps-1;
      p.airT=1;
      Snd.play('jump');
    }
    p.face=yaw;
    p.vel.set(Math.sin(yaw)*speed,vy,Math.cos(yaw)*speed);
    p.balzoReg={tempo:0,durata:2*vy/38,aggancio:salto};
    p.lunge=p.stickT=p.balzoReg.durata+.06;
    p.ground=false;
    FX.puff(p.pos,3,0x867b70,2,.32);
  }
  if(p.balzoReg || p.recuperoReg)i.mx=i.my=0;
  return i;
}

function aggiornaScarica(p,dt){
  const b=p.balzoReg;
  if(b){
    b.tempo+=dt;
    if(b.aggancio && p.hitN && Math.abs(p.hitN.y)<.4 && p.tiene(p.pos,p.hitN)){
      p.appendi(p.hitN);
      p.stickT=0;
    }
    if(p.ground || p.hitN || b.tempo>b.durata+.08){
      p.balzoReg=null;
      p.lunge=0;
      if(p.ground){
        p.vel.x=p.vel.z=0;
        p.recuperoReg=.09;
      }
    }
  }
  const inAria=!p.ground && !['hang','ride'].includes(p.mode);
  p.disteso=inAria?1:0;
  p.inclinazioneReg=clamp((p.inclinazioneReg||0)+(inAria?1:-1)*dt*7);
  p.orbitaReg+=dt;
  if(p.faro || p.hp<=0)return;
  p.impulsoReg-=dt;
  p.arcoReg-=dt;
  const c=p.pos.clone().addScaledVector(UP,.7);
  if(p.mode==='hang')c.copy(p.center()).addScaledVector(p.wn,.3);
  if(p.impulsoReg<=0 && p.aperturaReg>.1 && !p.hook && !p.held && p.mode!=='ride'){
    p.impulsoReg=.16;
    if(p.area(c,raggioReg(p)+.45,11,{knock:6}))Snd.play('hit');
  }
  if(p.arcoReg<=0){
    p.arcoReg=rand(.065,.14);
    const a=randDir(), b=randDir();
    const punta=c.clone().addScaledVector(a,rand(1.05,2.1));
    FX.bolt(c.clone().addScaledVector(b,.46),punta,0xb7eaff,.023,.12);
    FX.bolt(punta,c.clone().addScaledVector(b,1.3),0x726fff,.012,.09);
  }
}

function posaScarica(p){
  const j=p.rig.j;
  if(p.mode==='hang'){
    const n=p.wn, avanti=Math.abs(n.y)>.9?p.fwd():UP;
    const x=V().crossVectors(n,avanti).normalize();
    p.rig.root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,n,V().crossVectors(x,n)));
    p.rig.root.position.copy(p.center()).addScaledVector(n,n.y<-.9?1.15-p.h:-p.hw);
  }
  const k=p.disteso;
  j.hips.rotation.set(0,0,0);
  j.torso.rotation.set(p.faro?.55:1.12+k*(.45-.012*p.vel.y),0,0);
  j.head.rotation.set(p.faro?-.48:-.91-.39*k,0,0);
  for(const s of ['L','R']){
    const lato=s==='L'?1:-1;
    j['l'+s].rotation.set(-1.36+k*(2.68+.13*lato),0,(.61-.49*k)*lato);
    j['k'+s].rotation.set(2.42-k*(2.07+.19*lato),0,0);
    j['a'+s].rotation.set(-.62+.51*k,0,(1.02-.55*k)*lato);
    j['e'+s].rotation.set(-.35,0,0);
  }
  p.rig.root.updateMatrixWorld(true);
}

function aspettoReg(model,bones,base,pivot,rig){
  const materiali=[];
  const piedi=['foot.L','foot.R'].map(name=>{
    const b=bones.get(name);
    return {b,q:b.quaternion.clone(),orientamento:b.getWorldQuaternion(new THREE.Quaternion()),
      altezza:rig.root.worldToLocal(b.getWorldPosition(V())).y};
  });
  rig.liberaOmbra=()=>materiali.forEach(({m})=>m.dispose());
  let attivo=false;
  model.traverse(o=>{
    if(!o.isMesh || !o.material?.color)return;
    const normale=o.material, m=normale.clone();
    m.color.multiplyScalar(.072);
    m.emissive?.multiplyScalar(.08);
    if(['Pupil','WhiteEyes','ColorEyes'].includes(normale.name)){
      m.color.setHex(0x020108);
      m.emissive?.setHex(0);
      m.metalness=0;
      m.roughness=1;
    }
    if(normale.name==='ColorEyes'){
      // Coordinate dell'iride nello spazio di riposo, prima dello skinning.
      const a=o.geometry.attributes.position;
      const boxes=[new THREE.Box3(),new THREE.Box3()];
      const v=V();
      o.geometry.computeBoundingBox();
      const mid=o.geometry.boundingBox.getCenter(V()).x;
      for(let i=0;i<a.count;i++){
        v.fromBufferAttribute(a,i);
        boxes[+(v.x>mid)].expandByPoint(v);
      }
      const uv=new THREE.BufferAttribute(new Float32Array(a.count*2),2);
      for(let i=0;i<a.count;i++){
        v.fromBufferAttribute(a,i);
        const box=boxes[+(v.x>mid)];
        const q=box.getParameter(v,V());
        uv.setXY(i,2*q.x-1,2*q.y-1);
      }
      o.geometry.setAttribute('iride',uv);
      m.onBeforeCompile=shader=>{
        shader.vertexShader='attribute vec2 iride; varying vec2 occhio;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nocchio=iride;');
        shader.fragmentShader='varying vec2 occhio;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
          'float bordo=abs(length(occhio)-.84); outgoingLight=vec3(.001)+vec3(.91,.97,1.)*(3.*exp(-bordo*26.)+.55*exp(-bordo*7.));\n#include <opaque_fragment>');
      };
    }
    materiali.push({o,normale,m});
  });
  return p=>{
    const on=!!p.sovraccarico && p.hp>0;
    const appoggio=on || (p.mode==='ride' && p.hp>0);
    if(on!==attivo){
      for(const {o,normale,m} of materiali)o.material=on?m:normale;
      attivo=on;
    }
    if(!appoggio)for(const {b,q} of piedi)b.quaternion.copy(q);
    if(appoggio){
      pivot.position.y=base.y;
      pivot.quaternion.identity();
      // Appoggio calcolato lungo la verticale locale anche alla parete.
      let quota=Infinity;
      for(const {b,orientamento,altezza} of piedi){
        const inv=b.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
        b.quaternion.copy(inv).multiply(rig.root.quaternion).multiply(orientamento);
        quota=Math.min(quota,rig.root.worldToLocal(b.getWorldPosition(V())).y-altezza);
      }
      pivot.position.y-=quota*(on?p.disteso?0:1:1);
    }
  };
}

function raggioReg(p){return 1.28+3.42*p.aperturaReg}

function spiraleReg(p,s,start,n){
  const root=p.rig.root,t=p.orbitaReg,side=s==='L'?1:-1;
  const path=[start.clone()];
  const r=raggioReg(p), k=p.inclinazioneReg||0;
  // Inclina il piano di rotazione fino a disporlo attorno alla traiettoria.
  const pitch=k*(Math.PI/2-Math.atan2(p.vel.y,Math.max(1,Math.hypot(p.vel.x,p.vel.z))));
  const sin=Math.sin(pitch), cos=Math.cos(pitch);
  for(let i=1;i<=n;i++){
    const u=i/n, a=t*5.7+u*10.4+(side<0?Math.PI:0);
    const rho=(.54+(r-.54)*u)*(1+.055*Math.sin(3*a+t));
    const h=.34+(.52+.3*Math.sin(a*1.6+t+side))*(1-u)+.16*Math.sin(a+t)+.11*side;
    const z=rho*Math.cos(a), asse=(h-.74)*(1-k)+k*(1.9*u-.95);
    const v=V(rho*Math.sin(a),.74+asse*cos-z*sin,asse*sin+z*cos);
    v.applyMatrix4(root.matrixWorld);
    path.push(v.lerp(start,1-smooth(0,.15,u)));
  }
  return path;
}

function aloneReg(cavo,on){
  if(!cavo.alone){
    const mat=new THREE.ShaderMaterial({
      uniforms:{t:World.t},transparent:true,side:THREE.DoubleSide,depthWrite:false,
      vertexShader:`varying vec2 st; uniform float t;
        void main(){
          st=uv;
          float d=.067+.021*sin(uv.y*165.-t*11.)+.012*cos(uv.x*12.566+uv.y*83.+t*9.);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*d,1.);
        }`,
      fragmentShader:`varying vec2 st;uniform float t;
        void main(){
          float f=.5+.5*sin(st.y*122.-t*10.+2.*sin(st.x*6.283+st.y*83.+t*4.));
          gl_FragColor=vec4(.019,.012,.035,(.075+.19*f)*smoothstep(0.,.04,st.y)*(1.-smoothstep(.96,1.,st.y)));
        }`
    });
    cavo.alone=new THREE.Mesh(cavo.geo,mat);
    cavo.alone.frustumCulled=false;
    cavo.m.add(cavo.alone);
  }
  cavo.alone.visible=on;
  cavo.m.material.color.setHex(on?0x211c29:0x909aa4);
}
