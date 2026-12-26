import fs from 'node:fs'
import sharp from 'sharp'
const read=p=>JSON.parse(fs.readFileSync(p))
const root='survey/cache/',privateDir=root+'comparisons/'
fs.mkdirSync(privateDir,{recursive:true})
const evidence=read(root+'evidence.json'),fit=read(root+'ring-fit.json'),records=read('data/catalog.json')
const table=['# 光学ユニットの比較','','各シートは左から昼の点灯・消灯、夜の点灯・消灯、直射日光、逆光、曇天、斜め45度。行は表の灯色順です。光点は表面に見える推定位置です。内部の実装数とは区別します。原本を含む比較画像は調査用の survey/cache/comparisons にのみ保存します。','','| ID | 灯色・方向と光点数 | 掲載ページ |','| --- | --- | --- |']
const names={green:'青',yellow:'黄',red:'赤',walk:'歩行',stop:'停止',left:'左',right:'右',straight:'直進','down-left':'左下','up-left':'左上','up-right':'右上'}
let count=0
const mm=read(root+'image-index.json')
const targets=process.argv.slice(2)
for(const r of records.filter(x=>x.available)){
 const id=r.id,source=evidence[id],units=Object.values(read('data/optics/'+id+'.json'))
 const path='reports/lenses/'+id+'.jpg'
 if(!fs.existsSync(path))throw Error(path)
 table.push('| ['+id+'](lenses/'+id+'.jpg) | '+units.map(u=>names[u.channel]+(u.points?' '+u.points.length:'')).join(' / ')+' | [出典]('+r.source+') |')
 if(targets.length&&!targets.includes(id))continue
 const layers=[],size=252
 const file=tag=>source.media.find(v=>v.name.includes('_'+tag+'.'))?.name
 const tile=async(img,j,k)=>{
  layers.push({input:await img.resize(size,size,{fit:'contain',background:'#1d2833'}).png().toBuffer(),left:k*(size+3),top:j*(size+4)})
 }
 for(const [j,u] of units.entries()){
  const channel=u.channel,ring=fit[id]?.[channel]
  const tag=({walk:'b',stop:'r',green:'b',red:'r',yellow:'y'})[channel]??'1'
  const on=file(tag)??file('1'),off=file(tag==='b'?'r':'b')??(on?.endsWith('gif')?on:null)
  const ref=async(name,k,frame=0)=>{
   if(!name||!mm[name])return
   let image=sharp(root+'photos/'+name,{page:frame})
   const {width,height}=mm[name]
   if(ring&&k!==0){
    const [x,y,rx,ry]=ring.crop
    if(x>=rx&&y>=ry&&x+rx<width&&y+ry<height)image=image.extract({left:x-rx,top:y-ry,width:rx*2,height:ry*2})
   }else if(k!==0&&r.kind==='pedestrian'){
    const h=Math.floor(height*.38),top=Math.floor(height*(tag==='r'?.126:.493))
    image=image.extract({left:0,top,width,height:h})
   }
   await tile(image,j,k)
  }
  await ref(file('5'),0)
  await ref(on,1,tag==='r'&&on?.endsWith('.gif')?33:0)
  if(r.kind!=='arrow')await ref(off,3,tag==='b'&&off?.endsWith('.gif')?33:0)
  for(const [k,col] of [[2,0],[4,1],[5,2]])await tile(sharp(path).extract({left:col*302,top:j*302,width:300,height:300}),j,k)
 }
 await sharp({create:{width:6*(size+3),height:units.length*(size+4),channels:3,background:'#26313b'}}).composite(layers).jpeg({quality:93}).toFile(privateDir+id+'.jpg')
 count++
}
fs.writeFileSync('reports/optical-comparison.md',table.join('\n')+'\n')
console.log(count,'private comparison sheets')

