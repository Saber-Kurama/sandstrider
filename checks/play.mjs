import assert from 'node:assert/strict'
import {Race,delta,at,clamp,total,span} from '../race.js'
import {Arena,duration} from '../arena.js'
import {chromium} from 'playwright'

for(const hz of [24,60,120]){
 const race=new Race(),r=race.me
 for(let i=0;i<180*hz&&!r.done;i++){
  const aim=at(r.s+40)
  race.tick(1/hz,{turn:clamp(delta(Math.atan2(aim.x-r.x,r.z-aim.z)-r.a)*2.45,-1,1),boost:r.energy>10})
 }
 assert.equal(r.n,total)
 assert.equal(race.rank,1)
 assert(!race.events.includes('miss'))
 assert(race.taken.size>=37)
}
const free=new Arena(true)
for(let i=0;i<110;i++)free.tick(1/60,{turn:1,drift:true})
free.tick(1/60,{turn:0})
assert(free.me.flash>0)
for(let i=0;i<60;i++)free.tick(1/60,{dive:true})
assert.equal(free.me.dive,1)
for(let i=0;i<61;i++)free.tick(1/60,{})
assert(free.events.includes('breach'))
assert.equal(free.me.dive,0)
const match=new Arena()
for(let i=0;i<duration*30+1;i++){
 match.tick(1/30,{})
 for(const r of match.racers)assert(Number.isFinite(r.x+r.z+r.a)&&Math.hypot(r.x,r.z)<785)
}
assert.equal(match.events.filter(e=>e==='supply').length,3)
assert(match.racers.some(r=>r.kills>0))
assert(match.me.done>=duration)
assert(match.ranking.every((r,i,a)=>i===0||a[i-1].score>=r.score))

const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:1152,height:648},hasTouch:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(String(e)))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.addInitScript(()=>{
  let now=0,queue=[]
  window.requestAnimationFrame=cb=>queue.push(cb)
  window.tick=(n=1)=>{while(n--){now+=100;for(const fn of queue.splice(0))fn(now)}}
 })
 const mode=()=>p.locator('body').getAttribute('data-mode')
 const step=(n=1)=>p.evaluate(n=>window.tick(n),n)
 const shot=key=>p.screenshot({path:'/tmp/sand-'+key+'.jpg',quality:90})
 const click=sel=>p.locator(sel).evaluate(o=>o.click())
 const key=k=>p.keyboard.press(k)
 const go=()=>p.goto(new URL('../index.html',import.meta.url).href)
 const title=()=>p.locator('#title').textContent()
 await go()
 assert.equal(await mode(),'home')
 await click('#how');assert.equal(await mode(),'guide')
 await key('Escape')
 await click('#start');await step(45);assert.equal(await mode(),'race')
 await key('m');await key('p');assert.equal(await mode(),'paused')
 const stamp=await p.locator('#clock').textContent();await step(4)
 assert.equal(stamp,await p.locator('#clock').textContent())
 await click('#primary');await step(11)
 await key('v');assert.equal(await p.locator('#pos').isVisible(),false)
 await key('v')
 await p.keyboard.down('e');await step(8);await p.keyboard.up('e')
 assert.equal(await p.locator('#status').textContent(),'潜沙中')
 await step(25)
 for(let i=0;i<5;i++){await key('c');await step(3)}
 await p.keyboard.down('d');await p.keyboard.down('Space');await step(7)
 await p.keyboard.up('Space');await p.keyboard.up('d')
 await step(1);assert.equal(await p.locator('#status').textContent(),'冲刺中')
 await step(170);await shot('event')
 for(let i=0;i<13&&await mode()==='race';i++)await step(100)
 assert.equal(await mode(),'finish')
 console.log('Arena complete',await title())
 await shot('finish')
 await click('#back');assert.notEqual(await p.locator('#best').textContent(),'—')
 await go();assert.notEqual(await p.locator('#best').textContent(),'—')
 await click('[data-mode=race]');await click('#start')
 await step(75);await shot('gate')
 await key('r');await step()
 for(let i=0;i<23&&await mode()==='race';i++)await step(100)
 assert.equal(await mode(),'finish')
 console.log('Race complete',await title())
 await click('#primary');await step(4);assert.equal(await mode(),'race')
 await key('Escape');await click('#back')
 await p.setViewportSize({width:390,height:844})
 await click('[data-mode=free]')
 await p.touchscreen.tap(195,(await p.locator('#start').boundingBox()).y+19)
 await step(35);assert.equal(await mode(),'race')
 const cd=await p.context().newCDPSession(p)
 const points=await Promise.all(['KeyA','Space'].map(async code=>{
  const b=await p.locator('[data-key='+code+']').boundingBox()
  return {x:b.x+b.width/2,y:b.y+b.height/2}
 }))
 await cd.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points})
 await step(7);assert.match(await p.locator('#status').textContent(),/漂移蓄力/)
 await cd.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 await step(1);assert.equal(await p.locator('#status').textContent(),'冲刺中')
 await click('#pause');await click('#back')
 assert.equal(await mode(),'finish');await click('#back')
 assert.match(await p.locator('#best').textContent(),/km/)
 console.log('Mobile, restart, personal records passed')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
