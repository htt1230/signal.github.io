import fs from 'node:fs'
import sharp from 'sharp'
import {run} from './browser.mjs'
import {listModels} from '../src/runtime/index.js'
const all=await listModels({available:true})
const angles=['正面','左側面','右側面','背面','下面','斜め前','斜め後']
fs.mkdirSync('reports/views',{recursive:true})
fs.mkdirSync('assets/thumbnails',{recursive:true})
const decode=url=>Buffer.from(url.split(',')[1],'base64')
const force=process.argv.includes('--force')
const ids=process.argv.slice(2).filter(v=>!v.startsWith('--'))
await run(async(page,url)=>{
  await page.route('**/src/viewer/main.js',route=>route.fulfill({contentType:'text/javascript',body:''}))
  await page.goto(url,{timeout:90000})
  await page.evaluate(async()=>{
    const {createStage}=await import('./src/viewer/stage.js')
    const {createTrafficSignal}=await import('./src/runtime/index.js')
    const el=document.createElement('div')
    el.style.cssText='position:absolute;width:512px;height:512px'
    document.body.replaceChildren(el)
    const stage=createStage(el,true)
    window.render=async(id,angles,state)=>{
      const s=await createTrafficSignal({modelId:id,lod:0,state})
      stage.populate([s])
      const views=angles.map(a=>{
        stage.angle(a)
        stage.draw(0,true)
        return stage.renderer.domElement.toDataURL()
      })
      stage.populate([])
      s.dispose()
      return views
    }
  })
  for(const {id,kind,directions} of all){
    if(ids.length&&!ids.includes(id))continue
    const path='reports/views/'+id+'.jpg',thumb='assets/thumbnails/'+id+'.png'
    if(!force&&fs.existsSync(path)&&fs.existsSync(thumb))continue
    const state=directions??(kind==='pedestrian'?'walk':kind==='arrow'?['left','straight','right']:'green')
    const views=(await page.evaluate(args=>window.render(...args),[id,angles,state])).map(decode)
    await sharp(views[5]).resize(210,210).png().toFile(thumb)
    const tiles=await Promise.all(views.map(async(img,i)=>({input:await sharp(img).resize(380,380).png().toBuffer(),left:i%4*384,top:Math.floor(i/4)*384})))
    const titles=['FRONT','LEFT','RIGHT','BACK','BOTTOM','FRONT 3/4','REAR 3/4',id]
    const svg='<svg width="1536" height="768">'+titles.map((t,i)=>'<text font-family="sans-serif" font-size="15" fill="#465462" x="'+(i%4*384+12)+'" y="'+(Math.floor(i/4)*384+23)+'">'+t+'</text>').join('')+'</svg>'
    await sharp({create:{width:1536,height:768,channels:3,background:'#e5eaef'}}).composite([...tiles,{input:Buffer.from(svg)}]).jpeg({quality:91}).toFile(path)
    console.log(id)
  }
})
