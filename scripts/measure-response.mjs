import {spawnSync} from 'node:child_process'
import fs from 'node:fs'
import {timing,Lamp} from '../src/runtime/response.js'
const local='./.local/node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe'
const ff=process.env.FFMPEG_PATH||(fs.existsSync(local)?local:'ffmpeg'),cache='survey/cache/'
const regionsByFile={koito_koito70:[[52,64,11],[94,64,11],[135,64,11]],koi_ho_ho_koi05:[[79,84,8]]}
for(const [file,regions] of Object.entries(regionsByFile)){
if(fs.existsSync(cache+file+'.rgb.json')&&!process.argv.includes('--refresh'))continue
const path=cache+'photos/'+file+'_m.mp4',data=spawnSync(ff,['-hide_banner','-i',path,'-an','-vf','fps=60,scale=180:136','-f','rawvideo','-pix_fmt','rgb24','-'],{maxBuffer:650000000,windowsHide:true})
if(data.status!==0)throw data.error||Error(data.stderr.toString())
console.log(data.stderr.toString().split('\n').filter(l=>l.includes('Video:')).slice(0,1))
const p=data.stdout,frames=[]
for(let j=0;j+180*136*3<=p.length;j+=180*136*3){
frames.push(regions.map(([x,y,r])=>{
const rgb=[0,0,0];let n=0
for(let a=-r;a<=r;a++)for(let b=-r;b<=r;b++)if(a*a+b*b<=r*r){
const idx=j+3*((y+b)*180+x+a)
for(let k=0;k<3;k++)rgb[k]+=p[idx+k]
n++
}
return rgb.map(v=>Math.round(v/n))
}))
}
fs.writeFileSync(cache+file+'.rgb.json',JSON.stringify(frames))
console.log(frames.length/60)
}
const v=JSON.parse(fs.readFileSync(cache+'koito_koito70.rgb.json'))
const p=JSON.parse(fs.readFileSync(cache+'koi_ho_ho_koi05.rgb.json'))
const results={}
const round=v=>Math.round(v*100)/100
for(const [label,file,lens,channel,on,off] of [['green',v,0,1,7.467,47.4],['yellow',v,1,1,47.433,50.367],['red',v,2,0,50.433,7.433],['walk',p,0,1,31.533,31.833]]){
 const response=results[label]={}
 for(const [t,up] of [[on,true],[off,false]]){
  const rgb=Array.from({length:label==='walk'?9:13},(_,j)=>file[Math.round(t*60)+2*(j-(label==='walk'?4:5))][lens])
  const s=rgb.map(pixel=>pixel[channel])
  const q=s.map(x=>(x-s[0])/(s.at(-1)-s[0]))
  const find=h=>{const i=q.findIndex(v=>v>=h);return (i-1+(h-q[i-1])/(q[i]-q[i-1]))/30}
  const measuredMs=1000*(find(.9)-find(.1))
  const duration=config=>{
   const lamp=new Lamp(true,config,up?0:1)
   lamp.command(up?1:0,0)
   let start=null
   for(let j=0;j<5000;j++){
    const value=lamp.sample(j/10000),progress=up?value:1-value
    if(start===null&&progress>=.1)start=j
    if(progress>=.9)return (j-start)/10
   }
  }
  response[up?'rise':'fall']={sampleSecond:t,channel:'RGB'[channel],samples:s,rgb,measuredMs:round(measuredMs),initialMs:duration(timing()),adjustedMs:duration(timing({},label))}
 }
}
const edges=[]
for(let i=29*60;i<34*60;i++)if(p[i-1][0][1]<176&&p[i][0][1]>=176)edges.push(i)
const period=(edges.at(-1)-edges[0])/60/(edges.length-1)
console.log('pedestrian period',period,'rising edges',edges.length)
const data={sources:['https://sig-nal-z.com/sig_cole/koi_h/h_ko24mp2z.htm','https://sig-nal-z.com/sig_cole/koi_ho_sho/ho_ko0d31.htm'],regionsByFile,resize:[180,136],pedestrianPeriod:period,walkEdges:edges.map(i=>round(i/60)),results}
fs.writeFileSync('reports/response.json',JSON.stringify(data,null,2)+'\n')
console.table(Object.entries(results).map(([name,{rise,fall}])=>({name,on:rise.measuredMs,model:rise.adjustedMs,off:fall.measuredMs,decay:fall.adjustedMs})))
