import {run} from './browser.mjs'
import assert from 'node:assert/strict'
await run(async(page,url)=>{
 page.setDefaultTimeout(90000)
 await page.goto(url+'#ho_nst14_1346a1',{waitUntil:'networkidle'})
 await page.waitForSelector('body[data-ready=ho_nst14_1346a1]')
 await page.click('.lens-tool')
 await page.locator('.studio select').selectOption('walk')
 await page.waitForFunction(()=>document.querySelectorAll('.lens-grid img').length===8&&Array.from(document.querySelectorAll('.lens-grid img')).every(i=>i.naturalWidth))
 assert.equal(await page.locator('.lens-grid img').count(),8)
 await page.screenshot({path:'reports/optics-viewer.png'})
 await page.keyboard.press('Escape')
 const result=await page.evaluate(async()=>{
  const {createTrafficSignal}=await import('./src/runtime/index.js')
  const s=await createTrafficSignal({modelId:'v_kyt14mspk2',lod:0,resolution:512,state:'green'})
  const lamps=s.emitters.map(e=>e.mesh.material)
  const maps=lamps.map(m=>m.emissiveMap.image)
  const result={width:maps[0].width,separate:new Set(maps).size,distinct:new Set(maps.map(c=>c.toDataURL())).size}
  const mask=maps[0].getContext('2d').getImageData(0,0,512,512).data
  result.black=mask.filter((v,i)=>i%4===0&&v===0).length
  result.white=mask.filter((v,i)=>i%4===0&&v>220).length
  s.dispose()
  return result
 })
 console.log(result)
 assert.equal(result.distinct,3)
 assert.equal(result.width,512)
 assert(result.black>100000&&result.white>1000)
})
