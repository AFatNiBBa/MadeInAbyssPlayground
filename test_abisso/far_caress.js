// Far Caress. La rete aperta non blocca il bersaglio: rimane elastica
// e lo segue fino alla seconda pressione, che la stringe e la sgancia.
function comandoFarCaress(p,i){
  if(!i.pE || p.hp<=0)return;
  if(p.rete){
    p.rete.chiudi=true;
    return;
  }
  if(p.cd.e>0)return;
  const a=p.aim(45,.08);
  p.rete={fase:'ugello',t:0,punto:a.point.clone(),bersaglio:a.e,chiudi:false};
  p.turn(a.point.clone().sub(p.center()));
  Snd.play('clank');
}

function passoFarCaress(p,dt,mano){
  const r=p.rete;
  if(!r)return;
  const fase=f=>{r.fase=f;r.t=0};
  const termina=()=>{
    p.rete=null;
    p.cd.e=5*p.m.cd;
  };
  r.t+=dt;
  if(p.hp<=0 || r.bersaglio?.dead){termina();return;}
  if(r.fase==='ugello'){
    if(r.t<.18)return;
    r.pos=mano.clone();
    fase('volo');
    Snd.play('net');
  }
  if(r.fase==='volo'){
    const fine=r.bersaglio?r.bersaglio.center():r.punto;
    const d=fine.clone().sub(r.pos), dist=d.length(), passo=Math.min(dist,46*dt);
    if(dist>.001)d.normalize();
    const muro=dist>.001 && World.ray(r.pos,d,passo);
    if(muro || r.t>1.3){
      FX.puff(muro?muro.point:r.pos,5,0x443746,2,.22);
      termina();return;
    }
    r.pos.addScaledVector(d,passo);
    // Anche un nemico che attraversa il tiro può finire nella rete.
    for(const e of G.enemies){
      if(e.dead || e.center().distanceTo(r.pos)>e.radius+.28)continue;
      r.bersaglio=e;
      r.pos.copy(e.center());
      fase('aperta');
      Snd.play('net');
      return;
    }
    if(dist<=passo){termina();return;}
  }
  if(r.fase==='aperta' || r.fase==='stretta'){
    const e=r.bersaglio;
    r.pos.copy(e.center());
    if(r.fase==='aperta'){
      if(r.chiudi && r.t>=.22){
        fase('stretta');
        Snd.play('reel');
      }else if(r.pos.distanceTo(mano)>55){termina();return;}
    }
    if(r.fase==='stretta'){
      e.collaT=Math.max(e.collaT||0,.15);
      if(r.t>=.24){
        const durata=e.boss?1.5:4.5;
        e.collaT=Math.max(e.collaT,durata);
        p.rig.farCaress.stacca(e,durata);
        Snd.play('clank');
        termina();
      }
    }
  }
}

// Ogni faccia ha un'apertura arrotondata. Il bordo si allarga alle
// giunzioni e si assottiglia a metà strada fra due nodi.
function membranaCaress(){
  const g=new THREE.IcosahedronGeometry(1,1);
  const a=g.attributes.position;
  const celle=new THREE.BufferAttribute(new Float32Array(a.count*4),4);
  const v=V();
  for(let i=0;i<a.count;i++){
    v.fromBufferAttribute(a,i);
    const x=v.x,y=v.y,z=v.z;
    v.add(V(.11*Math.sin(5*y+z),.105*Math.sin(6*z-x),.12*Math.cos(4*x-2*y))).normalize();
    a.setXYZ(i,v.x,v.y,v.z);
    celle.setXYZW(i,+(i%3===0),+(i%3===1),+(i%3===2),.08+.13*(.5+.5*Math.sin(Math.floor(i/3)*17.31)));
  }
  g.setAttribute('cella',celle);
  const mat=new THREE.ShaderMaterial({
    side:THREE.DoubleSide,transparent:true,depthWrite:false,
    uniforms:{opacita:{value:1}},
    vertexShader:`
      attribute vec4 cella;
      varying vec4 c;
      varying vec3 p;
      void main(){
        c=cella;
        p=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float opacita;
      varying vec4 c;
      varying vec3 p;
      void main(){
        float d=27.*c.x*c.y*c.z;
        float bordo=c.w*(1.+.21*sin(p.y*19.+p.z*8.));
        float aa=max(.002,fwidth(d));
        float a=1.-smoothstep(bordo-aa,bordo+aa,d);
        if(a<.03)discard;
        float riflesso=exp(-abs(d/bordo-.63)*7.);
        vec3 col=mix(vec3(.085,.061,.10),vec3(.29,.235,.29),.5+.5*p.y);
        col+=vec3(.26,.24,.30)*riflesso*(.55+.45*sin(13.*p.x+7.*p.z));
        gl_FragColor=vec4(col,a*opacita);
      }`
  });
  const mesh=new THREE.Mesh(g,mat);
  mesh.renderOrder=2;
  return mesh;
}

// Fascio di filamenti rastremati, aggiornati senza ricreare la geometria.
function filiCaress(){
  const N=20,M=7,L=6,g=new THREE.BufferGeometry(),idx=[];
  const pos=new THREE.BufferAttribute(new Float32Array(M*(N+1)*L*3),3).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position',pos);
  for(let k=0;k<M;k++)for(let i=0;i<N;i++)for(let j=0;j<L;j++){
    const a=(k*(N+1)+i)*L,b=a+(j+1)%L;
    idx.push(a+j,b,a+j+L,b,b+L,a+j+L);
  }
  g.setIndex(idx);
  const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0x362b3b,roughness:.29,side:THREE.DoubleSide}));
  m.frustumCulled=false;
  m.stendi=(da,a,raggio,t)=>{
    const d=a.clone().sub(da),len=d.length();
    if(len<.01){m.visible=false;return;}
    d.normalize();
    const x=V().crossVectors(d,Math.abs(d.y)>.95?V(1,0,0):UP).normalize(),y=V().crossVectors(d,x);
    const v=V();
    for(let k=0;k<M;k++){
      const ang=k*2*Math.PI/M;
      const amp=k===0?0:.57+.29*Math.sin(k*7.7);
      const fine=a.clone().addScaledVector(d,-raggio*Math.sqrt(1-amp*amp)*.94)
        .addScaledVector(x,Math.cos(ang)*amp*raggio).addScaledVector(y,Math.sin(ang)*amp*raggio);
      for(let i=0;i<=N;i++){
        const u=i/N,b=ang+.55*Math.sin(u*6+t*3+k);
        const w=.009+.012*(k===0?1:0)+.042*u**7+.011*(1-u)**5;
        const larg=amp*Math.min(1,len*.25)*(.08*Math.sin(u*Math.PI)+.022);
        v.lerpVectors(da,fine,u).addScaledVector(x,larg*Math.cos(b)).addScaledVector(y,larg*Math.sin(b));
        v.y-=Math.min(.5,len*.025)*Math.sin(Math.PI*u);
        for(let j=0;j<L;j++){
          const theta=j*2*Math.PI/L,dx=w*Math.cos(theta),dy=w*Math.sin(theta);
          pos.setXYZ((k*(N+1)+i)*L+j,v.x+x.x*dx+y.x*dy,v.y+x.y*dx+y.y*dy,v.z+x.z*dx+y.z*dy);
        }
      }
    }
    pos.needsUpdate=true;
    g.computeVertexNormals();
  };
  return m;
}

function preparaFarCaress(bones){
  const T=THREE;
  const spalla=bones.get('arm right shoulder 2'),gomito=bones.get('arm right elbow');
  const polso=bones.get('arm right wrist'),medio=bones.get('arm right finger 3a');
  const ugello=new T.Group(), punta=new T.Group();
  const acciaio=new T.MeshStandardMaterial({color:0x544958,metalness:.74,roughness:.36});
  const nero=new T.MeshStandardMaterial({color:0x17121c,roughness:.64});
  const bordo=new T.MeshStandardMaterial({color:0xb19778,metalness:.65,roughness:.31});
  function anello(z,base,fine,h,mat){
    const pezzo=new T.Mesh(new T.CylinderGeometry(fine,base,h,16),mat);
    pezzo.rotation.x=Math.PI/2;
    pezzo.position.z=z;
    ugello.add(pezzo);
  }
  anello(.04,.087,.063,.12,acciaio);
  anello(.15,.06,.045,.14,nero);
  for(let i=0;i<4;i++)anello(.105+i*.028,.064-i*.003,.064-i*.003,.013,acciaio);
  anello(.23,.047,.076,.065,acciaio);
  anello(.265,.077,.074,.018,bordo);
  anello(.275,.059,.059,.006,nero);
  punta.position.z=.28;
  ugello.add(punta);
  const fili=filiCaress(),staccate=[];
  let rete=membranaCaress();
  const gruppo=new T.Group();
  gruppo.add(ugello,fili,rete);
  gruppo.visible=false;
  function stacca(e,durata){
    staccate.push({mesh:rete,e,durata});
    rete=membranaCaress();
    gruppo.add(rete);
  }
  function libera(m){
    m.removeFromParent();
    m.geometry.dispose();
    m.material.dispose();
  }
  function aggiorna(p,dt){
    if(!p.rete && !staccate.length){gruppo.visible=false;return;}
    if(!gruppo.parent)G.scene.add(gruppo);
    gruppo.visible=true;
    for(let i=staccate.length-1;i>=0;i--){
      const s=staccate[i];
      s.durata-=dt;
      if(s.e.dead || s.durata<=0){
        libera(s.mesh);
        staccate.splice(i,1);
      }else{
        s.mesh.position.copy(s.e.center());
        s.mesh.material.uniforms.opacita.value=smooth(0,.35,s.durata);
      }
    }
    ugello.visible=fili.visible=rete.visible=false;
    const r=p.rete;
    if(!r)return;
    const target=r.bersaglio?r.bersaglio.center():r.punto;
    const wp=b=>b.getWorldPosition(V());
    const direzione=target.clone().sub(wp(spalla)).normalize();
    const k=r.fase==='ugello'?smooth(0,.17,r.t+dt):1;
    IK.ruota(spalla,wp(gomito).sub(wp(spalla)).normalize(),
      direzione.clone().addScaledVector(UP,-.29).normalize(),k);
    IK.ruota(gomito,wp(polso).sub(wp(gomito)).normalize(),
      target.clone().sub(wp(gomito)).normalize(),k);
    ugello.position.copy(wp(polso)).lerp(wp(medio),.68);
    ugello.quaternion.setFromUnitVectors(V(0,0,1),target.clone().sub(ugello.position).normalize());
    ugello.scale.setScalar(Math.max(.001,k));
    ugello.visible=true;
    const origine=wp(punta);
    passoFarCaress(p,dt,origine);
    if(!p.rete){ugello.visible=false;return;}
    if(!r.pos)return;
    const e=r.bersaglio, chiusa=r.fase==='stretta';
    const estensione=r.fase==='volo'?.08+.47*smooth(0,.14,r.t):
      (e.radius*(chiusa?1.63-.55*smooth(0,.24,r.t):1.63)+.04);
    const raggio=r.fase==='aperta'?.55+(estensione-.55)*smooth(0,.21,r.t):estensione;
    rete.visible=fili.visible=true;
    rete.position.copy(r.pos);
    rete.scale.set(raggio,raggio*1.04,raggio);
    if(!chiusa)rete.rotation.y+=dt*(r.fase==='volo'?5:.27);
    fili.stendi(origine,r.pos,raggio,G.time);
  }
  function dispose(){
    gruppo.removeFromParent();
    gruppo.traverse(m=>{if(m.isMesh)m.geometry.dispose()});
    for(const m of new Set([acciaio,nero,bordo,fili.material,rete.material,...staccate.map(s=>s.mesh.material)]))m.dispose();
  }
  return {aggiorna,stacca,dispose};
}
