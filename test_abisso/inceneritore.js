// Il guscio esterno usa la stessa geometria e gli stessi parametri dell'attacco.
// La distanza dal profilo è misurata perpendicolarmente al raggio visivo.
function auraDorata(mesh,sfera){
  const m=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    uniforms:mesh.material.uniforms,
    defines:sfera?{SFERA:1}:{},
    vertexShader:`
      varying vec3 vista,origine,asse;
      uniform float r0,r1,len,kl;
      void main(){
        origine=modelViewMatrix[3].xyz;
        asse=modelViewMatrix[1].xyz;
        #ifdef SFERA
          vec3 p=position*1.105;
        #else
          float y=(position.y+.5)*len;
          float r=mix(r0,r1,min(1.,y/max(.001,min(len,kl))));
          vec3 p=vec3(position.x*r*1.18,y,position.z*r*1.18);
        #endif
        vista=(modelViewMatrix*vec4(p,1.)).xyz;
        gl_Position=projectionMatrix*vec4(vista,1.);
      }`,
    fragmentShader:`
      varying vec3 vista,origine,asse;
      uniform float r0,r1,len,kl,t,tempo,bianco;
      void main(){
        vec3 ray=normalize(vista);
        vec3 a=cross(ray,origine);
        #ifdef SFERA
          float d=length(a)/max(.001,length(asse))-1.;
          float orologio=tempo;
          float forza=1.-.84*bianco;
        #else
          vec3 b=cross(ray,asse);
          float L=max(.001,min(len,kl));
          // Interpola fra i due raggi normalizzati per la larghezza del cono.
          vec3 inizio=a/max(.001,r0);
          vec3 fine=(a+b*L)/max(.001,r1);
          vec3 delta=fine-inizio;
          float k=clamp(-dot(inizio,delta)/max(.000001,dot(delta,delta)),0.,1.);
          float dist=length(inizio+k*delta);
          if(len>L){
            float y=clamp(-dot(a,b)/max(.000001,dot(b,b)),L,len);
            dist=min(dist,length(a+b*y)/max(.001,r1));
          }
          float d=(dist-1.)*.56;
          float orologio=t;
          float forza=smoothstep(.01,.22,r1);
        #endif
        float fascia=1.-smoothstep(.004,.028,abs(d));
        float bagliore=1.-smoothstep(.0,.10,abs(d));
        float guizzo=.93+.07*sin(orologio*8.+ray.y*35.+ray.x*19.);
        vec3 oro=mix(vec3(1.,.43,.045),vec3(1.,.95,.36),fascia);
        float alfa=(.62*fascia+.43*bagliore*bagliore)*forza*guizzo;
        gl_FragColor=vec4(oro,min(alfa,.97));
      }`
  });
  const alone=new THREE.Mesh(mesh.geometry,m);
  alone.frustumCulled=false;
  alone.renderOrder=mesh.renderOrder+1;
  mesh.add(alone);
  return m;
}

function installaInceneritore() {
  function rivesti(mesh,nucleo){
    const m=mesh.material;
    if(m.userData.colorato)return;
    // Mantieni geometria, rumore e scorrimento del fascio originale.
    m.uniforms.t=World.t;
    m.uniforms.c.value.setHex(nucleo?0xffba24:0x419eff);
    m.fragmentShader=m.fragmentShader.replace('vec3(1.,.85,.75)',
      nucleo?'vec3(1.,.94,.53)':'vec3(.62,.91,1.)');
    if(!nucleo){
      m.fragmentShader=m.fragmentShader.replace('(.66+.34*k)','(.39+.33*k)');
      mesh.auraReg=auraDorata(mesh,false);
    }
    m.userData.colorato=true;
    m.needsUpdate=true;
  }

  // Ogni banco disegna una breve scia di sbuffi lungo un'elica.
  function polvere(F,dt,raggio){
    const {o,d}=F;
    const x=V().crossVectors(d,Math.abs(d.y)>.95?V(1,0,0):UP).normalize();
    const y=V().crossVectors(d,x);
    F.attesa-=dt;
    if(F.attesa<=0){
      F.attesa+=rand(.045,.085);
      const vicino=F.indice++%3!==2;
      F.nuvole.push({eta:0,vita:rand(.46,.93),ang:rand(0,Math.PI*2),
        inizio:vicino?rand(1.7,6):rand(9,32),corsa:rand(7,19),
        giro:rand(2.6,5.5),scala:rand(.48,1.55),passo:0});
    }
    for(const n of F.nuvole){
      n.eta+=dt;
      n.passo-=dt;
      const u=n.eta/n.vita;
      if(u>=1 || n.passo>0)continue;
      n.passo+=1/35;
      const t=n.inizio+u*n.corsa;
      if(t>F.front)continue;
      const a=n.ang+u*n.giro, r=raggio(t)+.18+u*.44;
      const size=n.scala*(.6+.16*r)*Math.sqrt(Math.sin(Math.PI*u));
      const v=d.clone().multiplyScalar(n.corsa/n.vita);
      for(let j=0;j<4;j++){
        const b=a-j*.115;
        const p=o.clone().addScaledVector(d,t-j*.065)
          .addScaledVector(x,Math.cos(b)*r).addScaledVector(y,Math.sin(b)*r);
        FX.dust.emit(p,v,.115,size*(1-j*.15),j===0?0x514b50:0x292731,{a:.78,grow:.12});
      }
    }
    F.nuvole=F.nuvole.filter(n=>n.eta<n.vita);
  }

  function scariche(F,raggio,k) {
    const {o,d,front}=F;
    const x=V().crossVectors(d,Math.abs(d.y)>.95?V(1,0,0):UP).normalize();
    const y=V().crossVectors(d,x);
    for(let i=0;i<3;i++){
      const t=rand(1,Math.min(front-1,[8,26,85][i])), ang=rand(0,Math.PI*2);
      const punto=(s,a)=>o.clone().addScaledVector(d,s)
        .addScaledVector(x,Math.cos(a)*raggio(s)*k)
        .addScaledVector(y,Math.sin(a)*raggio(s)*k);
      const a=punto(t,ang), b=punto(Math.min(front,t+rand(2,7)),ang+rand(-.8,.8));
      FX.bolt(a,b,0x378aff,.023+i*.009,.115);
      if(i===1)FX.bolt(b,punto(t+1,ang+1),0x92eaff,.014,.08);
      FX.glow.emit(a,d.clone().multiplyScalar(23),.24,.19,0xffdb60);
    }
  }

  function cenere(p){
    FX.puff(p,5,0x302d38,4,1.15);
    FX.puff(p,3,0x786960,6,.68);
    FX.burst(p,5,0xffba39,6,{size:.13,life:.45,grav:5});
  }

  const pp=Player.prototype;
  pp.faroVia=function(o,d,r,w,limit,raggio){
    const F=this.faro;
    if(F.sovraccarico)return avviaSfera(this,F);
    F.hold=this.tieniFascio;
    F.nextArc=0;
    F.scintille=0;
    F.anello=0;
    F.nuvole=[]; F.attesa=0; F.indice=0;
    F.blocks=World.aperto?Esplora.cono(o,d,raggio,F.len):[];
    if(!World.aperto)World.blocks.forEach((b,i)=>{
      if(!b.on)return;
      const v=b.p.clone().sub(o),t=v.dot(d);
      if(t>0 && v.addScaledVector(d,-t).length()<raggio(t)+.9)F.blocks.push([t,i]);
    });
    F.blocks.sort((a,b)=>a[0]-b[0]);
    F.fx=Math.min(1,80/Math.max(1,F.blocks.length));
    rivesti(this.beamA,false);
    rivesti(this.beamB,true);
    if(['wall','hang','ride'].includes(this.mode))this.mode='norm';
    if(!F.hold){
      this.vel.copy(d).multiplyScalar(-21);
      this.vel.y=Math.max(5,this.vel.y*.5);
      this.lunge=.26;
      G.stop(.1);
      G.slow(.4,.4);
    }
    this.inv=Math.max(this.inv,.5);
    Snd.play('faroFire');
    G.shake(F.hold?.15:.85);
    Cam.kick=F.hold?0:.65;
    FX.sprite(o,4,0xffdc67,.21);
    FX.sprite(o,7,0x76ceff,.28,'glow');
    FX.burst(o,36,0x93eaff,22,{size:.19,life:.5,dir:d,grav:6});
    if(!World.aperto)this.scorch(o,d,r,w,F.len);
  };

  pp.faroFascio=function(dt,F,r,w,limit,len,dur,raggio){
    if(F.sfera)return aggiornaSfera(this,F,dt,cenere);
    if(F.hold && !this.tieniFascio && F.release==null)F.release=F.t;
    const fine=F.hold?(F.release==null?Infinity:F.release+.15):dur;
    if(F.t>=fine){
      this.faro=null;
      this.beamA.visible=this.beamB.visible=false;
      return;
    }
    const {o,d}=F;
    const impulso=F.t<.05?F.t/.05*1.35:1+.35*(1-clamp((F.t-.05)/.1));
    const k=impulso*(fine===Infinity?1:1-smooth(F.release??.55,fine,F.t));
    F.front=Math.min(len,F.front+F.vel*dt);
    for(const mesh of [this.beamA,this.beamB]){
      mesh.visible=true;
      mesh.position.copy(o);
      mesh.quaternion.setFromUnitVectors(UP,d);
      const u=mesh.material.uniforms;
      u.len.value=F.front;
      u.kl.value=limit;
      u.r1.value=raggio(F.front)*k*(mesh===this.beamA?1:.32)*(1+.06*Math.sin(F.t*70));
    }
    const bordo=t=>.073+(this.beamA.material.uniforms.r1.value-.073)*Math.min(1,t/Math.min(limit,F.front));
    polvere(F,dt,bordo);
    // Riprendi gli anelli del lampo iniziale e le scintille del vecchio cono.
    while(F.anello<8 && 4+F.anello*F.anello*1.7<F.front){
      const i=F.anello++, t=4+i*i*1.7;
      const q=new THREE.Quaternion().setFromUnitVectors(V(0,0,1),d);
      FX.arc(o.clone().addScaledVector(d,t),q,raggio(t),i%2?0xffde87:0x74cfff,.5,true,3.5+t*.07);
    }
    F.scintille+=dt*480;
    while(F.scintille>=1){
      F.scintille--;
      const t=rand(0,Math.min(70,F.front));
      const p=o.clone().addScaledVector(d,t).add(randDir().multiplyScalar(raggio(t)));
      FX.glow.emit(p,d.clone().multiplyScalar(30).add(randDir().multiplyScalar(5)),
        .6,rand(.15,.45),Math.random()<.35?0xffcd52:0x89deff,{grav:-2});
    }
    let n=0, fumi=0;
    while(F.i<F.blocks.length && F.blocks[F.i][0]<F.front){
      const b=World.remove(F.blocks[F.i++][1],Math.random()<F.fx);
      if(b?.p && fumi<6 && (n===0 || Math.random()<F.fx*.3)){
        cenere(b.p);
        fumi++;
      }
      n++;
    }
    if(n)Snd.play('break');
    if(F.hold)for(const e of F.hit)if(e.dead)F.hit.delete(e);
    if(F.t<=.5 || (F.hold && F.release==null))for(const e of [...G.enemies]){
      if(e.dead || F.hit.has(e))continue;
      const p=e.center(),v=p.clone().sub(o),t=v.dot(d);
      if(t<=-e.radius || t>=F.front+e.radius || v.addScaledVector(d,-t).length()>=raggio(Math.max(0,t))+e.radius)continue;
      F.hit.add(e);
      if(e.held){e.held=false;this.held=null;}
      this.deal(e,150*this.m.beam,{heavy:true,knock:24,up:9,dir:d,pierce:1,burn:3,color:0xffdc66});
      cenere(p);
    }
    if(F.front>3 && k>.45 && F.t>=F.nextArc){
      F.nextArc=F.t+rand(.045,.09);
      scariche(F,bordo,1);
    }
    G.dark=.33*k;
  };
}
