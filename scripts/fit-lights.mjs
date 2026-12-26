import fs from 'node:fs'
import sharp from 'sharp'
const read=p=>JSON.parse(fs.readFileSync(p))
const e=read('survey/cache/evidence.json')
const keys=read('survey/measurements/optical-ids.json'),cache='survey/cache/photos/'
const out={}
const sizes={
1:[41,41,41],5:[52,52,52],6:[52,52,52],7:[53,53,53],8:[52,52,52],9:[39,39,39],10:[34,34,34],15:[41,41,41],16:[41,41,41],19:[42,42,42],23:[53,53,53],24:[52,52,52],25:[52,52,52],26:[53,53,53],45:[51,51,51],47:[41,41,41],50:[41,41,41],51:[41,41,41],52:[41,41,41],56:[53,53,53],57:[52,52,52],58:[51,51,51]}
const TAU=Math.PI*2
for(const [ix,rs] of Object.entries(sizes)){
 const id=keys[ix],row=out[id]={}

 for(const [k,s] of ['b','y','r'].entries()){
 let file=e[id].media.find(v=>v.name.endsWith('_'+s+'.jpg')).name
 let {data,info:{width:w,height:h}}=await sharp(cache+file).removeAlpha().raw().toBuffer({resolveWithObject:true})
 let vertical=w<h,sx=vertical?108:175+(k-1)*98,sy=vertical?225+(1-k)*124:80
 let sum=0,x1=0,y1=0
 const channel=new Float32Array(w*h)
 for(let y=sy-65;y<sy+65;y++)for(let x=sx-65;x<sx+65;x++){
 let p=(y*w+x)*3,r=data[p],g=data[p+1],b=data[p+2],a=Math.max(0,[g-r,Math.min(r,g)-b,r-g][k]-35)
 channel[y*w+x]=[g+.3*b-.1*r,g+.22*r-.15*b,r+.35*g][k]
 if(Math.abs(x-sx)>=55||Math.abs(y-sy)>=55)continue
 sum+=a;x1+=a*x;y1+=a*y
 }
 let cx=x1/sum,cy=y1/sum,R=rs[k]
 
 let mx=0,my=0
 for(let i=0;i<3;i++){
 let sum=0,x1=0,y1=0,xx=0,yy=0
 for(let y=Math.floor(cy-R);y<=cy+R;y++)for(let x=Math.floor(cx-R);x<=cx+R;x++){
 if(Math.hypot(x-cx,y-cy)>R)continue
 let p=(y*w+x)*3,r=data[p],g=data[p+1],b=data[p+2],a=Math.max(0,[g-r,Math.min(r,g)-b,r-g][k]-40)
 sum+=a;x1+=a*x;y1+=a*y;xx+=a*x*x;yy+=a*y*y
 }
 cx=x1/sum;cy=y1/sum;mx=Math.sqrt(xx/sum-cx*cx);my=Math.sqrt(yy/sum-cy*cy)
 }
 const aspect=Math.max(.95,Math.min(1.05,my/mx))
 const sample=(x,y)=>{
 let i=Math.floor(x),j=Math.floor(y),p=i+w*j,a=x-i,b=y-j
 return (1-b)*((1-a)*channel[p]+a*channel[p+1])+b*((1-a)*channel[p+w]+a*channel[p+w+1])
 }
 const offset=Object.keys(sizes).indexOf(ix)
 const macro=[[189,168,118,115],[175,151,115,105],[177,161,103,99],[176,165,109,106],[174,136,114,110],[211,171,117,110],[228,177,90,85],[192,177,108,100],[192,166,106,101],[172,171,129,126],[171,161,103,103],[176,175,95,93],[132,169,122,118],[175,180,115,110],[169,129,113,110],[197,168,116,110],[200,164,107,107],[211,165,106,105],[170,154,111,110],[167,169,111,108],[163,136,101,97],[170,130,99,97]][offset]
 const base=[6,12,16,21,26,31,36,43],d6=[6,12,18,24,31],d7=[6,12,18,24,30,38],dR=[5,10,15,20,25,29]
 const ko=[[6,12,18,24,30,36],[6,12,18,24,30,36],[6,12,18,24,30]]
 const ns=[d6,d7,dR],ky=[d6,[6,12,18,24,31,39,47],dR]
 const layouts={
  1:ko,5:[[6,12,18,22,26,30,36,42],[5,10,15,20,25,31,37,43],[5,10,16,21,25,30,37,43]],
  8:Array(3).fill([6,12,18,24,29,33,37,42]),
  9:Array(3).fill([5,10,15,19,24,30]),10:Array(3).fill([6,12,18,23,28,32]),
  16:Array(3).fill([6,12,18,24,30,36,42,48,54]),
  19:[[7,13,20,26,33,39,47],[7,14,20,27,34,41,48],[7,14,20,27,34,41,48]],
  23:ky,24:[[6,13,19,24],[6,12,18,24,30],[5,10,15,20,25]],
  25:ky,26:[ko[0],ko[1],ko[0]],45:Array(3).fill([5,10,15,19,24,30]),
  47:ns,51:ns,52:ns,56:ns,57:ns,58:ns
 }
 const counts=layouts[ix]?.[k]??base
 // Fit the angular phase of each observed band. Counts are author estimates,
 // not inferred package counts behind a scattering plate.
 const bands=[]
 const outer=({5:.913,6:.884,7:.9,10:.88,15:.866,16:.91,19:.898,24:.76,50:.89,47:.84,51:.84,52:.84,56:.84,57:.84,58:.84})[ix]??.91
 for(const [j,n] of counts.entries()){
   let best={score:-Infinity}
   const spacing=outer/counts.length
   for(let shift=-.28;shift<=.28;shift+=.04){
     const radius=spacing*(j+1+shift)
     let x=0,y=0
     for(let t=0;t<8*n;t++){
       const a=TAU*t/(8*n)
       const v=sample(cx+radius*R*Math.cos(a),cy+radius*R*aspect*Math.sin(a))
       x+=v*Math.cos(n*a);y+=v*Math.sin(n*a)
     }
     const score=Math.hypot(x,y)/(8*n)
     if(score>best.score)best={n,score,phase:Math.atan2(y,x)/TAU,radius}
   }
   const clear=best.score>=7
   const radius=clear?best.radius:spacing*(j+1)
   bands.push({count:n,contrast:+best.score.toFixed(1),turn:clear?+best.phase.toFixed(3):((.75*n)%1),radius:Math.round(radius*1000)})
 }
 row[['green','yellow','red'][k]]={file,crop:[Math.round(cx),Math.round(cy),R,Math.round(R*aspect)],macro,bands}
 }

}
fs.writeFileSync('survey/cache/ring-fit.json',JSON.stringify(out,null,2))
const dots={}
for(const [ix,tag,frame,x1,y1,x2,y2,sep,threshold] of [[36,'5',0,105,81,249,264,5,145],[37,'5',0,87,58,245,257,6,140],[36,'1',33,68,85,146,203,3,155],[37,'r',0,65,88,144,201,3,155]] ){
const file=e[keys[ix]].media.find(v=>v.name.includes('_'+tag+'.')).name
const {data,info:{width:w,channels:c}}=await sharp('survey/cache/photos/'+file,{page:frame}).removeAlpha().raw().toBuffer({resolveWithObject:true})
let cand=[],red=tag!=='5'&&[36,37].includes(ix)
for(let y=y1;y<y2;y++)for(let x=x1;x<x2;x++){
 const p=(y*w+x)*c,r=data[p],g=data[p+1],b=data[p+2]
 let a=red?r+.69*g+.08*b:g+.32*b
 if(a>(red?330:264)&&(red?r-g>5:g-r>25))cand.push({x,y,a})
}
let pts=[]
for(const p of cand.sort((a,b)=>b.a-a.a))if(!pts.some(t=>Math.hypot(p.x-t.x,p.y-t.y)<(red?4.2:ix===37?8.3:7.0)))pts.push(p)
pts.sort((a,b)=>a.y-b.y||a.x-b.x)

dots[ix+'-'+tag]=pts.map(p=>[p.x,p.y])
}
fs.writeFileSync('survey/cache/diodes.json',JSON.stringify(dots))
