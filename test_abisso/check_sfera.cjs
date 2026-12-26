const fs=require('fs'),assert=require('node:assert/strict');
const smooth=(a,b,t)=>{const u=Math.min(1,Math.max(0,(t-a)/(b-a)));return u*u*(3-2*u)};
const rand=(a,b)=>(a+b)/2;
const V=(x=0,y=0,z=0)=>({x,y,z,clone(){return V(this.x,this.y,this.z)},copy(p){this.x=p.x;this.y=p.y;this.z=p.z;return this},
 distanceTo(p){return Math.hypot(this.x-p.x,this.y-p.y,this.z-p.z)},addScaledVector(){return this},crossVectors(){return this},normalize(){return this},multiplyScalar(){return this},set(){}});
const randDir=()=>V(1,0,0),UP=V(0,1,0),NOISE='';
const noop=()=>{},FX={sprite:noop,burst:noop,puff:noop,bolt:noop,dust:{emit:noop},glow:{emit:noop}},Snd={play:noop};
let disposed=0;
const THREE={DoubleSide:2,ShaderMaterial:class{constructor(m){Object.assign(this,m)} dispose(){disposed++}},
 SphereGeometry:class{dispose(){disposed++}},PointLight:class{color={setRGB:noop};dispose(){disposed++}},
 Mesh:class{constructor(g,m){this.geometry=g;this.material=m;this.position=V();this.scale={setScalar:noop}}add(){}removeFromParent(){disposed++}}};
class Player{}
class BoaAllenamento{}
const G={scene:{add:noop},shake:noop,rings:[]}, World={aperto:false,remove(i){const b=this.blocks[i];assert(b.on);b.on=false;return b}};
const Esplora={NX:100,T:{},id(x,y,z){return y*10000+z*100+x}};
const {faseSfera,blocchiSfera}=eval('"use strict";'+fs.readFileSync('test_abisso/sfera.js','utf8')+fs.readFileSync('test_abisso/inceneritore.js','utf8')+';installaInceneritore();({faseSfera,blocchiSfera})');
assert.equal(faseSfera(0).blu,0);assert.equal(faseSfera(2.2).blu,1);
assert.equal(faseSfera(2.8).bianco,1);assert.equal(faseSfera(3.32).r,0);
assert.equal(faseSfera(2.25).r,31.92);
for(const hz of [30,60,120])for(const held of [true,false]){
 const p=new Player(),F=p.faro={sovraccarico:true,o:V()};
 Object.assign(p,{pos:V(),vel:V(),tieniFascio:held,inv:0,beamA:{},beamB:{}});
 p.ground=!held;
 World.blocks=[3,18,30,34].map(x=>({on:true,p:V(x)}));
 G.enemies=[6,34].map(x=>({radius:1,center:()=>V(x),die(){this.dead=true}}));
 G.shots=[{pos:V(4),mesh:{removeFromParent:noop}}];
 p.faroVia();
 assert.equal(F.sfera.aura.uniforms,F.sfera.shell.material.uniforms);
 assert.equal(F.sfera.aura.defines.SFERA,1);
 const step=()=>{
   p.pos.y=-2;p.sal=2;p.ground=false;
   p.faroFascio(1/hz,F);
   assert.equal(p.pos.y+p.sal,0);
   assert.equal(p.ground,!held);
 };
 for(let i=0;i<hz;i++)step();
 assert(!World.blocks[0].on && World.blocks[1].on && G.enemies[0].dead && !G.shots.length);
 for(let i=0;i<hz*4 && p.faro;i++)step();
 assert.equal(!!p.faro,held);
 if(held){assert.equal(F.sfera.tempo,2.25);p.tieniFascio=false;for(let i=0;i<2*hz && p.faro;i++)step()}
 assert(!p.faro && !World.blocks[1].on && !World.blocks[2].on && World.blocks[3].on && !G.enemies[1].dead);
}
assert.equal(disposed,30);
World.aperto=true;
for(const y of [0,1,2,20])Esplora.T[Esplora.id(50,y,50)]=1;
assert.deepEqual(blocchiSfera(V(1,5,1)),[[0,Esplora.id(50,2,50)]]);
console.log('OK: espansione, impatti, limite, mantenimento, collasso e pulizia a 30/60/120 Hz, fondo Esplora');
