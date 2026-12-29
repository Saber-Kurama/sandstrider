import * as T from 'three'
import {altitude,clamp} from './race.js'
import {sun} from './world.js'
// Fronts of displaced sand build in a horseshoe at the leading edge. Keep
// these separate from the trailing grooves; the latter remain in world space.
export function swell(scene,tex){
 const ns=40,nt=9,material=new T.ShaderMaterial({
  side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,uniforms:{tex:{value:tex},sun:{value:sun},clock:{value:0}},
  vertexShader:`
   varying vec3 p;varying vec2 v;
   void main(){
    p=position;v=uv;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   varying vec3 p;varying vec2 v;
   uniform sampler2D tex;uniform vec3 sun;uniform float clock;
   void main(){
    vec3 n=normalize(cross(dFdx(p),dFdy(p)));n=normalize(n+vec3(0.,1.45,0.));
    vec2 uv=(p.xz+p.y*.27)*.007;
    float d=distance(cameraPosition,p);
    float grit=texture2D(tex,uv*9.).r-.5;
    float curl=texture2D(tex,v*vec2(.052,.014)+vec2(.0,clock*.031)).r;
    float diffuse=dot(n,sun)+grit*.2+.23*(curl-.5);
    vec3 gold=vec3(.927,.69,.424);
    vec3 sand=mix(vec3(.484,.237,.132),gold,smoothstep(-.42,.52,diffuse));
    sand+=(grit*.18+curl*.115)*smoothstep(.02,.52,v.y);
    float ambient=mix(.81,1.,smoothstep(.12,.76,1.-v.y));
    vec3 color=mix(sand*ambient,vec3(.96,.72,.47),1.-exp(-d*.0039));
    float a=smoothstep(.21,.70,v.y)*smoothstep(.0,.22,1.-v.y)*smoothstep(.0,.13,min(v.x,1.-v.x));
    gl_FragColor=vec4(color,a*.82);
   }`
 })
 const fronts=Array.from({length:8},()=>{
  const geo=new T.PlaneGeometry(1,1,ns,nt),mesh=new T.Mesh(geo,material)
  mesh.renderOrder=1;mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh)
  return mesh
 })
 return (race,t,cam)=>{
  material.uniforms.clock.value=t
  for(const r of race.racers){
   const mesh=fronts[r.id]
   mesh.visible=Math.hypot(r.x-cam.position.x,r.z-cam.position.z)<176&&r.dive<.74
   if(!mesh.visible)continue
   const pos=mesh.geometry.attributes.position,a=r.a-r.slip,c=Math.cos(a),u=Math.sin(a)
   const power=clamp(r.v/59,.1,1.15)*(1-r.dive)*(.89+r.breach)
   let k=0
   for(let j=0;j<=nt;j++){
    const f=j/nt,s=Math.sin(Math.PI*Math.pow(f,.68))
    for(let i=0;i<=ns;i++){
     const theta=(i/ns-.5)*4.83
     const sx=Math.sin(theta),sz=Math.cos(theta)
     const l=.86+.097*Math.sin(t*14-14*theta)+.104*Math.sin(t*11+23*theta)
     const vx=sx*(5.2+6.3*f+l*.36),vz=sz*(4.2+6.2*f)-2.75
     const x=r.x+vx*c+vz*u,z=r.z+vx*u-vz*c
     const pile=power*l*(1.75+Math.abs(sx)*1.99)*s*clamp((2.43-Math.abs(theta))*1.78,0,1)
     pos.setXYZ(k++,x,altitude(x,z)+pile-.62,z)
    }
   }
   pos.needsUpdate=true
  }
 }
}
