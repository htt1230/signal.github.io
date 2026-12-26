import fs from 'node:fs'
import {cache,read,base,norm,save} from './survey.mjs'

const get=file=>JSON.parse(fs.readFileSync(cache+file))
const {pages}=get('manifest.json')
const images=fs.existsSync(cache+'image-index.json')?get('image-index.json'):{}
const records={}
const tags={1:'正面',2:'側面',3:'下面',4:'背面',5:'レンズ',p:'銘板',a:'交差点全景',b:'正面・青系',r:'正面・赤系',y:'正面・黄系',m:'動画'}
const csv=[['ID','個別ページ','媒体URL','保存名','画像種別候補','幅px','高さpx','サイズB','SHA256']]
for(const entry of get('index.json')){
  const page=entry.detail
  const id=page.split('/').at(-1).split('.')[0]
  if(!pages[page])continue
  const $=read(page)
  $('script,style,noscript').remove()
  $('br').replaceWith('\n')
  const lines=$('body').text().split(/\n/).map(norm).filter(Boolean)
  const detail=lines.filter(l=>/^・?\s*(?:形\s*式|型\s*式|製\s*造\s*年\s*月|レンズ|設置度|光源|仕様|材質|信号機番号)\s*[:：]/.test(l))
  const date=detail.find(l=>l.includes('製'))?.split(':').at(-1).trim()
  const uncertain=!!date&&/[?不明頃推定約〜～]|解読|らし|以[前降]/.test(date)
  const media=pages[page].map(path=>{
    const name=path.slice(9).replaceAll('/','_')
    const code=name.match(/_([a-z0-9]+)\.[^.]+$/i)?.[1]
    const role=tags[code]??null
    const file=images[name]??{}
    csv.push([id,base+page,'https://sig-nal-z.com'+path,name,role,file.width,file.height,file.bytes,file.sha256])
    return {name,role,source:'https://sig-nal-z.com'+path}
  })
  records[id]={detail,source:base+page,list:base+entry.page,media,uncertain,date}
}
save(cache+'evidence.json',records)
const serialize=value=>'"'+String(value??'').replaceAll('"','""')+'"'
fs.writeFileSync(cache+'media.csv','\uFEFF'+csv.map(row=>row.map(serialize).join(',')).join('\r\n')+'\r\n')
const uncertain=Object.entries(records).filter(([,v])=>v.uncertain).map(([k])=>k)
save('reports/date-review.json',uncertain)
console.log({records:Object.keys(records).length,mediaLinks:csv.length-1,uncertain:uncertain.length})
