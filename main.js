import {recall,remember} from './storage.js'
import * as T from 'three'
import {Race,clamp,random} from './race.js'
import {Arena} from './arena.js'
import {buildWorld,noiseTex} from './world.js'
import {makeWorm} from './worm.js'
import {Sound} from './effects.js'
import {plume} from './spray.js'
import {treasure} from './crystals.js'
import {swell} from './swell.js'
import {skiffs} from "./sails.js"
import {Rig} from './camera.js'
import {$,txt,show,ui,message,timeString,setHUD} from './hud.js'
const snd=new Sound(),rng=random(34),sparks=$('sparks').getContext('2d')
const particles=Array.from({length:145},()=>[rng(),rng(),rng()*1.6+.23,rng()])
const keys=new Set()
let mode='home',type='arena',race,world,smoke,wave,sails,scene,renderer,worms,field,remaining=0,oldTime=0,built=null,clean=false
const rig=new Rig($('game'),()=>mode==='race'),cam=rig.cam
const modes={
 arena:['最高得分','8 骑竞技　·　150 秒','拾取金晶让沙虫长大。用身体截击对手可得 24 分，头部撞上对方身体会掉落金晶。潜沙可避开撞击。追踪飞舟投下的高分金晶，150 秒后得分最高者获胜。'],
 race:['最佳用时','赤岩峡谷　·　2 圈','穿过红旗间的石门，率先完成两圈。拾取晶体补充能量，弯道漂移蓄力后松开可短暂冲刺。'],
 free:['最远旅程','无尽沙海　·　自由探索','不限时，独自穿行沙海。漂移甩出沙浪，拖动画面环顾四周。暂停后可结束本次旅程并保存里程纪录。']
}
const stored=()=>Number(recall('strider-'+type))||0
const fmt=value=>type==='race'?timeString(value):type==='free'?(value/1000).toFixed(2)+' km':String(value)
function select(key){
 type=key
 for(const tab of document.querySelectorAll('#types button'))tab.setAttribute('aria-selected',type===tab.dataset.mode)
 txt('record',modes[type][0]);txt('summary',modes[type][1])
 txt('best',stored()?fmt(stored()):'—')
}
for(const tab of document.querySelectorAll('#types button'))tab.onclick=()=>select(tab.dataset.mode)
let scale=1,slow=0,elapsed=0,samples=0
// Adapt the drawing buffer on slower devices without changing simulation speed.
function adjust(dt){
 elapsed+=dt;samples++
 if(elapsed<1.6)return
 const fps=samples/elapsed
 elapsed=samples=0
 slow=fps<38?slow+1:0
 if(slow>=2&&scale>.65){
  scale=Math.max(.65,scale*.82)
  slow=0
  resize()
 }
}
function resize(){
 const w=innerWidth,h=innerHeight
 $('sparks').width=w;$('sparks').height=h
 cam.aspect=w/h;cam.updateProjectionMatrix()
 if(renderer){
  renderer.setPixelRatio(scale*Math.min(devicePixelRatio,1.6,Math.sqrt(2320000/(w*h))))
  renderer.setSize(w,h,false)
  if(mode==='paused')render(0)
 }
}
addEventListener('resize',resize);resize()
function homeDust(t){
 const w=innerWidth,h=innerHeight
 sparks.clearRect(0,0,w,h)
 for(const [x,y,r,f] of particles){
  sparks.fillStyle='rgba(255,202,114,'+(.41+.34*Math.sin(f*43+t*1.3))+')'
  sparks.beginPath();sparks.arc(((x+t*.012*r)%1)*w,((y-t*.013*f+200)%1)*h+12*Math.sin(2*t+f*33),r,0,Math.PI*2);sparks.fill()
 }
}
function init(){
 if(!renderer){
  renderer=new T.WebGLRenderer({canvas:$('game'),antialias:true,alpha:false,powerPreference:'high-performance'})
  resize()
 }
 if(built===type)return
 if(scene){
  const old=new Set()
  scene.traverse(o=>{
   if(o.geometry)old.add(o.geometry)
   if(o.isInstancedMesh)old.add(o)
   if(o.material){
    old.add(o.material)
    if(o.material.map)old.add(o.material.map)
    for(const u of Object.values(o.material.uniforms||{}))if(u.value?.isTexture)old.add(u.value)
   }
  })
  old.forEach(o=>o.dispose())
 }
 scene=new T.Scene()
 const tex=noiseTex()
 world=buildWorld(scene,tex,type!=='race')
 worms=race.racers.map((_,i)=>makeWorm(scene,tex,i))
 field=race.food?treasure(scene):null
 smoke=plume(scene);wave=swell(scene,tex);sails=skiffs(scene);built=type
}
function clear(){
 keys.clear()
 document.querySelectorAll('.down').forEach(b=>b.classList.remove('down'))
}
function hide(v){
 clean=v
 document.body.classList.toggle('clean',v)
 $('hud').classList.toggle('clean',v)
 show('resumeHud',v&&matchMedia('(pointer:coarse)').matches)
}
function state(s){
 mode=document.body.dataset.mode=s
 clear();hide(false)
 const play=s==='race',home=s==='home'
 show('home',home||s==='guide')
 show('hud',play);show('panel',!play&&!home)
 if(document.activeElement instanceof HTMLButtonElement)document.activeElement.blur()
 for(const id of ['pause','view'])show(id,play)
 show('full',!play&&!!document.fullscreenEnabled)
 if(!play){snd.update(null);$('veil').style.opacity=0}
 if(home)select(type)
}
function start(){
 if(mode==='loading')return
 snd.unlock()
 if(built===type){launch();return}
 state('home')
 mode=document.body.dataset.mode='loading'
 $('start').firstChild.nodeValue='生成沙海中'
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  $('start').firstChild.nodeValue='开始游戏'
  launch()
 }))
}
function launch(){
 elapsed=samples=slow=0
 race=type==='race'?new Race():new Arena(type==='free')
 remaining=type==='free'?0:3
 rig.cycle(race.me.a,0)
 try{init()}catch(error){
  console.error(error)
  modal('guide','无法启用 3D 场景','请使用支持 WebGL 2 的浏览器，并启用图形加速。','返回',()=>state('home'));return
 }
 state('race');setHUD(type)
 txt('count',remaining||'');snd.play(remaining?'beep':'start')
 render(0)
 oldTime=performance.now()
}
function modal(s,title,content,caption,action){
 state(s);txt('title',title);$('details').innerHTML=content
 txt('primary',caption);$('primary').onclick=action
 show('again',s==='paused');show('back',s!=='guide')
 txt('back',s==='paused'&&race.free?'结束旅程':'返回主界面')
}
const rows=items=>items.map(([a,b])=>'<div>'+a+'<b>'+b+'</b></div>').join('')
function guide(){
 const touch=matchMedia('(pointer:coarse)').matches
 const controls=touch?[['转向','左下角方向键'],['蓄力 / 加速','转弯时按住漂移，松开加速'],['切换视角','右上角相机'],['环顾','拖动画面']]:
 [['左右转向','A / D　或　← / →'],['冲刺 / 减速','W / S　或　↑ / ↓'],['按住漂移，松开加速','空格 + 转向'],['潜沙 / 破土','E　自动出沙'],['切换视角 / 环顾','C / 鼠标拖动'],['隐藏界面 / 暂停','V / Esc']]
 modal('guide','操作指南','<p>'+modes[type][2]+'</p>'+rows(controls)+'<small>沙虫自动前进，潜沙冷却后可以再次使用。</small>','知道了',()=>state('home'))
}
function pause(){
 if(mode==='paused'){state('race');oldTime=performance.now();return}
 if(mode!=='race')return
 modal('paused','游戏暂停',rows([[race.free?'骑行距离':'当前排名',race.free?fmt(race.me.s):race.rank+' / '+race.racers.length],['用时',timeString(race.time)]])+'<small>转向 A / D　漂移 空格　冲刺 W　减速 S<br>切换视角 C　潜沙 E　隐藏界面 V</small>','继续游戏',pause)
}
function finish(){
 const r=race.me,run=type==='race'?r.done:race.free?r.s:r.score
 const record=run>0&&(!stored()||(type==='race'?run<stored():run>stored()))
 if(record)remember('strider-'+type,run)
 const stats=type==='race'?[['比赛用时',fmt(run)],['最佳用时',fmt(stored())],['收集晶体',race.taken.size+' 颗']]:race.free?[['骑行距离',fmt(run)],['最长漂移',r.longest.toFixed(2)+' 秒'],['成功漂移',r.drifts+' 次']]:[['得分',run],['收集金晶',r.crystals+' 颗'],['最高连拾',race.longestChain+' 颗'],['成功截击',r.kills+' 次'],['最终虫长',Math.round(144*r.size)+' m']]
 modal('finish',race.free?'旅程结束':race.rank===1?'夺得冠军':'完赛 · 第 '+race.rank+' 名',rows(stats)+(record?'刷新个人纪录！':''),'再来一局',start)
}
function toggleView(){
 if(mode!=='race')return
 message(rig.cycle(race.me.a));rig.cut=race.time
}
function audio(){snd.toggle();$('sound').setAttribute('aria-pressed',snd.on);snd.play('gate')}
function full(){if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen?.().catch(()=>{})}
for(const [id,fn] of Object.entries({start,how:guide,pause,sound:audio,full,view:toggleView,again:start,resumeHud:()=>hide(false),back:()=>mode==='paused'&&race.free?finish():state('home')}))$(id).onclick=fn
$('sound').setAttribute('aria-pressed',snd.on)
state('home')
show('demo',location.protocol==='https:'||location.protocol==='http:')
document.addEventListener('keydown',e=>{
 if(e.target.id==='demo')return
 if(e.ctrlKey||e.metaKey||e.altKey||mode==='loading')return
 if(mode!=='race'&&e.target.tagName==='BUTTON'&&(e.code==='Enter'||e.code==='Space'))return
 const k=e.code
 if(k==='Space'||k.startsWith('Arrow'))e.preventDefault()
 if(e.repeat)return
 if(k==='Enter'){
  e.preventDefault()
  if(mode==='home')start();else if(mode!=='race')$('primary').click()
 }else if(k==='Escape'||k==='KeyP'){
  if(mode==='guide')state('home');else pause()
 }else if(k==='KeyM')audio()
 else if(k==='KeyF')full()
 else if(k==='KeyC')toggleView()
 else if(mode==='race'){
  if(k==='KeyV')hide(!clean)
  if(k==='KeyR'&&remaining<=0&&type==='race'){race.reset();rig.reset(race.me.a)}
  keys.add(k)
 }
})
document.addEventListener('keyup',e=>keys.delete(e.code))
for(const b of document.querySelectorAll('[data-key],[data-action]')){
 const code=b.dataset.key||b.dataset.action
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);b.classList.add('down');keys.add(code)}
 b.onlostpointercapture=b.onpointercancel=b.onpointerup=()=>{b.classList.remove('down');keys.delete(code)}
 b.oncontextmenu=e=>e.preventDefault()
}
addEventListener('blur',()=>{if(mode==='race')pause()})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='race')pause()})
function render(dt){
 const r=race.me,t=remaining>0?-remaining:race.time
 const pov=rig.index===3&&rig.dive<.04&&r.dive<.06
 worms[0].pilot.setPOV(pov,cam.aspect)
 worms[0].update(r,t,cam.position)
 rig.pose(dt,r,worms[0],t)
 for(let i=1;i<worms.length;i++)worms[i].update(race.racers[i],t,cam.position)
 world(cam,race,t);field?.(cam,race,t);smoke(race,t,cam);wave(race,t,cam);sails(cam,race,t)
 renderer.render(scene,cam)
 if(!clean)ui(race,dt,cam,worms,rig.heading)
}
function step(dt){
 if(remaining>0){
  const last=Math.ceil(remaining);remaining-=dt
  if(last!==Math.ceil(remaining)){
   txt('count',remaining>0?last-1:'GO');snd.play(remaining>0?'beep':'start')
  }
 }else{
  if(race.time>.55)txt('count','')
  const down=(...codes)=>codes.some(k=>keys.has(k))
  const input={turn:Number(down('KeyD','ArrowRight'))-Number(down('KeyA','ArrowLeft')),drift:down('Space'),brake:down('KeyS','ArrowDown'),boost:down('KeyW','ArrowUp','ShiftLeft','ShiftRight'),dive:down('KeyE')}
  const n=Math.ceil(dt*90)
  for(let i=0;i<n&&!race.me.done;i++)race.tick(dt/n,input)
  for(const e of race.events){
   snd.play(e)
   const msg={lap:'最后一圈',miss:'偏离路线 · 已回到赛道',drift:'漂移冲刺',reset:'已回到赛道',kill:'截击成功 +24',impact:'碰撞 · 短暂保护',dive:'潜沙',breach:'破沙冲刺',supply:'补给飞舟抵达 · 争夺高分金晶'}[e]
   if(msg)message(msg,e==='impact')
   if(e==='impact'||e==='breach')rig.shake=1
   if(e==='miss')rig.reset(race.me.a)
  }
  race.events.length=0
 }
 snd.update(race.me)
 render(dt)
 if(race.me.done)finish()
}
function frame(now){
 const dt=clamp((now-oldTime)/1000,0,.1);oldTime=now
 if(mode==='home'||mode==='guide')homeDust(now/1000)
 if(mode==='race'){step(dt);if(race.time>.5)adjust(dt)}
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
