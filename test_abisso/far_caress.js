const aperturaFarCaress=1.5;
function comandoFarCaress(p,i){
  if(!i.pE || p.hp<=0)return;
  if(p.rete){p.rete.chiudi=true;return;}
  if(p.cd.e>0)return;
  const a=p.aim(45,.08);
  p.rete={fase:'ugello',t:0,punto:a.point.clone(),bersaglio:a.e,superficie:a.normal,chiudi:false};
  p.turn(a.point.clone().sub(p.center()));
  Snd.play('clank');
}

// La presa è un vincolo fisico indipendente dalla mano e dalla vecchia rete gialla.
function installaVincoloCaress(){
  const update=Enemy.prototype.update;
  Enemy.prototype.update=function(dt){
    const r=this.vincoloCaress;
    if(r){
      this.vel.set(0,0,0);
      this.collaT=Math.max(this.collaT||0,dt+.001);
    }
    update.call(this,dt);
    if(!r || this.dead)return;
    this.pos.copy(r.piede);
    this.vel.set(0,0,0);
    this.rig.root.position.copy(this.pos);
    if(r.fase==='stretta' || r.fase==='staccata'){
      const k=r.fase==='staccata'?1:smooth(0,.27,r.t);
      // Comprimi lungo la normale al piano, senza spostare la base dei piedi.
      const n=r.normale;
      if(n.y>.5)this.rig.root.scale.y*=1-.36*k;
      else{
        const locale=n.clone().applyQuaternion(this.rig.root.quaternion.clone().invert());
        this.rig.root.scale.x*=1-.28*k*locale.x**2;
        this.rig.root.scale.z*=1-.28*k*locale.z**2;
        this.rig.root.position.addScaledVector(n,-.24*this.hw*k);
      }
    }
  };
}

function liberaCaress(r){
  if(r.bersaglio?.vincoloCaress===r)delete r.bersaglio.vincoloCaress;
}

function ancoraCaress(r,e){
  const c=e.center(), giu=V(0,-1,0);
  const fronte=r.dir.clone().setY(0);
  const muro=fronte.lengthSq()>.01 && r.dir.y>-.45 && World.ray(c,fronte.normalize(),12);
  const colpo=muro && Math.abs(muro.normal.y)<.5?muro:World.ray(c,giu,55);
  if(!colpo)return false;
  r.bersaglio=e;
  r.normale=colpo.normal.clone();
  r.piede=e.pos.clone();
  r.dest=colpo.point.clone().addScaledVector(UP,-e.hc);
  if(r.normale.y>.5)r.dest.y=colpo.point.y+.025;
  else r.dest.addScaledVector(r.normale,e.hw+.025);
  r.raggio=Math.max(.65,e.radius,e.hw);
  r.altezza=r.normale.y>.5?e.h:e.hw*2;
  r.fase='spinta';r.t=0;
  e.vincoloCaress=r;
  return true;
}

function passoFarCaress(p,dt,mano){
  const r=p.rete;
  if(!r)return;
  const termina=()=>{
    if(r.fase!=='staccata')liberaCaress(r);
    p.rete=null;
    p.cd.e=5*p.m.cd;
  };
  r.t+=dt;
  if(p.hp<=0 || r.bersaglio?.dead){termina();return;}
  if(r.fase==='ugello'){
    if(r.t<.18)return;
    r.pos=mano.clone();
    r.dir=r.punto.clone().sub(mano).normalize();
    r.normale=r.dir.clone().negate();
    r.raggio=1;r.altezza=.15;r.fase='volo';r.t=0;
    Snd.play('net');
  }
  if(r.fase==='volo'){
    const fine=r.bersaglio?r.bersaglio.center():r.punto;
    const d=fine.clone().sub(r.pos), dist=d.length(), passo=Math.min(dist,46*dt);
    if(dist>.001)d.normalize();
    const muro=dist>.001 && World.ray(r.pos,d,passo);
    const prima=r.pos.clone();
    r.pos.addScaledVector(d,muro?muro.dist:passo);
    let preso=null, vicino=Infinity;
    for(const e of G.enemies){
      if(e.dead || e.vincoloCaress)continue;
      const v=e.center().sub(prima), lungo=v.dot(d);
      if(lungo<-.1 || lungo>vicino || (muro && lungo>muro.dist))continue;
      v.addScaledVector(d,-clamp(lungo,0,passo));
      if(v.length()<=e.radius+.85*aperturaFarCaress*smooth(0,.16,r.t)){preso=e;vicino=lungo;}
    }
    if(preso && ancoraCaress(r,preso))return;
    if(muro || dist<=passo || r.t>1.3){
      const n=muro?.normal || r.superficie;
      if(!n){termina();return;}
      r.bersaglio=null;
      r.normale=n.clone();
      r.pos.copy(muro?muro.point:r.punto);
      r.fase='aperta';r.t=0;
    }
  }else if(r.fase==='spinta'){
    const e=r.bersaglio, v=r.dest.clone().sub(r.piede);
    const prova={pos:r.piede.clone(),hw:e.hw,h:e.h,fly:true,vel:v.clone().normalize().multiplyScalar(Math.min(34,v.length()/Math.max(dt,.001)))};
    World.move(prova,dt);
    const stop=prova.pos.distanceTo(r.piede)<.001 && dt>0;
    r.piede.copy(prova.pos);
    r.pos.copy(r.piede).addScaledVector(UP,e.hc);
    if(r.piede.distanceTo(r.dest)<.04 || stop || r.t>1.8){
      if(r.normale.y>.5)r.pos.copy(r.piede);
      else r.pos.addScaledVector(r.normale,-e.hw);
      r.fase='aperta';r.t=0;
      FX.puff(r.pos,6,0x64596a,3,.35);
      Snd.play('net');
    }
  }else if(r.fase==='aperta'){
    if((r.chiudi || r.pos.distanceTo(mano)>55) && r.t>=.1){r.fase='stretta';r.t=0;Snd.play('reel');}

  }else if(r.fase==='stretta' && r.t>=.27){
    r.fase='staccata';
    r.durata=r.bersaglio?.boss?1.5:4.5;
    p.rig.farCaress.stacca(r);
    Snd.play('clank');
    termina();
  }
}

// Un'unica superficie elastica aperta sul fondo. Le coordinate della trama
// restano solidali con la membrana mentre questa si allarga e si appiattisce.
function membranaCaress(){
  const T=THREE,N=36,M=64;
  const g=new T.PlaneGeometry(1,1,M,N);
  const a=g.attributes.position;
  a.setUsage(T.DynamicDrawUsage);
  const mat=new T.ShaderMaterial({
    // Le pieghe vicine occultano quelle posteriori. I fori vengono scartati nello shader.
    side:T.DoubleSide,transparent:true,depthTest:true,depthWrite:true,
    uniforms:{opacita:{value:1}},
    vertexShader:`
      varying vec2 st;
      varying vec3 v;
      void main(){
        st=vec2(uv.x,1.-uv.y);
        vec4 mv=modelViewMatrix*vec4(position,1.);
        v=mv.xyz;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform float opacita;
      varying vec2 st;
      varying vec3 v;
      float hash(vec2 p){return fract(sin(dot(p,vec2(41.71,73.43)))*17361.24);}
      void main(){
        float a=st.x*6.2831853;
        float t=st.y;
        vec2 uv=vec2(st.x*11.+.37*sin(11.*t+2.*a),t*5.+.29*sin(4.*a+5.*t)+.19*cos(7.*a));
        vec2 id=floor(uv);
        float d=9.;
        for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
          vec2 off=vec2(float(i),float(j)),cell=id+off;
          cell.x=mod(cell.x,11.);
          vec2 q=fract(uv)-off-.5;
          q+=.29*(vec2(hash(cell),hash(cell+7.))-.5);
          q.x+=q.y*(hash(cell+4.)-.5)*.8;
          float taille=.23+.22*hash(cell+3.);
          d=min(d,length(q*vec2(1.,.86))-taille);
        }
        d=max(d,max(.22-t,t-.97)*4.);
        float aa=max(.008,fwidth(d));
        float masque=smoothstep(-aa,aa,d);
        vec3 n=normalize(cross(dFdx(v),dFdy(v)));
        float eclat=pow(abs(dot(n,normalize(vec3(.4,.8,.25)))),6.);
        vec3 c=vec3(.034,.024,.044)+vec3(.062,.047,.081)*eclat;
        c+=vec3(.105,.078,.108)*exp(-abs(d-.045)*19.);
        if(masque<.03)discard;
        gl_FragColor=vec4(c,masque*opacita);
      }`
  });
  const mesh=new T.Mesh(g,mat);
  mesh.frustumCulled=false;
  mesh.stendi=(r,mano,k)=>{
    const n=r.normale, x=V().crossVectors(Math.abs(n.y)>.96?V(0,0,1):UP,n).normalize();
    const y=V().crossVectors(n,x),v=V();
    const volo=r.fase==='volo',inizio=volo?.12+.88*smooth(0,.16,r.t):1;
    const largo=r.raggio*(2.12*aperturaFarCaress*(1-k)+1.39*k)*inizio;
    const h=r.altezza*(1.17-.43*k)+.1;
    const apice=r.pos.clone().addScaledVector(n,h);
    const bordo=r.pos.clone().addScaledVector(n,.035),cupola=V();
    for(let i=0;i<=N;i++){
      const u=i/N;
      const curva=Math.sin(u*Math.PI*.5);
      const quota=h*(Math.sqrt(1-curva**4)-1)+.035;
      const raggio=largo*curva;
      for(let j=0;j<=M;j++){
        const ang=j/M*Math.PI*2;
        const irregolare=1+.088*Math.sin(5*ang+u*3)+.066*Math.cos(9*ang-u*4)+.04*Math.sin(15*ang);
        const dx=Math.cos(ang)*irregolare,dy=Math.sin(ang)*irregolare;
        const raggiunto=.011+(largo-.011)*u**2.3;

        v.lerpVectors(mano,bordo,u).addScaledVector(x,dx*raggiunto).addScaledVector(y,dy*raggiunto);
        if(!volo){
          cupola.copy(apice).addScaledVector(n,quota)
            .addScaledVector(x,dx*raggio).addScaledVector(y,dy*raggio);
          // La bocca resta contro la superficie anche con un tiro radente.
          const peso=k+(1-k)*smooth(.32,.93,u);
          v.lerp(cupola,peso);
        }
        a.setXYZ(i*(M+1)+j,v.x,v.y,v.z);
      }
    }
    a.needsUpdate=true;
    return apice;
  };
  return mesh;
}
function preparaFarCaress(bones){
  const T=THREE;
  const spalla=bones.get('arm right shoulder 2'),gomito=bones.get('arm right elbow');
  const polso=bones.get('arm right wrist');
  const ugello=new T.Group(), punta=new T.Group();
  const acciaio=new T.MeshStandardMaterial({color:0x544958,metalness:.74,roughness:.36});
  const nero=new T.MeshStandardMaterial({color:0x17121c,roughness:.64});
  const bordo=new T.MeshStandardMaterial({color:0xb19778,metalness:.65,roughness:.31});
  const base=new T.Group(),testa=new T.Group();
  ugello.add(base,testa);
  // Sezione comune a lamelle e testa, mantenendo la lunghezza originale.
  base.scale.set(.05/.041,.0195/.016,1);
  testa.scale.set(.05/.059,.0195/.023,1);
  // Sezione esagonale schiacciata, con feritoia incassata nella bocca.
  function sezione(w,h,z,l,mat,foro=false){
    const sagoma=new T.Shape();
    sagoma.moveTo(-w,0);
    for(const [x,y] of [[-.55,-1],[.55,-1],[1,0],[.55,1],[-.55,1]])sagoma.lineTo(w*x,h*y);
    sagoma.closePath();
    if(foro){
      const taglio=new T.Path();
      if(foro==='incavo'){
        taglio.moveTo(-.05,0);
        for(const [x,y] of [[-.028,.017],[.028,.017],[.05,0],[.028,-.017],[-.028,-.017]])taglio.lineTo(x,y);
      }else{
        taglio.moveTo(-.024,-.007);
        taglio.lineTo(.024,-.007);
        taglio.absarc(.024,0,.007,-Math.PI/2,Math.PI/2,false);
        taglio.lineTo(-.024,.007);
        taglio.absarc(-.024,0,.007,Math.PI/2,Math.PI*1.5,false);
      }
      taglio.closePath();
      sagoma.holes.push(taglio);
    }
    const geo=new T.ExtrudeGeometry(sagoma,{depth:l,bevelSegments:1,bevelSize:.001,bevelThickness:.001});
    const m=new T.Mesh(geo,mat);
    m.position.z=z;
    (z<.121?base:testa).add(m);
  }
  // Ogni lamella attraversa tutto lo spessore del tratto mobile.
  function dettaglio(x,y,z,w,h,l,mat,angolo=0){
    const pezzo=new T.Mesh(new T.BoxGeometry(w,h,l),mat);
    pezzo.position.set(x,y,z);
    pezzo.rotation.y=angolo;
    (z<.121?base:testa).add(pezzo);
  }
  for(let i=0;i<6;i++){
    const z=-.043+i*.025;
    const profilo=new T.Shape();
    profilo.moveTo(-.07,0);
    for(const [x,y] of [[-.038,-.035],[0,-.037],[.038,-.035],[.07,0],[.038,.035],[0,.037],[-.038,.035]])profilo.lineTo(x,y);
    profilo.closePath();
    const geo=new T.ExtrudeGeometry(profilo,{depth:.017,bevelSegments:1,bevelSize:.0015,bevelThickness:.0015});
    const p=geo.attributes.position;
    for(let j=0;j<p.count;j++)p.setZ(j,p.getZ(j)+.018*(1-Math.abs(p.getX(j))/.07));
    geo.computeVertexNormals();
    const lamella=new T.Mesh(geo,[acciaio,nero]);
    lamella.scale.set(.041/.07,.016/.037,1);
    lamella.position.z=z;
    base.add(lamella);
    for(const lato of [-1,1]){
      dettaglio(lato*.011,.016,z+.012,.024,.002,.003,bordo,lato*.41);
    }
    sezione(.035,.012,z+.019,.012,nero);
  }
  for(const lato of [-1,1]){
    dettaglio(lato*.031,.023,.167,.004,.003,.085,bordo);
    // Sperone sfaccettato sullo spigolo tra le lamelle e la bocca.
    const sperone=new T.Mesh(new T.OctahedronGeometry(1),bordo);
    sperone.scale.set(.009,.009,.023);
    sperone.position.set(lato*.059,0,.135);
    sperone.rotation.y=-lato*.16;
    testa.add(sperone);
  }
  sezione(.041,.016,-.049,.008,bordo);
  sezione(.041,.016,.106,.011,acciaio);
  sezione(.041,.016,.117,.004,bordo);
  sezione(.059,.023,.121,.078,acciaio);
  sezione(.059,.023,.201,.003,nero);
  sezione(.059,.023,.206,.009,acciaio,true);
  sezione(.059,.023,.217,.007,nero,'incavo');
  sezione(.061,.026,.226,.005,bordo,'incavo');
  punta.position.z=.215;
  ugello.add(punta);

  const gruppo=new T.Group(),staccate=[];
  let rete=membranaCaress(),attiva;
  const filo=new T.Mesh(new T.CylinderGeometry(.018,.011,1,12),rete.material);
  // Campiona la zona continua della rete vicino alla bocca, senza fori.
  const uvFilo=filo.geometry.attributes.uv;
  for(let i=0;i<uvFilo.count;i++)uvFilo.setY(i,1);
  gruppo.add(filo,rete);
  // La manica segue l'avambraccio. Il polso rimane libero di piegarsi.
  gomito.add(ugello);
  ugello.rotation.x=-Math.PI/2;
  ugello.scale.setScalar(1.65);
  ugello.visible=false;
  const riposo=polso.quaternion.clone();
  const dita=[.38,.29,.085,-.12,-.36].map((angolo,i)=>{
    const osso=bones.get('arm right finger '+(i+1)+'a');
    return {osso,angolo,base:osso.quaternion.clone()};
  });
  function posaMano(k){
    polso.quaternion.copy(riposo);
    polso.rotateX(1.24*k);
    for(const {osso,angolo,base} of dita){
      osso.quaternion.copy(base);
      osso.rotateZ(angolo*k);
    }
  }
  function stacca(r){
    rete.stendi(r,r.pos,1);
    rete.visible=true;
    staccate.push({mesh:rete,r});
    rete=membranaCaress();
    filo.material=rete.material;
    rete.visible=false;
    gruppo.add(rete);
  }
  function aggiorna(p,dt){
    if(ugello.visible)posaMano(0);
    ugello.visible=false;
    aggiornaStaccate(staccate,dt);
    gruppo.visible=!!p.rete || staccate.length>0;
    if(!gruppo.visible)return;
    if(!gruppo.parent)G.scene.add(gruppo);
    ugello.visible=filo.visible=rete.visible=false;
    const r=attiva=p.rete;
    if(!r)return;
    const target=r.bersaglio?r.bersaglio.center():r.punto;
    const wp=b=>b.getWorldPosition(V());
    const direzione=target.clone().sub(wp(spalla)).normalize();
    const k=r.fase==='ugello'?smooth(0,.17,r.t+dt):1;
    IK.ruota(spalla,wp(gomito).sub(wp(spalla)).normalize(),
      direzione.clone().addScaledVector(UP,-.29).normalize(),k);
    IK.ruota(gomito,wp(polso).sub(wp(gomito)).normalize(),
      target.clone().sub(wp(gomito)).normalize(),k);
    posaMano(k);
    ugello.position.set(0,polso.position.y-.12-.31*(1-k),-.105);
    ugello.visible=true;
    const origine=wp(punta);
    passoFarCaress(p,dt,origine);
    if(!p.rete){ugello.visible=false;posaMano(0);return;}
    if(!r.pos)return;

    rete.visible=true;
    const chiusura=r.fase==='stretta'?smooth(0,.25,r.t):0;
    const apice=rete.stendi(r,origine,chiusura);
    if(chiusura>0){
      const delta=apice.sub(origine).multiplyScalar(chiusura);
      filo.visible=true;
      filo.position.copy(origine).addScaledVector(delta,.5);
      filo.scale.y=delta.length();
      filo.quaternion.setFromUnitVectors(UP,delta.normalize());
    }
  }
  function dispose(){
    if(attiva)liberaCaress(attiva);
    for(const s of staccate)liberaCaress(s.r);
    ugello.removeFromParent();
    ugello.traverse(m=>{if(m.isMesh)m.geometry.dispose()});
    gruppo.removeFromParent();
    gruppo.traverse(m=>{if(m.isMesh)m.geometry.dispose()});
    for(const m of [acciaio,nero,bordo,rete.material,...staccate.map(s=>s.mesh.material)])m.dispose();
  }
  return {aggiorna,stacca,dispose};
}

function aggiornaStaccate(staccate,dt){
  for(let i=staccate.length-1;i>=0;i--){
    const {mesh,r}=staccate[i];
    r.durata-=dt;
    if(r.bersaglio?.dead || r.durata<=0){
      liberaCaress(r);
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
      staccate.splice(i,1);
    }else mesh.material.uniforms.opacita.value=smooth(0,.3,r.durata);
  }
}
