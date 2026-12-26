import fs from 'node:fs'
import {save} from './survey.mjs'
const read=path=>JSON.parse(fs.readFileSync(path))
const catalog=read('data/catalog.json')
const shapes=read('survey/measurements/models.json')
const review=read('survey/metadata/progress.json')
const stats=read('reports/geometry.json')
const results={}
const relative=(a,b)=>Math.round((a/b-1)*1000)/10
for(const r of catalog.filter(r=>r.available)){
  const model=shapes[r.id]
  const [width,height,lens]=model.reference.match(/[0-9]+/g).map(Number)
  const d=model.mm
  const path='reports/views/'+r.id+'.jpg'
  const qa=review[r.id]
  const aspect=relative(d.width/d.height,width/height)
  const glass=relative(d.lens/d.height,lens/height)
  const lod2=stats[r.id]?.[2].bounds
  results[r.id]={source:r.source,observationsPx:{width,height,lens},estimatedMm:d,aspectDeltaPercent:aspect,lensHeightDeltaPercent:glass,meshLod2Mm:lod2?.map(v=>Math.round(v*1000)),sheet:fs.existsSync(path)?path:null,note:qa?.note??null}
}
save('reports/ratios.json',results)
const rows=Object.entries(results)
const average=key=>(rows.reduce((n,[,r])=>n+Math.abs(r[key]),0)/rows.length).toFixed(1)
const lines=['# 写真比率の点検','','正面写真を縮小表示して読み取った幅・高さ・開口と、モデルの筐体設計値を比較した。幅高さ比の平均絶対差は '+average('aspectDeltaPercent')+'%、開口径と高さの比では '+average('lensHeightDeltaPercent')+'%。同じ写真を寸法推定にも使っているため、独立した精度評価には使えない。遠近、遮蔽、丸め、投影角、突起の扱いで誤差が生じる。側面や背面の輪郭、金具や穴の位置、LEDの粒数、材質は定性的な評価に留まる。','','符号は設計比率を写真の読み取り比率で割り、1 を引いた百分率。写真の単位は表示時の px。開口は車両・矢印では円形レンズ、歩行者では角窓の幅。画像シートの上段は正面、左、右、背面。下段は下面、斜め前、斜め後。','','| ID / 7方向 | 写真 幅×高さ / 開口 | 幅高さ比の差 | 開口高さ比の差 | 再確認事項 |','| --- | --- | ---: | ---: | --- |']
for(const [id,r] of rows){
  const {width,height,lens}=r.observationsPx
  lines.push('| ['+id+'](views/'+id+'.jpg) | '+width+'×'+height+' / '+lens+' | '+r.aspectDeltaPercent+'% | '+r.lensHeightDeltaPercent+'% | '+(r.note||'未確認')+' |')
}
fs.writeFileSync('reports/comparison.md',lines.join('\n')+'\n')
console.log('ratio review',rows.length,rows.filter(([,r])=>!r.sheet).length,'missing sheets')
