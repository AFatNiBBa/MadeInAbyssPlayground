const fs=require('node:fs'),assert=require('node:assert/strict');
const Snd={play(){}},FX={puff(){}},World={},G={};
class Vec{
  constructor(x=0){this.x=x}
  clone(){return new Vec(this.x)}
  copy(v){this.x=v.x;return this}
  sub(v){this.x-=v.x;return this}
  normalize(){this.x=Math.sign(this.x);return this}
  length(){return Math.abs(this.x)}
  distanceTo(v){return Math.abs(this.x-v.x)}
  addScaledVector(v,k){this.x+=v.x*k;return this}
}
const {comandoFarCaress,passoFarCaress}=eval('"use strict";'+fs.readFileSync('test_abisso/far_caress.js','utf8')+'\n;({comandoFarCaress,passoFarCaress})');
global.window={abisso:{}};
require('./ottone.js');
const b=Buffer.from(window.abisso.ottone[1],'base64');
const glb=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
for(const name of ['shoulder 2','elbow','wrist','finger 3a'])assert(glb.nodes.some(n=>n.name==='arm right '+name));
for(const fps of [30,60,120])for(const boss of [true,false]){
 const e={boss,x:12,radius:1,center(){return new Vec(this.x)}};
 let count=0;
 const p={hp:1,cd:{},m:{cd:1},turn(){},center:()=>new Vec(),aim:()=>({e,point:e.center()}),
   rig:{farCaress:{stacca(a,t){count++;assert.equal(a,e);assert.equal(t,boss?1.5:4.5)}}}};
 const E=()=>comandoFarCaress(p,{pE:true});
 const step=t=>{for(let n=0;n<t*fps;n++)passoFarCaress(p,1/fps,new Vec())};
 G.enemies=[e];World.ray=()=>null;
 E();step(.1);assert.equal(p.rete.fase,'ugello');
 step(.15);assert.equal(p.rete.fase,'volo');
 step(1);assert.equal(p.rete.fase,'aperta');assert(!e.collaT);
 e.x=20;step(.2);assert.equal(p.rete.pos.x,20);
 E();step(.1);assert.equal(p.rete.fase,'stretta');step(.3);
 assert(!p.rete && count===1 && p.cd.e===5 && e.collaT>0);
 E();assert(!p.rete);
 p.cd.e=0;E();E();step(2);assert(!p.rete && count===2);
 p.cd.e=0;E();e.dead=true;step(.1);assert(!p.rete);
 e.dead=false;p.cd.e=0;World.ray=()=>({point:new Vec(2)});E();step(1);assert(!p.rete && count===2);
}
console.log('OK: ossa GLB, ugello, volo, apertura, inseguimento, chiusura, distacco, ricarica, doppio tocco, boss, morte e ostacoli a 30/60/120 Hz');
