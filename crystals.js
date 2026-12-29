import * as T from 'three'
import {altitude,clamp} from './race.js'
// Gold grains have a solid faceted core and a view-aligned atmospheric corona.
export function treasure(scene){
 const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
 const data=new T.InstancedBufferAttribute(new Float32Array(4*2000),4)
 geo.setAttribute('center',data)
 const shader=new T.ShaderMaterial({
  uniforms:{tick:{value:0}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`
   uniform float tick;
   attribute vec4 center;
   varying vec2 v;varying vec2 f;
   void main(){
    vec4 mv=viewMatrix*vec4(center.xyz,1.);
    v=uv-.5;
    float d=-mv.z;
    f=vec2((1.-smoothstep(136.,356.,d))*smoothstep(6.,20.,d),center.w);
    mv.xy+=position.xy*(11.+d*.018)*(1.+.097*sin(center.x+tick*4.))*center.w;
    gl_Position=projectionMatrix*mv;
   }`,
  fragmentShader:`
   varying vec2 v,f;
   void main(){
    float d=length(v)*2.;
    float star=pow(max(0.,1.-min(abs(v.x),abs(v.y))*36.),4.);
    float a=pow(max(0.,1.-d),3.)*(.54+.38*star)+.23*(1.-smoothstep(.04,.118,abs(v.x)+abs(v.y)*.55));
    vec3 color=mix(vec3(1.,.66,.23),vec3(1.,.39,.09),step(1.1,f.y));
    gl_FragColor=vec4(color,f.x*a);
   }`})
 const sprite=new T.Mesh(geo,shader);sprite.frustumCulled=false;sprite.renderOrder=2;scene.add(sprite)
 const cores=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshStandardMaterial({color:0xffda86,emissive:0xffa01c,metalness:.25}),2000)
 cores.frustumCulled=false;scene.add(cores)
 const obj=new T.Object3D()
 return (cam,race,t)=>{
  let n=0
  for(const p of race.food){
   if(p.ready>race.time&&!(p.supply&&p.ready!==Infinity))continue
   const dx=p.x-cam.position.x,dz=p.z-cam.position.z
   if(dx*dx+dz*dz>410*410)continue
   const s=p.bonus?1.42:1
   p.h??=altitude(p.x,p.z)
   const fall=p.supply?clamp((p.ready-race.time)/.6,0,1):0
   const y=p.h+4.6+fall*(32-p.h)+Math.sin(t*2+p.x*.1+p.z*.06)*.51
   data.setXYZW(n,p.x,y,p.z,s)
   obj.position.set(p.x,y,p.z);obj.scale.set(.72*s,1.18*s,.72*s)
   obj.rotation.y=t*1.75+p.x;obj.updateMatrix();cores.setMatrixAt(n,obj.matrix)
   n++
  }
  data.needsUpdate=cores.instanceMatrix.needsUpdate=true
  geo.instanceCount=cores.count=n;shader.uniforms.tick.value=t
 }
}
