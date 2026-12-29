import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {random,altitude as h,orbs,at,length,count,span} from './race.js'

export const sun=new T.Vector3(1,.255,.36).normalize()
export function noiseTex(){
 const rng=random(2471),size=512,arr=new Uint8Array(size*size*4)
 for(let i=0;i<arr.length;i+=4){
  arr[i]=rng()*255;arr[i+1]=rng()*255;arr[i+2]=rng()*255;arr[i+3]=255
 }
 const tex=new T.DataTexture(arr,size,size)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.generateMipmaps=true;tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true
 return tex
}

// Values in the custom materials are graded for display in sRGB. Horizontal
// layers of dust obscure low ridges faster than the summits behind them.
const atmosphere=`
 uniform sampler2D tex;
 uniform vec3 sun;
 uniform float time;
 varying vec3 pos;
 float valueAt(vec2 p){return texture2D(tex,p/512.).r;}
 float f(vec2 p){return .52*valueAt(p)+.27*valueAt(p*2.21)+.14*valueAt(p*4.63)+.07*valueAt(p*10.71);}
 vec3 air(float g){
   return mix(vec3(.906,.709,.523),vec3(1.,.86,.665),pow(g,3.));
 }
 vec3 haze(vec3 color,vec3 dir,float d){
   float g=max(0.,dot(dir,sun));
   float ridge=smoothstep(.01,.19,dir.y);
   vec3 fog=air(g)*(1.-ridge*.254);
   float band=1.-smoothstep(-12.,68.,pos.y);
   float mist=d*(.00183+.00143*band)*(1.+.37*pow(g,3.));
   float fade=1.-exp(-mist);
   fade=mix(fade,1.,smoothstep(675.,1060.,d)*(1.-ridge));
   return mix(color,fog,fade)+vec3(.151,.130,.097)*pow(g,14.)*(.42+.58*fade);
 }
`
function addSky(scene,uniforms){
 const sky=new T.Mesh(new T.SphereGeometry(2350,32,18),new T.ShaderMaterial({
  uniforms,side:T.BackSide,depthWrite:false,vertexShader:`
  varying vec3 pos;
  void main(){pos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:atmosphere+`
  void main(){
    vec3 d=normalize(pos);
    float g=max(0.,dot(d,sun)),v=max(d.y,0.);
    float a=distance(d,sun);
    vec2 p=d.xz/(v+.065)*vec2(1.35,2.7)+vec2(time*.018,0.);
    float c=f(p+.78*f(p*.83));
    float vein=f(3.38*p+1.25*c);
    float light=smoothstep(.37,.74,c*.79+vein*.21);
    vec3 sky=mix(vec3(.292,.329,.357),vec3(.514,.394,.334),pow(g,2.));
    vec3 cloud=mix(vec3(.55,.462,.38),vec3(.90,.731,.543),smoothstep(.34,.78,vein));
    sky=mix(sky,cloud,light*.79);
    vec3 col=mix(air(g),sky,1.-exp(-v*3.2));
    // Atmospheric scattering and a feathered photosphere.
    col+=vec3(.307,.252,.17)*pow(g,5.)*(.57+.43*light);
    col+=vec3(.43,.37,.294)*exp(-a*12.);
    col=mix(col,vec3(1.,.998,.941),1.-smoothstep(.036,.038,a));
    gl_FragColor=vec4(col,1.);
  }`
 }))
 sky.renderOrder=8
 scene.add(sky)
 return sky
}

const sandFrag=atmosphere+`
 varying vec3 n;
 varying float cover,wake;
 void main(){
   vec2 p=pos.xz;
   float d=distance(cameraPosition,pos);vec3 dir=normalize(pos-cameraPosition);
   vec3 normal=normalize(n);
   // Interlaced families of wind ripples separate into forks at the crests.
   float k=f(p*.036);
   float j=valueAt(p*.21);
   float bend=dot(p,vec2(.317,-.212));
   float w=dot(p,vec2(4.95,1.81))+sin(bend+6.*k)*2.94+19.*k+3.84*j+1.87*valueAt(p*.52);
   float q=w+5.1*valueAt(p*.044+12.)+1.21*sin(.27*p.y);
   float cutoff=1.-smoothstep(.68,3.25,fwidth(w));
   float r=mix(sin(w)+.43*sin(w*2.),sin(q)+.36*sin(q*2.),smoothstep(.21,.49,k));
   float disturbed=smoothstep(.04,.73,abs(wake));
   float crest=r*cutoff*(.77+.54*j)*(1.-disturbed*.61);
   float grain=texture2D(tex,p*.046).g-.5;
   float ridge=dot(normal,sun);
   float shadow=1.-smoothstep(.012,.83,cover);
   float diffuse=max(0.,ridge+.172*crest+.116*grain);
   float direct=smoothstep(-.061,.121,ridge+.164*crest)*shadow;
   float up=clamp(.5+pos.y*.034,0.,1.);
   vec3 low=mix(vec3(.346,.194,.145),vec3(.612,.411,.298),up*.52+k*.41);
   low+=crest*.038+.120*ridge;
   vec3 high=mix(vec3(.751,.456,.243),vec3(.979,.809,.554),smoothstep(-.05,.52,diffuse));
   vec3 nn=normalize(normal+vec3(.11*crest+grain*.32,0.,.046*crest));
   float glint=pow(max(0.,dot(reflect(dir,nn),sun)),13.);
   high+=vec3(.152,.181,.172)*glint;
   vec3 col=mix(low,high,direct);
   col+=(k-.5)*.131+grain*(.107+.136*disturbed)+min(0.,wake)*.061;
   vec2 gust=vec2(.018*p.x-.61*time,p.y*.14-.025*p.x);
   float drift=smoothstep(.68,.88,.6*valueAt(gust)+.4*valueAt(2.16*gust));
   float cotton=valueAt(p*.0069+vec2(.018*time,0.))*.73+valueAt(p*.014+vec2(.036*time,0.))*.27;
   col*=mix(vec3(.847,.851,.86),vec3(1.),smoothstep(.16,.56,cotton));
   col+=vec3(.056,.043,.038)*drift*cutoff;
   gl_FragColor=vec4(haze(col,dir,d),1.);
 }`

// The height atlas is shared by all dunes and every rider. A sparse list
// holds only disturbed texels, so wind erosion costs scale with trail length.
function sandWake(){
 const side=1024,half=side/2,rate=24
 const data=new Uint8Array(side*side).fill(128)
 const history=new Uint32Array(data.length)
 const track=new T.DataTexture(data,side,side,T.RedFormat)
 track.magFilter=track.minFilter=T.LinearFilter
 track.needsUpdate=true
 const active=[],heads=[]
 let previous=-1,lastRace
 function imprint(r,prev,tick,power){
  const vx=r.x-prev.x,vz=r.z-prev.z,len=Math.hypot(vx,vz)
  if(len<.23||len>27)return
  const dx=vx/len,dz=vz/len
  const x0=Math.max(0,Math.floor(half+(Math.min(r.x,prev.x)-17)*.5))
  const x1=Math.min(side-1,Math.ceil(half+(Math.max(r.x,prev.x)+17)*.5))
  const z0=Math.max(0,Math.floor(half+(Math.min(r.z,prev.z)-17)*.5))
  const z1=Math.min(side-1,Math.ceil(half+(Math.max(r.z,prev.z)+17)*.5))
  const dive=r.dive||0,drift=r.drift?r.turn:0
  for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
   const x=2*(i-half)+1,z=2*(j-half)+1,u=x-prev.x,v=z-prev.z
   const forward=u*dx+v*dz
   if(forward<-.5||forward>len+.5)continue
   const lateral=v*dx-u*dz
   const outside=-Math.sign(lateral)*drift
   const radius=8.53-1.27*dive+.43*Math.sin(.24*x+.11*z)+.29*Math.cos(.17*x-.36*z)
   const q=Math.abs(lateral)/radius
   if(q>1.83)continue
   const crest=Math.exp(-((q-1)**2)/.146)
   const trough=Math.min(1,Math.max(0,1.17-1.22*q*q))
   const amp=power*(1+.19*dive)*(.89+.11*Math.sin(.53*x+.29*z))
   const value=Math.round(64*amp*(crest*(1.46+.42*outside)-.79*trough))
   if(!value)continue
   const key=i+side*j
   if(!history[key])active.push(key)
   history[key]=((tick+1)<<8)|Math.max(0,Math.min(255,128+value))
  }
 }
 function advance(race,t){
  const tick=Math.max(0,Math.floor(t*rate))
  if(tick===previous&&race===lastRace)return
  if(tick<previous||race!==lastRace){
   data.fill(128);history.fill(0);active.length=heads.length=0;track.needsUpdate=true
  }
  const life=rate*(race.free?8.6:race.food?6.5:5.8)
  const mode=race.free?1:race.food?.79:.85
  for(const r of race.racers){
   const prev=heads[r.id]
   if(prev&&r.v>4)imprint(r,prev,tick,mode*(r===race.me?1:.87))
   const head=prev||(heads[r.id]={})
   head.x=r.x;head.z=r.z
  }
  let n=0
  if(active.length)track.needsUpdate=true
  for(let j=0;j<active.length;j++){
   const key=active[j],entry=history[key],age=(tick+1-(entry>>>8))/life
   if(age>=1){history[key]=0;data[key]=128;continue}
   const decay=(1-age*age*(3-2*age))*(.79+.21*Math.exp(-11*age))
   data[key]=128+Math.round(((entry&255)-128)*decay)
   active[n++]=key
  }
  active.length=n;previous=tick;lastRace=race
 }
 return {track,advance}
}

// Terrain and shadows share a grid oriented towards the light. One backwards
// sweep propagates the horizon of the sunlit side, including rock silhouettes.
let grid
function dunes(scene,uniforms,blocks){
 const N=960,size=N+1,step=2.66,tile=64,half=N/2
 const y=grid||new Float32Array(size*size)
 const c=sun.x/Math.hypot(sun.x,sun.z),s=sun.z/Math.hypot(sun.x,sun.z)
 if(!grid)for(let j=0;j<size;j++){
  const v=(j-half)*step
  for(let i=0;i<size;i++){
   const u=(i-half)*step
   y[i+j*size]=h(c*u-s*v,c*v+s*u)
  }
 }
 grid=y
 const horizon=new Float32Array(y)
 for(const {x,z,y:top,r} of blocks){
  const a=(x*c+z*s)/step+half,b=(z*c-x*s)/step+half
  const radius=Math.max(.72,r/step)
  for(let j=Math.max(0,Math.ceil(b-radius));j<=Math.min(N,b+radius);j++){
   const f=(j-b)/radius
   const i=Math.floor(a+radius*Math.sqrt(1-f*f))
   if(i<0||i>N)continue
   const k=i+j*size
   horizon[k]=Math.max(horizon[k],top-.24*r*f*f-r*.25)
  }
 }
 const fall=step*sun.y/Math.hypot(sun.x,sun.z)
 for(let j=0;j<size;j++){
  for(let k=j*size+N-1;k>=j*size;k--)horizon[k]=Math.max(horizon[k],horizon[k+1]-fall)
 }
 const shadeMap=new Uint8Array(y.length)
 for(let k=0;k<y.length;k++)shadeMap[k]=Math.min(255,(horizon[k]-y[k])*255)
 // Sunlight diffuses across the penumbra of each ridge and cliff.
 for(let j=1;j<N;j++)for(let i=1;i<N;i++){
  const k=j*size+i
  horizon[k]=shadeMap[k]*.64+.09*(shadeMap[k-1]+shadeMap[k+1]+shadeMap[k-size]+shadeMap[k+size])
 }
 const traces=sandWake()
 scene.userData.sandTrack=traces.track
 const material=new T.ShaderMaterial({uniforms:{...uniforms,tracks:{value:traces.track}},vertexShader:`
  uniform sampler2D tracks;
  attribute float shade;
  varying float cover,wake;
  varying vec3 pos,n;
  float offsetAt(vec2 p){return (texture2D(tracks,p).r*255.-128.)/64.;}
  void main(){
   pos=position;n=normal;cover=shade;
   vec2 st=position.xz/2048.+.5;
   vec2 du=vec2(1./1024.,0.);
   wake=offsetAt(st);
   pos.y+=wake;
   n.x-=(offsetAt(st+du)-offsetAt(st-du))*.25*n.y;
   n.z-=(offsetAt(st+du.yx)-offsetAt(st-du.yx))*.25*n.y;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
  }`,fragmentShader:sandFrag})
 const full=[],coarse=[]
 // Keep all four edge strips identical in both LODs. Interior vertices
 // of distant chunks can be skipped without opening cracks at the seam.
 for(const [inc,index] of [[1,full],[2,coarse]]){
  for(let j=0;j<tile;j+=inc)for(let i=0;i<tile;i+=inc){
   const a=j*(tile+1)+i,b=a+inc*(tile+1)
   if(inc===1||(i>0&&j>0&&i+inc<tile&&j+inc<tile))index.push(a,b,b+inc,a,b+inc,a+inc)
   else{
    const center=a+tile+2,border=[a]
    if(i===0)border.push(a+tile+1)
    border.push(b)
    if(j+inc===tile)border.push(b+1)
    border.push(b+inc)
    if(i+inc===tile)border.push(a+tile+1+inc)
    border.push(a+inc)
    if(j===0)border.push(a+1)
    for(let k=0;k<border.length;k++)index.push(center,border[k],border[(k+1)%border.length])
   }
  }
 }
 const dense=new T.Uint16BufferAttribute(full,1),sparse=new T.Uint16BufferAttribute(coarse,1)
 const chunks=[]
 for(let row=0;row<N;row+=tile)for(let col=0;col<N;col+=tile){
  const num=(tile+1)*(tile+1),g=new T.BufferGeometry()
  const position=new Float32Array(num*3),normal=new Int16Array(num*3),shade=new Uint8Array(num)
  let k=0
  for(let j=row;j<=row+tile;j++)for(let i=col;i<=col+tile;i++){
   const l=i+j*size,u=(i-half)*step,v=(j-half)*step
   const a=i>0&&i<N?(y[l-1]-y[l+1])/(2*step):0,b=j>0&&j<N?(y[l-size]-y[l+size])/(2*step):0
   position[k*3]=u*c-v*s;position[k*3+1]=y[l];position[k*3+2]=v*c+u*s
   normal[k*3]=Math.round((a*c-b*s)*16383)
   normal[k*3+1]=16383
   normal[k*3+2]=Math.round((a*s+b*c)*16383)
   shade[k]=i>0&&j>0&&i<N&&j<N?horizon[l]:0
   k++
  }
  g.setAttribute('position',new T.BufferAttribute(position,3))
  g.setAttribute('normal',new T.BufferAttribute(normal,3,true))
  g.setAttribute('shade',new T.BufferAttribute(shade,1,true))
  g.setIndex(dense)
  g.computeBoundingSphere()
  const o=new T.Mesh(g,material)
  scene.add(o);chunks.push(o)
 }
 return (cam,race,t)=>{
  traces.advance(race,t)
  for(const o of chunks){
   const g=o.geometry,d=cam.position.distanceTo(g.boundingSphere.center)
   o.visible=d<1120
   g.index=d>355?sparse:dense
  }
 }
}

// Clusters of stratified sandstone. The cap, softer neck and apron erode
// differently, so ledges persist across the faces of adjoining outcrops.
function stoneFields(scene,uniforms,blocks,arena){
 const rnd=random(5972),tau=Math.PI*2,patches=new Map()
 const route=Array.from({length:300},(_,i)=>at(i*length/300))
 const stone=new T.ShaderMaterial({uniforms,vertexShader:`
  attribute vec2 tint;
  varying vec3 pos,vn;
  varying vec2 stain;
  void main(){
   stain=tint;pos=position;vn=normal;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,fragmentShader:atmosphere+`
  varying vec3 vn;
  varying vec2 stain;
  void main(){
   vec3 norm=normalize(vn);
   vec3 faceN=normalize(cross(dFdx(pos),dFdy(pos)));
   vec3 n=normalize(mix(norm,faceN,.42));
   vec2 point=pos.xz+pos.y*vec2(.29,.73);
   point.y=mix(point.y,.71*pos.y+.34*pos.z,abs(norm.x));
   point.x=mix(point.x,.92*pos.y+.43*pos.x,abs(norm.z));
   float corrugation=f(vec2(dot(pos.xz,vec2(.63,.56)),pos.y*.16));
   float rough=f(point*.74+corrugation*1.36);
   float chip=f(point*2.53);
   float scatter=f(pos.xz*.085);
   float height=pos.y+scatter*2.3+rough*.77+.027*pos.x;
   float layer=.61*valueAt(vec2(height,1.))+.39*valueAt(vec2(height*3.8,2.));
   float chisel=smoothstep(.51,.78,rough*.47+chip*.17+corrugation*.36);
   float line=smoothstep(.49,.88,layer);
   n=normalize(n+vec3(.83*(rough-.51),layer*.42-.19,.62*(chip-.51)));
   float g=max(0.,dot(n,sun));
   float fill=.16*max(0.,n.y)+.15*min(0.,n.y);
   vec3 col=mix(vec3(.18,.096,.074)+fill,vec3(.746,.428,.218),sqrt(g));
   col*=mix(.67,1.17,stain.x)*(.55+.38*scatter+.37*layer+.24*chip-.46*line-.55*chisel);
   col+=vec3(.70,.40,.22)*pow(max(0.,n.y),3.)*.31;
   col=mix(vec3(.52,.285,.174),col,smoothstep(.01,.32,stain.y));
   vec3 dir=normalize(pos-cameraPosition);
   gl_FragColor=vec4(haze(col,dir,distance(cameraPosition,pos)),1.);
  }`
 })
 const profiles=[
  [[-.47,1.86],[.04,1.52],[.17,1.21],[.37,1],[.39,.96],[.43,1.05],[.8,.9],[.87,.77],[.92,.78],[.98,.6],[1,.31],[1.01,0]],
  [[-.65,1.85],[.02,1.57],[.21,1.08],[.29,.95],[.7,.66],[.74,.79],[.8,.65],[.92,.64],[1,.41],[1.02,0]],
  [[-.46,1.7],[.05,1.37],[.24,1.11],[.63,.91],[.81,1],[.92,.83],[.99,.71],[1,0]],
  [[-1,1.11],[0,1],[.68,.69],[1,.38],[1.01,0]]
 ]
 function shelf(x,z,r,H,type){
  const id=Math.floor(x/340)+'/'+Math.floor(z/340)
  if(!patches.has(id))patches.set(id,{position:[],tint:[],indices:[]})
  const {position,tint,indices}=patches.get(id)
  const base=h(x,z)-1.1,leanX=r*(rnd()-.5)*.45,leanZ=r*(rnd()-.5)*.34
  const sides=type===3?7:12,profile=profiles[type]
  const start=position.length/3,k=rnd()*tau,aspect=.63+rnd()*.45
  if(H>2)blocks.push({x:x+leanX,z:z+leanZ,y:base+H,r:r*(type===0?.8:.61)})
  const tone=.14+.68*rnd()
  for(let i=0;i<profile.length;i++){
   const [t,w]=profile[i]
   for(let j=0;j<sides;j++){
    const a=tau*j/sides
    const ridge=Math.sin(3*a+1.02*t+k)+.7*Math.sin(5*a-.4*t+2*k)+.3*Math.sin(8*a+.23*t+5*k)
    const scale=w*r*(1+.147*ridge+.091*(rnd()-.5))
    const step=Math.sin(7*a+k+3*t)*.014+.043*Math.cos(2*a+k)+.041*Math.sin(a-3*k)
    const tilt=step*Math.min(1,w*1.51)*Math.min(H,r*1.68)
    const u=x+leanX*t+scale*Math.cos(a+k),v=z+leanZ*t+scale*Math.sin(a+k)*aspect
    position.push(u,base+H*t+tilt,v)
    tint.push(tone+.19*ridge,t)
    if(i>0){
     const prev=start+(i-1)*sides,b=prev+j,c=prev+((j+1)%sides)
     indices.push(b,b+sides,c,b+sides,c+sides,c)
    }
   }
  }
 }
 function clear(x,z,r){
  if(arena)return Math.hypot(x,z)>792+1.86*r
  return !route.some(p=>(p.x-x)**2+(p.z-z)**2<(102+1.88*r)**2)
 }
 function cluster(x,z,r,H){
  if(!clear(x,z,r))return
  shelf(x,z,r*.81,H,rnd()<.55?0:1)
  const a=tau*rnd()
  for(let j=-4;j<=4;j++){
   if(!j)continue
   const d=j*.38*r,f=1-Math.abs(j)*.17
   const u=x+Math.cos(a)*d+(rnd()-.5)*r*.62,v=z+Math.sin(a)*d+(rnd()-.5)*r*.53
   const size=(.33+.5*rnd())*r*(.42+f)
   if(clear(u,v,size))shelf(u,v,size,H*f*(.65+.58*rnd()),rnd()<.5?1:2)
  }
 }
 for(let i=0;i<43;i++){
  const theta=i/43*tau,r=873+rnd()*322
  cluster(Math.cos(theta)*r,Math.sin(theta)*r,23+rnd()*60,29+rnd()**1.46*136)
 }
 if(!arena){
  for(let i=0;i<65;i++){
   const x=(rnd()-.5)*1590,z=(rnd()-.5)*1490
   cluster(x,z,21+rnd()*43,15+rnd()**1.55*69)
  }
  for(let i=0;i<42;i++){
   const p=at(rnd()*length,(rnd()<.5?-1:1)*(143+rnd()*79))
   cluster(p.x,p.z,9+rnd()*16,10+rnd()**2*26)
  }
  for(let i=0;i<50;i++){
   const p=at(rnd()*length,(rnd()<.5?-1:1)*(104+rnd()*55))
   for(let j=0;j<11;j++){
    const u=p.x+(rnd()-.5)*32,v=p.z+(rnd()-.5)*36,r=1.2+5.6*rnd()**2
    if(clear(u,v,r))shelf(u,v,r,r*(.47+rnd()),3)
   }
  }
 }
 for(const patch of patches.values()){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(patch.position,3))
  g.setAttribute('tint',new T.Float32BufferAttribute(patch.tint,2))
  g.setIndex(patch.indices);g.computeVertexNormals();g.computeBoundingSphere()
  scene.add(new T.Mesh(g,stone))
 }
}
// Fine sheets of windblown sand separate from the sharp lee crests. Their
// density is advected through stationary samples in world space, so the
// dust stays on the crest when the camera orbits.
function spindrift(scene,uniforms){
 const rng=random(161),billboards=[]
 for(let x=-900;x<900;x+=16)for(let z=-900;z<900;z+=31){
  const X=x+12*rng(),Z=z+28*rng(),y=h(X,Z)
  const up=y-h(X+11,Z+4),down=y-h(X-11,Z-4)
  if(up<.32||down<.32||rng()<.2)continue
  billboards.push(X,y,Z,rng())
 }
 const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
 geo.setAttribute('anchor',new T.InstancedBufferAttribute(new Float32Array(billboards),4))
 geo.instanceCount=billboards.length/4
 const material=new T.ShaderMaterial({
  uniforms,transparent:true,depthWrite:false,
  vertexShader:`
   attribute vec4 anchor;
   varying vec2 st;
   varying float seed,opacity,drift;
   uniform vec3 sun;
   void main(){
    st=uv-.5;
    seed=anchor.w;
    vec3 forward=normalize(cameraPosition-anchor.xyz);
    vec3 side=normalize(vec3(forward.z,0.,-forward.x));
    float d=length(cameraPosition-anchor.xyz);
    drift=dot(side,sun);
    opacity=smoothstep(13.,60.,d)*(1.-smoothstep(260.,570.,d));
    vec3 p=anchor.xyz+side*st.x*(56.+seed*68.)+vec3(0.,(st.y+.12)*(9.+seed*12.),0.);
    p.xz-=sun.xz*(8.+seed*7.);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   varying float seed,opacity,drift;
   varying vec2 st;
   uniform sampler2D tex;
   uniform float time;
   void main(){
    vec2 u=st*vec2(8.,3.)+seed*492.;
    u+=vec2(.97*drift,-.23)*time;
    float a=texture2D(tex,u/512.).r;
    float b=texture2D(tex,(u*2.46+a)/512.).g;
    float c=texture2D(tex,(u*5.49+b)/512.).b;
    float turbulence=a*.51+b*.31+c*.18;
    float height=st.y+.034;
    float shape=length(vec2(st.x,height*1.39+.61*(.51-turbulence)));
    float density=(1.-smoothstep(.06,.494,shape))*smoothstep(.12,.76,turbulence);
    gl_FragColor=vec4(1.,.817,.591,.49*opacity*density);
   }`
 })
 const mist=new T.Mesh(geo,material)
 mist.frustumCulled=false;mist.renderOrder=1;scene.add(mist)
}

export function buildWorld(scene,tex,arena=false){
 scene.fog=new T.FogExp2(0xefb77e,.00295)
 scene.add(new T.HemisphereLight(0xffe8cf,0xe49b64,1.65))
 const light=new T.DirectionalLight(0xffdfaa,3.2)
 light.position.copy(sun).multiplyScalar(250);scene.add(light)
 const uniforms={sun:{value:sun},tex:{value:tex},time:{value:0}},blocks=[]
 const sky=addSky(scene,uniforms)
 spindrift(scene,uniforms)
 stoneFields(scene,uniforms,blocks,arena)
 const raceObjects=arena?null:courseKit(scene,uniforms,blocks)
 const terrain=dunes(scene,uniforms,blocks)
 return (cam,race,t)=>{
  sky.position.copy(cam.position)
  uniforms.time.value=t
  terrain(cam,race,t)
  if(raceObjects)raceObjects(cam,race,t)
 }
}

// All architectural pieces of each marker share a single instanced draw.
function monument(marker){
 const parts=[]
 function add(g,material){
  g.setAttribute('kind',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(material),1))
  parts.push(g.index?g.toNonIndexed():g)
 }
 const drum=(a,b,y0,y1,m=0)=>add(new T.CylinderGeometry(b,a,y1-y0,8).rotateY(Math.PI/8).translate(0,(y0+y1)/2,0),m)
 if(marker){
  drum(1.1,.46,-1.8,3.84)
  drum(.685,.63,1.83,2.61,3)
  drum(.64,.64,2.61,2.8,1)
  drum(.64,.64,3.45,3.72,1)
  drum(.52,.38,3.72,4.25,2)
  drum(.41,0,4.25,4.95,1)
 }else{
  drum(6.6,5.26,-5,1.7)
  drum(5.3,4.7,1.7,2.35,1)
  drum(4.8,4.46,2.35,4.4)
  drum(4.46,4.35,4.4,4.65,2)
  drum(4.35,3.81,4.65,5.42,1)
  drum(3.82,2.12,5.42,26)
  drum(2.48,2.48,24.2,24.46,1)
  drum(2.48,2.48,24.46,24.77,2)
  drum(2.48,2.81,24.77,25.76)
  drum(2.84,2.84,25.76,26.25,1)
  drum(2.84,1.82,26.25,26.78)
  drum(1.83,1.83,26.78,27.5,1)
  drum(1.97,1.97,27.5,28.05,2)
  drum(2.21,1.4,28.05,29,1)
  for(let i=0;i<4;i++){
   const angle=Math.PI*.5*i
   add(new T.BoxGeometry(1.2,18,.23).rotateX(-.076).translate(0,14.8,2.803).rotateY(angle),1)
   add(new T.BoxGeometry(.43,18,.13).rotateX(-.076).translate(0,14.8,2.956).rotateY(angle),2)
   add(new T.BoxGeometry(1.32,5,1.3).rotateX(.39).translate(0,30.48,1.09).rotateY(angle),1)
  }
  add(new T.OctahedronGeometry(1.35).scale(1,2.65,1).translate(0,32.8,0),2)
  for(const s of [-1,1])add(new T.BoxGeometry(.98,5.1,.9).rotateZ(-.34*s).translate(2.76*s,31.97,0),0)
 }
 return mergeGeometries(parts)
}
function gateMaterial(uniforms){
 return new T.ShaderMaterial({uniforms,vertexShader:`
  attribute float kind;
  varying float materialId;
  varying vec3 pos,n;
  void main(){
   vec4 w=instanceMatrix*vec4(position,1.);
   pos=w.xyz;n=mat3(instanceMatrix)*normal;
   materialId=kind;
   gl_Position=projectionMatrix*viewMatrix*w;
  }`,fragmentShader:atmosphere+`
  varying float materialId;varying vec3 n;
  void main(){
   vec3 dir=normalize(pos-cameraPosition);
   vec3 N=normalize(n);
   vec2 p=vec2(dot(pos.xz,vec2(.79,.68)),pos.y);
   float grain=f(p*2.6);
   float light=max(0.,dot(N,sun));
   float reflection=pow(max(0.,dot(reflect(dir,N),sun)),9.);
   vec3 stone=vec3(.261,.186,.15)*(grain+.38)*(.88+light*.94);
   float seam=abs(fract(pos.y*.58+.03*grain)-.5);
   stone*=1.-.38*smoothstep(.475,.49,seam);
   vec3 gold=mix(vec3(.529,.271,.102),vec3(1.,.797,.419),light)*(.74+.51*grain)+reflection*.6;
   vec3 col=materialId<.5?stone:materialId<1.5?gold:materialId<2.5?vec3(1.,.898,.584):vec3(.67,.119,.043);
   gl_FragColor=vec4(haze(col,dir,length(pos-cameraPosition)),1.);
  }`})
}
function pennants(scene,uniforms,locations){
 const cloth=new T.PlaneGeometry(1,1,38,7).translate(.5,0,0)
 const red=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader:`
  varying vec2 v;
  varying vec3 pos;
  varying float shade;
  uniform float time;
  void main(){
   v=uv;
   vec3 p=position;
   p.x*=21.;p.y*=7.1;
   float wind=p.x*.72-time*7.7+p.y*.15+instanceMatrix[3].x;
   float wave=sin(wind*.58)*1.96+sin(wind)*.46+cos(wind*1.8)*.27;
   p.z+=wave*uv.x*1.57;
   p.y+=uv.x*(sin(p.x*.27-time*4.6)*1.37-2.17)+wave*.37*uv.x;
   p.x+=uv.x*(cos(wind)*.23+sin(wind*.58)*.48);
   shade=.91+uv.x*(.124*cos(wind*.58)+.084*cos(wind)+.046*sin(wind*1.8))+.061*sin(uv.y*24.+wave);
   vec4 w=instanceMatrix*vec4(p,1.);
   pos=w.xyz;
   gl_Position=projectionMatrix*viewMatrix*w;
  }`,fragmentShader:atmosphere+`
  varying vec2 v;varying float shade;
  void main(){
   float edge=1.-(.174-.348*abs(v.y-.5))-.064*valueAt(v*vec2(4.,81.));
   if(v.x>edge)discard;
   float b=abs(v.y-.5);
   float diamond=abs(v.x-.249)*3.+b;
   float braid=min(abs(b-.412)-.013,abs(b-.35)-.006);
   float motif=min(min(abs(diamond-.266)-.031,diamond-.111),braid);
   float gold=1.-smoothstep(-.003,.006,motif);
   vec3 col=mix(vec3(.724,.067,.017),vec3(1.,.753,.368),gold)*shade;
   col*=.91+valueAt(v*vec2(840.,320.))*.15;
   gl_FragColor=vec4(haze(col,normalize(pos-cameraPosition),distance(cameraPosition,pos)),1.);
  }`})
 const banners=new T.InstancedMesh(cloth,red,locations.length)
 scene.add(banners)
 return banners
}

function limitInstances(mesh,locations,range,radius,cloth=false){
 const items=locations.map(({x,y,z,angle,side})=>{
  const matrix=new T.Matrix4().makeRotationY(angle+(cloth&&side<0?Math.PI:0)).setPosition(x,y+(cloth?21.18:0),z)
  const bounds=new T.Sphere(new T.Vector3(x,y+(cloth?21:0),z),radius)
  return {matrix,bounds}
 })
 mesh.frustumCulled=false
 return (cam,frustum)=>{
  let count=0
  for(const {matrix,bounds} of items){
   if(cam.position.distanceToSquared(bounds.center)>range*range||!frustum.intersectsSphere(bounds))continue
   mesh.setMatrixAt(count++,matrix)
  }
  mesh.count=count
  mesh.instanceMatrix.needsUpdate=true
 }
}

function markerShadows(scene,marks){
 const position=[],indices=[],alpha=[]
 const c=sun.x/Math.hypot(sun.x,sun.z),s=sun.z/Math.hypot(sun.x,sun.z)
 for(const {x,y,z} of marks){
  for(let j=0;j<=11;j++){
   const u=j/11,d=u*21-1,X=x-d*c,Z=z-d*s
   const center=h(X,Z)
   const clip=Math.min(1,Math.max(0,(y+5-center-d*.24)*1.36))
   const shade=(j?1:0)*clip*(1-u**3)*.42
   const w=1.41-u*.78
   for(let i=-1;i<=1;i++){
    const a=X-i*w*s,b=Z+i*w*c
    const n=position.length/3
    position.push(a,h(a,b)+.16,b);alpha.push(i?0:shade)
    if(j&&i!==-1)indices.push(n-4,n-3,n,n-4,n,n-1)
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(position,3))
 g.setAttribute('alpha',new T.Float32BufferAttribute(alpha,1));g.setIndex(indices)
 const mesh=new T.Mesh(g,new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`
   attribute float alpha;varying float a;
   void main(){
    a=alpha*(1.-smoothstep(65.,180.,distance(cameraPosition,position)));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying float a;
   void main(){gl_FragColor=vec4(.254,.119,.069,a);}`
 }))
 mesh.material.forceSinglePass=true
 scene.add(mesh)
}
function courseKit(scene,uniforms,blocks){
 const gatesAt=[],stakesAt=[],material=gateMaterial(uniforms)
 const pylons=new T.InstancedMesh(monument(false),material,count*2)
 const stakes=new T.InstancedMesh(monument(true),material,count*16)
 for(let i=0;i<count;i++)for(const side of [-1,1]){
  const {x,z,a}=at(span*i,side*54),y=h(x,z)
  blocks.push({x,z,y:y+31,r:2.44},{x,z,y:y+17,r:3.35})
  gatesAt.push({x,y,z,angle:-a,side})
 }
 for(let i=0;i<count*16;i++){
  const {x,z,a}=at((Math.floor(i/2)+.5)*span/8,i%2?55:-55),y=h(x,z)
  stakesAt.push({x,y,z,angle:-a})
 }
 scene.add(pylons,stakes)
 const flags=pennants(scene,uniforms,gatesAt)
 const cullGates=limitInstances(pylons,gatesAt,650,45)
 const cullStakes=limitInstances(stakes,stakesAt,347,7)
 const cullFlags=limitInstances(flags,gatesAt,650,45,true)
 const frustum=new T.Frustum(),matrix=new T.Matrix4()
 markerShadows(scene,stakesAt)
 const showCrystals=crystalField(scene,orbs.length)
 const all=orbs.map(o=>({...o,y:h(o.x,o.z)+7}))
 return (cam,race,t)=>{
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  cullStakes(cam,frustum);cullFlags(cam,frustum);cullGates(cam,frustum)
  const near=all.filter((p,i)=>{
   const k=i+Math.round((race.me.s/span*3-i)/orbs.length)*orbs.length
   return k>=0&&k<count*6&&!race.taken.has(k)
  })
  showCrystals(near,t,cam)
 }
}

export function crystalField(scene,capacity){
 const gems=new T.InstancedMesh(new T.OctahedronGeometry(1.86),new T.ShaderMaterial({
  vertexShader:`
   varying float glow;
   varying vec3 tint;
   void main(){
    vec4 p=instanceMatrix*vec4(position,1.);
    vec3 n=normalize(mat3(instanceMatrix)*normal);
    glow=.64+.36*n.x+.15*n.z+.15*n.y;
    tint=mix(vec3(1.,.489,.077),vec3(1.,.968,.727),smoothstep(.36,1.,glow));
    gl_Position=projectionMatrix*viewMatrix*p;
   }`,fragmentShader:`
   varying vec3 tint;
   void main(){gl_FragColor=vec4(tint,1.);}
  `}),capacity)
 const ring=new T.InstancedMesh(new T.TorusGeometry(3.21,.084,5,32),new T.MeshBasicMaterial({color:0xffecab}),capacity)
 const halo=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`
   varying vec2 st;
   void main(){
    st=uv-.5;
    vec4 mv=viewMatrix*vec4(instanceMatrix[3].xyz,1.);
    mv.xy+=position.xy*instanceMatrix[0].x;
    gl_Position=projectionMatrix*mv;
   }`,fragmentShader:`
   varying vec2 st;
   void main(){
    float r=length(st);
    float ray=exp(-94.*abs(st.y))*exp(-abs(st.x)*8.2);
    float light=exp(-r*9.)*.97+ray*.61;
    gl_FragColor=vec4(1.,.64,.14,max(0.,light-.014));
   }`}),capacity)
 const parts=[gems,ring,halo]
 parts.forEach(o=>{o.frustumCulled=false;scene.add(o)})
 const d=new T.Object3D()
 return (points,t,cam)=>{
  let j=0
  for(const p of points){
   if(j>=capacity)break
   if(Math.abs(p.x-cam.position.x)>405||Math.abs(p.z-cam.position.z)>405)continue
   const dist=Math.hypot(p.x-cam.position.x,p.z-cam.position.z)
   if(dist>405)continue
   const flicker=Math.sin(t*3+p.x*.26+p.z*.19)
   const y=(p.y??h(p.x,p.z)+7)+.66*flicker
   d.position.set(p.x,y,p.z)
   d.rotation.set(0,t*2+p.x*.44,0)
   d.scale.set(1,1.57,1);d.updateMatrix();gems.setMatrixAt(j,d.matrix)
   d.quaternion.copy(cam.quaternion);d.scale.setScalar(1);d.updateMatrix();ring.setMatrixAt(j,d.matrix)
   d.rotation.set(0,0,0);d.scale.setScalar(21+2*flicker);d.updateMatrix();halo.setMatrixAt(j,d.matrix)
   j++
  }
  for(const o of parts){o.count=j;o.instanceMatrix.needsUpdate=true}
 }
}
export function radial(){
 const c=document.createElement('canvas');c.width=c.height=128
 const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64)
 for(const [p,a] of [[0,1],[.19,.66],[.47,.2],[1,0]])g.addColorStop(p,'rgba(255,255,255,'+a+')')
 ctx.fillStyle=g;ctx.fillRect(0,0,128,128);return new T.CanvasTexture(c)
}
