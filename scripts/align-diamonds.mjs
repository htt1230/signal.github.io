import sharp from 'sharp'
import fs from 'node:fs'
const read=p=>JSON.parse(fs.readFileSync(p))
const path='survey/cache/ring-fit.json',fit=read(path),keys=read('survey/measurements/optical-ids.json')
// Optical centres can be displaced by the housing lip in oblique views.
// cx, cy, aperture radii, radial distance to outermost visible row in pixels.
const centres={
23:[170,165,104,100,97,93],24:[173,177,100,94,78,76],25:[177,166,125,117,110,104],
47:[197,177,115,110,106,101],51:[201,181,112,110,98,97],52:[202,176,115,110,101,98],
56:[175,150,116,111,101,98],57:[179,149,107,103,94,89],58:[166,159,100,95,88,84]
}
for(const [i,[x,y,rx,ry,ox,oy]] of Object.entries(centres)){
 const f=fit[keys[i]].green
 const {data,info:{width:w}}=await sharp('survey/cache/photos/'+f.file.replace('_b.','_5.')).blur(2).raw().toBuffer({resolveWithObject:true})
 f.macro=[x,y,rx,ry]
 const score=(x,y)=>{const p=3*(Math.round(y)*w+Math.round(x));return data[p+1]*.8+data[p+2]*.5-data[p]*.04}
 f.initialBands=f.bands
 f.bands=f.bands.map(({count},j)=>{
   let best={contrast:-Infinity}
   for(let n=count-2;n<=count+2;n++)for(let k=-6;k<=6;k++){
    const s=(j+1+k/20)/f.bands.length
    let re=0,im=0
    for(let q=0;q<n*16;q++){
     const a=q*Math.PI*2/(n*16)
     const v=score(x+ox*s*Math.cos(a),y+oy*s*Math.sin(a))
     re+=v*Math.cos(n*a);im+=v*Math.sin(n*a)
    }
    const contrast=Math.hypot(re,im)/(n*16)
    if(contrast>best.contrast)best={count:n,turn:+(Math.atan2(im,re)/(Math.PI*2)).toFixed(3),radius:Math.round(500*s*(ox/rx+oy/ry)),contrast:+contrast.toFixed(1)}
   }
   return best
 })
 console.log(i,f.bands.map(r=>r.count+'@'+r.radius).join(' '))
}
fs.writeFileSync(path,JSON.stringify(fit,null,2))
