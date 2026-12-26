// Cannone in sovraccarico: la superficie avanza dal palmo in ogni direzione.
const RAGGIO_SFERA=31.92;

function faseSfera(t){
  const blu=smooth(.38,1.92,t);
  const bianco=smooth(2.36,2.78,t);
  const collasso=smooth(2.77,3.32,t);
  const r=(.18+(RAGGIO_SFERA-.18)*smooth(0,2.14,t))*(1-collasso);
  return {r,blu,bianco,collasso};
}

function guscioSfera(){
  const m=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,
    uniforms:{tempo:{value:0},blu:{value:0},bianco:{value:0}},
    vertexShader:`
      varying vec3 p;
      varying vec3 vista;
      varying vec3 n;
      void main(){
        p=position;
        n=normalMatrix*normal;
        vec4 v=modelViewMatrix*vec4(position,1.);
        vista=-v.xyz;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:NOISE+`
      uniform float tempo,blu,bianco;
      varying vec3 p;
      varying vec3 vista;
      varying vec3 n;
      void main(){
        vec3 q=normalize(p);
        float bordo=1.-abs(dot(normalize(n),normalize(vista)));
        float onda=fbm(q.xy*3.8+q.z*1.7+vec2(.31,-.68)*tempo);
        float nube=fbm(q.zy*7.+onda*2.7+q.x*2.+vec2(-.49,.22)*tempo);
        float vapore=smoothstep(.35,.76,nube+.18*onda);
        float corona=smoothstep(.46,.97,bordo+.15*(nube-.5));
        float vena=pow(1.-abs(sin(q.y*13.+onda*6.-tempo*3.)),6.);
        vec3 oro=mix(vec3(1.,.32,.006),vec3(1.,1.,.24),.32+.68*vapore);
        vec3 gelo=mix(vec3(.012,.14,.82),vec3(.39,.92,1.),vapore);
        vec3 c=mix(oro,gelo,blu);
        c+=vec3(.58,.8,1.)*(vena*.28+pow(vapore,4.)*.52)*blu;
        c=mix(c,mix(vec3(1.,.45,.04),vec3(.7,1.,1.),blu*blu),corona);
        c=mix(c,vec3(1.),bianco);
        float a=mix(.96,.14+.32*vapore+.45*corona,blu);
        a=mix(a,1.,bianco);
        gl_FragColor=vec4(c,gl_FrontFacing?a:a*.38);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const shell=new THREE.Mesh(new THREE.SphereGeometry(1,64,40),m);
  shell.renderOrder=3;
  const luce=new THREE.PointLight(0xffc329,1,1,1.5);
  shell.add(luce);
  return {shell,luce,aura:auraDorata(shell,true)};
}

// Ordina una sola volta le celle raggiungibili, anche nelle mappe Esplora.
function blocchiSfera(o){
  const lista=[], max=RAGGIO_SFERA+.95;
  if(!World.aperto){
    World.blocks.forEach((b,i)=>{
      if(b.on && b.p.distanceTo(o)<=max)lista.push([b.p.distanceTo(o),i]);
    });
  }else{
    const E=Esplora,H=E.NX/2;
    for(let y=Math.max(2,Math.floor((o.y-max)/2));y<=(o.y+max)/2;y++)
      for(let z=Math.floor((o.z-max)/2);z<=(o.z+max)/2;z++)
        for(let x=Math.floor((o.x-max)/2);x<=(o.x+max)/2;x++){
          const i=E.id(x+H,y,z+H);
          if(i<0 || !E.T[i])continue;
          const d=Math.hypot(x*2+1-o.x,y*2+1-o.y,z*2+1-o.z);
          if(d<=max)lista.push([d,i]);
        }
  }
  return lista.sort((a,b)=>a[0]-b[0]);
}

function avviaSfera(p,F){
  const o=F.o.clone();
  const s=F.sfera={...guscioSfera(),o,pos:p.pos.clone(),ground:p.ground,sal:p.sal||0,tempo:0,eta:0,fx:0,
    blocchi:blocchiSfera(o),indice:0,tieni:p.tieniFascio};
  s.shell.position.copy(o);
  s.shell.scale.setScalar(.18);
  G.scene.add(s.shell);
  p.beamA.visible=p.beamB.visible=false;
  p.vel.set(0,0,0);
  p.balzoReg=null;
  p.dashT=0;
  p.mode='norm';
  Snd.play('faroFire');
  FX.sprite(o,4,0xffde41,.28,'glow');
  G.shake(.42);
}

function eliminaGuscio(s){
  s.shell.removeFromParent();
  s.shell.geometry.dispose();
  s.shell.material.dispose();
  s.aura.dispose();
  s.luce.dispose();
}

function investitiSfera(s,r,cenere){
  const {o,blocchi}=s;
  let fumi=0;
  while(s.indice<blocchi.length && blocchi[s.indice][0]<=r+.95){
    const b=World.remove(blocchi[s.indice++][1],false);
    if(b?.p && fumi<4){cenere(b.p);fumi++;}
  }
  for(const e of [...G.enemies]){
    if(e.dead)continue;
    const c=e.center();
    if(c.distanceTo(o)>r+e.radius)continue;
    cenere(c);
    // Le boe normalmente si curano a zero HP. In allenamento vengono ricreate.
    if(e instanceof BoaAllenamento)e.remove();
    else {e.hp=0;e.die();}
  }
  for(let i=G.shots.length-1;i>=0;i--){
    const shot=G.shots[i];
    if(shot.pos.distanceTo(o)>r+(shot.r||0))continue;
    shot.mesh.removeFromParent();
    G.shots.splice(i,1);
  }
  for(let i=G.rings.length-1;i>=0;i--){
    const onda=G.rings[i];
    const dr=Math.hypot(onda.p.x-o.x,onda.p.z-o.z)-onda.r;
    if(Math.hypot(dr,onda.p.y-o.y)>r)continue;
    onda.m.removeFromParent();
    G.rings.splice(i,1);
  }
}

function effettiSfera(s,r,blu,collasso){
  const o=s.o;
  for(let i=0;i<5;i++){
    const a=randDir(), b=V().crossVectors(a,Math.abs(a.y)>.9?V(1,0,0):UP).normalize();
    const punto=t=>o.clone().addScaledVector(a,r*Math.cos(t)).addScaledVector(b,r*Math.sin(t));
    const da=punto(0), a1=punto(.29), fine=punto(.58);
    const w=.018+.003*r;
    FX.bolt(da,a1,0x3c88ff,w,.14);
    FX.bolt(a1,fine,0xc0eeff,w*.72,.11);
    if(i%2===0)FX.bolt(a1,punto(.44).addScaledVector(a,r*.13),0x6daaff,w*.55,.1);
    const verso=collasso>0?-1:1;
    FX.glow.emit(da,a.clone().multiplyScalar(verso*rand(5,16)),.36,.18+r*.015,blu>.7?0x9afaff:0xffda45);
    if(collasso===0 && r>2){
      const v=b.clone().multiplyScalar(rand(5,10)).addScaledVector(a,7);
      for(let j=0;j<4;j++)FX.dust.emit(punto(-j*.012),v,.39,rand(.3,1.1)+r*.032,0x443c48,{grow:.65,a:.72});
    }
  }
}

function aggiornaSfera(p,F,dt,cenere){
  const s=F.sfera;
  s.eta+=dt;
  s.tieni=s.tieni && p.tieniFascio;
  s.tempo=Math.min(s.tempo+dt,s.tieni?2.25:3.32);
  const {r,blu,bianco,collasso}=faseSfera(s.tempo);
  p.pos.copy(s.pos);
  // Distruggendo il pavimento, Esplora tenta di scendere un gradino
  // e compensa alzando il modello. Conserva anche l'appoggio di partenza.
  p.sal=s.sal;
  p.ground=s.ground;
  p.vel.set(0,0,0);
  p.inv=Math.max(p.inv,.08);
  if(s.tempo>=3.32){
    eliminaGuscio(s);
    FX.sprite(s.o,3.8,0xffffff,.24);
    FX.sprite(s.o,8,0x81dfff,.44,'glow');
    FX.burst(s.o,36,0xbafaff,11,{life:.5,size:.16});
    G.shake(.44);
    p.faro=null;
    return;
  }
  s.shell.scale.setScalar(r);
  const u=s.shell.material.uniforms;
  u.tempo.value=s.eta;u.blu.value=blu;u.bianco.value=bianco;
  s.luce.color.setRGB(1-blu*.85+bianco*.85,.65+blu*.15+bianco*.2,.04+.96*blu);
  s.luce.intensity=8+Math.pow(r,1.5)*2;
  s.luce.distance=r*1.8+4;
  G.dark=.18+.24*blu;
  if(collasso===0)investitiSfera(s,r,cenere);
  s.fx-=dt;
  if(s.fx<=0 && r>.55){
    s.fx=.065;
    effettiSfera(s,r,blu,collasso);
  }
  if(bianco>0 && !s.lampo){
    s.lampo=true;
    FX.sprite(s.o,2*RAGGIO_SFERA,0x91edff,.47,'glow');
    Snd.play('heavy');
  }
}
