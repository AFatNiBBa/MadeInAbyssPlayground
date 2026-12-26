const fs=require('node:fs'),assert=require('node:assert/strict');
const Snd={play(){}},FX={puff(){}},World={},G={};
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
 setY(y){this.y=y;return this}
 dot(b){return this.x*b.x+this.y*b.y+this.z*b.z}
 distanceTo(b){return this.clone().sub(b).length()}
 normalize(){return this.multiplyScalar(1/(this.length()||1))}
}
const V=(...a)=>new Vec(...a),UP=V(0,1,0),clamp=(x,a,b)=>Math.max(a,Math.min(x,b)),smooth=(a,b,x)=>clamp((x-a)/(b-a),0,1);
const {comandoFarCaress,passoFarCaress,aggiornaStaccate}=eval('"use strict";'+fs.readFileSync('test_abisso/far_caress.js','utf8')+'\n;({comandoFarCaress,passoFarCaress,aggiornaStaccate})');
global.window={abisso:{}};
require('./ottone.js');
const b=Buffer.from(window.abisso.ottone[1],'base64');
const glb=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
for(const name of ['shoulder 2','elbow','wrist','finger 3a'])assert(glb.nodes.some(n=>n.name==='arm right '+name));
for(const fps of [30,60,120])for(const boss of [true,false])for(const wall of [true,false]){
 const e={boss,pos:V(0,0,10),hw:1,h:2,hc:1,radius:1,center(){return this.pos.clone().add(UP)}};
 const pile=[],mano=V(0,1,0);
 const mesh={geometry:{dispose(){}},material:{dispose(){},uniforms:{opacita:{}}},removeFromParent(){this.removed=true}};
 const p={hp:1,cd:{},m:{cd:1},turn(){},center:()=>mano.clone(),aim:()=>({e,point:e.center()}),
   rig:{farCaress:{stacca(r){pile.push({r,mesh})}}}};
 const E=()=>comandoFarCaress(p,{pE:true});
 const step=t=>{for(let n=0;n<t*fps;n++){aggiornaStaccate(pile,1/fps);passoFarCaress(p,1/fps,mano)}};
 G.enemies=[e];
 World.move=(b,t)=>b.pos.addScaledVector(b.vel,t);
 World.ray=(o,d,max)=>{
   const dist=d.y<-.9?o.y:wall&&d.z>.9?16-o.z:Infinity;
   return dist<=max?{dist,normal:d.y<-.9?UP:V(0,0,-1),point:o.clone().addScaledVector(d,dist)}:null;
 };
 E();step(7);
 const r=p.rete;
 assert.equal(r.fase,'aperta');assert.equal(r.durata,undefined);
 assert.equal(r.piede.z,wall?14.975:10);
 E();step(.2);assert.equal(r.fase,'stretta');assert.equal(r.durata,undefined);
 step(.15);assert.equal(p.rete,null);assert.equal(pile.length,1);
 step((boss?1.5:4.5)-.25);assert.equal(e.vincoloCaress,r);assert(!mesh.removed);
 step(.3);assert(mesh.removed);assert(!e.vincoloCaress);
}
console.log('Far Caress OK');

