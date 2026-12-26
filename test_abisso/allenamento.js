// Le prese su un nemico si chiudono prima di avviare il richiamo.
function installaLegatura(pp){
  const land=pp.land;
  pp.land=function(h){
    if(h.lancioAuto && !h.e){
      land.call(this,h);
      if(this.held?.mesh)this.held.lancioAuto=.18;
      return;
    }
    if(!h.e && h.kind==='attach' && h.type!=='none' && h.type!=='ground')return legaReg(this,h,false);
    if(!h.e || !['zip','pull','attach'].includes(h.kind))return land.call(this,h);
    h.st='stuck';
    h.giro=0;
    h.braccio=this.tiro;
  };
  const draw=pp.drawHook;
  pp.drawHook=function(dt){
    const h=this.hook;
    if(h?.giro!=null && h.giro<1 && h.st==='stuck' && !h.e.dead){
      h.giro=Math.min(1,h.giro+dt/.36);
      if(h.giro===1){
        if(h.kind==='zip')land.call(this,h);
        else{
          if(h.kind==='pull')this.deal(h.e,8,{at:h.pos});
          legaReg(this,h,h.kind==='pull');
        }
      }
    }
    if(this.mode!=='ride')this.legaturaSella=null;
    return draw.call(this,dt);
  };
  const arrive=pp.arrive;
  pp.arrive=function(h){
    arrive.call(this,h);
    if(this.mode==='ride' && h.giro===1)this.legaturaSella=h;
  };
}

function presaReg(p,s){
  for(const h of [p.legaturaSella,p.hook]){
    if(h?.braccio===s && h.e && !h.e.dead && (h.st==='stuck' || h===p.legaturaSella))return h;
  }
}

// Il tratto finale è l'avambraccio. La corda termina al gomito e la
// distanza fra gomito e prima spira è esattamente la lunghezza fino alla mano.
function avvolgiReg(h,start,reach,n,dir){
  const c=h.e.center(), r=Math.max(h.e.radius*1.04,reach*.8);
  const asse=start.clone().sub(c).normalize();
  if(asse.lengthSq()<.001)asse.set(0,0,1);
  const lato=V().crossVectors(Math.abs(asse.y)>.92?V(0,0,1):UP,asse).normalize();
  if(h.braccio==='L')lato.negate();
  const angolo=2*Math.PI-2*Math.asin(reach/(2*r));
  const giro=angolo*smooth(0,1,h.giro);
  const punto=a=>c.clone().addScaledVector(asse,r*Math.cos(a)).addScaledVector(lato,r*Math.sin(a));
  const ingresso=punto(0), fine=punto(giro);
  const chiusura=punto(giro+2*Math.PI-angolo);
  dir.subVectors(chiusura,fine).normalize();
  const path=[], m=Math.floor(n/3);
  const lasco=h.legato?Math.min(1.4,Math.max(0,h.len-start.clone().sub(c).length())*.32):0;
  for(let i=0;i<=n;i++){
    const v=i<m?start.clone().lerp(ingresso,i/m):punto(giro*(i-m)/(n-m));
    if(i<m)v.y-=lasco*Math.sin(Math.PI*i/m);
    path.push(v);
  }
  return path;
}

function costruisciBoa(){
  const rig=new Rig(), b=rig.joint('boa',null,0,1,0);
  const rosso=rig.mat(0xd94e31), panna=rig.mat(0xffedc4), ferro=rig.mat(0x243546);
  rig.add(b,GEO.sph,rosso,[0,0,0],[.86,.94,.86]);
  rig.add(b,GEO.cyl,panna,[0,0,0],[.88,.32,.88]);
  rig.add(b,GEO.cyl,ferro,[0,-.83,0],[.57,.28,.57]);
  rig.add(b,GEO.tor,ferro,[0,.99,0],.25);
  for(const s of [-1,1]){
    rig.add(b,GEO.cyl,ferro,[0,0,.865*s],[.32,.08,.32],[Math.PI/2,0,0]);
    rig.add(b,GEO.cyl,rosso,[0,0,.92*s],[.17,.06,.17],[Math.PI/2,0,0]);
  }
  return rig;
}

class BoaAllenamento extends Enemy{
  constructor(pos){
    super({name:'Manichino',build:costruisciBoa,hp:300,light:true,hc:1,radius:.9,hw:.82,h:2,color:0xff8645},pos,1);
    this.yaw=Cam.yaw;
    this.base=pos.clone();
  }
  ai(dt){
    this.vel.x=damp(this.vel.x,0,4,dt);
    this.vel.z=damp(this.vel.z,0,4,dt);
  }
  anim(){
    this.rig.j.boa.rotation.z=Math.sin(G.time*3+this.ph)*(.04+Math.min(.4,this.speed*.05));
    if(this.showT<=0)this.hp=this.maxhp;
  }
  die(){
    this.hp=this.maxhp;
    FX.puff(this.center(),8,this.color);
  }
}

function allenaReg(p,dt){
  p.prossimaBoa=(p.prossimaBoa||0)-dt;
  if(p.prossimaBoa>0)return;
  p.prossimaBoa=1;
  const vicine=[];
  for(const e of G.enemies)if(e instanceof BoaAllenamento && !e.dead){
    if(!e.held && !e.thrown && e.pos.distanceTo(p.pos)>65)e.remove();
    else vicine.push(e);
  }
  for(const [a,d] of [[0,10],[-.65,14],[.65,14],[1.3,9],[-1.3,9],[Math.PI,12]]){
    if(vicine.length>=3)break;
    const pos=p.pos.clone().add(V(Math.sin(Cam.yaw+a)*d,5,Math.cos(Cam.yaw+a)*d));
    const hit=World.ray(pos,V(0,-1,0),12);
    if(!hit && World.aperto)continue;
    pos.y=(hit?hit.point.y:World.y0)+.03;
    if(World.box({pos,hw:.85,h:2.2}) || vicine.some(e=>e.pos.distanceTo(pos)<4))continue;
    const boa=new BoaAllenamento(pos);
    G.enemies.push(boa);
    vicine.push(boa);
  }
}
