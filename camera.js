import * as T from 'three'
import {clamp,mix,delta,altitude} from './race.js'
const sin=Math.sin,cos=Math.cos
const target=new T.Vector3(),basis=new T.Euler()
export const views=['骑乘视角','追逐视角','高空视角','第一人称','电影视角']
export class Rig{
 constructor(canvas,active){
  this.cam=new T.PerspectiveCamera(61,1,.065,2800)
  this.index=0
  this.reset(0)
  let startX,startY
  canvas.addEventListener('pointerdown',e=>{
   if(!active()||this.drag!==null)return
   this.drag=e.pointerId
   canvas.setPointerCapture(e.pointerId)
   startX=e.clientX;startY=e.clientY
  })
  canvas.addEventListener('pointermove',e=>{
   if(this.drag!==e.pointerId)return
   this.orbit+=(e.clientX-startX)*5/innerWidth
   this.lift=clamp(this.lift+(e.clientY-startY)*2/innerHeight,-.1,1.16)
   startX=e.clientX;startY=e.clientY
  })
  canvas.addEventListener('lostpointercapture',e=>{if(e.pointerId===this.drag)this.drag=null})
 }
 reset(a){
  this.heading=a;this.drag=null;this.orbit=0;this.lift=0;this.first=true
  this.shake=0;this.dive=0;this.cut=0;this.freeLook=0;this.pitch=0
 }
 cycle(a,i=(this.index+1)%views.length){
  this.index=i;this.reset(a);return views[i]
 }
 pose(dt,r,w,t){
  const cam=this.cam,k=this.index,portrait=cam.aspect<1
  const a=r.a-r.slip*.7,p=w.mount.position
  const ease=rate=>this.first||!dt?1:1-Math.exp(-dt*rate)
  this.heading+=delta(a-this.heading)*ease(k===2?4:7.4)
  this.dive=mix(this.dive,r.dive,ease(r.dive>.5?8:5))
  this.shake=Math.max(0,this.shake-dt*2.3)
  if(this.drag===null){
   this.orbit=delta(this.orbit)*(1-ease(6.5))
   this.lift*=1-ease(6.5)
  }
  this.freeLook=mix(this.freeLook,Math.min(1,Math.abs(this.orbit)*2+Math.abs(this.lift)*4),ease(10))
  const heading=this.heading,fast=r.boost||r.flash>0,speed=r.v/60
  const shake=(.027*speed+.045*Math.abs(r.slip)+.165*this.shake+.018*r.breach)
  const pose=basis.setFromQuaternion(w.mount.quaternion,"YXZ")
  const ground=altitude(p.x,p.z),slope=clamp(pose.x,-.4,.4)
  const pov=k===3&&w.pilot&&this.dive<.04&&r.dive<.06
  let fov=[58,63,59,78,51][k]+(portrait?14:0)+(fast?7:0)
  let angle=heading+this.orbit,lookX=p.x,lookZ=p.z
  let height=[3.30,14.5,102,3.6,11][k],back=[10.25,35,101,10,49][k]
  const yaw=delta(-pose.y-heading)
  let pitch=[-.108,-.227,-.822,-.26,-.12][k]
  if(pov){
   w.pilot.eye.getWorldPosition(cam.position)
   cam.rotation.set(-.21+.6*slope-Math.min(this.lift,.39),-heading-yaw*.83-clamp(this.orbit,-1.27,1.27),-r.turn*.112,'YXZ')
   cam.position.y+=.4*shake*sin(t*23)
  }else{
   if(k===4){
    const phase=(t-this.cut)*.39
    angle=heading+2.27+.68*sin(phase)+this.orbit
    back=47+9*cos(phase*1.82);height=10+8*sin(phase*.7)
    lookX+=sin(a)*7;lookZ-=cos(a)*7
    fov=47+(portrait?15:0)
   }else{
    back+=portrait?3.8:0
    angle+=yaw*(k===2?.04:.27)
    back=mix(back,Math.max(back,35),this.freeLook)
    height+=this.freeLook*7
    if(k===0)height-=slope*back*.42
    pitch+=slope*[.4,.18,.05,0][k]
   }
   const dive=this.dive
   back=mix(back,Math.max(36,back),dive)
   height=mix(height,Math.max(24,height),dive)
   const lift=this.lift,pan=k===0?r.turn*(r.drift?3:1.46):0
   const x=lookX-back*sin(angle)*cos(lift)+pan*cos(angle)
   const z=lookZ+back*cos(angle)*cos(lift)+pan*sin(angle)
   const base=mix(Math.max(p.y,ground+8.2),ground+10,Math.min(1,r.dive*1.8))
   let wanted=base+height+sin(lift)*back
   const floor=altitude(x,z)+3
   // Keep line of sight across dune crests and clear the worm's back.
   for(const f of [.38,.7,.91]){
    const terrain=altitude(mix(lookX,x,f),mix(lookZ,z,f))+2.5
    wanted=Math.max(wanted,base+(terrain-base)/f)
   }
   wanted=Math.max(floor,wanted)
   const y=Math.max(floor,mix(cam.position.y,wanted,ease(k===0?22:k===4?11:7)))
   cam.position.set(x,y+shake*sin(t*23),z)
   if(k===4){
    target.set(lookX,base-2,lookZ)
    cam.lookAt(target)
    cam.rotateZ(-.049*sin(t*.8))
   }else{
    const rise=Math.atan2(y-base,back*cos(lift))
    pitch=mix(pitch,Math.atan2(ground+2-y,back+18),dive)
    pitch=mix(pitch,-rise,this.freeLook)
    if(k===0&&!this.freeLook)pitch-=.64*clamp((y-wanted)/back,-.16,.18)
    this.pitch=mix(this.pitch,pitch,ease(10))
    cam.rotation.set(this.pitch+shake*.018*sin(t*41),-angle,-r.turn*(r.drift?.104:.038),'YXZ')
   }
  }
  cam.fov=mix(cam.fov,fov,ease(6));cam.updateProjectionMatrix()
  this.first=false;cam.updateMatrixWorld()
 }
}
