import {random,clamp,mix,delta,drive,follow,surface,names} from './race.js'
const PI=Math.PI,TAU=PI*2
export const radius=770,duration=150
const roster=[...names,'霜刃','乌羽']
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
function place(r,x,z,a){
 Object.assign(r,{x,z,a,turn:0,slip:0,slide:0,flash:0,drift:false,boost:false,dive:0,depth:0,breach:0,air:1,v:0,shield:2.2})
 r.trail=Array.from({length:105},(_,i)=>{
  const p={x:x-2*i*Math.sin(a),z:z+2*i*Math.cos(a),id:r.id}
  return {...p,y:surface(p,-i/25),dive:0}
 })
}
export class Arena{
 constructor(free=false,seed=257){
  this.time=0;this.free=free;this.events=[];this.feed=[];this.rank=1
  this.rng=random(seed)
  this.racers=(free?roster.slice(0,1):roster).map((name,id)=>{
   const r={id,name,n:0,s:0,size:free?1:.55,score:0,energy:75,kills:0,crystals:0,drifts:0,longest:0,done:0,target:null,think:0}
   const [x,z,a]=[[-364,60,1.39],[-217,137,1.18],[-125,-85,2.02],[-35,322,1.56],[305,131,-1.69],[297,-372,.07],[-258,-348,1.87],[14,437,2.55]][id]
   place(r,x,z,a)
   return r
  })
  this.me=this.racers[0];this.ranking=this.racers.slice()
  this.food=[];this.taken=new Set()
  if(!free)for(let i=0;i<24;i++){
   this.food.push({x:-315+16*i,z:52-29*Math.sin(i*.17)-.062*i*i,ready:0})
  }
  if(!free)for(let j=0;j<107;j++)this.sow()
  this.spawnTimer=0;this.pass=-1;this.drop=null;this.flier=null;this.lastOrb=-4;this.streak=0;this.longestChain=0
 }
 sow(){
  const m=this.rng,l=Math.sqrt(m())*623,a=m()*TAU
  let x=l*Math.cos(a),z=l*Math.sin(a),angle=m()*TAU
  const bend=m()*.41-.205,n=5+Math.floor(m()*6)
  for(let i=0;i<n;i++){
   this.food.push({x,z,ready:0})
   angle+=bend;x+=Math.sin(angle)*14;z-=Math.cos(angle)*14
  }
 }
 reset(){
  const r=this.me
  place(r,r.x,r.z,Math.atan2(-r.x,r.z))
  this.events.push('reset')
 }
 // Choose reachable trails. Forecast head-to-body intersections before committing.
 passOver(t){
  // A moving supply run attracts riders to a single crossing three times per match.
  const index=Math.floor((t-17)/47),phase=t-17-index*47
  if(index<0)return
  if(index!==this.pass){
   this.pass=index;this.events.push('supply')
   this.cargo=0
  }
  const a=1.04+index*2.04
  const offset=phase*36-445
  const route=s=>{
   const k=89*Math.sin(s/178+index*1.7)
   return {x:Math.sin(a)*s+Math.cos(a)*k,z:-Math.cos(a)*s+Math.sin(a)*k}
  }
  const p=route(offset),q=route(offset+2)
  this.flier=phase<36?{...p,a:Math.atan2(q.x-p.x,p.z-q.z),phase}:null
  if(offset>-390+this.cargo*19&&this.cargo<42){
   const jewel={...route(-390+this.cargo*19),ready:t+.6,bonus:true,supply:true,end:t+15,born:t}
   this.food.push(jewel);this.cargo++
  }
  this.drop=null
  let min=Infinity
  for(const g of this.food){
   if(!g.supply||g.end<=t||g.ready===Infinity)continue
   const d=distance(g,this.me)
   if(d<min){min=d;this.drop=g}
  }
  if(!this.drop&&phase<1.7)this.drop=route(-390)
 }
 bot(r,dt){
  r.think-=dt
  if(r.think>0)return r.controls
  r.think=.14+.11*this.rng()
  const goal=Math.hypot(r.x,r.z)
  let target=goal>590?{x:0,z:0}:null,best=Infinity,threat=0,avoid=0
  if(!target){
   for(const p of this.food){
    if(p.ready>this.time)continue
    const dx=p.x-r.x,dz=p.z-r.z,d=dx*dx+dz*dz
    if(d>83000||d<115)continue
    const turn=Math.abs(delta(Math.atan2(dx,-dz)-r.a))
    const value=Math.sqrt(d)+turn*91+(turn>1.3?78:0)-(p.bonus?37:0)
    if(value<best){best=value;target=p}
   }
  }
  if(this.drop&&r.id!==3&&r.id!==5&&goal<625){
   let cost=760
   for(const p of this.food){
    if(!p.supply||p.ready===Infinity||p.end<this.time+1)continue
    const d=distance(r,p),u=Math.abs(delta(Math.atan2(p.x-r.x,r.z-p.z)-r.a))
    if(d+u*96<cost&&d<64*(p.end-this.time)){cost=d+u*96;target=p}
   }
  }
  for(const other of this.racers){
   if(other===r||other.shield>0||distance(r,other)>255)continue
   for(let i=1;i<other.trail.length;i+=4){
    const p=other.trail[i],dx=p.x-r.x,dz=p.z-r.z
    if(p.dive>.5||distance(p,other)>125*other.size)continue
    const front=dx*Math.sin(r.a)-dz*Math.cos(r.a),right=dx*Math.cos(r.a)+dz*Math.sin(r.a)
    if(front>0&&front<71&&Math.abs(right)<24){
     const d=(1-front/72)*(1-Math.abs(right)/37)
     if(d>threat){threat=d;avoid=right>0?-1:1}
    }
   }
  }
  target=target||{x:0,z:0}
  const aim=delta(Math.atan2(target.x-r.x,r.z-target.z)-r.a)
  const dodge=threat>.22&&r.air<.99
  return r.controls={turn:dodge?avoid:clamp(aim*1.54,-1,1),drift:dodge||Math.abs(aim)>.9,dive:threat>.29&&r.air>=.99&&this.rng()>.27,boost:r.energy>30&&Math.abs(aim)<.26&&this.rng()>.52}
 }
 hit(victim,other){
  if(victim===this.me)this.streak=0
  const lost=Math.min(victim.score,Math.max(12,Math.floor(victim.score*.21)))
  for(let i=0;i<12;i++){
   const p=victim.trail[Math.floor(i*5*victim.size)]
   this.food.push({x:p.x+19*this.rng()-9,z:p.z+19*this.rng()-9,bonus:true,ready:0,end:this.time+18})
  }
  other.kills++;other.score+=24
  victim.score-=lost;victim.shield=3.5;victim.v=16;victim.flash=0;victim.energy=Math.max(10,victim.energy-30)
  if(victim===this.me)this.events.push('impact')
  if(other===this.me)this.events.push('kill')
  this.feed.unshift({t:this.time,who:other.name,victim:victim.name})
  this.feed.length=Math.min(3,this.feed.length)
 }
 tick(dt,input){
  this.time+=dt
  const t=this.time
  if(!this.free)this.passOver(t)
  for(const r of this.racers){
   const user=r===this.me,events=user?this.events:[],controls=user?input:this.bot(r,dt)
   const border=Math.hypot(r.x,r.z)
   const steer=delta(Math.atan2(-r.x,r.z)-r.a)
   const force=clamp((border-667)/92,0,1)
   const slide=r.slide
   drive(r,dt,controls,events,force*clamp(steer*2,-3.3,3.3),1-.51*force)
   if(slide>.32&&!r.drift){
    r.drifts++;r.longest=Math.max(slide,r.longest)
    if(this.free)r.score+=Math.round(12*slide)
   }
   if(this.free&&!r.boost)r.energy=Math.min(100,r.energy+11*dt)
   r.s+=dt*r.v
   r.shield=Math.max(0,r.shield-dt)
   if(border>radius){
    r.a=Math.atan2(-r.x,r.z)
    r.x*=.988;r.z*=.988;r.slip=0
   }
   follow(r,t)
   if(r.dive<.55){
    for(const p of this.food){
     if(p.ready>t||Math.abs(r.x-p.x)>22||Math.abs(r.z-p.z)>22)continue
     const d=distance(p,r)
     if(d<(user?(r.boost||r.flash>0?19:13):10.5)){
      p.ready=p.bonus?Infinity:t+18
      r.score+=p.bonus?5:2;r.crystals++
      r.energy=Math.min(100,r.energy+(p.bonus?19:8))
      if(user){
       this.streak=t-this.lastOrb<.78?this.streak+1:1
       this.lastOrb=t;this.longestChain=Math.max(this.longestChain,this.streak)
       if(this.streak>=5)r.score++
       this.events.push(p.bonus?'bonus':'orb')
      }
     }
    }
   }
   if(!this.free)r.size=mix(r.size,.55+.45*Math.min(1,r.score/215),1-Math.exp(-dt*2))
  }
  // A vulnerable head touching another worm's exposed flank drops crystals.
  for(const r of this.racers){
   if(r.shield>0||r.dive>.47)continue
   for(const q of this.racers){
    if(r===q||q.shield>0||distance(r,q)>165)continue
    let d=0
    for(let j=1;j<q.trail.length;j++){
     const p=q.trail[j]
     d+=distance(p,q.trail[j-1]);if(d>124*q.size)break
     if(d<10||p.dive>.46)continue
     const width=13.5-6*(d/(124*q.size))**2
     if(Math.abs(p.x-r.x)<width&&Math.abs(p.z-r.z)<width&&distance(p,r)<width){
      this.hit(r,q);break
     }
    }
    if(r.shield>0)break
   }
  }
  if((this.spawnTimer-=dt)<=0){
   this.spawnTimer=1
   this.food=this.food.filter(p=>!p.end||p.end>t)
  }
  this.ranking.sort((a,b)=>b.score-a.score||b.kills-a.kills||a.id-b.id)
  this.rank=1+this.ranking.indexOf(this.me)
  if(!this.free&&t>=duration&&!this.me.done){this.me.done=t;this.events.push('finish')}
 }
}
