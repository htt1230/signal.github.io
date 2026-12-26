import fs from 'node:fs'
import sharp from 'sharp'
const read=file=>JSON.parse(fs.readFileSync(file))
const evidence=read('survey/cache/evidence.json'),fit=read('survey/cache/ring-fit.json')
const summary={}
for(const [id,channels] of Object.entries(fit)){
 const u=read('data/optics/'+id+'.json').green
 const [cx,cy,rx,ry]=channels.green.macro
 const file=evidence[id].media.find(r=>r.name.includes('_5.')).name
 const {data,info:{width:w,height:h}}=await sharp('survey/cache/photos/'+file).removeAlpha().raw().toBuffer({resolveWithObject:true})
 const peaks=[]
 const score=(x,y)=>{
  const p=(x+w*y)*3
  return data[p+1]+.3*data[p+2]-.18*data[p]
 }
 const minGap=rx*(u.style==='diamond'?.117:u.style==='dot'?.075:.09)
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
  if(Math.hypot((x-cx)/rx,(y-cy)/ry)>.995)continue
  const v=score(x,y)
  if(v<160||data[3*(x+y*w)+1]-data[3*(x+y*w)]<18)continue
  if(v>=Math.max(score(x-1,y),score(x+1,y),score(x,y-1),score(x,y+1)))peaks.push({x,y,v})
 }
 const accepted=[]
 for(const a of peaks.sort((a,b)=>b.v-a.v))if(!accepted.some(b=>Math.hypot(a.x-b.x,a.y-b.y)<minGap))accepted.push(a)
 if(!accepted.length)continue
 const points=u.points.map(([a,b])=>({x:cx+rx*(a/500-1),y:cy+ry*(b/500-1)}))
 function measure(p,q){
  const d=p.map(a=>Math.min(...q.map(b=>Math.hypot(a.x-b.x,a.y-b.y)))*100/(rx+ry)).sort((a,b)=>a-b)
  return {median:+d[d.length>>1].toFixed(2),p90:+d[Math.floor(d.length*.9)].toFixed(2)}
 }
 const before=channels.green.initialBands
 const initial=[{x:cx,y:cy}]
 if(before)for(const b of before)for(let i=0;i<b.count;i++){
   const a=(i+b.turn)*Math.PI*2/b.count
   initial.push({x:cx+rx*b.radius/1000*Math.cos(a),y:cy+ry*b.radius/1000*Math.sin(a)})
 }
 const results={prior:before?measure(initial,accepted):null,peaks:accepted.length,estimated:points.length,modelToPhoto:measure(points,accepted),photoToModel:measure(accepted,points)}
 summary[id]=results
 console.log(id,accepted.length,points.length,results.modelToPhoto.median,results.modelToPhoto.p90)
}
fs.writeFileSync('reports/optical-error.json',JSON.stringify(summary,null,2)+'\n')
