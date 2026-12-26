const fs=require('fs'),assert=require('assert/strict');
global.window={abisso:{}};
require('./posa');
const {eyes,feet}=window.abisso.posa;
const src=fs.readFileSync(__dirname+'/cast.js','utf8');
const smooth=(a,b,t)=>t*t*(3-2*t);
const step=eval('('+src.slice(src.indexOf('function passoFaputa'),src.indexOf('// La tuta di Reg')).trim()+')');
const args=[...src.matchAll(/\['(?:upper_arm2?|thigh)\.[LR]',[^\n]*?\]/g)].map(m=>eval(m[0]));
assert.equal(args.length,6);
for(const s of ['L','R']){
 const [x,y,z,w]=eyes['eye.'+s];
 const lateral=2*(x*y-z*w);
 assert(Math.abs(Math.abs(lateral)-.347)<.005);
 assert(s==='L'?lateral>0:lateral<0);
}
const starts=[[.044,.425,.549],[.081,.521,.379],[.091,.537,.054],[-.186,.506,.463],[-.152,.532,.292],[-.091,.527,.031]];
const lengths=[.501,.509,.688,.50,.504,.68];
for(const run of [0,.5,1]){
 let min=6,max=Array(6).fill(0);
 for(let i=0;i<1000;i++){
  const t=i/1000, a=t*Math.PI*2;
  let contacts=0;
  args.forEach(([, ,name,x,z,phase,h],k)=>{
   const {lift,reach}=step(t,phase,k%3,run);
   assert(lift>=0&&lift<=1);
   const [sx,sy,sz]=starts[k], dx=x+Math.sign(x)*.04*lift-sx-.037*Math.sin(a),dy=feet[name][1]*.2125+.005+h*lift*(1+.36*run)-sy+.055+Math.cos(2*a)*(.019+.023*run),dz=z+reach-sz;
   const gap=Math.max(0,Math.hypot(dx,dy,dz)-lengths[k]);
   if(!lift && gap<.02)contacts++;
   max[k]=Math.max(gap,max[k]);
  });
  min=Math.min(min,contacts);
 }
 console.log(run,min,max.map(v=>v.toFixed(3)));
}

