import {chromium} from 'playwright'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({viewport:{width:1440,height:840}})
page.on('pageerror',e=>console.error(e));page.on('console',m=>console.log(m.text().slice(-1000)))
await page.addInitScript(()=>{
 let q=[],now=0
 window.requestAnimationFrame=f=>q.push(f)
 window.step=(n=1)=>{while(n--){now+=80;q.splice(0).forEach(f=>f(now))}}
})
await page.goto(new URL('../index.html',import.meta.url).href)
const shot=async(name,n=1)=>{
 await page.evaluate(n=>step(n),n)
 await page.screenshot({path:'/tmp/sand-'+name+'.jpg',quality:91})
 console.log(name)
}
await shot('home')
await page.evaluate(()=>document.querySelector('#start').click())
await shot('start',2)
await shot('run',58)
await page.keyboard.press('c');await shot('far',3)
await page.keyboard.press('c');await shot('high',4)
await page.keyboard.press('c');await page.keyboard.down('d');await page.keyboard.down('Space');await shot('drift',6)
}finally{await browser.close()}
