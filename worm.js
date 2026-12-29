import * as T from 'three'
import {clamp,mix,surface,altitude,random} from './race.js'
import {sun} from './world.js'
import {rider} from './rider.js'

const TAU=2*Math.PI
const v3=(...args)=>new T.Vector3(...args)
const attr=(a,n)=>new T.Float32BufferAttribute(a,n)
const {sin,cos,abs,pow}=Math
const spacing=4.4,seat=spacing*2.5,knots=81
const colors=[
 [1.04,.98,.94],[.81,.88,.94],[1.13,1.1,.96],[.91,.79,.75],
 [.74,.77,.85],[1.21,1.2,1.21],[.81,.78,.73],[1.07,.94,.81]
]

// Each ring has a heavy front shoulder and an undercut lip. Vary both the
// extent of the lip and the length of each segment around the circumference.
const profile=[
 [0,6.97,.20],[.026,7.07,.40],[.068,7.44,.61],[.126,7.76,.86],
 [.223,7.97,.99],[.38,8.08,1],[.54,8.13,1],[.71,8.02,.99],
 [.83,7.92,.93],[.91,7.8,.78],[.95,7.66,.62],[.973,7.41,.39],
 [.988,7.15,.25]
]
const shellCache=[]
function carapace(detail){
 if(shellCache[detail])return shellCache[detail]
 const pos=[],uv=[],idx=[],shade=[],rows=[]
 const arc=detail?128:40
 for(let i=0;i<=33;i++){
  const steps=i===33?[0]:detail&&i<7?[0,1,2,3,4,5,6,7,8,9,10,11,12]:[0,2,4,6,8,10,12]
  for(const k of steps){
   const [u,r,occlusion]=profile[k],s=(i+u)*spacing
   rows.push({s,n:pos.length/3})
   for(let j=0;j<=arc;j++){
    const a=(j/arc-.5)*TAU
    const flank=.068*sin(6*a+s*.19)+.09*cos(11*a-s*.08)+.046*sin(23*a-.65*s)
    const scute=.5+.5*cos(16*a+.59*sin(5*a)+s*.09)
    const grit=.026*cos(37*a+.78*s)+.03*sin(44*a+2*s)
    const irregular=.20*sin(5*a+.22*s)+.13*cos(12*a-.15*s)+.065*sin(28*a+.04*s)
    const wear=s<.01?0:Math.min(1,s*.52)
    const radius=i===0?mix(7.36,r,Math.min(1,u*2.8))+(flank+.12*scute+grit)*wear:
        r+flank+grit+.081*(scute-.5)+.076*sin(s*1.4+a*3)
    pos.push(radius*sin(a),radius*cos(a),s+wear*(irregular+scute*.19))
    uv.push(a*8,s)
    shade.push(i===0?mix(.82,occlusion,Math.min(1,u*4)):occlusion)
    if(j&&rows.length>1){
     const b=pos.length/3-1
     idx.push(b-arc-2,b-1,b,b-arc-2,b,b-arc-1)
    }
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',attr(pos,3));g.setAttribute('uv',attr(uv,2))
 g.setAttribute('ao',attr(shade,1));g.setIndex(idx);g.computeVertexNormals()
 shellCache[detail]={g,arc,rows,pos:g.attributes.position.array}
 return shellCache[detail]
}

// Bake a seamless field of broken scales and mineral grain. Store tangent
// slopes, cavity darkening and tone together so the mip chain softens with
// distance and speed rather than sparkling in the grazing-angle light.
let weather
function weatheredSkin(){
 if(weather)return weather
 const rng=random(685),N=512,mask=N-1
 const height=new Float32Array(N*N)
 const data=new Uint8Array(N*N*4)
 const stride=128
 const lattice=Float32Array.from({length:stride*stride},rng)
 function noise(x,y,m){
  const i=Math.floor(x),j=Math.floor(y),a=i&m,b=(i+1)&m,c=(j&m)*stride,d=((j+1)&m)*stride
  let u=x-i,v=y-j
  u*=u*(3-2*u);v*=v*(3-2*v)
  return mix(mix(lattice[c+a],lattice[c+b],u),mix(lattice[d+a],lattice[d+b],u),v)
 }
 const cx=Float32Array.from({length:1024},rng),cy=Float32Array.from({length:1024},rng)
 function vein(x,y){
  const i=Math.floor(x),j=Math.floor(y)
  let nearest=10,second=10
  for(let v=j-1;v<=j+1;v++){
   for(let u=i-1;u<=i+1;u++){
    const k=(v&31)*32+(u&31)
    const dx=x-u-cx[k],dy=y-v-cy[k],d=dx*dx+dy*dy
    if(d<nearest){second=nearest;nearest=d}
    else if(d<second)second=d
   }
  }
  return Math.sqrt(second)-Math.sqrt(nearest)
 }
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const i=y*N+x,u=x/N,v=y/N
  const a=noise(8*u,8*v,7),b=noise(16*u,16*v,15),c=noise(32*u,32*v,31)
  const d=noise(64*u,64*v,63),e=noise(128*u,128*v,127)
  const f=noise(256*u,256*v,127),g=noise(512*u,512*v,127)
  const h=rng()
  const dx=32*u+b*.68+c*.36+d*.22+e*.081+f*.06+g*.036
  const dy=32*v+a*.88+b*.52+c*.32+d*.12+e*.13+f*.059+g*.031
  const cracks=vein(dx,dy)
  const split=clamp(cracks*12,0,1),pore=clamp(cracks*4,0,1)
  const grain=.35*e+.31*f+.23*g+.11*h
  const bed=.47*a+.27*b+.17*c+.09*d
  const erosion=clamp(.7*bed+.63*grain-.31,0,1)
  const chip=(.24+.7*erosion)*(1.-pore)
  height[i]=.4*a+.29*b+.18*c+.12*d+.13*grain-.095*chip-.048*(1-split)*erosion
  data[i*4+2]=clamp((1.-.76*chip)*(.81+.38*grain),0,1)*255
  data[i*4+3]=clamp(.11*bed+.27*grain+.65*erosion+.076*h,0,1)*255
 }
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const k=(y*N+x)*4
  data[k]=clamp(128+1240*(height[y*N+((x-1)&mask)]-height[y*N+((x+1)&mask)]),0,255)
  data[k+1]=clamp(128+1190*(height[((y-1)&mask)*N+x]-height[((y+1)&mask)*N+x]),0,255)
 }
 const tex=new T.DataTexture(data,N,N)
 tex.generateMipmaps=true;tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;tex.needsUpdate=true
 return weather=tex
}

const fog=`
 uniform vec3 sun;
 vec3 haze(vec3 col,vec3 world){
   vec3 ray=world-cameraPosition;
   float d=length(ray),g=max(0.,dot(sun,ray/max(d,.01)));
   vec3 dust=mix(vec3(.94,.69,.445),vec3(1.,.869,.636),pow(g,4.));
   return mix(col,dust,1.-exp(-d*.0029))+vec3(.072,.039,.018)*pow(g,12.);
 }
`
function hideMaterial(tex,spine,id){
 return new T.ShaderMaterial({
  uniforms:{skin:{value:weatheredSkin()},tex:{value:tex},spine:{value:spine},sun:{value:sun},
   tint:{value:v3(...colors[id%colors.length])},shadowRay:{value:v3()},bend:{value:0}},
  vertexShader:`
   uniform sampler2D spine;
   attribute float ao;
   varying vec3 pos,N,tangent;
   varying vec2 p;
   varying float shelter;
   mat4 frameAt(int i) {
     return mat4(texelFetch(spine,ivec2(0,i),0),texelFetch(spine,ivec2(1,i),0),
                 texelFetch(spine,ivec2(2,i),0),texelFetch(spine,ivec2(3,i),0));
   }
   void main(){
    float k=position.z*.5;
    mat4 a=frameAt(int(k)),b=frameAt(int(k)+1);
    mat4 m=a+(b-a)*fract(k);
    pos=(m*vec4(position.xy,0.,1.)).xyz;
    N=normalize(mat3(m)*normal);p=uv;
    tangent=normalize(mat3(m)*vec3(position.y,-position.x,0.));
    shelter=ao;
    gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
   }`,
  fragmentShader:fog+`
   uniform sampler2D tex,skin;
   uniform vec3 tint,shadowRay;
   uniform float bend;
   varying vec3 pos,N,tangent;
   varying vec2 p;
   varying float shelter;
   float noise(vec2 u){return texture2D(tex,u/512.).r;}
   float line(vec2 x,vec2 a,vec2 b,float width,float softness){
     vec2 v=b-a;
     float d=length(x-a-v*clamp(dot(x-a,v)/(dot(v,v)+.0001),0.,1.));
     return 1.-smoothstep(width,width+softness,d);
   }
   // Project an articulated silhouette over the back. Its length is limited
   // because the worm curves away from the ground plane on long shadows.
   float riderShade(vec2 x){
     if(abs(x.x)>13.||abs(x.y)>13.)return 1.;
     vec2 ray=-shadowRay.xz/max(.32,shadowRay.y);
     vec2 hips=ray*1.43+vec2(bend*.45,.08);
     vec2 shoulders=ray*2.46+vec2(bend*.8,-.12);
     vec2 head=ray*3.24+vec2(bend*.96,-.28);
     float contact=0.,body=0.;
     for(int i=0;i<2;i++){
       float j=float(i)*2.-1.;
       vec2 feet=vec2(.79,.32)*j;
       contact=max(contact,line(x,feet,feet-vec2(0.,.12),.073,.35));
       body=max(body,line(x,feet,hips+vec2(j*.24,0.),.095,.23));
       body=max(body,line(x,shoulders+vec2(j*.5,0.),shoulders+vec2(j*.82,-.62),.05,.34));
     }
     body=max(body,line(x,hips,shoulders,.37,.39));
     body=max(body,line(x,shoulders,head,.18,.36));
     return (1.-contact*.77)*(1.-body*.56*smoothstep(.02,.23,shadowRay.y));
   }
   void main(){
    vec3 V=normalize(cameraPosition-pos);
    vec2 q=p/vec2(7.18,5.7);
    vec4 grain=texture2D(skin,q);
    vec4 layer=texture2D(skin,q*vec2(2.86,3.77)+.544);
    vec2 incision=texture2D(tex,p*vec2(.021,.089)).xy-.5;
    vec2 slopes=(grain.xy-.5)*.96+(layer.xy-.5)*.53+incision*.29;
    vec3 base=normalize(N),y=normalize(cross(tangent,base));
    vec3 n=normalize(base+normalize(tangent)*slopes.x+y*slopes.y);
    float lit=max(0.,dot(n,sun)),facing=clamp(dot(n,V),.0,1.);
    float edge=pow(1.-facing,3.);
    float spec=pow(max(0.,dot(n,normalize(V+sun))),32.);
    float fleck=noise(p*.84)+.61*incision.y;
    float patina=grain.a*.57+.24*layer.a+.19*fleck;
    float sand=smoothstep(.50,.762,patina);
    float occlusion=(grain.z*.88+.12)*(layer.z*.45+.55);
    vec3 stone=mix(vec3(.142,.091,.058),vec3(.49,.359,.25),patina);
    stone=mix(stone,vec3(.69,.477,.301),sand*.58)*tint;
    float cavity=mix(.72,1.,clamp(n.y,0.,1.));
    vec3 color=stone*cavity*(.74+lit*.87);
    color+=vec3(1.,.704,.368)*(.383*spec+.236*edge*(.25+lit));
    color*=occlusion*shelter;
    color*=riderShade(p-vec2(0.,11.));
    gl_FragColor=vec4(haze(color,pos),1.);
   }`
 })
}

// Pregenerate the lip, muscular throat rings and each recurved tooth in
// one mesh. The vertex shader flexes tissue and teeth around the throat.
const muzzleCache=[]
function muzzleGeometry(detail){
 if(muzzleCache[detail])return muzzleCache[detail]
 const rng=random(684),p=[],color=[],ix=[],part=[]
 function vertex(a,r,z,col,k){
  p.push(sin(a)*r,cos(a)*r,z);color.push(...col);part.push(k)
 }
 function stitch(j,k,n){
  if(!j||!k)return
  const b=p.length/3-1
  ix.push(b-n-2,b,b-1,b-n-2,b-n-1,b)
 }
 const shell=[.31,.214,.146],horn=[.57,.34,.172],gum=[.365,.127,.064],bite=[.157,.054,.026]
 const profile=[
  [7.18,.63,shell],[7.36,0,shell],[7.42,-.79,shell],[7.26,-1.36,horn],
  [7.04,-1.59,shell],[6.71,-1.68,shell],[6.54,-1.69,horn],[6.4,-1.45,gum],
  [6.29,-1.08,gum],[6.12,-.53,bite],[6.03,.19,bite],[5.87,.38,gum],
  [5.65,.42,gum],[5.48,.81,bite],[5.32,1.72,bite],[5.02,2.15,gum],
  [4.89,2.32,gum],[4.62,2.7,bite],[4.34,3.85,bite],[4.25,4.1,gum],
  [4.01,4.19,gum],[3.63,4.85,bite],[3.21,5.9,bite],[2.7,6.49,bite],[0,7.85,[0,0,0]]]
 const arc=detail?224:80
 for(let i=0;i<profile.length;i++){
  const [radius,z,c]=profile[i]
  for(let j=0;j<=arc;j++){
   const a=j/arc*TAU
   const lamella=.5+.5*cos(a*16+.51*sin(5*a))
   const fold=.19*lamella+.066*sin(27*a+.85*z)+.023*sin(74*a)+.052*cos(11*a-.83*z)
   const gain=i===1?0:i>6?.55:1
   const dr=fold*gain,dz=-(lamella*.39+.18*sin(7*a)+.07*cos(38*a+z))*gain
   const value=(.5+.62*lamella)*(.78+rng()*.32)*Math.min(1,radius/5.7)
   vertex(a,radius?radius+dr:0,z+dz,c.map(n=>n*value),i<7?0:1);stitch(j,i,arc)
  }
 }
 const n=detail?6:4,steps=detail?6:3
 const rows=[[6.57,-1.01,1.98,92,.222],[6.10,-.17,1.58,115,.143],
             [5.68,.56,1.46,108,.137],[5.04,2.12,1.42,87,.129],[4.26,4.02,1.36,78,.126]]
 for(let row=0;row<(detail?5:3);row++){
  const [root,base,height,count,width]=rows[row]
  for(let i=0;i<count;i++){
   const a=(i+.31*rng())/count*TAU
   const h=height*(.58+.59*rng()+.17*cos(5*a+row)),w=width*(.71+.4*rng())
   const skew=(rng()-.5)*.09
   const depth=base-rng()*.23-.22*cos(16*a+.4)
   const tint=(.67+rng()*.36)*(row===0?1:.82-row*.106)
   for(let k=0;k<=steps;k++){
    const f=k/steps
    const radius=root-h*(f*.5+.44*f*f)
    const z=depth-h*(1.23*f-.85*f*f)
    const thick=w*pow(1-f,.83)
    const c=[mix(.48,1.,f),mix(.224,.882,f),mix(.09,.625,f)]
    for(let j=0;j<=n;j++){
     const b=TAU*j/n
     vertex(a+skew*f*f+sin(b)*thick/radius,radius+thick*cos(b)*(.92-f),z-thick*cos(b)*(.42+.6*f),c.map(x=>x*tint),2+f)
     stitch(j,k,n)
    }
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',attr(p,3));g.setAttribute('pigment',attr(color,3));g.setAttribute('part',attr(part,1))
 g.setIndex(ix);g.computeVertexNormals()
 muzzleCache[detail]=g;return g
}
function jaws(scene,tex,id){
 const mat=new T.ShaderMaterial({
  uniforms:{skin:{value:weatheredSkin()},tex:{value:tex},sun:{value:sun},time:{value:0},flare:{value:0}},
  side:T.DoubleSide,
  vertexShader:`
    uniform float time,flare;
    attribute vec3 pigment;
    attribute float part;
    varying vec3 pos,n,albedo;
    varying float material;
    varying vec3 local;
    void main(){
      vec3 p=position;
      float theta=atan(p.x,p.y+.00001);
      float flex=.016*sin(3.*theta-time*3.1+p.z*.2)+.022*sin(time*4.+p.z*.72)+flare*.068;
      p.xy*=1.+flex*smoothstep(.01,1.22,-p.z+max(p.z,0.)*2.);
      p.z+=smoothstep(1.9,3.,part)*(.15*sin(6.*theta+time*4.)-.52*flare);
      local=position;pos=(modelMatrix*vec4(p,1.)).xyz;n=mat3(modelMatrix)*normal;
      albedo=pigment;material=part;
      gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
    }`,
  fragmentShader:fog+`
    uniform sampler2D tex,skin;
    varying vec3 pos,n,albedo;
    varying float material;
    varying vec3 local;
    void main(){
      vec3 v=normalize(cameraPosition-pos);
      vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
      vec2 q=local.xy+vec2(.27,.54)*local.z;
      q+=.03*texture2D(tex,q*.032).xy;
      vec4 rock=texture2D(skin,q*.22);
      float grain=(rock.a-.5)*.91+(rock.b-.83)*.74;
      float tooth=step(1.9,material);
      N=normalize(N+vec3(rock.xy-.5,0.)*(.95-.72*tooth));
      float diff=max(0.,dot(N,sun));
      float spec=pow(max(0.,dot(N,normalize(v+sun))),22.);
      float back=max(0.,-dot(v,sun));
      vec3 light=albedo*(.67+.64*diff+grain*(1.-tooth*.43)+.26*tooth*back);
      light+=vec3(1.,.735,.42)*spec*(.14+tooth*.22);
      light*=1.-.86*smoothstep(-.7,6.6,local.z);
      gl_FragColor=vec4(haze(light,pos),1.);
    }`
 })
 const head=new T.Mesh(muzzleGeometry(id?0:1),mat)
 scene.add(head)
 return head
}

// Continuous cast-shadow ribbon follows both the body and the local relief.
function makeShadow(scene,id){
 const rows=id?30:46,cols=id?10:14,g=new T.BufferGeometry(),idx=[]
 const pos=attr(new Float32Array(rows*cols*3),3),alpha=attr(new Float32Array(rows*cols),1)
 for(let i=1;i<rows;i++)for(let j=1;j<cols;j++){
  const k=i*cols+j
  idx.push(k-cols-1,k-1,k,k-cols-1,k,k-cols)
 }
 g.setAttribute('position',pos);g.setAttribute('opacity',alpha);g.setIndex(idx)
 const m=new T.ShaderMaterial({
  uniforms:{jaw:{value:new T.Matrix4()},tracks:{value:scene.userData.sandTrack}},
  transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  vertexShader:`
   attribute float opacity;
   varying float shade;
   uniform mat4 jaw;
   uniform sampler2D tracks;
   varying vec3 local;
   void main(){
    shade=opacity;
    vec3 p=position;
    p.y+=max(0.,(texture2D(tracks,p.xz/2048.+.5).r*255.-128.)/64.)+.12;
    local=(jaw*vec4(p,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }
  `,
  fragmentShader:`
   varying float shade;
   varying vec3 local;
   void main(){
    // Shade the sand caught between rows of teeth, with a soft penumbra
    // extending just past the mouth, even as the head pitches over a ridge.
    float mouth=(1.-smoothstep(5.6,8.3,length(local.xy)))
               *smoothstep(-4.,.25,local.z)*(1.-smoothstep(7.,13.,local.z))
               *smoothstep(.0,.32,shade);
    vec3 tint=mix(vec3(.20,.076,.033),vec3(.075,.031,.022),mouth);
    gl_FragColor=vec4(tint,mix(shade,.98,mouth));
   }`
 })
 const surface=new T.Mesh(g,m);surface.boundingSphere=new T.Sphere();surface.renderOrder=-1;scene.add(surface)
 const right=v3(),center=v3(),next=v3()
 return {surface,update(axes,end,range){
  const strength=.66*(1-clamp((range-110)/198,0,1))
  surface.visible=strength>.01
  if(!surface.visible)return
  m.uniforms.jaw.value.copy(axes[0]).invert()
  for(let i=0;i<rows;i++){
   const z=i/(rows-1)*(end+18)-18,k=clamp(z*.5,0,knots-2),a=axes[k|0],b=axes[(k|0)+1]
   center.setFromMatrixPosition(a).lerp(next.setFromMatrixPosition(b),k%1)
   right.setFromMatrixColumn(a,0);right.y=0;right.normalize()
   if(z<0)center.addScaledVector(next.setFromMatrixColumn(a,2),z)
   const above=center.y-altitude(center.x,center.z)
   const visibility=clamp((above+8)/8,0,1)*clamp((z+18)/14,0,1)*clamp((end-z)/26,0,1)
   const radius=1-.66*pow(Math.max(0,z)/end,3)
   const sweep=right.dot(sun)
   const spread=(13+8*abs(sweep))*radius
   const reach=3+5*clamp((z+3)/17,0,1)
   for(let j=0;j<cols;j++){
    const f=2*j/(cols-1)-1
    const w=spread*f
    const x=center.x+right.x*w-sun.x*reach*radius,z2=center.z+right.z*w-sun.z*reach*radius
    const y=altitude(x,z2)
    const a=i*cols+j
    pos.setXYZ(a,x,y+.37,z2)
    const contact=clamp(1-Math.abs(z)/12,0,1)*clamp(1-abs(f)*1.6,0,1)
    alpha.setX(a,strength*visibility*(1-pow(abs(f),2.4))*(1+.45*contact))
   }
  }
  pos.needsUpdate=alpha.needsUpdate=true
 }}
}
export function makeWorm(scene,tex,id){
 const {g,arc,rows,pos}=carapace(id?0:1)
 const data=new Float32Array(knots*16)
 const spine=new T.DataTexture(data,4,knots,T.RGBAFormat,T.FloatType)
 const material=hideMaterial(tex,spine,id)
 const body=new T.Mesh(g,material)
 body.boundingSphere=new T.Sphere();scene.add(body)
 const pilot=rider(scene,id),mount=pilot.group
 const head=jaws(scene,tex,id),shadow=makeShadow(scene,id)
 const path=Array.from({length:knots},()=>v3())
 const center=path.map(()=>v3()),axes=path.map(()=>new T.Matrix4())
 const euler=new T.Euler(),rotation=new T.Quaternion(),sc=v3()
 const tangent=v3(),right=v3(),basis=new T.Matrix4(),inverse=new T.Matrix4()
 const sample=(s,B)=>{
  const k=clamp(s*.5,0,knots-2)
  const i=k|0,t=k-i
  const a=axes[i].elements,b=axes[i+1].elements
  for(let j=0;j<16;j++)B.elements[j]=mix(a[j],b[j],t)
  return B
 }
 // The CPU samples the very same posed triangles used by the GPU. Feet and
 // grapples stay on the shell while it twists vertically and through turns.
 function pointAt(x,z){
  const j=arc*(.5+Math.asin(clamp(x/8.05,-1,1))/TAU),s=seat+z
  let i=0
  while(i<rows.length-2&&rows[i+1].s<=s)i++
  const u=j%1,v=clamp((s-rows[i].s)/(rows[i+1].s-rows[i].s),0,1)
  const k=rows[i].n+(j|0)
  const point=v3()
  function add(vertex,weight){
   if(weight<=0)return
   right.fromArray(pos,vertex*3)
   sample(right.z,basis);right.z=0
   point.addScaledVector(right.applyMatrix4(basis),weight)
  }
  add(k,1-Math.max(u,v));add(k+arc+2,Math.min(u,v))
  if(u<v)add(k+arc+1,v-u)
  else add(k+1,u-v)
  return point.applyMatrix4(inverse)
 }
 function update(r,t,cam){
  const range=Math.hypot(r.x-cam.x,r.z-cam.z)
  const active=!id||range<485
  body.visible=mount.visible=head.visible=shadow.surface.visible=active
  if(!active)return
  const history=r.trail,end=144*clamp(r.size??1,.5,1)
  let n=0,dist=0,prev={x:r.x,y:surface(r,t),z:r.z}
  for(let j=0;j<knots;j++){
   const s=j*2
   let next=history[n],step=Math.hypot(next.x-prev.x,next.z-prev.z)
   while(dist+step<=s&&n<history.length-1){
    dist+=step;prev=next;next=history[++n];step=Math.hypot(next.x-prev.x,next.z-prev.z)
   }
   const f=(s-dist)/Math.max(.001,step)
   path[j].set(mix(prev.x,next.x,f),mix(prev.y,next.y,f),mix(prev.z,next.z,f))
  }
  const roll=-r.turn*(r.drift?.24:.13)
  for(let j=0;j<knots;j++){
   const span=Math.min(3,j,knots-1-j)
   const c=center[j].set(0,0,0)
   for(let k=-span;k<=span;k++)c.addScaledVector(path[j+k],span+1-abs(k))
   c.multiplyScalar(1/(span+1)**2)
   const s=j*2,f=clamp((s-16)/(end-16),0,1)
   // Submerge the tail, but keep the front on the recorded dive trajectory.
   c.y-=9*f*f
   c.y+=2.38*pow(clamp(1-s/23,0,1),1.85)*(1-(r.dive||0))
   c.y+=sin(t*3.87-s*.128+id)*(.17+.72*f)
  }
  for(let j=0;j<knots;j++){
   const s=j*2,f=clamp((s-16)/(end-16),0,1)
   tangent.subVectors(center[Math.min(knots-1,j+3)],center[Math.max(0,j-3)])
   const yaw=Math.atan2(tangent.x,tangent.z),pitch=-Math.atan2(tangent.y,Math.hypot(tangent.x,tangent.z))
   euler.set(pitch,yaw,roll*(1-f)+.052*sin(2.3*t-s*.114+id),'YXZ')
   rotation.setFromEuler(euler)
   const radius=Math.max(.003,1-pow(f,3.03))
   sc.set(radius,radius,1)
   axes[j].compose(center[j],rotation,sc).toArray(data,j*16)
   if(!j){
    head.position.copy(center[j]);head.quaternion.copy(rotation)
    head.material.uniforms.time.value=t
    head.material.uniforms.flare.value=(r.boost||r.flash>0)?.91:abs(r.turn)*.53
   }
  }
  spine.needsUpdate=true
  // Local-space geometry is shared across opponents, so cull the posed
  // mesh using a per-instance sphere instead of the static rest pose.
  body.boundingSphere.center.copy(center[Math.round(end*.25)])
  body.boundingSphere.radius=end*.5+23
  shadow.surface.boundingSphere.copy(body.boundingSphere)
  shadow.surface.boundingSphere.radius+=25
  shadow.update(axes,end,range)
  sample(seat,basis).decompose(mount.position,mount.quaternion,sc)
  mount.quaternion.normalize()
  mount.position.add(right.set(0,8.09,0).applyQuaternion(mount.quaternion))
  mount.updateMatrix();inverse.copy(mount.matrix).invert()
  const lean=r.turn*(r.drift?1.28:.81)
  material.uniforms.shadowRay.value.copy(sun).transformDirection(inverse)
  material.uniforms.bend.value=lean
  pilot.update(lean,r.boost||r.flash>0?.99:abs(r.turn)*.67,t,pointAt,r,range)
 }
 return {mount,head,pilot,update}
}
