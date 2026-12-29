import {chromium} from 'playwright'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({viewport:{width:1440,height:810}})
page.on('pageerror',e=>console.error(e));page.on('console',m=>console.log(m.text().slice(-500)))
await page.goto(new URL('../index.html',import.meta.url).href)
console.log(await page.evaluate(async()=>{
 const t=performance.now()
 document.querySelector('#start').click()
 while(document.body.dataset.mode==='loading')await new Promise(requestAnimationFrame)
 const gl=document.querySelector('#game').getContext('webgl2')
 return [gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),performance.now()-t]
}))
for(const key of ['a','d','w','e']){
 await page.keyboard.down(key)
 console.log(key,await page.evaluate(async()=>{
 const t=performance.now(),data=[]
 let last=t
 while(performance.now()-t<3100){
  await new Promise(requestAnimationFrame)
  let tt=performance.now();data.push(tt-last);last=tt
 }
 const ordered=data.slice(2).sort((a,b)=>a-b)
 return [data.length/3.1,ordered[ordered.length>>1],ordered[Math.floor(ordered.length*.95)],document.querySelector('#clock').textContent]
 }))
 await page.keyboard.up(key)
}
}finally{await browser.close()}
