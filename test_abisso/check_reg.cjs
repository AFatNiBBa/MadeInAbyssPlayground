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


