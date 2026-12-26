import {run} from './browser.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
await run(async(page,url)=>{
  page.setDefaultTimeout(90000)
  await page.goto(url,{waitUntil:'networkidle'})
  await page.waitForSelector('body[data-ready]')
  assert.equal((await fetch(url+'private/v_ky23mlae1/0')).status,404)
  assert.equal((await fetch(url+'survey/cache/manifest.json')).status,404)
  assert.equal(await page.locator('.reference').count(),0)
  await page.screenshot({path:'reports/viewer.png'})
  await page.click('#lights button:nth-child(3)')
  await page.click('#compare')
  await page.click('[data-id="h_kot14sutk55"]')
  await page.waitForSelector('body[data-ready=h_kot14sutk55]')
  await page.click('#actual')
  await page.click('#measure')
  await page.selectOption('#angle',{label:'左側面'})
  await page.waitForTimeout(300)
  await page.screenshot({path:'reports/compare.png'})
  await page.click('[data-id="ya_kyt14mspk32_3"]')
  await page.click('[data-id="ho_ky30la11"]')
  await page.waitForSelector('#slots .slot:nth-child(4)')
  await page.click('#compare')
  await page.click('#measure')
  await page.click('#reset')
  await page.selectOption('#lod','2')
  await page.click('#envButton')
  await page.selectOption('#weather',{label:'夜間'})
  await page.click('#envButton')
  await page.selectOption('#lights select','walk-flash')
  const dl=page.waitForEvent('download')
  await page.click('#export')
  const file=await dl
  const buf=fs.readFileSync(await file.path())
  assert.equal(buf.toString('ascii',0,4),'glTF')
  assert.equal(buf.readUInt32LE(8),buf.length)
  const gltf=JSON.parse(buf.toString('utf8',20,20+buf.readUInt32LE(12)))
  assert(gltf.images.length>=2)
  await page.fill('#query','ED1189A')
  await page.locator('.item').first().click()
  await page.waitForSelector('body[data-ready=h_nst14s1189]')
  await page.setViewportSize({width:390,height:844})
  await page.waitForTimeout(450)
  await page.screenshot({path:'reports/mobile.png'})
  const perf=await page.evaluate(async()=>{
    const T=await import('three')
    const {createSignalBatch}=await import('./src/runtime/index.js')
    const renderer=new T.WebGLRenderer({antialias:false})
    renderer.setSize(960,540)
    const gl=renderer.getContext()
    const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
    const scene=new T.Scene(),cam=new T.OrthographicCamera(-25,25,14,-14,.1,100)
    cam.position.z=15
    scene.add(new T.HemisphereLight(0xffffff,0xffffff,1))
    const placements=Array.from({length:300},(_,i)=>({position:[(i%20-9.5)*2,(Math.floor(i/20)-7)*1.7,0],state:i%3?'green':'red-flash'}))
    const out=[]
    for(const lod of [1,2]){
      const start=performance.now()
      const batch=await createSignalBatch({modelId:'v_ky23mlae1',lod},placements)
      scene.add(batch.object3D)
      const buildMs=performance.now()-start
      renderer.render(scene,cam)
      sync()
      const t=performance.now()
      for(let i=0;i<5;i++){
        batch.update(i*.6)
        renderer.render(scene,cam)
        sync()
      }
      out.push({lod,buildMs,frameMs:(performance.now()-t)/5,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles})
      batch.dispose()
    }
    const gpu=gl.getExtension('WEBGL_debug_renderer_info')
    const gpuName=gpu?gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL):'unknown'
    renderer.dispose()
    return {gpuName,count:300,viewport:[960,540],samples:5,out}
  })
  const result={perf,glb:{length:buf.length,meshes:gltf.meshes.length,images:gltf.images.length}}
  fs.writeFileSync('reports/browser.json',JSON.stringify(result,null,2)+'\n')
  console.log(result)
})
