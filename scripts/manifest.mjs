import fs from 'node:fs'
import {cache,base,key,read,save} from './survey.mjs'
const rows=JSON.parse(fs.readFileSync(cache+'index.json'))
const nav=JSON.parse(fs.readFileSync(cache+'pages.json'))
const missing=new Set(JSON.parse(fs.readFileSync(cache+'missing.json')))
const files=new Map(),pages={}
for(const {detail,page} of [...rows,...nav]){
  const p=detail||page
  if(missing.has(p)||!fs.existsSync(key(p)))continue
  const $=read(p)
  $('*').contents().filter((_,n)=>n.type==='comment').remove()
  const imgs=new Set()
  function add(link){
    if(!link)return
    const u=new URL(link,base+p)
    if(u.origin!=='https://sig-nal-z.com'||!u.pathname.startsWith('/sig_pho/')||!/\.(?:jpe?g|png|gif|mp4|mov|mpg)$/i.test(u.pathname))return
    imgs.add(u.pathname)
    const path=u.pathname.slice(9).replaceAll('/','_')
    if(files.has(path)&&files.get(path)!==u.pathname)throw Error(path)
    files.set(path,u.pathname)
  }
  $('img[src],source[src],a[href],video[src]').each((_,a)=>add($(a).attr('src')||$(a).attr('href')))
  for(const m of $.html().matchAll(/(?:\.\.\/){1,3}sig_pho\/[\w./%+-]+\.(?:jpe?g|png|gif|mp4|mov|mpg)/ig))add(m[0])
  pages[p]=[...imgs]
}
save(cache+'manifest.json',{pages,files:Object.fromEntries(files)})
const total=[...files.values()]
console.log('manifest',Object.keys(pages).length,total.length,total.filter(x=>/\.(?:mp4|mpg|mov)$/i.test(x)).length)
