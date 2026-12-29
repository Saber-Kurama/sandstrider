import {chromium} from 'playwright'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({viewport:{width:1440,height:840},hasTouch:true})
page.on('pageerror',e=>console.error(e));page.on('console',m=>console.log(m.text().slice(-800)))
await page.addInitScript(()=>{
 let q=[],now=0
 window.requestAnimationFrame=f=>q.push(f)
 window.step=(n=1)=>{while(n--){now+=80;q.splice(0).forEach(f=>f(now))}}
})
await page.goto(new URL('../index.html',import.meta.url).href)
const shot=async(name,n=1)=>{
 await page.evaluate(n=>step(n),n)
 await page.screenshot({path:'/tmp/sand-'+name+'.jpg',quality:94})
 console.log(name)
}
const click=selector=>page.evaluate(selector=>document.querySelector(selector).click(),selector)
const key=k=>page.keyboard.press(k)
const back=async()=>{await key('p');await click('#back');if(await page.evaluate(()=>document.body.dataset.mode)==='finish')await click('#back')}
if(process.argv[2]!=='mobile'){
await click('[data-mode=free]');await click('#start')
await page.evaluate(()=>step(2));await key('v')
await shot('free',25)
for(let i=0;i<4;i++)await key('c')
await shot('front',3);await shot('front2',43)
await key('c');await page.keyboard.down('d');await page.keyboard.down('Space');await shot('lean',11)
await page.keyboard.up('d');await page.keyboard.up('Space')
await shot('go',9);await page.keyboard.down('e');await shot('under',11);await page.keyboard.up('e');await shot('breach',15)
await back()
await click('[data-mode=race]');await click('#start');await shot('flags',75)
await back()}
await page.setViewportSize({width:393,height:852})
await click('[data-mode=arena]');await shot('phone')
await click('#start');await shot('phoneRun',63)
await page.setViewportSize({width:844,height:390});await shot('wideRun',3)
await back();await shot('wide')
}finally{await browser.close()}
