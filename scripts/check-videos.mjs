import fs from 'node:fs'
import {cache,save} from './survey.mjs'
const root=cache+'photos/',index=cache+'video-index.json'
const files=Object.keys(JSON.parse(fs.readFileSync(cache+'manifest.json')).files).filter(n=>/\.(mov|mp4|mpg)$/i.test(n))
const present=new Set(fs.readdirSync(root))
const previous=fs.existsSync(index)?JSON.parse(fs.readFileSync(index)):{}
const result={}
function inspect(name){
  const path=root+name
  const bytes=fs.statSync(path).size
  if(!process.argv.includes('--force')&&previous[name]?.bytes===bytes&&!previous[name].error)return previous[name]
  const fd=fs.openSync(path,'r')
  function read(offset,length){
    const data=Buffer.alloc(length)
    if(fs.readSync(fd,data,0,length,offset)!==length)throw Error('unexpected end')
    return data
  }
  function boxes(start,end){
    const entries=[]
    for(let p=start;p<end;){
      if(p+8>end||entries.length>100000)throw Error('box header')
      const data=read(p,8)
      const tag=data.toString('latin1',4,8)
      const size32=data.readUInt32BE()
      const size=size32===1?Number(read(p+8,8).readBigUInt64BE()):size32||end-p
      const header=size32===1?16:8
      if(!Number.isSafeInteger(size)||size<header||p+size>end)throw Error('box length '+tag)
      entries.push({tag,body:p+header,end:p+size})
      p+=size
    }
    return entries
  }
  try{
    if(/\.mpg$/i.test(name)){
      if(read(0,4).readUInt32BE()!==0x1ba)throw Error('MPEG pack header')
      return {bytes,container:'MPEG-PS',test:'pack header only'}
    }
    const top=boxes(0,bytes)
    const moov=top.find(b=>b.tag==='moov')
    if(!moov||!top.some(b=>b.tag==='mdat'&&b.end>b.body))throw Error('missing moov or mdat')
    const children=boxes(moov.body,moov.end)
    const tracks=children.filter(b=>b.tag==='trak').length
    if(!tracks)throw Error('missing tracks')
    const mvhd=children.find(b=>b.tag==='mvhd')
    if(!mvhd)throw Error('missing movie header')
    const h=read(mvhd.body,32)
    const scale=h.readUInt32BE(h[0]===1?20:12)
    const ticks=h[0]===1?Number(h.readBigUInt64BE(24)):h.readUInt32BE(16)
    if(!scale||!ticks)throw Error('invalid duration')
    return {bytes,container:name.split('.').at(-1),tracks,seconds:Math.round(ticks/scale*1000)/1000}
  }catch(e){return {bytes,error:e.message}}
  finally{fs.closeSync(fd)}
}
for(const name of files)if(present.has(name))result[name]=inspect(name)
const entries=Object.values(result)
const audit={referenced:files.length,stored:entries.length,bytes:entries.reduce((s,r)=>s+r.bytes,0),timed:entries.filter(r=>r.seconds).length,seconds:Math.round(entries.reduce((s,r)=>s+(r.seconds??0),0)),errors:Object.entries(result).filter(([,r])=>r.error).map(([name,r])=>({name,reason:r.error}))}
save(index,result)
save('reports/videos.json',audit)
console.log('video inspection',audit)
