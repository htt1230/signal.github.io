import fs from 'node:fs'
import sharp from 'sharp'
import {run} from './browser.mjs'
import {listModels} from '../src/runtime/index.js'
const models=await listModels({available:true}),out='reports/lenses/'
fs.mkdirSync(out,{recursive:true})
const targets=process.argv.slice(2).filter(s=>!s.startsWith('--'))
await run(async(page,url)=>{
 await page.route('**/src/viewer/main.js',route=>route.fulfill({contentType:'text/javascript',body:''}))
 await page.goto(url,{timeout:90000})
 await page.evaluate(async()=>{
   const {opticalStudio}=await import('./src/viewer/lenses.js')
   const {createTrafficSignal}=await import('./src/runtime/index.js')
   const studio=opticalStudio(300)
   window.optics=async id=>{
     const s=await createTrafficSignal({modelId:id,lod:0})
     const names=Object.keys(s.spec.units)
     const frames=names.flatMap(n=>studio.views(s,n))
     s.dispose()
     return frames
   }
 })
 for(const {id} of models){
   const path=out+id+'.jpg'
   if(targets.length&&!targets.includes(id)||!process.argv.includes('--force')&&fs.existsSync(path))continue
   const frames=await page.evaluate(id=>window.optics(id),id)
   const layers=frames.map((img,i)=>({input:Buffer.from(img.split(',')[1],'base64'),left:i%8*302,top:Math.floor(i/8)*302}))
   await sharp({create:{width:2416,height:302*frames.length/8,channels:3,background:'#67717a'}}).composite(layers).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile(path)
   console.log(id)
 }
})
