import * as T from 'three'
import {altitude,random,clamp} from './race.js'
import {sun} from './world.js'
// A band-limited, self-shadowed dust volume projected onto rotating billboards.
function dustMap(){
 const seed=random(95),N=256,data=new Uint8Array(N*N*4)
 const heights=new Float32Array(N*N)
 for(let pass=0;pass<7;pass++){
  const n=4<<pass,field=Float32Array.from({length:(n+1)**2},()=>seed()-.5)
  const amp=.56*Math.pow(.61,pass)
  for(let i=0;i<N*N;i++){
   const x=(i%N)*n/N,y=(i>>8)*n/N
   const ix=x|0,iy=y|0,b=ix+iy*(n+1)
   let u=x-ix,v=y-iy;u=u*u*(3-2*u);v=v*v*(3-2*v)
   heights[i]+=((field[b]*(1-u)+field[b+1]*u)*(1-v)+(field[b+n+1]*(1-u)+field[b+n+2]*u)*v)*amp
  }
 }
 for(let i=0;i<N*N;i++){
  const x=(i%N)/128-1,y=(i>>8)/128-1
  const d=Math.sqrt(x*x+y*y),f=heights[i]
  const a=clamp((.86-d+f*1.25)*2.3,0,1)
  data[i*4]=255*clamp(.47+f*1.55+(.47-d)*.38,0,1)
  data[i*4+1]=255*clamp(.5+(f-(heights[i+N*3]||0))*2.3,0,1)
  data[i*4+2]=255*clamp(1.12-d,0,1)
  data[i*4+3]=255*a*a*(3-2*a)*clamp((1-d)*3,0,1)
 }
 const tex=new T.DataTexture(data,N,N)
 tex.generateMipmaps=true;tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true
 return tex
}
const billboard=`
 attribute vec4 center,info;
 varying vec2 v;
 varying vec4 params;
 varying float g,away;
 uniform vec3 sun;
 void main(){
  vec4 mv=viewMatrix*vec4(center.xyz,1.);
  float s=sin(info.x),c=cos(info.x);
  v=uv;
  params=info;
  g=max(0.,dot(normalize(center.xyz-cameraPosition),sun));
  params.w*=smoothstep(3.5,13.,-mv.z)*(1.-smoothstep(210.,520.,-mv.z));
  vec2 offset=mat2(c,s,-s,c)*position.xy*center.w;
  away=clamp((info.z+offset.y*viewMatrix[1].y+offset.x*viewMatrix[1].x+1.6)/3.9,0.,1.);
  mv.xy+=offset;
  gl_Position=projectionMatrix*mv;
 }`
const dust=`
 varying vec2 v;varying vec4 params;varying float g,away;
 uniform sampler2D tex;
 void main(){
  vec4 density=texture2D(tex,v);
  float lit=.74-density.r*.54+density.g*.29+params.y+.18*g;
  vec3 col=mix(vec3(.36,.184,.103),vec3(1.,.796,.50),clamp(lit,0.,1.));
  col+=vec3(.225,.19,.146)*pow(g,5.)*(1.-density.r);
  col+=clamp(params.z*.006-.054,-.05,.07);
  gl_FragColor=vec4(col,density.a*params.w*(.15+.85*away));
 }`
export function plume(scene){
 const max=1260,rng=random(81),data=[],geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
 const create=()=>new T.InstancedBufferAttribute(new Float32Array(max*4),4).setUsage(T.DynamicDrawUsage)
 const center=create(),info=create()
 geo.setAttribute('center',center);geo.setAttribute('info',info)
 const cloud=new T.Mesh(geo,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{tex:{value:dustMap()},sun:{value:sun}},vertexShader:billboard,fragmentShader:dust}))
 cloud.frustumCulled=false;cloud.renderOrder=3;scene.add(cloud)
 // Maintain ballistic arcs in world coordinates so a sharp turn leaves a real wake.
 const count=4200,grain=new T.BufferGeometry(),pointsData=new Float32Array(count*4),velocity=new Float32Array(count*3)
 grain.setAttribute('velocity',new T.BufferAttribute(velocity,3).setUsage(T.DynamicDrawUsage))
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{now:{value:0}},vertexShader:`
  attribute vec3 velocity;attribute float born;
  uniform float now;
  varying float a,k;
  void main(){
   float t=now-born;
   vec3 p=position.xyz+velocity*t;p.y-=31.*t*t;
   vec4 mv=viewMatrix*vec4(p,1.);
   k=fract(velocity.y*45.17);
   a=(1.-smoothstep(.66,1.38,t))*smoothstep(.0,.03,t)*smoothstep(1.,6.,-mv.z)*step(.00001,born);
   gl_Position=projectionMatrix*mv;
   gl_PointSize=clamp((13.+68.*k)/max(1.,-mv.z),1.,5.5);
  }`,
  fragmentShader:`
  varying float k,a;
  void main(){
   vec2 uv=gl_PointCoord-.5;
   gl_FragColor=vec4(mix(vec3(.33,.13,.056),vec3(1.,.842,.59),k),a*(1.-smoothstep(.24,.5,length(uv)))*.88);
  }`})
 const pointBuffer=new T.InterleavedBuffer(pointsData,4).setUsage(T.DynamicDrawUsage)
 grain.setAttribute('position',new T.InterleavedBufferAttribute(pointBuffer,3,0))
 grain.setAttribute('born',new T.InterleavedBufferAttribute(pointBuffer,1,3))
 const pts=new T.Points(grain,mat)
 pts.frustumCulled=false;pts.renderOrder=4;scene.add(pts)
 let previous=-1,idx=0,gi=0
 return (race,t,cam)=>{
  if(previous>t||!t){data.length=0;pointsData.fill(0);idx=0;previous=-1;pointBuffer.needsUpdate=true}
  if(t-previous>.024&&t>0){
   const step=Math.min(.12,t-previous)
   for(const r of race.racers){
    if(r.v<3)continue
    const dist=Math.hypot(r.x-cam.position.x,r.z-cam.position.z)
    if(dist>395)continue
    const u=Math.sin(r.a-r.slip),c=Math.cos(r.a-r.slip),v=r.v/59
    const near=dist<145
    for(const sign of [-1,1]){
     const outside=r.drift&&Math.sign(r.turn)!==sign,scale=outside?1.8:r.drift?.72:1
     const burst=r.breach*1.45+(r.dive>.05&&r.dive<.9?.55:0),dive=r.dive>.9
     const size=dive?.63:scale+burst
     if(near&&!dive){
      const x=r.x+c*sign*8.2+u*.5,z=r.z+u*sign*8.2-c*.5
      const power=(6+rng()*8)*size*v
      data[idx]={x,z,y:altitude(x,z)+4.3,dx:c*sign*power+u*9,dz:u*sign*power-c*9,
       dy:(37+rng()*18)*size*Math.min(1.24,v),size,t,life:.48+rng()*.35,k:rng(),seed:rng(),base:0,spray:true}
      idx=(idx+1)%max
     }
     const num=(r.id===0?3:near?2:1)*Math.ceil(step/.052)
     for(let i=0;i<num;i++){
      const muzzle=near&&i%3===0&&!dive
      const lag=muzzle?-5.4+rng()*3:1.5+rng()*step*r.v+((i%3===1)?9:0)
      const side=sign*(dive?1.2:muzzle?2.2+rng()*4:6.2+rng()*1.6)
      const x=r.x+c*side-u*lag,z=r.z+u*side+c*lag,y=altitude(x,z)
      const power=(muzzle?7+rng()*11:6+rng()*9)*size*v
      data[idx]={x,z,y:y+(muzzle?.9:1.6),dx:c*sign*power-u*2,dz:u*sign*power+c*2,dy:(muzzle?11+rng()*13:19+rng()*22)*size*Math.min(1.33,v),
       size,t,muzzle,life:muzzle?.45+rng()*.29:1.24+rng()*1.44,k:rng(),seed:rng(),base:i%3===1?1:0}
      idx=(idx+1)%max
      if(near&&i<2){
       const grains=Math.floor((r.id?127:803)*step)
       for(let j=0;j<grains;j++){
        const lateral=sign*(3+rng()*12)*scale,forward=(rng()-.78)*25,off=rng()*9
        pointsData[gi*4]=x-u*off;pointsData[gi*4+1]=y+2.3
        pointsData[gi*4+2]=z+c*off;pointsData[gi*4+3]=t-rng()*step
        velocity[gi*3]=lateral*c+u*forward;velocity[gi*3+1]=size*(15+rng()*29)
        velocity[gi*3+2]=lateral*u-c*forward
        gi=(gi+1)%count
       }
      }
     }
    }
   }
   previous=t;pointBuffer.needsUpdate=true;grain.attributes.velocity.needsUpdate=true
  }
  let n=0
  for(const q of data){
   if(!q)continue
   const a=t-q.t,u=a/q.life
   if(u>=1||u<0)continue
   const height=(q.base?.37:q.muzzle?.6:1)*q.dy*a*(1-.84*u)
   const s=(q.spray?7+9*u:q.muzzle?(4.1+u*8+q.k*3):(7.5+Math.sqrt(u)*18+u*11+q.k*5))*Math.sqrt(q.size)
   center.setXYZW(n,q.x+q.dx*a*.74,q.y+height,q.z+q.dz*a*.74,s)
   info.setXYZW(n,q.k*6.283+(q.seed-.5)*u*3,Math.min(.17,height*.008)-.18*q.base,height+(q.spray?3.7:.38),(q.muzzle?.88:.62)*(1-u)**1.54)
   n++
  }
  mat.uniforms.now.value=t
  geo.instanceCount=n;info.needsUpdate=center.needsUpdate=true
 }
}
