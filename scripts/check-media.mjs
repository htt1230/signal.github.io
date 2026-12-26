import fs from 'node:fs'
import {cache,save,base} from './survey.mjs'
const read=path=>JSON.parse(fs.readFileSync(path))
const {pages,files}=read(cache+'manifest.json')
const errors=read(cache+'failed.json')
const present=new Set(fs.readdirSync(cache+'photos'))
const sources=read('data/sources.json')
const gaps={},summary={},pending=[],nonDetail=[]
const observed={
 'koito_koito95_2.jpg':'側面は図鑑の代替テキストに撮影漏れの記載あり',
 'koito_koito95_4.jpg':'背面は図鑑の代替テキストに撮影漏れの記載あり',
 'koito_koito94_4.jpg':'背面は図鑑の代替テキストに撮影漏れの記載あり',
 'n_sig_n_sig15_1b.jpg':'点灯切替用の画像。正面の初期画像は別途あり',
 'ireg_ya_ya_sko4_4.jpg':'矢印灯器のタブ内画像',
 'ireg_ya_ya_omr7_2.jpg':'矢印灯器の側面',
 'koito_koito01_m.mp4':'取得時の応答は HTTP 200、Content-Length は 0',
 'koito_koito02_m.mp4':'取得時の応答は HTTP 200、Content-Length は 0'
}
const failedDetails=new Set()
const failure=name=>({url:'https://sig-nal-z.com'+files[name],reason:errors[name],note:observed[name]})
for(const [id,s] of Object.entries(sources)){
  const media=pages[s.detail.slice(base.length)]
  const names=media.map(url=>url.slice(9).replaceAll('/','_'))
  const photos=names.filter(n=>!/\.(?:mp4|mov|mpg)$/i.test(n))
  const videos=names.filter(n=>/\.(?:mp4|mov|mpg)$/i.test(n))
  const failed=names.filter(n=>errors[n]&&!present.has(n))
  if(failed.length){
    gaps[id]={source:s.detail,failed:failed.map(failure)}
    for(const n of failed)failedDetails.add(n)
  }
  if(photos.some(name=>!present.has(name)))pending.push(id)
  summary[id]={photos:photos.length,stored:photos.filter(n=>present.has(n)).length,videos:videos.length,storedVideos:videos.filter(n=>present.has(n)).length}
}
for(const name of Object.keys(errors)){
  if(present.has(name)||failedDetails.has(name))continue
  nonDetail.push({...failure(name),lists:Object.keys(pages).filter(page=>pages[page].includes(files[name])).map(page=>base+page)})
}
const sets=Object.values(summary)
const coverage={
  completePhotoSets:sets.filter(s=>s.photos>0&&s.photos===s.stored).length,
  partialPhotoSets:sets.filter(s=>s.stored>0&&s.photos>s.stored).length,
  withoutPhotos:sets.filter(s=>s.stored===0).length
}
save('reports/missing-sources.json',{coverage,navigation:read(cache+'missing.json').filter(s=>s.endsWith('.htm')).map(page=>base+page),gaps,nonDetail})
save(cache+'by-id.json',summary)
if(fs.existsSync('data/catalog.json')&&fs.existsSync('data/variants.json')){
  const rows=read('data/catalog.json'),variants=read('data/variants.json')
  const evidence=fs.existsSync(cache+'evidence.json')?read(cache+'evidence.json'):{}
  const headers=['ID','図鑑コード','詳細の表記','メーカー','掲載社名','製品型式候補','型式要照合','製造年月','年月要照合','種類','世代','系列','OEM','他社筐体候補','撮影地域','特殊仕様','筐体','正面','側面','背面','下面','幅mm','高さmm','奥行mm','レンズ記載径mm','モデル開口mm','間隔mm','光源','光学系','庇','庇長mm','取付','材質','塗装','寸法根拠','調査精度','進捗','要確認点','掲載欄の情報','写真の参照数','写真の保存数','動画の参照数','動画の保存数','一覧URL','出典URL']
  const specs=read('survey/measurements/models.json')
  const kinds={horizontal:'横型',vertical:'縦型',arrow:'矢印',pedestrian:'歩行者'}
  const lines=[headers]
  for(const r of rows){
    const info=variants[r.id]??{},mm=info.measurements??{},n=summary[r.id],source=sources[r.id]
    lines.push([r.id,r.code,r.detailCode,r.maker,r.originalMaker,r.product,(!r.product||r.productUncertain)?'要照合':'',r.date,(!r.date||r.dateUncertain)?'要照合':'',kinds[r.kind],r.family,r.group,r.oem,r.bodySupplierCandidate,r.location,r.flags.join('・'),r.type,info.front,info.side,info.rear,info.bottom,mm.width,mm.height,mm.depth,r.diameters.join(' / '),mm.lens,mm.pitch,r.light,r.optical.join('・'),info.hood,mm.hoodLength,info.mount,r.material,info.paint,specs[r.id]?.reference,r.confidence,r.status,r.review,evidence[r.id]?.detail.join(' / '),n.photos,n.stored,n.videos,n.storedVideos,source.list,source.detail])
  }
  const quote=value=>{
    const field=String(value??'').replaceAll('"','""')
    return '"'+(/^\s*[=+@-]/.test(field)?"'":'')+field+'"'
  }
  if(lines.some(line=>line.length!==headers.length))throw Error('catalog CSV columns')
  fs.writeFileSync(cache+'catalog.csv','\uFEFF'+lines.map(row=>row.map(quote).join(',')).join('\r\n')+'\r\n')
}
console.log('complete photo sets',Object.keys(summary).length-pending.length,'partial or queued',pending.length,'failed references',Object.keys(gaps).length)
await import('./check-videos.mjs')
