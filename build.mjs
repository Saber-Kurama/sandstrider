import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
const {outputFiles:[app]}=await build({entryPoints:['main.js'],bundle:true,format:'iife',minify:true,write:false,loader:{'.mp3':'binary'}})
const asset=name=>readFileSync('assets/'+name).toString('base64')
const markup=readFileSync('template.html','utf8').replace('LOGOFONT',asset('logo.ttf')).replace('HERO',asset('hero.jpg'))
const credits=['THREE-LICENSE.txt','FONT-LICENSE.txt'].map(f=>readFileSync(f,'utf8')).join('\n')
writeFileSync('index.html',markup.replace('<!--APP-->',()=>'<script>'+app.text.replaceAll('</script','<\\/script')+'</script>\n<!--\n'+credits+'\n-->'))
