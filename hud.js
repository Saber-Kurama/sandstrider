import * as T from 'three'
import {at,gates,length,count,altitude,delta,clamp} from './race.js'
import {duration,radius} from './arena.js'
export const $=id=>document.getElementById(id)
export function txt(id,s){
 if($(id).textContent!==String(s))$(id).textContent=s
}
export function show(id,v){$(id).hidden=!v}
export const timeString=t=>[Math.floor(t/60),Math.floor(t)%60,Math.floor(t*100)%100].map(n=>String(n).padStart(2,'0')).join(':').replace(/:(\d\d)$/,'.$1')
const map=$('map').getContext('2d')
const labels=Array.from({length:7},()=>{
 const tag=document.createElement('div');tag.className='badge';$('labels').appendChild(tag);return tag
})
const ordering=Array.from({length:8},(_,i)=>{
 const row=document.createElement('div');row.innerHTML='<i>'+(i+1)+'</i><span></span><b></b>'
 $('leader').appendChild(row);return row
})
const dot=(x,y,r,c)=>{map.fillStyle=c;map.beginPath();map.arc(x,y,r,0,7);map.fill()}
function drawMap(race){
 const arena=!!race.food
 const mx=x=>arena?220+x*.23:232+x*.303,my=z=>arena?185+z*.23:186+z*.303
 map.clearRect(0,0,440,370)
 if(arena){
  dot(220,185,radius*.23,'#29140052')
  map.lineWidth=3;map.strokeStyle='#ffe6b39c';map.stroke()
  if(race.flier)dot(mx(race.flier.x),my(race.flier.z),11,'#ff9c3f')
  for(const p of race.food)if(p.ready<=race.time)dot(mx(p.x),my(p.z),p.bonus?3:1.52,p.bonus?'#ff9951':'#ffdf876f')
 }else{
  map.beginPath()
  for(let i=0;i<=180;i++){const p=at(i*length/180);map.lineTo(mx(p.x),my(p.z))}
  map.lineWidth=15;map.strokeStyle='#47210b85';map.stroke()
  map.lineWidth=5;map.strokeStyle='#fff1cebb';map.stroke()
  for(const g of gates)dot(mx(g.x),my(g.z),5,'#fff6d6')
 }
 for(let i=race.racers.length-1;i>=0;i--){
  const r=race.racers[i]
  if(arena){
   map.lineWidth=6;map.lineCap='round';map.beginPath();map.moveTo(mx(r.x),my(r.z))
   for(let j=0;j<r.size*65;j+=3)map.lineTo(mx(r.trail[j].x),my(r.trail[j].z))
   map.strokeStyle=i?'#ffe9ce99':'#ff8d16';map.stroke()
  }
  map.save();map.translate(mx(r.x),my(r.z));map.rotate(r.a)
  map.beginPath()
  if(!i){map.moveTo(0,-19);map.lineTo(-13,13);map.lineTo(0,8);map.lineTo(13,13);map.closePath()}
  else map.arc(0,0,8,0,7)
  map.fillStyle=i?'#ffedca':'#ff8c17';map.lineWidth=3;map.strokeStyle=i?'#593722':'white';map.fill();map.stroke();map.restore()
 }
}
let toastTime=0,blink=0
export function message(s,impact=false){
 txt('toast',s);toastTime=1.28;if(impact)blink=.6
}
export function setHUD(type){
 const arena=type!=='race',free=type==='free'
 $('hud').classList.toggle('arena',arena)
 txt('metricTitle',arena?'得分':'圈数')
 txt('units',free?'km':arena?'/ 8':'/ 6')
 show('leader',arena&&!free);show('feed',arena&&!free)
 txt('toast','');toastTime=blink=0
 $('tip').firstElementChild.textContent=free?'自由探索 · 拖动画面环顾沙海':arena?'拾取金晶，避开其他沙虫的身体':'穿过红旗石门 · 率先跑完两圈'
}
export function ui(race,dt,cam,worms,heading){
 const r=race.me,arena=!!race.food,free=race.free,t=race.time
 txt('speed',Math.round(r.v*3.6))
 txt('clock',arena&&!free?timeString(Math.max(0,duration-t)).slice(0,5):timeString(t))
 txt('rank',free?(r.s/1000).toFixed(1):race.rank)
 txt('metric',arena?r.score:(r.n<count?1:2)+' / 2')
 $('energy').style.width=r.energy+'%'
 const border=arena&&Math.hypot(r.x,r.z)>650
 txt('status',r.dive>.1?'潜沙中':border?'接近边界 · 请转向':r.drift?(r.slide>.32?'漂移蓄力 · 松开冲刺':'漂移中'):r.flash>0||r.boost?'冲刺中':arena?(free?'漂移 '+r.drifts+' 次':'虫长 '+Math.round(r.size*144)+' m　截击 '+r.kills):Math.abs(r.line)>56?'偏离赛道':'冲刺能量')
 for(const [id,f,active] of [['dive',r.air,r.dive>.1],['drift',r.drift?Math.min(1,r.slide/.32):1,r.drift],['boost',r.energy/100,r.boost||r.flash>0]]){
  $(id).style.setProperty('--arc',f*100+'%');$(id).classList.toggle('active',active)
 }
 $('dive').lastElementChild.textContent=r.air<1?Math.ceil((1-r.air)*6.8+r.depth)+'s':'E'
 document.querySelector('[data-key=KeyE]').classList.toggle('pending',r.air<.999)
 $('tips').style.opacity=t>12?'0':'1'
 $('tip').style.opacity=t>.35&&t<4.6&&!toastTime?'1':'0'
 drawMap(race)
 if(arena&&!free){
  race.ranking.forEach((b,i)=>{
   const o=ordering[i]
   o.classList.toggle('mine',!b.id)
   if(o.children[1].textContent!==b.name)o.children[1].textContent=b.name
   if(o.children[2].textContent!==String(b.score))o.children[2].textContent=b.score
  })
  const feed=race.feed.filter(p=>p.t>t-4).map(p=>'<span>'+p.who+'　截击　'+p.victim+'</span>').join('<br>')
  if($('feed').innerHTML!==feed)$('feed').innerHTML=feed
 }
 const age=t-race.lastOrb
 show('combo',arena&&race.streak>=3&&age<.94)
 if(arena&&race.streak>=3&&age<.94){
  txt('combo','连拾 × '+race.streak)
  $('combo').style.opacity=clamp((.94-age)*5,0,1)
 }
 $('guide').classList.toggle('cargo',arena)
 if(arena&&!race.drop)show('guide',false)
 if(!arena||race.drop){
  const g=race.drop||gates[(r.n+1)%count],dist=Math.hypot(g.x-r.x,g.z-r.z)
  let p=new T.Vector3(g.x,altitude(g.x,g.z)+27,g.z).project(cam)
  const edge=p.z>1||Math.abs(p.x)>.85
  const side=delta(Math.atan2(g.x-r.x,r.z-g.z)-heading)>0?1:-1
  const guide=$('guide')
  guide.hidden=dist<(arena?62:39)||!!r.done||t===0
  guide.style.left=(50+(edge?side*.42:p.x*.5)*100)+'%'
  const high=Math.abs(p.x)<.27?33:69
  guide.style.top=(edge?45:clamp((1-p.y)*50,24,high))+'%'
  guide.lastElementChild.style.transform='rotate('+(edge?side*-90:0)+'deg)'
  guide.firstElementChild.textContent=(arena?'补给 ':'')+Math.round(dist)+' m'
 }
 labels.forEach((tag,i)=>{
  const b=race.racers[i+1]
  if(!b){tag.hidden=true;return}
  const v=worms[i+1].mount.position.clone()
  v.y+=5.5
  const dist=v.distanceTo(cam.position)
  v.project(cam)
  tag.hidden=dist>236||dist<14||v.z>1||Math.abs(v.x)>.9||Math.abs(v.y)>.64||b.done||b.dive>.52||Math.abs(v.x)<.09&&Math.abs(v.y)<.18
  if(!tag.hidden){
   tag.textContent=b.name+(arena?'  '+Math.round(b.size*144)+'m':'')
   tag.style.left=(v.x+1)*50+'%';tag.style.top=(1-v.y)*50+'%'
   tag.style.opacity=clamp((236-dist)/65,0,.91)
  }
 })
 blink=Math.max(0,blink-dt);$('veil').style.opacity=blink
 toastTime=Math.max(0,toastTime-dt)
 if(!toastTime)txt('toast','')
}
