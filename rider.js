import * as T from 'three'
import {sun} from './world.js'

// One draw for all the rigid clothing, tools and harness pieces. Two-bone IK
// keeps the hands on the controls while the boots grip the moving shell.
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),TAU=2*Math.PI
const sin=Math.sin,cos=Math.cos,abs=Math.abs
const trim=0xbc8746,burnished=0x815634,black=0x211c1b,hide=0x503326,coal=0x302b2a
const textile=0x50413a,armor=0x4d4036,turban=0x8a6e50,sand=0xba955e
const silks=[0xc92b12,0x137775,0xe09a21,0x653b79,0x285297,0xeed9a3,0x638541,0x7b161e]
const color=c=>[(c>>16&255)/255,(c>>8&255)/255,(c&255)/255]
const unit=V(1,1,1)
let clothTex
function tailor(id,far=false){
 const hd=!id,red=silks[id&7]
 const positions=[],colors=[],joints=[],facets=[],gloves=[]
 const seg=hd?16:9
 // Profiles are [height, half width, half depth, z offset, x offset].
 // A deform function adds bias cuts and creases to individual garments.
 function loft(bone,c,profile,material=0,shape=1,deform=null,slices=seg){
  const ry=color(c),indices=bone>=8&&bone<=11||bone>=16?gloves:facets
  const curve=n=>Math.sign(n)*Math.pow(abs(n),shape)
  let row=positions.length/3
  for(let j=0;j<profile.length;j++){
   const [y,w,d=w,z=0,x=0]=profile[j]
   for(let i=0;i<slices;i++){
    const a=TAU*i/slices,p=V(x+w*curve(sin(a)),y,z+d*curve(cos(a)))
    deform?.(p,a,j)
    positions.push(p.x,p.y,p.z);colors.push(...ry,material);joints.push(bone)
    if(j){
     const b=row+i,u=row+(i+1)%slices
     indices.push(b-slices,u-slices,b, u-slices,u,b)
    }
   }
   row+=slices
  }
 }
 function piece(b,c,x,y,z,w,h,d,m=0,sh=.62,rot=0){
  const f=rot?(v=>{const a=v.x-x,r=v.y-y;v.x=x+a*cos(rot)-r*sin(rot);v.y=y+a*sin(rot)+r*cos(rot)}):null
  loft(b,c,[[y-h,w*.1,d*.1,z,x],[y-h*.85,w,d,z,x],[y+h*.85,w,d,z,x],[y+h,w*.15,d*.15,z,x]],m,sh,f,hd?10:6)
 }
 function ring(b,c,y,h,w,d,m=0,f=null,z=0){
  loft(b,c,[[y-h,w*.91,d*.91,z],[y-h*.69,w,d,z],[y+h*.66,w,d,z],[y+h,w*.94,d*.94,z]],m,.89,f)
 }
 if(far){
  // The entire rider is smaller than 20 pixels at this distance.
  const simple=(b,c,y,r,h)=>loft(b,c,[[y,r],[y+h,r*.85]],0,1,null,5)
  simple(1,coal,-.13,.35,.34)
  simple(2,armor,.05,.44,.98)
  simple(2,red,.92,.41,.22)
  loft(3,turban,[[-.21,.24],[.134,.265],[.324,.086],[.35,.001]],0,1,null,6)
  for(const b of [4,12]){
   simple(b,black,.01,.18,.28)
   simple(b+1,black,-.05,.15,1.11)
   simple(b+2,coal,-.083,.19,1.162)
   simple(b+3,armor,-.15,.216,1.38)
   simple(b+4,hide,-.12,.152,1.26)
  }
  return geometry()
 }
 const beltCut=(v,a)=>{v.y+=v.x*.145-.025*cos(a*2)}
 const hoodCut=(v,a)=>{v.y+=v.x*.23-.036*cos(a*2)}
 const folds=(v,a,j)=>{v.y+=.024*sin(a*3+j*.65);v.z+=.011*cos(a*6+j*.62);v.x+=.009*sin(a*7-j*.32)}
 // Trousers, curved belt, small saddle bags and brass closures
 loft(1,coal,[[-.205,.19,.13],[-.14,.375,.216],[.018,.398,.246],[.14,.356,.222],[.265,.31,.194]],0,.86,folds)
 ring(1,black,.116,.117,.407,.284,.31,beltCut)
 ring(1,hide,.11,.081,.417,.291,.48,beltCut)
 for(const s of [-1,1]){
  piece(1,hide,s*.353,.048,.125,.111,.14,.12,.28)
  piece(1,armor,s*.355,.095,.169,.116,.081,.092,.4)
  if(hd){
   piece(1,trim,s*.355,.055,.26,.022,.021,.012,.92)
   for(let j=0;j<2;j++)piece(1,j?hide:burnished,s*(.115+.12*j),.085+s*.021,.287,.043,.11,.025,.42)
  }
 }
 // Tapered cuirass over pleated sleeves. Each band has a raised lip.
 loft(2,black,[[-.006,.312,.20],[.24,.313,.208],[.39,.314,.197],[.69,.389,.232,.01],[.83,.397,.214],[.94,.319,.159],[1.03,.21,.166]],.08,.79,folds)
 const plateCut=(v,a)=>{v.y+=.11*abs(v.x)+.026*sin(a*2)}
 for(let j=0;j<4;j++){
  const w=.327+.022*j,d=.215+.012*j,y=.173+.108*j
  loft(2,j%2?0x44352d:0x49372b,[[y,w*.92,d*.93],[y+.024,w,d],[y+.101,w+.004,d+.01],[y+.121,w-.022,d]],.52,.83,plateCut)
 }
 loft(2,armor,[[.502,.35,.243],[.58,.418,.289],[.72,.476,.287],[.87,.466,.263],[.965,.361,.192],[1.02,.237,.166]],.62,.8,(v,a)=>{
  v.y+=.11*abs(v.x);v.z+=.018*cos(6*a)
 })
 for(const s of [-1,1]){
  // Reinforced straps and a broken bronze chevron.
  for(let j=0;j<2;j++)piece(2,j?hide:black,s*.205,.65,.249+(j?.016:0),j?.048:.062,.39,.029,.36,.58,s*-.411)
  if(hd)piece(2,hide,s*.224,.767,-.265,.041,.236,.023,.26,.62,s*-.61)
  if(hd){
   piece(2,burnished,s*.284,.831,.302,.068,.049,.017,.86,.6,s*-.411)
   piece(2,trim,s*.087,.558,.311,.019,.098,.011,.85,.55,s*-1.063)
   piece(2,black,s*.172,.426,.297,.029,.042,.019,.51)
  }
 }
 piece(2,black,0,.725,.266,.168,.207,.046,.39,.77)
 piece(2,burnished,0,.737,.311,.13,.167,.026,.77,.73)
 piece(2,coal,0,.742,.336,.108,.143,.014,.51,.68)
 piece(2,trim,0,.74,.357,.065,.065,.018,.87,.5,.785)
 if(hd){
  piece(2,burnished,0,.664,-.287,.068,.068,.022,.73,.5,.785)
  piece(2,coal,0,.742,.373,.031,.031,.008,.25,.5,.785)
 }
 // Protective wrapped desert hood. The face slit is recessed under the brow.
 loft(3,black,[[-.24,.129,.158],[-.161,.207,.209],[-.047,.24,.25],[.129,.232,.259],[.23,.146,.173],[.28,.035,.035]],.08)
 loft(3,turban,[[.052,.239,.26,.015],[.132,.265,.28,.026],[.218,.258,.262,.027],[.277,.205,.225,.019],[.323,.125,.141,.012],[.345,.036,.037],[.347,.0001,.0001]],0,1,folds)
 for(let j=0;j<3;j++){
  const y=.073+.045*j
  ring(3,j===1?0x6c533d:turban,y,.052,.283-.005*j,.313-.004*j,.013,(v,a)=>{
   v.y+=.055*sin(a+.58*j)+.022*cos(a)+.012*sin(a*4+j);v.z+=.006*cos(a*5+j)
  },.021)
 }
 ring(3,0x74563e,-.13,.093,.264,.291,.03,hoodCut)
 ring(3,0x674d39,-.196,.053,.247,.272,.08,(v,a)=>{v.y+=.035*sin(a+.56)})
 if(hd){
  ring(3,sand,.065,.012,.285,.32,.09,(v,a)=>{v.y+=.054*sin(a)+.022*cos(a)+.012*sin(a*4)},.021)
  piece(3,hide,.232,-.03,.087,.065,.122,.104,.36)
  piece(3,trim,.286,-.034,.097,.025,.054,.049,.8)
 }
 loft(2,black,[[.87,.203,.16],[1.24,.179,.155]],0)
 for(let j=0;j<3;j++)ring(2,red,.956+.076*j,.082,.427-.057*j,.307-.023*j,-.75,(v,a)=>{
  v.y+=.087*sin(a+.8*j)-.038*cos(a*2+.42*j);v.x+=.023*sin(a*4);v.z+=.016*sin(a*5-j*.5)
 })
 // Legs and arms follow a unit +Y axis on each segment.
 for(const s of [-1,1]){
  const b=s<0?4:12
  // Heel, toe, outsole and gaiter.
  loft(b,black,[[.00,.125,.284,-.112],[.042,.146,.298,-.111],[.083,.148,.302,-.111],[.097,.143,.294,-.11]],.16,.54)
  loft(b,0x392823,[[.073,.143,.29,-.11],[.137,.14,.283,-.10],[.178,.121,.225,-.035],[.24,.119,.161,.012],[.316,.108,.127,.026]],.3,.67)
  loft(b+1,0x342620,[[-.111,.082,.094],[.02,.129,.134],[.149,.136,.128],[.326,.147,.135],[.57,.174,.149,.016],[.769,.148,.145],[.929,.128,.136],[1.066,.103,.11]],.28,.89,folds)
  ring(b+1,hide,.745,.096,.178,.176,.33,hoodCut)
  ring(b+1,black,.24,.061,.162,.155,.32,beltCut)
  if(hd){
   ring(b+1,burnished,.808,.017,.179,.175,.71,hoodCut)
   piece(b+1,armor,s*.106,.433,.081,.048,.209,.058,.61)
   piece(b+1,trim,s*.147,.588,.095,.016,.025,.019,.9)
   for(let j=0;j<3;j++)ring(b+1,j%2?hide:armor,.006+j*.063,.037,.149,.154,.17,beltCut)
  }
  // Knee brace, tapered breeches and wrap around thigh.
  loft(b+2,coal,[[-.121,.096,.114],[-.049,.161,.142],[.067,.17,.149],[.166,.158,.14],[.26,.196,.168],[.348,.181,.173],[.39,.208,.196],[.513,.194,.194],[.666,.221,.204],[.844,.212,.216],[1.06,.163,.156]],.073,.92,folds)
  ring(b+2,black,.145,.066,.184,.173,.51,hoodCut)
  ring(b+2,hide,.47,.058,.215,.209,.36,beltCut)
  piece(b+2,armor,0,.022,-.129,.155,.183,.069,.73,.74)
  if(hd){
   piece(b+2,burnished,s*.163,.035,.012,.023,.091,.086,.77)
   if(s===1){
    piece(b+2,hide,.166,.542,.106,.092,.192,.119,.26)
    piece(b+2,armor,.171,.654,.119,.098,.086,.122,.47)
    piece(b+2,trim,.21,.602,.234,.023,.024,.016,.84)
   }
  }
  // Shoulder cap, articulated upper arm.
  loft(b+3,textile,[[-.143,.086,.083],[.027,.144,.142],[.14,.153,.143],[.246,.137,.131],[.315,.159,.156],[.47,.166,.162],[.71,.179,.164],[1.10,.161,.153]],0,.96,folds)
  ring(b+3,hide,.392,.103,.168,.168,.47,beltCut)
  for(let j=0;j<2;j++){
   const y=.565+j*.202,w=.206+j*.042
   loft(b+3,j?0x584636:0x413529,[[y,w-.025,w-.028],[y+.03,w,w],[y+.153,w-.004,w-.005],[y+.32,w-.052,w-.046],[y+.415,.108,.106],[y+.47,.02,.022]],.73,.91,plateCut)
   if(hd)ring(b+3,j?burnished:black,y+.055,.026,w+.007,w+.007,.74,plateCut)
  }
  // Vambrace, worn bands and separate ridges of the glove.
  loft(b+4,0x352825,[[-.15,.072,.072],[-.031,.129,.123],[.144,.157,.146],[.285,.154,.14],[.489,.125,.127],[.72,.098,.101],[.876,.087,.095],[.946,.054,.066]],.36,.94,folds)
  ring(b+4,black,.193,.064,.164,.151,.53)
  ring(b+4,burnished,.314,.038,.162,.164,.76,hoodCut)
  ring(b+4,hide,.643,.145,.127,.129,.38,hoodCut)
  if(hd){
   for(let j=0;j<4;j++)ring(b+4,j===1?burnished:0x46342b,.515+j*.083,.047,.147-.008*j,.146-.007*j,j===1?.77:.26,beltCut)
   ring(b+4,trim,.252,.016,.169,.159,.74,hoodCut)
   ring(b+4,black,.855,.055,.113,.114,.37)
   ring(b+4,red,.725,.031,.137,.139,-.27,beltCut)
   ring(b+4,0x875739,.414,.022,.157,.157,.72,hoodCut)
   ring(b+4,black,.45,.018,.149,.151,.23,hoodCut)
   for(let j=0;j<3;j++)ring(b+4,j===1?burnished:0x332723,.777+j*.019,.012,.127,.128,j===1?.61:.24,beltCut)
  }
  // Palm clasps the grip with the fingers curling towards the thumb.
  piece(b+5,0x332622,0,0,0,.106,.152,.11,.28,.81)
  loft(b+5,black,[[-.24,.061],[-.165,.051],[.177,.057],[.199,.043]],.19)
  loft(b+5,burnished,[[.148,.047],[.167,.051],[.202,.048],[.225,.035],[.227,.0001]],.73)
  if(hd){
   ring(b+5,trim,.184,.009,.054,.054,.77)
   loft(b+5,coal,[[.207,.035],[.248,.025],[.257,.001]],.35)
  }
  ring(b+5,hide,-.192,.031,.07,.07,.39)
  if(hd){
   for(let j=0;j<4;j++)piece(b+5,j%2?0x51382a:0x493327,-s*.047,.096-j*.066,-.019,.093,.036,.113,.34,.74)
   loft(b+5,0x59402f,[[-.039,.04,.043,.08,-s*.055],[.015,.069,.064,.089,-s*.093],[.087,.056,.064,.077,-s*.112],[.138,.054,.054,.05,-s*.101],[.175,.042,.052,.03,-s*.064],[.184,.014,.02,.019,-s*.054]],.29,.82)
   piece(b+5,armor,s*.071,-.008,.022,.056,.106,.091,.43,.74)
   piece(b+5,burnished,s*.113,.006,.024,.018,.059,.06,.84,.74)
   piece(b+5,0x39251a,-s*.099,.127,.061,.041,.017,.057,.25,.75,s*-.45)
   piece(b+5,0x76513a,-s*.077,.117,.108,.022,.009,.019,.11,.71,s*-.53)
  }
  // Forked metal anchor and rope. The rope runs from hook to grip.
  loft(b+6,0x604227,[[-.36,.08,.106],[-.11,.145,.14],[.084,.107,.105],[.236,.067,.075],[.41,.084,.086]],.75,.67)
  ring(b+6,trim,.257,.055,.114,.128,.78)
  if(hd){
   for(const j of [-1,1])loft(b+6,armor,[[-.18,.035,.05,0,j*.26],[.122,.047,.069,0,j*.213],[.196,.053,.076,0,j*.083],[.298,.047,.052,0,0]],.65)
  }
  loft(b+7,0x30211b,[[0,.017],[1,.013]],.26,1,null,hd?8:5)
  if(hd){
   ring(b+7,trim,.023,.011,.044,.044,.81)
   ring(b+7,hide,.984,.012,.026,.026,.27)
   ring(b+7,trim,.974,.001,.028,.028,.84)
   ring(b+7,trim,.991,.001,.029,.029,.84)
  }
 }
 return geometry()
 function geometry(){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('pigment',new T.Float32BufferAttribute(colors,4))
  geo.setAttribute('joint',new T.Float32BufferAttribute(joints,1))
  // The first-person view only submits the forearms, gloves and ropes.
  geo.setIndex(gloves.concat(facets))
  geo.userData.povCount=gloves.length
  geo.computeVertexNormals()
  geo.boundingSphere=new T.Sphere(V(0,1,-3),10)
  return geo
 }
}

function finish(poses){
 if(!clothTex){
  const texels=new Uint8Array(256*256)
  let r=677
  for(let i=0;i<texels.length;i++){r=Math.imul(r,1664525)+1013904223|0;texels[i]=r>>>24}
  clothTex=new T.DataTexture(texels,256,256,T.RedFormat)
  clothTex.wrapS=clothTex.wrapT=T.RepeatWrapping
  clothTex.magFilter=T.LinearFilter;clothTex.minFilter=T.LinearMipMapLinearFilter
  clothTex.generateMipmaps=true;clothTex.needsUpdate=true
 }
 return new T.ShaderMaterial({side:T.DoubleSide,
  uniforms:{pose:{value:poses},sun:{value:sun},tex:{value:clothTex}},
  vertexShader:`
  attribute vec4 pigment; attribute float joint;
  uniform mat4 pose[20];
  varying vec3 pos,n,rest;varying vec4 color;
  void main(){
    mat4 frame=pose[int(joint)];
    vec4 v=modelMatrix*frame*vec4(position,1.);
    vec3 a=frame[0].xyz,b=frame[1].xyz,c=frame[2].xyz;
    n=normalize(mat3(modelMatrix)*(normal.x*cross(b,c)+normal.y*cross(c,a)+normal.z*cross(a,b)));
    pos=v.xyz;rest=position;color=pigment;
    gl_Position=projectionMatrix*viewMatrix*v;
  }`,fragmentShader:`
  varying vec3 pos,n,rest;varying vec4 color;
  uniform sampler2D tex;
  uniform vec3 sun;
  float grain(vec2 p){return texture2D(tex,p).r-.5;}
  void main(){
    vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
    vec3 V=normalize(cameraPosition-pos);
    vec2 p=rest.xy+vec2(.39,.72)*rest.z;
    float noise=.33*grain(p*.064)+.27*grain(p*.211)+.49*grain(p*.47)+.58*grain(p*1.37)+.33*grain(p*3.17);
    float m=max(color.a,0.);
    float silk=max(0.,-color.a);
    N=normalize(N+vec3(noise*.18,noise*.24,0.));
    float direct=dot(N,sun), facing=max(0.,dot(N,V));
    float rim=pow(max(1.-facing,0.),3.);
    float light=.61+.97*max(direct,0.)+.14*N.y;
    vec3 bounce=vec3(.077,.045,.02)*max(0.,-N.y);
    vec3 col=color.rgb*vec3(1.03,.98,.92)*(light+.47*silk*abs(direct)+.176*silk+noise*.56)+bounce;
    vec3 H=normalize(sun+V);
    float spec=pow(max(dot(N,H),0.),mix(8.,36.,m));
    col+=vec3(1.,.76,.43)*((.19+.43*m)*spec*max(0.,direct+.33)+rim*(.081+.22*m));
    col+=vec3(1.,.71,.37)*(.85+.44*silk)*rim*smoothstep(-.19,.43,direct);
    col=mix(col,vec3(.953,.661,.427),1.-exp(-.00285*length(cameraPosition-pos)));
    gl_FragColor=vec4(col,1.);
  }`
 })
}
const axis=V(),direction=V(),right=V(),forward=V(),rearward=V(0,0,1)
function jointPoint(a,b,L,M,pole){
 const d=Math.max(.0001,axis.subVectors(b,a).length());axis.divideScalar(d)
 const t=(L*L-M*M+d*d)/(2*d)
 const radius=Math.sqrt(Math.max(.001,L*L-t*t))
 pole.addScaledVector(axis,-pole.dot(axis)).normalize()
 return pole.multiplyScalar(radius).addScaledVector(axis,t).add(a)
}
const rotation=new T.Quaternion(),angles=new T.Euler(0,0,0,'YXZ')
function setFrame(frame,pos,x=0,y=0,z=0){
 return frame.compose(pos,rotation.setFromEuler(angles.set(x,y,z)),unit)
}
function link(frame,a,b,front){
 direction.subVectors(b,a)
 right.crossVectors(direction,front).normalize()
 forward.crossVectors(right,direction).normalize()
 frame.makeBasis(right,direction,forward).setPosition(a)
}
export function rider(scene,id){
 const group=new T.Group(),eye=new T.Object3D()
 const pose=Array.from({length:20},()=>new T.Matrix4())
 const suit=finish(pose),body=new T.Mesh(tailor(id),suit)
 const far=id?new T.Mesh(tailor(id,true),suit):null
 if(far){far.visible=false;group.add(far)}
 const silk=ribbons(id,suit)
 group.add(body,silk.mesh,eye);scene.add(group)
 let pov=false,spread=1,last=-Infinity,bend=0,lower=0
 function setPOV(enabled,aspect=1.7){
  spread=Math.min(1,Math.max(.32,aspect*.73))
  pov=!!enabled;silk.mesh.visible=!pov
  body.geometry.setDrawRange(0,pov?body.geometry.userData.povCount:Infinity)
 }
 function update(lean=0,crouch=0,t=0,pointAt,state={},range=0){
  const distant=!!id&&range>151
  if(far){
   body.visible=!distant;far.visible=distant
   silk.mesh.visible=!distant
  }
  const dt=t-last
  if(distant&&dt>=0&&dt<.086)return
  last=t
  // The torso responds to acceleration over time. As the worm dives,
  // brace forward, then pull the reins back as the head breaks through.
  const dive=state.dive||0,breach=(state.breach||0)*(1-dive)
  const target=Math.max(crouch,dive*1.11)
  lower+=(target-lower)*(dt<0||dt>.3?1:1-Math.exp(-dt*13.4))
  bend+=(lean-bend)*(dt<0||dt>.3?1:1-Math.exp(-dt*18))
  crouch=lower*(1-.63*breach)
  const sway=bend*.76,dip=.019*sin(t*10+id)+.013*sin(t*15),turn=abs(sway)
  const waist=V(.435*sway+.047,1.759-.349*crouch-.137*turn+dip,.115+.152*crouch)
  const pelvis=setFrame(pose[1],waist,-.046-crouch*.14,-.17*sway-.239,-.107*sway+.042)
  const spine=setFrame(pose[2],waist,-.223-.371*crouch+.034*sin(t*5)+.18*turn-.255*dive+.35*breach,.076+.357*sway-.038*cos(t*4),-.571*sway-.037*sin(t*7)-.033)
  const neck=V(0,1.285,-.051).applyMatrix4(spine)
  setFrame(pose[3],neck,-.071-.124*crouch+.027*sin(t*5),-.24*sway+.049*cos(t*2),-.21*sway)
  if(!pov&&!distant)silk.update(spine,pelvis,sway,t,dive,breach,dt)
  eye.position.copy(neck);eye.position.x*=.61;eye.position.z-=.10
  for(const s of [-1,1]){
   const b=s<0?4:12
   const base=distant?V(s*.79,0,s*.32):pointAt?.(s*.79,s*.32)||V(s*.79,0,s*.32)
   const foot=setFrame(pose[b],base,-.022,-s*.34,-s*.098)
   const ankle=V(0,.207,.036).applyMatrix4(foot)
   const hip=V(s*.193,0,0).applyMatrix4(pelvis)
   const knee=jointPoint(ankle,hip,.856,.952,V(s*.42+.25*sway,0,-1))
   const rear=V(-s*.31,0,1)
   link(pose[b+1],ankle,knee,rear);link(pose[b+2],knee,hip,rear)
   const shoulder=V(s*.494,.878,.002).applyMatrix4(spine)
   const pull=s*sway,osc=.045*sin(7*t+s*2)
   const grip=.129*sin(3*t+.8*s)+.04*sin(9*t)
   let hand,elbow
   if(pov){
    hand=V(s*(1.065-.071*pull)*spread,-.966+.115*pull+osc+.034*s+grip*.20,-1.081+.157*pull).add(eye.position)
    elbow=V(s*1.257*spread,-1.178,-.234).add(eye.position)
   }else{
    hand=V(s*(.842+.149*turn),1.028+.385*pull+osc+.262*s*(1-turn)+grip+.188*breach,-.917+pull*.45+.128*s).applyMatrix4(spine)
    const reach=shoulder.distanceTo(hand)
    if(reach>1.298)hand.lerp(shoulder,1-1.298/reach)
    elbow=jointPoint(shoulder,hand,.657,.649,V(s*.651,-.98,.21))
    link(pose[b+3],elbow,shoulder,rearward)
   }
   link(pose[b+4],elbow,hand,V(s,0,.06))
   if(distant)continue
   setFrame(pose[b+5],hand,-.29,-s*.31,s*.282)
   const x=s*(pov?3.49*spread:4.3),z=pov?-8.71:-7.976
   const anchor=pointAt?.(x,z)||V(x,-1.26,z)
   const hook=setFrame(pose[b+6],anchor,.43,-s*.65,s*.28)
   link(pose[b+7],V(0,.404,0).applyMatrix4(hook),V(0,.239,-.001).applyMatrix4(pose[b+5]),rearward)
  }
 }
 return {group,eye,setPOV,update}
}
function ribbons(id,suit){
 const geo=new T.BufferGeometry(),scarves=[],faces=[],colors=[]
 const red=color(silks[id&7]),detail=!id
 let n=0
 const lengths=detail?[44,31,29,15,14]:[21,14,8,8]
 const strips=detail?[0,1,2,3,4]:[0,1,3,4]
 for(const [j,type] of strips.entries()){
  const rows=lengths[j],cols=detail?(type===0?10:6):4
  const fringe=Array.from({length:cols+1},(_,j)=>{
   const v=j/cols-.5
   return sin(j*198+type*11)*.07+.16*v+.104*sin(v*17)
  })
  scarves.push({type,rows,cols,start:n,fringe})
  for(let i=0;i<=rows;i++)for(let h=0;h<=cols;h++){
   const u=i/rows
   let c=type>=3?color(0x493226):red
   let brightness=(type===1?.87:1)*(1-.24*(1-u)**3)
   if(type===0&&(h===1||h===cols-1||i===rows-3))brightness*=1.33
   if(type===3&&h===1)c=color(0xc28343)
   if(type===2)brightness*=1.36
   colors.push(c[0]*brightness,c[1]*brightness,c[2]*brightness,type>=3?.09:-.68)
   if(i&&h)faces.push(n-cols-2,n-1,n,n-cols-2,n,n-cols-1)
   n++
  }
 }
 const pos=new T.Float32BufferAttribute(new Float32Array(3*n),3).setUsage(T.DynamicDrawUsage)
 const normal=new T.Float32BufferAttribute(new Float32Array(3*n),3).setUsage(T.DynamicDrawUsage)
 geo.setAttribute('position',pos)
 geo.setAttribute('normal',normal)
 geo.setAttribute('pigment',new T.Float32BufferAttribute(colors,4))
 geo.setAttribute('joint',new T.Float32BufferAttribute(new Float32Array(n),1))
 geo.setIndex(faces)
 const mesh=new T.Mesh(geo,suit)
 geo.boundingSphere=new T.Sphere(V(0,2,1.25),6)
 const lag=new Float32Array(7),a=V(),b=V(),c=V(),d=V()
 function update(spine,pelvis,sway,t,dive,breach,dt){
  lag[0]=sway
  const response=dt<0||dt>.3?1:1-Math.exp(-dt*27)
  for(let i=1;i<lag.length;i++)lag[i]+=(lag[i-1]-lag[i])*response
  for(const {type,rows,cols,start,fringe} of scarves){
   const root=type<3?V(-.178,1.05,.177).applyMatrix4(spine):V((type===3?1:-1)*.269,.137,.205).applyMatrix4(pelvis)
   const s=type===3?1:-1
   for(let i=0;i<=rows;i++){
    const u=i/rows,delta=u*5,k=delta|0
    const drift=lag[k]+(delta-k)*(lag[k+1]-lag[k])
    const phase=u*(type<3?8.9:6)-t*(type===2?11:7.9)+type*1.83
    const wind=sin(phase+sin(phase*.53)*.52),roll=sin(phase*.82+t*2.2+type)
    const sweep=u*(-2.185-drift*.792+.149*roll+.052*sin(phase*1.1))*[1,.71,1.29,.16,.18][type]
    const dx=type<3?sweep+(drift-sway)*.7:u*(s*.146+.213*sway+.098*wind)
    const dy=type<3?u*(.315-.17*type+.214*wind+dive*.75-breach*.85)+.123*wind*sin(u*3):u*(-.47-.113*s+.112*wind)
    const dz=u*[2.54,2.04,2.216,.85,.76][type]
    const twist=1.225+.719*roll+type*.51
    const width=[.365,.214,.055,.312,.231][type]*(1-.44*u**3)
    const c=cos(twist),sn=sin(twist)
    for(let j=0;j<=cols;j++){
     const v=j/cols-.5
     const edge=fringe[j]*u**7
     const pleat=sin(v*12+phase*.64)*width*(.119+.049*roll)
     const w=v*width
     const x=type<3?c*w+pleat+edge:w+edge*.17
     const y=type<3?sn*w+pleat*.33-.031*sin(v*7+phase)*u:pleat+edge+w*.36
     const z=type<3?c*w+pleat+edge*.4:pleat+edge-w*.38
     pos.setXYZ(start+i*(cols+1)+j,root.x+dx+x,root.y+dy+y,root.z+dz+z)
    }
   }
   // Central differences on this regular grid avoid a triangle pass per frame.
   const stride=cols+1
   for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
    const k=start+i*stride+j
    a.fromBufferAttribute(pos,i===rows?k:k+stride)
    b.fromBufferAttribute(pos,i?k-stride:k)
    c.fromBufferAttribute(pos,j===cols?k:k+1)
    d.fromBufferAttribute(pos,j?k-1:k)
    a.sub(b).cross(c.sub(d)).normalize()
    normal.setXYZ(k,a.x,a.y,a.z)
   }
  }
  pos.needsUpdate=normal.needsUpdate=true
 }
 return {mesh,update}
}
