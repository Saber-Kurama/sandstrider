import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
const root='/tmp/strider-footage'
mkdirSync(root,{recursive:true})
const test=process.argv.includes('--draft'),fps=30
const shots=[
 ['free',0,105,25,[[22,'d',1],[24,'Space',1],[45,'d',0],[45,'Space',0],[66,'a',1],[80,'a',0]]],
 ['free',4,95,9,[[23,'a',1],[32,'Space',1],[52,'a',0],[55,'Space',0]]],
 ['free',2,99,42,[[6,'d',1],[12,'Space',1],[66,'Space',0],[71,'d',0]]],
 ['free',3,78,42,[[14,'a',1],[32,'a',0],[42,'w',1]]],
 ['race',1,145,159,[[0,'w',1],[21,'w',0],[58,'d',1],[64,'d',0],[108,'w',1]]],
 ['arena',2,143,138,[[40,'w',1],[65,'w',0],[66,'d',1],[67,'Space',1],[89,'d',0],[89,'Space',0],[122,'a',1]]],
 ['free',1,111,51,[[7,'e',1],[9,'e',0],[61,'d',1],[67,'Space',1],[87,'d',0],[88,'Space',0]]],
 ['free',4,103,136,[[20,'w',1],[66,'w',0],[75,'d',1],[85,'d',0]]],
]
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
let frame=0
try{
for(let ix=0;ix<shots.length;ix++){
 const [mode,view,n,skip,commands]=shots[ix]
 const page=await browser.newPage({viewport:{width:test?864:1440,height:test?486:810}})
 
 page.on('pageerror',e=>console.error(e));page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(-300))})
 await page.addInitScript(({duration,fps})=>{
  let q=[],now=0
  window.requestAnimationFrame=fn=>q.push(fn)
  window.step=(n=1)=>{while(n--){now+=1000/fps;q.splice(0).forEach(f=>f(now))}}
  Object.defineProperty(performance,'now',{value:()=>now})
  class VirtualAudio extends OfflineAudioContext{
   constructor(){
    super(2,Math.ceil(duration*48000),48000)
    window.offline=this
   }
   get currentTime(){return now/1000}
   resume(){return Promise.resolve()}
   schedule(node){
    const start=node.start.bind(node)
    node.start=(t=now/1000,...args)=>start(t,...args)
    return node
   }
   createOscillator(){return this.schedule(super.createOscillator())}
   createBufferSource(){return this.schedule(super.createBufferSource())}
  }
  window.AudioContext=VirtualAudio
  window.exportAudio=async()=>{
   const result=await window.offline.startRendering()
   const a=result.getChannelData(0),b=result.getChannelData(1),s=new Int16Array(a.length*2)
   for(let i=0;i<a.length;i++){
    s[2*i]=Math.max(-32767,Math.min(32767,Math.round(a[i]*32767)))
    s[2*i+1]=Math.max(-32767,Math.min(32767,Math.round(b[i]*32767)))
   }
   return new Promise(resolve=>{let f=new FileReader();f.onload=()=>resolve(f.result.split(',')[1]);f.readAsDataURL(new Blob([s.buffer]))})
  }
 },{duration:(n+skip+2)/fps,fps})
 await page.goto(new URL('../index.html',import.meta.url).href)
 await page.evaluate(({mode,view})=>{
  document.querySelector('[data-mode='+mode+']').click()
  document.querySelector('#start').click()
  window.step(2)
  for(let i=0;i<view;i++)document.querySelector('#view').click()
 },{mode,view})
 if(mode==='free')await page.keyboard.press('v')
 await page.waitForTimeout(140)
 await page.evaluate(n=>step(n),skip)
 for(let i=0;i<n;i++){
  for(const [f,key,down] of commands)if(i===f)await page.keyboard[down?'down':'up'](key)
  await page.evaluate(()=>step())
  if(!test||i%24===0){
   const data=await page.screenshot({type:'jpeg',quality:test?83:95})
   writeFileSync(root+'/'+(test?'draft':'f')+String(frame++).padStart(4,'0')+'.jpg',data)
  }
 }
 if(!test){
  const pcm=Buffer.from(await page.evaluate(()=>exportAudio()),'base64')
  const out=pcm.subarray((skip+2)*48000/fps*4,(skip+n+2)*48000/fps*4)
  writeFileSync(root+'/'+ix+'.raw',out)
 }
 console.log(ix,frame);await page.close()
}
}finally{await browser.close()}
if(!test){
 const audio=shots.map((s,i)=>'-f s16le -ar 48000 -ac 2 -i '+root+'/'+i+'.raw').join(' ')
 const blend=shots.map((s,i)=>'['+(i+1)+':a]afade=t=in:d=.042,afade=t=out:st='+(s[2]/fps-.07)+':d=.07[a'+i+'];').join('').replaceAll('d=.','d=0.')
 const join=shots.map((s,i)=>'[a'+i+']').join('')+'concat=n='+shots.length+':v=0:a=1,volume=2.3dB,alimiter=limit=0.95[snd]'
 const args=('-loglevel error -y -framerate 30 -i '+root+'/f%04d.jpg '+audio+' -filter_complex '+blend+join+' -map 0:v -map [snd] -c:v libx264 -pix_fmt yuv420p -vf scale=in_range=full:out_range=tv -preset fast -crf 17 -c:a aac -b:a 192k -movflags +faststart preview.mp4').split(' ')
 const result=spawnSync('ffmpeg',args,{stdio:'inherit'})
 if(result.status)process.exit(1)
}
