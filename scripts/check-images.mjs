import fs from 'node:fs'
import {promises as fsp} from 'node:fs'
import {createHash} from 'node:crypto'
import sharp from 'sharp'
import {cache,save} from './survey.mjs'

const {files,pages}=JSON.parse(fs.readFileSync(cache+'manifest.json'))
const dir=cache+'photos/'
const names=new Set(fs.readdirSync(dir))
const selected=Object.keys(files).filter(name=>names.has(name)&&/\.(gif|png|jpe?g)$/i.test(name))
const index=cache+'image-index.json'
const results=fs.existsSync(index)?JSON.parse(fs.readFileSync(index)):{}
const todo=selected.filter(name=>process.argv.includes('--force')||!results[name]||results[name].error)
let next=0,done=0
const checkpoint=()=>{
  save(index+'.tmp',results)
  fs.renameSync(index+'.tmp',index)
}
async function check(){
  while(next<todo.length){
    const name=todo[next++]
    try{
      const buf=await fsp.readFile(dir+name)
      const image=sharp(buf,{failOn:'error'})
      const {width,height,format}=await image.metadata()
      await image.resize({width:24}).raw().toBuffer()
      results[name]={width,height,format,bytes:buf.length,sha256:createHash('sha256').update(buf).digest('hex')}
    }catch(e){results[name]={error:e.message}}
    if(++done%1000===0){checkpoint();console.log(done,'/',todo.length)}
  }
}
await Promise.all(Array.from({length:4},check))
checkpoint()
const errors=selected.filter(n=>results[n].error)
const valid=selected.filter(n=>!results[n].error)
const identical=Object.groupBy(valid,n=>results[n].sha256)
const details=new Set(Object.entries(pages).filter(([p])=>p.includes('/')).flatMap(([,list])=>list.filter(x=>!/\.(mov|mp4|mpg)$/i.test(x))))
const linked=valid.filter(n=>details.has(files[n]))
const duplicates=Object.values(identical).filter(v=>v.length>1)
const audit={downloaded:selected.length,decoded:valid.length,bytes:valid.reduce((sum,n)=>sum+results[n].bytes,0),distinctFiles:Object.keys(identical).length,identicalGroups:duplicates.length,detailImages:details.size,detailDecoded:linked.length,otherDecoded:valid.length-linked.length,errors}
save(cache+'duplicate-images.json',duplicates)
save('reports/images.json',audit)
console.log(audit)
if(errors.length)process.exitCode=1
