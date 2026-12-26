import fs from 'node:fs'
const read=p=>JSON.parse(fs.readFileSync(p))
const catalog=read('data/catalog.json'),evidence=read('survey/cache/evidence.json'),facts=read('survey/cache/facts.json')
const images=read('survey/cache/image-index.json'),results=read('reports/optics.json')
const entries={}
for(const r of catalog){
 const e=evidence[r.id],f=facts[r.source.split('sig_cole/')[1]]
 const lens=e.media.find(v=>/_5\./.test(v.name))
 const line=[f.lead,f.lamps].join(' ')
 const tokens=line.match(/\d+(?:・\d+)*周|\d+素子|\d+列|アスタリスク|面拡散|面発光|格子|網目|スタンレー|日亜|ブツブツ|レモン|三角パターン|黒色|ドット/g)??[]
 const list=Object.entries(results).filter(([key])=>key.startsWith(r.id+'/'))
 entries[r.id]={maker:r.maker,product:r.product,series:r.family,source:r.source,light:r.light,
  macroCandidate:Boolean(images[lens?.name]),terms:[...new Set(tokens)],status:list.length?'試作・要照合':'光学系未照合',
  channels:list.map(([key])=>key.split('/')[1])}
}
const values=Object.values(entries)
const groups=Object.groupBy(values,r=>r.light)
const stats={total:values.length,macroCandidates:values.filter(x=>x.macroCandidate).length,prototypes:values.filter(x=>x.channels.length).length,channels:Object.keys(results).length,groups:Object.fromEntries(Object.entries(groups).map(([k,g])=>[k,g.length]))}
fs.writeFileSync('reports/optical-index.json',JSON.stringify({stats,entries},null,2)+'\n')
console.log(stats)
