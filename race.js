import {CatmullRomCurve3,Vector3} from 'three'
export const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)), mix=(a,b,f)=>a+(b-a)*f
export const delta=a=>Math.atan2(Math.sin(a),Math.cos(a))
export function random(seed){
 return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
}
const spline=new CatmullRomCurve3([[0,530],[240,505],[454,335],[367,79],[545,-170],[413,-450],[120,-477],[-154,-341],[-405,-525],[-634,-344],[-538,-80],[-258,95],[-365,374],[-245,555]].map(([x,z])=>new Vector3(x,0,z)),true)
spline.arcLengthDivisions=2000
export const length=spline.getLength(), count=18, span=length/count,laps=2,total=count*laps
const steps=count*80
const path=Array.from({length:steps},(_,i)=>{
 const t=i/steps,{x,z}=spline.getPointAt(t),d=spline.getTangentAt(t)
 return {x,z,dx:d.x,dz:d.z,a:Math.atan2(d.x,-d.z)}
})
export function at(s,offset=0){
 const t=((s/length%1+1)%1)*steps,k=t|0,p=path[k],q=path[(k+1)%steps],f=t-k
 const a=p.a+delta(q.a-p.a)*f,dx=Math.sin(a),dz=-Math.cos(a)
 return {x:mix(p.x,q.x,f)-dz*offset,z:mix(p.z,q.z,f)+dx*offset,dx,dz,a}
}
export const gates=Array.from({length:count},(_,i)=>at(i*span))
export const orbs=Array.from({length:count*3},(_,i)=>at((i/3+.15)*span,21*Math.sin(i*1.27)))
import {altitude} from './terrain.js'
export {altitude}
export function surface(r,t=0){return altitude(r.x,r.z)+2.4+Math.sin(t*3.6+r.id*4)*.58-15*(r.dive||0)+3.8*(r.breach||0)}
export const names=['你','赤隼','逐日','流火','夜航','北辰']
function setPosition(r,s,line){
 const p=at(s,line)
 Object.assign(r,{...p,s,line,v:0,turn:0,slip:0,slide:0,flash:0,drift:false,boost:false,dive:0,depth:0,breach:0,air:1})
 r.trail=Array.from({length:105},(_,i)=>{
  const q=at(s-2*i,line)
  return {x:q.x,z:q.z,y:surface({...q,id:r.id},-i/25)}
 })
}
export function follow(r,t){
 const h=r.trail[0]
 if(Math.hypot(r.x-h.x,r.z-h.z)>=1.85){
  r.trail.unshift({x:r.x,z:r.z,y:surface(r,t),dive:r.dive||0})
  r.trail.pop()
 }
}
// Shared inertial steering for local racing, arena bots and network prediction.
export function drive(r,dt,input,events,assist=0,multiplier=1){
 const turn=clamp(input.turn||0,-1,1)
 const drifting=!!(input.drift&&Math.abs(turn)>.16&&r.v>23)
 r.turn=mix(r.turn,turn,1-Math.exp(-dt*(drifting?6:10)))
 if(r.drift&&!drifting&&r.slide>.32){
  r.flash=.44+Math.min(1.2,r.slide*.59)
  r.energy=Math.min(100,r.energy+Math.min(30,18*r.slide))
  events.push('drift')
 }
 r.slide=drifting?r.slide+dt:0
 r.drift=drifting
 r.flash=Math.max(0,r.flash-dt)
 r.boost=!!(input.boost&&r.energy>0&&!input.brake)
 r.energy=clamp(r.energy+dt*(r.boost?-24:input.boost?0:4.4),0,100)
 if(input.dive&&r.air>=.999&&!r.depth){
  r.depth=1.64;r.air=0;events.push('dive')
 }
 if(r.depth>0){
  r.depth=Math.max(0,r.depth-dt)
  if(!r.depth){r.flash=1.05;r.breach=1;events.push('breach')}
 }else r.air=Math.min(1,r.air+dt/6.8)
 r.dive=clamp(r.dive+dt*(r.depth?2.15:-2.9),0,1)
 if(r.dive<.5)r.breach=Math.max(0,r.breach-1.5*dt)
 const speed=input.brake?21:(r.boost||r.flash>0?87:r.depth?72:59)-(drifting?7:0)
 r.v=mix(r.v,speed*multiplier,1-Math.exp(-dt*(r.v<43?1.9:1.48)))
 r.a+=dt*(r.turn*(drifting?1.68:1.05)+assist)
 r.slip=mix(r.slip,r.turn*(drifting?.54:.048),1-Math.exp(-dt*(drifting?5:3.5)))
 r.x+=r.v*dt*Math.sin(r.a-r.slip)
 r.z-=r.v*dt*Math.cos(r.a-r.slip)
}
export class Race{
 constructor(){
  this.racers=names.map((name,id)=>{
   const r={id,name,n:0,done:0,energy:62}
   setPosition(r,-8-id*19,[0,-26,27,-43,43,0][id])
   return r
  })
  this.me=this.racers[0]
  this.time=0
  this.events=[]
  this.taken=new Set()
  this.rank=1
 }
 reset(){
  const r=this.me
  setPosition(r,r.n*span-18,0)
  r.flash=0
  this.events.push('reset')
 }
 tick(dt,input){
  this.time+=dt
  const r=this.me,t=this.time
  if(!r.done){
   const target=(r.n+1)*span
   const dist=Math.abs(r.line)
   const off=dist>59
   const aim=at(r.s+64),error=delta(Math.atan2(aim.x-r.x,r.z-aim.z)-r.a)
   const assist=clamp(error,-.66,.66)*(input.turn?.25:.46)
   drive(r,dt,input,this.events,assist,off?.65:1)
   let best=1e9,s=r.s
   for(let j=-5;j<=7;j++){
    const q=at(r.s+2*j),dx=r.x-q.x,dz=r.z-q.z,d=dx*dx+dz*dz
    if(d<best){
     best=d;s=r.s+2*j+clamp(dx*q.dx+dz*q.dz,-1,1)
     r.line=-dx*q.dz+dz*q.dx
    }
   }
   r.s=s
   if(r.s>=target&&Math.abs(r.line)<53){
    r.n++
    this.events.push(r.n===total?'finish':r.n===count?'lap':'gate')
    if(r.n===total)r.done=t
   }else if(dist>91||r.s>=target+2||r.s<r.n*span-70){
    setPosition(r,clamp(r.s-18,r.n*span-14,target-52),0)
    r.v=22
    this.events.push('miss')
   }
   const near=Math.round((r.s/span-.15)*3)
   if(near>=0&&!this.taken.has(near)){
    const q=orbs[near%orbs.length]
    if(Math.hypot(q.x-r.x,q.z-r.z)<14){
     this.taken.add(near)
     r.energy=Math.min(100,r.energy+24)
     r.flash=Math.max(r.flash,.32)
     this.events.push('orb')
    }
   }
   follow(r,t)
  }
  for(const b of this.racers.slice(1)){
   if(b.done)continue
   const boost=Math.sin(t*.69+b.id*4)>.76
   b.boost=boost
   const diff=clamp((r.s-b.s)*.026,-6,5)
   const pace=55.6+(5-b.id)*1.15+diff+Math.sin(1.42*t+b.id)*2+(boost?12:0)
   b.v=mix(b.v,pace,1-Math.exp(-dt*1.48))
   b.s+=dt*b.v
   const lane=[0,-19,18,-38,38,0][b.id]+Math.sin(.56*t+b.id*7)*5
   let desired=lane
   if(Math.abs(b.s-r.s)<42&&Math.abs(lane-r.line)<15)desired=r.line+(lane>r.line?16:-16)
   for(const q of this.racers){
    if(q.id!==b.id&&Math.abs(q.s-b.s)<32&&Math.abs(q.line-desired)<16){
     const d=b.line>q.line?1:-1
     desired=q.line+17*d
     if(Math.abs(desired)>45&&q.s>=b.s)b.s-=dt*13
    }
   }
   const prev=b.line
   b.line=mix(prev,clamp(desired,-44,44),1-Math.exp(-dt*.94))
   const q=at(b.s,b.line)
   b.turn=clamp(delta(q.a-b.a)*3,-1,1)
   b.a=q.a+Math.atan2(b.line-prev,Math.max(.001,b.v*dt))
   b.x=q.x;b.z=q.z
   b.n=Math.max(0,Math.floor(b.s/span))
   if(b.n>=total)b.done=t
   follow(b,t)
  }
  this.rank=1+this.racers.slice(1).filter(b=>b.done?(!r.done||b.done<r.done):!r.done&&b.s>r.s).length
 }
}
