import fs from 'node:fs'
import {base,cache,read,key,navigation,indexLinks,save,request,photoURLs} from './survey.mjs'
if(!process.argv.includes('--authorized')) throw Error('図鑑運営者の許可を確認して --authorized を指定してください')
fs.mkdirSync(cache,{recursive:true})
const missing=[], queue=new Map(), images=new Set()
await request(base+'s_colect.html',key('s_colect.html'))
const nav=navigation()
let count=0
for(const [page,info] of nav){
  if(!await request(base+page,key(page))){missing.push(page);continue}
  const {pages,items}=indexLinks(read(page),page)
  for(const p of pages)if(!nav.has(p))nav.set(p,{...info,page:p,parent:page})
  for(const item of items){
    if(!queue.has(item.detail))queue.set(item.detail,{...info,...item})
  }
  if(++count%25===0) console.log('index',count,nav.size,queue.size)
}
save(cache+'index.json',[...queue.values()])
save(cache+'pages.json',[...nav.values()])
console.log('details',queue.size)
count=0
for(const page of queue.keys()){
  if(!await request(base+page,key(page))){missing.push(page);continue}
  for(const src of photoURLs(read(page),page)) images.add(src)
  if(++count%100===0)console.log('details',count,images.size)
}
save(cache+'photos.json',[...images])
save(cache+'missing.json',missing)
if(!process.argv.includes('--html-only')){
  fs.mkdirSync(cache+'photos',{recursive:true})
  count=0
  for(const img of images){
    const path=cache+'photos/'+img.slice(9).replaceAll('/','_')
    if(!await request('https://sig-nal-z.com'+img,path))missing.push(img)
    if(++count%300===0)console.log('photos',count,images.size)
  }
  save(cache+'missing.json',missing)
}
console.log('done',nav.size,queue.size,images.size,missing.length)
