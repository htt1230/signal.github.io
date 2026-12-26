import fs from 'node:fs'
import {read,key,base,cache,norm,save,photoURLs} from './survey.mjs'
const index=JSON.parse(fs.readFileSync(cache+'index.json'))
const models=JSON.parse(fs.readFileSync('survey/measurements/models.json'))
const progress=JSON.parse(fs.readFileSync('survey/metadata/progress.json'))
const names={'住友電工':'住友電気工業','関西シグナル':'関西シグナルサービス','陸運電機':'交通システム電機'}
const sources={}, groups={}, observations={}
const manifest=JSON.parse(fs.readFileSync(cache+'manifest.json'))
const totals={}
const idMap=new Map()
const stateNames=['未調査','調査済み','資料不足','モデル生成済み','比較検証済み','要修正','完成']
const archive=cache+'facts.json'
const facts=fs.existsSync(archive)?JSON.parse(fs.readFileSync(archive)):{}
const dateReview=new Set(fs.existsSync('reports/date-review.json')?JSON.parse(fs.readFileSync('reports/date-review.json')):[])
const extract=(detail)=>{
  if(!fs.existsSync(key(detail)))return {}
  if(facts[detail]&&!process.argv.includes('--reparse'))return facts[detail]
  const $=read(detail)
  $('script,style,noscript').remove()
  $('br').replaceWith('\n')
  const lines=$('body').text().split(/\n/).map(norm).filter(Boolean)
  const text=lines.join(' ')
  const lead=text.split(/正面|Detail|横面|拡大|クリック|↑/i)[0].slice(0,160)
  const product=lines.join('\n').match(/(?:型|形)\s*式\s*[:：]\s*([^\n・]{1,50})/)?.[1]?.trim()||null
  const date=text.match(/製\s*造\s*年\s*月\s*:\s*((?:(?:昭和|平成|令和)?(?:\d{1,4}|元)年)(?:\s*\d+月)?)/)?.[1]??null
  const lamps=text.match(/レンズ\s*:\s*([^・]{1,78})/)?.[1]??''
  const place=lines.find(x=>/^(北海道|東京都|京都府|大阪府|.{2,3}県)/.test(x))
  return facts[detail]={lead,product,date,lamps,location:place?.match(/^(北海道|東京都|京都府|大阪府|.{2,3}県)/)?.[1]??null,photos:photoURLs($,detail).length}
}
const catalog=index.map(item=>{
  const {detail,page,kind,code,label,headline}=item
  const id=detail.split('/').pop().split('.')[0]
  const d=extract(detail), m=models[id]
  const title=item.maker==='他のメーカー'?norm(read(page)('title').text()).split('/'):[]
  const vendor=item.maker==='他のメーカー'?title[2]:item.maker
  const maker=names[vendor]??vendor
  const family=item.family||headline
  const tags=[d.lead,d.lamps,label,headline,family].join(' ')
  const mm=Array.from(new Set([...tags.matchAll(/(150|200|250|300|400)\s*(?:mm|φ|Φ)/gi)].map(v=>Number(v[1]))))
  const source=base+detail
  const led=/LED|発光ダイオード|素子|面拡散|面発光/i.test(tags)
  const light=['bulb','arrowBulb','multi'].includes(m?.optics)?'電球':m||led?'LED':/電球|網目|レモン|濃色|格子|ブツブツ|スタンレー|ダークアイ|スフェリカル|ドットレンズ|三角パターン|西日対策|蛇の目|多眼レンズ|インターレ[スズ]|ガラスレンズ/.test(tags)?'電球':null
  const type=m?.body??tags.match(/八角[形型]|フラット|角[型形]|丸[型形]|[一分][体割][型形]|薄[型形]|六角[形型]|弁当箱|懸垂型/)?.[0].replace('形','型')??null
  const material=m?.material??tags.match(/ステンレス|アルミ|FRP|樹脂|金属製/)?.[0]??null
  const optical=d.lamps?.match(/(?:アスタリスク|スタンレー|ダークアイ|面拡散|レモン|網目|ブツブツ|ドット|格子|濃色|日亜|スフェリカル|\d+周|\d+素子)/g)??[]
  const flags=['自転車','試作','フードレス','積雪','懸垂','カウントダウン'].filter(x=>tags.includes(x))
  if(/経過|残時間/.test(tags))flags.push('経過時間')
  const status=progress[id]?.status??(m?'モデル生成済み':d.lead?'調査済み':'資料不足')
  const product=d.product&& !/不明|未確認|空欄|解読|読[めみ]|^[-ー?]+$/.test(d.product)?d.product.replace(/^形式:/,'').replace('と考えられる','?'):null
  const rec={id,code,maker,kind,family,group:headline,product,date:d.date??null,light,type,material,diameters:mm,optical,flags,location:d.location??null,source,status,available:!!m,confidence:m?'画像推定':d.lead?'自動抽出・未照合':'資料不足'}
  if(!stateNames.includes(status))throw Error('status '+id)
  totals[status]=(totals[status]??0)+1
  const media=manifest.pages[detail]??[]
  sources[id]={list:base+page,detail:source,photos:media.filter(x=>!/\.(?:mp4|mov|mpg)$/i.test(x)).length,videos:media.filter(x=>/\.(?:mp4|mov|mpg)$/i.test(x)).length}
  const initial=d.lead?.split(' ')[0]||vendor
  rec.originalMaker=initial
  if(m?.plate){
    rec.product=m.plate.product
    rec.date=m.plate.date
    rec.conflict=m.plate.note
  }
  rec.detailCode=d.lead?.split(' ')[1]??null
  rec.productUncertain=rec.product?.includes('?')??false
  rec.dateUncertain=!m?.plate&&dateReview.has(id)
  const year=rec.date?.match(/^(昭和|平成|令和)?(元|\d+)年/)
  rec.year=year&&(year[1]||year[2].length===4)?({昭和:1925,平成:1988,令和:2018}[year[1]]??0)+(year[2]==='元'?1:Number(year[2])):null
  const match=(headline+' '+family+' '+(d.lead??'')).match(/(小糸工業|小糸|コイト|日本信号|NS|京三製作所|京三|信号電材|電材|三協高分子|三協)(?:製|ボディ|小型)/)
  const related=match?({小糸:'コイト電工',コイト:'コイト電工',小糸工業:'コイト電工',NS:'日本信号',京三:'京三製作所',電材:'信号電材',三協:'三協高分子'}[match[1]]??match[1]):null
  rec.oem=m?.oem??null
  if(m?.directions)rec.directions=m.directions
  if(progress[id]?.note)rec.review=progress[id].note
  rec.bodySupplierCandidate=related&&related!==maker?related:null
  const codeKey=[maker,kind,code].join('/')
  if(!idMap.has(codeKey))idMap.set(codeKey,[])
  idMap.get(codeKey).push(id)
  observations[id]={originalMaker:initial??null,oem:m?.oem??null,front:m?.views[0]??null,side:m?.views[1]??null,rear:m?.views[2]??null,bottom:m?.views[3]??null,hood:m?.hood??null,mount:m?.mount??null,paint:m?.paint??null,measurements:m?.mm??null,review:progress[id]?.note??null}
  const group=[kind,maker,family].join(' / ')
  if(!m)(groups[group]??=[]).push(id)
  return rec
})
if(new Set(catalog.map(r=>r.id)).size!==index.length)throw Error('ID collision')
for(const id in models)if(!catalog.some(r=>r.id===id))throw Error(id)
catalog.sort((a,b)=>(Object.keys(models).indexOf(a.id)+1||1e6)-(Object.keys(models).indexOf(b.id)+1||1e6))
save(archive,facts)
save('data/catalog.json',catalog)
save('data/sources.json',sources)
save('data/variants.json',observations)
save('reports/pending.json',groups)
save('reports/catalog-audit.json',{totals,kind:Object.fromEntries(Object.entries(Object.groupBy(catalog,r=>r.kind)).map(([k,v])=>[k,v.length])),duplicateCodes:Object.fromEntries([...idMap].filter(([,v])=>v.length>1)),codeReview:catalog.filter(x=>x.detailCode?.toLowerCase()!==x.code.toLowerCase()).map(x=>x.id),uncertainProduct:catalog.filter(r=>!r.product||r.productUncertain).map(r=>r.id),bodySupplierReview:catalog.filter(r=>r.bodySupplierCandidate).map(r=>r.id)})
save('data/dimensions.json',Object.fromEntries(Object.entries(models).map(([id,m])=>[id,{mm:m.mm,reference:m.reference,method:'画像推定',lens:m.lensBasis}])))
console.log({total:catalog.length,makers:new Set(catalog.map(x=>x.maker)).size,details:Object.keys(facts).length,products:catalog.filter(x=>x.product).length,modeled:Object.keys(models).length})
