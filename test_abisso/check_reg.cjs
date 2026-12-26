const fs=require('fs'), assert=require('node:assert/strict');
const src=fs.readFileSync('test_abisso/cast.js','utf8');
class Vec {
 constructor(x=0,y=0,z=0){this.set(x,y,z)}
 set(x,y,z){Object.assign(this,{x,y,z});return this}
 negate(){return this.multiplyScalar(-1)} multiplyScalar(s){return this.set(this.x*s,this.y*s,this.z*s)} clone(){return V().copy(this)}
 copy(a){return this.set(a.x,a.y,a.z)}
 addScaledVector(a,t){return this.set(this.x+t*a.x,this.y+t*a.y,this.z+t*a.z)}
 add(a){return this.addScaledVector(a,1)} sub(a){return this.addScaledVector(a,-1)}
 subVectors(a,b){return this.copy(a).sub(b)}
 length(){return Math.hypot(this.x,this.y,this.z)}
 lengthSq(){return this.length()**2}
 normalize(){return this.addScaledVector(this,1/this.length()-1)}
 crossVectors(a,b){return this.set(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x)}
 lerpVectors(a,b,u){return this.subVectors(b,a).addScaledVector(this,u-1).addScaledVector(a,1)}
}
const V=(...a)=>new Vec(...a),AZIONI=[],UI={},Game={},World={},Input={prev:{},read(){},premi(){},azione:()=> 'orbita',nome:()=> 'T',dispositivo(){}};
const Cam={yaw:0,pitch:0,dir:V(0,0,1),turn(x,y){this.yaw+=x;this.pitch+=y},update(){G.camera.position.set(this.yaw,this.pitch,7)}};
const G={player:{face:0},state:'play',camera:{position:V(),getWorldDirection:()=>V(1,0,0)}};
class Player{center(){return V(0,1,0)}aim(){return G.camera.position.clone()}}
const document={createElement:()=>({style:{}})},$=()=>({append(){},style:{}});
eval(src.slice(src.indexOf('function configuraOrbita'),src.indexOf('async function avviaAbisso'))+';configuraOrbita()');
Input.premi('KeyT'); Cam.turn(1.5,.4); Cam.update();
assert.deepEqual(Cam.dir,V(0,0,1));assert.deepEqual(new Player().aim(),V(0,1,0));
assert.deepEqual(G.camera.position,V(1.5,.4,7)); Input.premi('KeyT');assert.equal(Cam.yaw,1.5);
const cable=eval('('+src.slice(src.indexOf('class CavoReg'),src.indexOf('// L\'asse della canna')).trim()+')').prototype;
const points=[],normal=[],attr=a=>({setXYZ(i,...p){a[i]=V(...p)}});
for(const dest of [V(1,2,-3),V(0,15,0),V(0,-4,0),V(.002,0,0)]){
 const c={geo:{attributes:{position:attr(points),normal:attr(normal)}},m:{},tex:{repeat:{}},sag:.9,n:48,sides:16};
 cable.draw.call(c,V(),dest,.024);
 for(const i of [0,48]){
  let center=V();
  for(let j=0;j<16;j++)center.addScaledVector(points[i*17+j],1/16);
  assert(center.sub(i?dest:V()).length()<1e-8);
 }
 assert(normal.every(v=>Math.abs(v.length()-1)<1e-8));
}
console.log('OK: orbita, mira, riaggancio, 4 traiettorie del cavo');

// Verifica il punto di emissione per la carica e per due posizioni di rinculo.
const THREE={Quaternion:class{clone(){return this}invert(){return this}multiply(){return this}setFromRotationMatrix(){return this}},
 Matrix4:class{makeBasis(){return this}},Mesh:class{position=V();scale={setScalar(){}}},SphereGeometry:class{},MeshBasicMaterial:class{}};
const UP=V(0,1,0), IK={ruota(){},arto(){}}, smooth=()=>1,clamp=x=>Math.min(1,Math.max(0,x));
const handOffset=V(.25,1.3,1), bones=new Map();
for(const name of ['upper_arm.R','forearm.R','hand.R','forearm.L','hand.L','upper_arm.L']){
 bones.set(name,{quaternion:{clone(){return this},copy(){},slerp(){}},parent:{getWorldQuaternion:q=>q},
 getWorldPosition:()=>V(),localToWorld:v=>v.addScaledVector(handOffset,1),add(){},updateWorldMatrix(){}});
}
Vec.prototype.lerp=function(v,t){return this.lerpVectors(this.clone(),v,t)};
const pose=eval('('+src.slice(src.indexOf('function cannoneReg(')).trim()+')')(bones);
const beam=()=>({position:V(),material:{uniforms:{r0:{}}}});
const FX={glow:{emit(){}},sprite(){}},randDir=()=>V(1,0,0),rand=()=>1;
const p={faro:{d:V(0,0,1),target:V(0,1,20),t:.61},beamA:beam(),beamB:beam(),faroVia(o){this.origin=o}};
pose(p,.01);assert(p.faro.fired);
for(const dz of [-.3,-1.7]){
 handOffset.z+=dz;pose(p,.01);
 for(const b of [p.beamA,p.beamB])assert(Math.abs(b.position.z-handOffset.z-.002)<1e-8);
}
console.log('OK: origine del fascio e rinculo con giunti simulati');


{
  const smooth=(a,b,x)=>clamp((x-a)/(b-a)),rand=(a,b)=>(a+b)/2;
  const Snd={play(){}};
  let arcs=0,smoke=0;
  Object.assign(FX,{burst(){},bolt(){arcs++},puff(){smoke++}});
  Object.assign(G,{shake(){},stop(){},slow(){},enemies:[]});
  Vec.prototype.dot=function(v){return this.x*v.x+this.y*v.y+this.z*v.z};
  World.blocks=[{on:true,p:V(0,0,6)}];
  World.remove=i=>{const b=World.blocks[i];assert(b.on);b.on=false;return b};
  eval(fs.readFileSync('test_abisso/inceneritore.js','utf8')+'\ninstallaInceneritore()');
  const reg=Object.assign(new Player(),{vel:V(),inv:0,scorch(){},m:{beam:1},deal(e){e.hits++}});
  THREE.ShaderMaterial=class{constructor(options){Object.assign(this,options)}};
  THREE.Mesh=class{constructor(geometry,material){this.material=material}};
  for(const key of ['beamA','beamB']){
    const b=reg[key]=beam();
    b.renderOrder=0;
    b.add=child=>{assert(!b.alone);b.alone=child};
    b.quaternion={setFromUnitVectors(){}};
    Object.assign(b.material,{userData:{},fragmentShader:'vec3(1.,.85,.75) (.66+.34*k)'});
    Object.assign(b.material.uniforms,{len:{},kl:{},r1:{},c:{value:{setHex(){}}}});
  }
  const radius=t=>1.25+.085*t;
  function launch(held){
    reg.tieniFascio=held;
    reg.faro={t:0,len:420,front:0,vel:1400,i:0,o:V(),d:V(0,0,1),hit:new Set()};
    reg.faroVia(reg.faro.o,reg.faro.d,1.25,.085,1e9,radius);
  }
  function frames(n){
    for(let i=0;i<n && reg.faro;i++){
      reg.faro.t+=1/60;
      reg.faroFascio(1/60,reg.faro,1.25,.085,1e9,420,.95,radius);
    }
  }
  let dust=0;
  THREE.Quaternion.prototype.setFromUnitVectors=function(){return this};
  FX.arc=()=>{};
  FX.dust={emit(p,v,life,size){assert(v.z>0 && size>0 && Number.isFinite(p.x));dust++}};
  launch(true);frames(180);
  assert.equal(reg.beamA.alone.material.uniforms,reg.beamA.material.uniforms);
  assert(!reg.beamB.alone);
  assert(dust>0);
  dust=0;frames(180);
  assert(dust>0 && reg.faro.nuvole.length<24);
  assert(Math.abs(reg.beamB.material.uniforms.r1.value/reg.beamA.material.uniforms.r1.value-.32)<1e-6);
  assert(arcs>0 && smoke>0 && reg.beamA.visible);
  G.enemies.push({center:()=>V(0,0,8),radius:.5,hits:0});
  frames(120);assert.equal(G.enemies[0].hits,1);
  reg.tieniFascio=false;frames(12);assert(!reg.faro && !reg.beamB.visible);
  launch(false);frames(30);assert(reg.beamA.visible && reg.vel.z<0);
  frames(30);assert(!reg.faro && !reg.beamA.visible);
  console.log('OK: fascio continuo, cenere, archi, bersaglio tardivo, rilascio e colpo normale');
}
{
  const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
  const smooth=(a,b,x)=>clamp((x-a)/(b-a)), Snd={play(){}};
  UI.toast=()=>{};
  Cam.yaw=0;Cam.dir.set(0,0,1);
  Vec.prototype.applyMatrix4=function(){return this};
  const damp=(a,b,k,dt)=>b+(a-b)*Math.exp(-k*dt);
  const {comandiReg,spiraleReg,aggiornaScarica}=eval('"use strict";\n'+fs.readFileSync('test_abisso/sovraccarico.js','utf8')+
    '\n;({comandiReg,spiraleReg,aggiornaScarica})');
  const reg={hp:1,release(){},hookM:{},cordaM:{},mode:'norm',pos:V(),vel:V(),ground:true,
    def:{speed:11},m:{spd:1},rig:{root:{}},center:()=>V(0,1,0),tiene:()=>true,
    appendi(n){this.wn=n;this.mode='hang'},area(){},arcoReg:1};
  const cmd=keys=>comandiReg(reg,{mx:0,my:0,...keys},1/60);
  assert(!cmd({pR:true,r:true}).r && reg.sovraccarico);
  cmd({my:1,r:true});assert(reg.vel.y>0 && reg.vel.z>0 && reg.sovraccarico);
  reg.arcoReg=reg.impulsoReg=2;
  reg.ground=false;
  let estensione=0;
  for(let f=0;f<60 && !reg.ground;f++){
    const i=cmd({});
    reg.vel.y-=(i.jump?26:38)/60;
    reg.pos.addScaledVector(reg.vel,1/60);
    reg.ground=reg.pos.y<=0;
    aggiornaScarica(reg,1/60);
    estensione=Math.max(estensione,reg.disteso);
  }
  assert(reg.ground && reg.pos.z>17 && reg.pos.z<19);
  assert.equal(estensione,1);assert.equal(reg.disteso,0);
  assert.equal(reg.vel.z,0);
  console.log('Balzo a 60 Hz:',reg.pos.z.toFixed(2));
  World.ray=()=>({normal:V(0,0,-1),dist:12});
  assert(!cmd({pJump:true}).pJump && reg.balzoReg.aggancio);
  reg.hitN=V(0,0,-1);reg.arcoReg=1;
  aggiornaScarica(reg,1/60);assert.equal(reg.mode,'hang');
  reg.orbitaReg=2;reg.inclinazioneReg=0;
  assert(spiraleReg(reg,'L',V(),96).at(-1).length()<2);
  for(let n=0;n<30;n++)cmd({light:true});
  const mosse=cmd({light:true,pE:true,pC:true,pQ:true});
  assert(mosse.pE && mosse.pC && mosse.pQ);
  for(const s of ['L','R']){
    const path=spiraleReg(reg,s,V(0,1,0),96);
    assert(path.every(v=>Number.isFinite(v.length()) && v.y>0));
    assert(path.at(-1).length()>4);
  }
  World.ray=()=>null;
  reg.hitN=null;
  const punch=cmd({pJump:true,pHeavy:true,heavy:true});
  assert(punch.pHeavy && punch.heavy && !punch.pJump);
  assert(reg.mode==='norm' && reg.vel.z< -34 && reg.vel.y>17);
  for(let n=0;n<20;n++){cmd({});aggiornaScarica(reg,1/60);}
  const giro=spiraleReg(reg,'L',V(),96);
  assert(reg.disteso===1 && giro.some(v=>v.y<0) && giro.some(v=>v.y>1.5));
  assert(giro.every(v=>v.length()<2.6));
  reg.ground=true;
  cmd({pJump:true});
  assert(reg.vel.z>34 && reg.vel.y>17);
  cmd({pR:true});assert(!reg.sovraccarico);
  console.log('OK: R, balzo, slancio, aggancio, due spirali e disattivazione');
}
{
  const Snd={play(){}},clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
  Input.k={};Input.tasti={estendi:'KeyX',ritrai:'KeyZ'};
  const Enemy=class{},smooth=(a,b,t)=>t;
  const {installaLegatura,avvolgiReg,presaReg,inputCavo,tensioneReg}=eval('"use strict";'+fs.readFileSync('test_abisso/cavo.js','utf8')+fs.readFileSync('test_abisso/allenamento.js','utf8')+'\n;({installaLegatura,avvolgiReg,presaReg,inputCavo,tensioneReg})');
  const pp={land(h){this.attivazioni++;if(h.kind==='pull'){this.held={e:h.e};h.st='back'}},drawHook(){},arrive(){this.mode='ride'}};
  installaLegatura(pp);
  for(const type of ['ground','block','none']){
    const reg=Object.assign(Object.create(pp),{tiro:'R',attivazioni:0,center:()=>V(0,1,0),
      hookPoint:h=>h.point,release(){this.hook.st='back'}});
    const h=reg.hook={kind:'attach',type,point:V(0,0,6)};
    reg.land(h);
    if(type==='none'){assert(!h.legato);continue;}
    assert(h.legato && h.st==='stuck' && h.len>6);
    inputCavo(reg,{pE:true},1/60);
    assert.equal(h.st,'back');
  }
  console.log('OK: E su terreno e blocchi, sgancio e tiro nel vuoto');
  for(const kind of ['pull','zip','attach']){
    const reg=Object.assign(Object.create(pp),{tiro:'R',attivazioni:0,hw:.55,ground:true,mode:'norm',deal(){},center:()=>V(0,1,0),hookPoint:h=>h.e.center()});
    const c=V(0,1,6), h=reg.hook={kind,e:{center:()=>c.clone(),radius:.9,light:true,vel:V(),stagger(){}}};
    reg.land(h);
    for(let i=0;i<15;i++)reg.drawHook(1/60);
    assert.equal(reg.attivazioni,0);
    for(let i=0;i<15;i++)reg.drawHook(1/60);
    if(kind==='zip'){assert.equal(reg.attivazioni,1);reg.arrive(h);reg.hook=null;}
    else{
      assert.equal(h.len,kind==='pull'?h.min:6);
      assert(!inputCavo(reg,{pQ:true},.016).pQ);
      assert.equal(h.len,h.min);
      tensioneReg(reg,.016);
      assert(h.e.vel.z<0 && !h.e.held);
      Input.k.KeyX=true;inputCavo(reg,{},.1);assert(h.len>h.min);
      Input.k.KeyX=false;Input.k.KeyZ=true;inputCavo(reg,{},.2);assert.equal(h.len,h.min);
      Input.k.KeyZ=false;
      assert(inputCavo(reg,{pJump:true},.016).pJump && h.legato);
      assert(!inputCavo(reg,{pC:true},.016).pC && reg.mode==='zip' && reg.hook===h);
    }
    assert.equal(presaReg(reg,'R'),h);
    assert(!presaReg(reg,'L'));
    for(const z of [6,12,20]){
      c.z=z;
      const dir=V(),path=avvolgiReg(h,V(),.62,96,dir);
      assert(path[96].clone().addScaledVector(dir,.62).sub(path[32]).length()<1e-6);
    }
  }
  World.move=(b,dt)=>b.pos.addScaledVector(b.vel,dt);
  for(const light of [true,false]){
    const e={light,vel:V(),stagger(){}};
    const reg={ground:false,mode:'norm',lunge:1,sovraccarico:true,balzoReg:{aggancio:true,tempo:0},
      pos:V(0,4,0),vel:V(0,12,35),center(){return this.pos.clone().add(UP)},
      hookPoint:()=>V(0,1,9),hook:{e,st:'stuck',legato:true,len:4,min:2}};
    inputCavo(reg,{mx:0,my:0},1/60);
    assert.equal(Math.abs(reg.vel.x),light?0:35);
    tensioneReg(reg,1/60);
    assert.equal(e.vel.z<0,light);
    assert.equal(reg.pos.z>0,!light);
    assert.equal(e.vel.y,0);
    reg.ground=true;
    reg.pos.set(0,0,0);e.vel.set(0,0,0);
    tensioneReg(reg,1/60);
    assert.equal(e.vel.z<0,light);
    assert.equal(reg.pos.z>0,!light);
  }
  console.log('OK: trazione leggeri e ancoraggio pesanti a terra e in volo');
  const anchor=V(0,1,7);
  const p={pos:V(),vel:V(0,17,35),mode:'norm',lunge:1,sovraccarico:true,
    balzoReg:{aggancio:true,tempo:0},center(){return this.pos.clone().add(UP)},
    hookPoint:()=>anchor.clone(),hook:{st:'stuck',legato:true,len:7,min:1}};
  inputCavo(p,{mx:0,my:0},1/60);
  assert(Math.abs(p.vel.x)>34 && Math.abs(p.vel.z)<.001);
  for(let n=0;n<20;n++){
    p.vel.y-=38/60;
    p.pos.addScaledVector(p.vel,1/60);
    tensioneReg(p,1/60);
    assert(p.center().sub(anchor).length()<7.001 && p.hook.legato);
  }
  assert(p.pos.z>5);
  console.log('OK: presa E/Q/C, trascinamento, Z/X, salto, orbita, riuso aggancio e chiusura');
}
{
  const Enemy=class{},Snd={play(){}},clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
  const {inputCavo,separaPresa,installaContattoReg}=eval('"use strict";'+fs.readFileSync('test_abisso/cavo.js','utf8')+'\n;({inputCavo,separaPresa,installaContattoReg})');
  Vec.prototype.setY=function(y){this.y=y;return this};
  const corpo=z=>({h:2,hw:.6,pos:V(0,0,z),vel:V(),rig:{root:{position:V(0,0,z)}},center(){return this.pos.clone().add(UP)}});
  const p=Object.assign(corpo(0),{id:'brina',ground:true,ready:()=>true,release(){this.hook.st='back'},throwHeld(){this.lanciato=this.held.e;this.held=null},fwd:()=>V(0,0,1)});
  installaContattoReg(p);
  assert(inputCavo(p,{pV:true},.016).lancioAuto);
  const e=corpo(9);
  e.light=true;
  p.hook={legato:true,e,st:'stuck',min:1.8,len:9};
  p.ready('dash');p.release();assert.equal(p.hook.st,'stuck');
  const i=inputCavo(p,{pV:true},.016);
  assert(!i.pV && p.hook.lancioAuto && p.hook.len===1.8 && !p.lanciato);
  e.pos.z=0;
  separaPresa(p,e,.016);
  assert.equal(e.pos.z,1.8);
  const move=World.move;
  World.move=(b,dt)=>{if(b.vel.z<0)move(b,dt)};
  e.pos.z=.4;
  separaPresa(p,e,.016);
  World.move=move;
  assert(Math.abs(e.pos.z-p.pos.z-1.8)<1e-6);
  inputCavo(p,{},.016);
  assert(p.lanciato===e && p.hook.st==='back');
  console.log('OK: Shift, V libero e con presa distante, separazione anche contro un muro');
}
{
  const smooth=(a,b,t)=>clamp((t-a)/(b-a)), Snd={play(){}};
  const {pugnoInGroppa,posaInGroppa,massoReg}=eval('"use strict";'+fs.readFileSync('test_abisso/cavo.js','utf8')+'\n;({pugnoInGroppa,posaInGroppa,massoReg})');
  for(const lato of ['L','R']){
    const libero=lato==='L'?'R':'L';
    const j={};
    for(const n of 'hips head torso aL aR eL eR lL lR kL kR'.split(' '))j[n]={rotation:V()};
    let hits=0;
    const reg={rig:{j,root:{updateMatrixWorld(){}}},mode:'ride',legaturaSella:{braccio:lato},rideE:{near:()=>V()},
      center:()=>V(),deal(){hits++},chainCombo(steps){steps[0]()},
      attack(name,dur,events,args){this.atk={name,dur,events,...args}}};
    pugnoInGroppa(reg);
    reg.atk.t=.42*reg.atk.impatto;posaInGroppa(reg);
    const prima=j['e'+libero].rotation.x,fermo=j['e'+lato].rotation.x;
    reg.atk.t=reg.atk.impatto;posaInGroppa(reg);
    assert(j['e'+libero].rotation.x-prima>1.8);
    assert.equal(j['e'+lato].rotation.x,fermo);
    reg.atk.events[0][1]();assert.equal(hits,1);
    reg.mode='norm';reg.atk.events[0][1]();assert.equal(hits,1);
  }
  Vec.prototype.distanceTo=function(v){return this.clone().sub(v).length()};
  const mesh={position:V(),quaternion:{copy(){}},updateMatrixWorld(){}};
  const reg={held:{mesh,appoggi:{L:V(.3,-.74,0),R:V(-.3,-.8,0)}},rig:{root:{worldToLocal:v=>v}}};
  const parts=['L','R'].map((s,i)=>{
    const x=i?-.3:.3;
    const bone=y=>({getWorldPosition:()=>V(x,y,.05)});
    return {s,upper:bone(1.3),f:{...bone(1),position:V()},hand:bone(.6),home:V()};
  });
  const appoggi=massoReg(reg,parts,1);
  for(const s of ['L','R'])assert(mesh.position.y+appoggi[s].y-.028-1.3<=.7);
  console.log('OK: pugni L/R, interruzione e portata con masso asimmetrico');
}
{
  const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
  const sospendi=eval('"use strict";'+fs.readFileSync('test_abisso/cavo.js','utf8')+'\n;sospendiReg');
  for(const dt of [1/30,1/60,1/120]){
    const p={center:()=>V(0,15,0),hook:{min:1.8,len:14}};
    const e={pos:V(),vel:V(),center(){return this.pos.clone().add(UP)},rig:{root:{position:V()}}};
    function sim(seconds){
      for(let t=0;t<seconds;t+=dt){
        e.vel.y-=30*dt;e.pos.addScaledVector(e.vel,dt);
        sospendi(p,e,dt);
      }
    }
    p.hook.len=7;sim(1);assert(Math.abs(e.pos.y-7)<.001);
    p.hook.len=1.8;sim(2);assert(Math.abs(e.pos.y-12.2)<.001);
    p.hook.len=10;sim(1);assert(Math.abs(e.pos.y-4)<.001);
  }
  console.log('OK: sollevamento verticale, sospensione e discesa a 30/60/120 Hz');
}
