import {recall,remember} from './storage.js'
import wind from './assets/wind.mp3'
import rise from './assets/rise.mp3'
// Two overlapping banks of low rumbles follow the speed of the worm.
// High wind, underground filtering and short cues are synthesized in real time.
export class Sound{
 constructor(){this.on=recall('sand-audio')!=='off'}
 unlock(){
  if(!this.on||!window.AudioContext)return
  if(this.ctx){this.ctx.resume();return}
  const c=this.ctx=new AudioContext(),buffer=c.createBuffer(1,c.sampleRate*3,c.sampleRate)
  const a=buffer.getChannelData(0)
  for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
  this.vol=c.createGain();this.vol.gain.value=.8
  this.vol.connect(c.createDynamicsCompressor()).connect(c.destination)
  this.bass=c.createGain();this.bass.gain.value=0;this.bass.connect(this.vol)
  this.channels=[]
  c.decodeAudioData(wind.slice().buffer).then(data=>{
   for(const [offset,level,rate] of [[0,1,1],[3.83,.57,.72]]){
    const src=c.createBufferSource(),v=c.createGain()
    src.buffer=data;src.loop=true;src.playbackRate.value=rate
    v.gain.value=level;src.connect(v).connect(this.bass);src.start(0,offset)
    this.channels.push([src,rate])
   }
  }).catch(()=>{})
  c.decodeAudioData(rise.slice().buffer).then(data=>this.impact=data).catch(()=>{})
  this.noise=[80,540,1160].map(hz=>{
   const src=c.createBufferSource(),filter=c.createBiquadFilter(),gain=c.createGain()
   src.buffer=buffer;src.loop=true;filter.type='lowpass';filter.frequency.value=hz;gain.gain.value=0
   src.connect(filter).connect(gain).connect(this.vol);src.start(0,hz/640)
   return {filter,gain}
  })
 }
 toggle(){
  this.on=!this.on;remember('sand-audio',this.on?'on':'off')
  this.unlock()
  if(this.vol)this.vol.gain.setTargetAtTime(this.on?.8:0,this.ctx.currentTime,.01)
 }
 play(e){
  if(!this.ctx||!this.on)return
  const c=this.ctx,t=c.currentTime
  if(this.impact&&['breach','impact','kill','start','dive'].includes(e)){
   const s=c.createBufferSource(),g=c.createGain()
   s.buffer=this.impact;g.gain.value=e==='breach'?.97:e==='start'?.4:.55
   s.playbackRate.value=e==='dive'?.56:e==='impact'?1.24:.87
   s.connect(g).connect(this.vol);s.start()
   if(e!=='start')return
  }
  const [lo,hi,len,level]=({bonus:[954,1245,.23,.061],orb:[710,1120,.14,.034],gate:[350,490,.18,.067],start:[520,1040,.38,.089],beep:[480,480,.12,.089],drift:[101,276,.36,.069],finish:[225,900,1.2,.094],lap:[320,950,.6,.11],miss:[145,54,.33,.095]})[e]||[320,280,.1,.03]
  const b=c.createOscillator(),v=c.createGain()
  b.frequency.setValueAtTime(lo,t);b.frequency.exponentialRampToValueAtTime(hi,t+len)
  v.gain.setValueAtTime(.001,t);v.gain.linearRampToValueAtTime(level,t+.017);v.gain.exponentialRampToValueAtTime(.001,t+len)
  b.connect(v).connect(this.vol);b.start();b.stop(t+len)
 }
 update(r){
  if(!this.ctx)return
  const t=this.ctx.currentTime,f=r?r.v/75:0,d=r?.dive||0
  const change=(param,x)=>param.setTargetAtTime(x,t,.118)
  for(const [s,rate] of this.channels)change(s.playbackRate,rate*(.71+.38*f-.27*d))
  change(this.bass.gain,f*(1.02+d))
  change(this.noise[0].gain.gain,f*(1.66+d))
  change(this.noise[1].gain.gain,f*(r?.drift?.56:.23)*(1-.83*d))
  change(this.noise[1].filter.frequency,210+f*f*1080)
  change(this.noise[2].gain.gain,f*(.042+.06*Math.abs(r?.slip||0))*(1-d))
  change(this.noise[2].filter.frequency,2300+Math.sin(t*3.6)*1140)
 }
}
