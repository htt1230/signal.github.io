import fs from 'node:fs'
import {load} from 'cheerio'
import {setTimeout as pause} from 'node:timers/promises'

export const base = 'https://sig-nal-z.com/sig_cole/'
export const cache = 'survey/cache/'
export const norm = s => s.normalize('NFKC').replace(/\s+/g,' ').trim()
export function key(page) {
  if(!/^[a-z0-9_/.-]+$/i.test(page) || page.includes('..')) throw Error(page)
  return cache + page.replaceAll('/','_')
}
export function read(page) {
  const buf=fs.readFileSync(key(page))
  return load(new TextDecoder(/shift.?jis|sjis/i.test(buf.toString('ascii',0,700))?'shift-jis':'utf-8').decode(buf))
}
export function navigation(){
  const $=read('s_colect.html'), map=new Map()
  $('#dropmenu>li:has(ul)').each((i,group)=>{
    const kind=['horizontal','vertical','arrow','pedestrian'][i]
    $(group).children('ul').children('li').each((_,m)=>{
      const maker=$(m).children('a').text()
      $(m).find('a').each((j,a)=>{
        const page=$(a).attr('href')
        map.set(page,{page,maker,kind,family:j?norm($(a).text()):null})
      })
    })
  })
  return map
}
export function indexLinks($,page){
  $('#dropmenu,script,style').remove()
  const pages=[],items=[]
  const headline=norm($('title').text()).split('/').pop()
  $('a').each((i,a)=>{
    let href=$(a).attr('onclick')?.match(/open\s*\(\s*["']([^'"]+)/i)?.[1] ?? $(a).attr('href')
    if(!href)return
    const url=new URL(href,base+page)
    if(!url.href.startsWith(base))return
    const name=url.pathname.slice('/sig_cole/'.length)
    if(!/^[\w./-]+\.html?$/i.test(name) || name===page || name==='s_colect.html')return
    if(!name.includes('/')){pages.push(name);return}
    let code=norm($(a).text())
    const cell=$(a).closest('li,td')
    const label=norm(cell.find('p').first().text())
    items.push({page,detail:name,code,label,headline})
  })
  return {pages,items}
}
export function photoURLs($,page){
  const images=new Set()
  const s=$.html()
  for(const m of s.matchAll(/(?:\.\.\/){1,3}sig_pho\/[\w./%+-]+\.(?:jpe?g|png|gif)/ig)){
    const u=new URL(m[0],base+page)
    if(u.pathname.startsWith('/sig_pho/'))images.add(u.pathname)
  }
  return [...images]
}
export function save(path,data){fs.writeFileSync(path,JSON.stringify(data,null,2)+'\n')}
let last=0
export async function request(url,dest){
  if(fs.existsSync(dest))return true
  if(!url.startsWith(base)&&!url.startsWith('https://sig-nal-z.com/sig_pho/'))throw Error(url)
  for(let i=0;i<3;i++){
    await pause(Math.max(0,220-(Date.now()-last)))
    last=Date.now()
    try{
      const r=await fetch(url,{signal:AbortSignal.timeout(30000),redirect:'manual'})
      if(r.status===403 || r.status===429 || r.status===503)throw Error('STOP '+r.status+' '+url)
      if(r.ok){
        const buf=Buffer.from(await r.arrayBuffer())
        if(buf.length && (!dest.endsWith('.jpg')||buf[0]===255)){
          fs.writeFileSync(dest+'.tmp',buf)
          fs.renameSync(dest+'.tmp',dest)
          return true
        }
      }
      if(r.status===404)break
    }catch(e){if(e.message.startsWith('STOP'))throw e}
    await pause(3000*(i+1))
  }
  console.log('missing',url)
  return false
}
