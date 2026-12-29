import * as T from 'three'
import {mix,altitude} from './race.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {radial} from './world.js'
// Wind skiffs. Fabric between wing spars bends under load as each skiff banks.
export function skiffs(scene){
 const metal=new T.MeshStandardMaterial({color:0x493732,metalness:.43,roughness:.52,flatShading:true})
 const bronze=new T.MeshStandardMaterial({color:0xda943c,metalness:.33})
 const wingMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.78,side:T.DoubleSide})
 const hull=mergeGeometries([
  new T.SphereGeometry(1,12,10).scale(1.4,1.05,5.5),
  new T.SphereGeometry(1,10,7).scale(1.05,.85,2.7).translate(0,.6,-1),
  new T.CylinderGeometry(.16,.53,8,6).rotateX(Math.PI*.5).translate(0,0,6.5),
  new T.BoxGeometry(1.8,1.6,1.9).translate(0,-.75,.5),
  ...[-1,1].map(u=>new T.ConeGeometry(.63,8,5).rotateX(Math.PI*.57).rotateY(u*.72).translate(u*2,0,8))
 ])
 const details=mergeGeometries([-1,1].flatMap(u=>[
   new T.CylinderGeometry(.17,.25,7,7).rotateX(Math.PI*.5).translate(u*1.3,0,-1),
   new T.SphereGeometry(1,9,5).scale(.18,.4,1.8).translate(u*.96,.65,-2.1)
 ]))
 const planes=Array.from({length:4},(_,id)=>{
  const group=new T.Group()
  scene.add(group)
  group.add(new T.Mesh(hull,metal),new T.Mesh(details,bronze))
  const wings=Array.from({length:2},(_,index)=>{
   const geom=new T.PlaneGeometry(1,1,36,10),pos=geom.attributes.position,col=[]
   for(let i=0;i<pos.count;i++){
    const x=(i%37)/36,q=Math.floor(i/37)
    const outside=x>.76,trim=(i%37)%6===0||q===0||q===10
    const color=trim?0x533921:outside?0xd08a3a:id?0x9f7955:0xad3019
    col.push(...new T.Color(color).toArray())
   }
   geom.setAttribute('color',new T.Float32BufferAttribute(col,3))
   const wing=new T.Mesh(geom,wingMaterial);wing.frustumCulled=false;group.add(wing)
   return t=>{
    for(let i=0;i<pos.count;i++){
     const x=(i%37)/36,f=Math.floor(i/37)/10
     const curve=Math.sin(Math.PI*x),flick=Math.sin(t*3.2-x*2.4+id*9)
     pos.setXYZ(i,(index?1:-1)*(.68+14*x),.49+curve*1.76+2.1*x*x*flick+Math.sin(f*3.14)*curve*.78,
       -3.68+7*x*x+f*(6.6-6.51*x+.4*Math.cos(x*37.7)))
    }
    pos.needsUpdate=true;geom.computeVertexNormals()
   }
  })
  const shadow=new T.Mesh(new T.PlaneGeometry(31,14).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x4c260f,map:radial(),transparent:true,depthWrite:false,opacity:.44}))
  scene.add(shadow)
  return (cam,flight,t)=>{
   group.visible=shadow.visible=false
   if(!flight)return
   const {x,z,a,phase}=flight
   const d=Math.hypot(x-cam.position.x,z-cam.position.z)
   if(d>535)return
   group.visible=true
   group.position.set(x,(id?83+id*8:34)+8*Math.sin(phase*.74+id*4),z)
   group.rotation.set(.045*Math.cos(phase),-a,(id?.32:.18)*Math.sin(phase*.61+id),'YXZ')
   group.scale.setScalar(id?.68:1)
   for(const fn of wings)fn(t)
   if(!id){
    shadow.visible=true
    const y=altitude(x,z)
    shadow.position.set(x,y+.61,z)
    shadow.rotation.set(y-altitude(x,z+1),0,altitude(x+1,z)-y)
    shadow.rotateY(-a)
   }
  }
 })
 return (cam,race,t)=>{
  planes[0](cam,race.flier,t)
  for(let i=1;i<planes.length;i++){
   const u=t*.081+i*.106,dist=345+i*25
   const x=Math.sin(u)*dist-220,z=Math.cos(u)*dist*.75-270
   planes[i](cam,{x,z,a:Math.atan2(Math.cos(u),Math.sin(u)*.75),phase:t},t)
  }
 }
}
