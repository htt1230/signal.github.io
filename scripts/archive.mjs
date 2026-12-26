import fs from 'node:fs'
import {promises as fsp} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {pipeline} from 'node:stream/promises'
import {Readable} from 'node:stream'
import {cache,save} from './survey.mjs'

const args=process.argv.slice(2)
const {files,pages}=JSON.parse(fs.readFileSync(cache+'manifest.json'))
const dir=cache+'photos/'
fs.mkdirSync(dir,{recursive:true})
const existing=new Set(fs.readdirSync(dir))
const all=Object.keys(files)
const isMovie=name=>/\.(mp4|mov|mpg)$/i.test(name)
const types={photos:all.filter(x=>!isMovie(x)),videos:all.filter(isMovie)}
const status=cache+'archive.ndjson'
const errors=new Map()
if(fs.existsSync(status))for(const line of fs.readFileSync(status,'utf8').split('\n').filter(Boolean)){
  const {name,reason}=JSON.parse(line)
  if(reason&&!existing.has(name)&&!reason.startsWith('STOP '))errors.set(name,reason)
}
function report(){
  const result={updated:new Date().toISOString(),registered:JSON.parse(fs.readFileSync(cache+'index.json')).length,html:Object.keys(pages).length,top:fs.existsSync(cache+'s_colect.html')}
  for(const [type,names] of Object.entries(types)){
    const complete=names.filter(n=>existing.has(n)).length
    const failed=names.filter(n=>errors.has(n)).length
    result[type]={total:names.length,complete,failed,remaining:names.length-complete-failed}
  }
  function publish(path,data){
    const temporary=path+'.'+process.pid+'.tmp'
    save(temporary,data)
    fs.renameSync(temporary,path)
  }
  publish('reports/acquisition.json',result)
  publish(cache+'failed.json',Object.fromEntries(errors))
  console.log(JSON.stringify(result))
}
report()
if(!args.includes('--authorized'))process.exit(0)
let nextRequest=0,stopped=false
const tasks=[]
let done=0
async function storeMedia(name,response){
  const dest=dir+name
  const temp=dest+'.tmp'
  const expected=Number(response.headers.get('content-length'))
  if(response.headers.get('content-length')==='0')throw Error('empty response')
  if(!response.body)throw Error('no body')
  await pipeline(Readable.fromWeb(response.body),fs.createWriteStream(temp,{highWaterMark:1024*1024}))
  const {size}=await fsp.stat(temp)
  if(!size)throw Error('empty response')
  if(expected&&!response.headers.get('content-encoding')&&expected!==size)throw Error('size')
  const first=Buffer.alloc(16)
  const file=await fsp.open(temp)
  try{await file.read(first,0,16,0)}finally{await file.close()}
  const box=first.toString('ascii',4,8)
  const mpeg=first[0]===0&&first[1]===0&&first[2]===1
  const ok=isMovie(name)?(mpeg||['ftyp','moov','mdat','wide','free'].includes(box)):[255,137,71].includes(first[0])
  if(!ok)throw Error('signature')
  await fsp.rename(temp,dest)
  return size
}
async function get(name){
  if(!/^[a-z0-9_.%+-]+$/i.test(name)||!files[name].startsWith('/sig_pho/'))throw Error(name)
  let reason
  for(let attempt=0;attempt<3&&!stopped;attempt++){
    if(attempt)await wait(attempt*4000)
    const start=Math.max(Date.now(),nextRequest)
    nextRequest=start+125
    await wait(Math.max(0,start-Date.now()))
    const t=Date.now()
    try{
      const r=await fetch('https://sig-nal-z.com'+files[name],{redirect:'manual',signal:AbortSignal.timeout(isMovie(name)?900000:60000)})
      if(!r.ok){
        if([403,429,503].includes(r.status))stopped=true
        reason=(stopped?'STOP ':'HTTP ')+r.status
        await r.body?.cancel()
        if(stopped||r.status===404||r.status===410)break
        continue
      }
      const size=await storeMedia(name,r)
      existing.add(name)
      errors.delete(name)
      if(isMovie(name))console.log(name,size,Date.now()-t)
      return
    }catch(e){reason=e.message;if(e.code==='ENOSPC')stopped=true;if(reason==='empty response')break}
  }
  if(reason){
    if(!reason.startsWith('STOP '))errors.set(name,reason)
    fs.appendFileSync(status,JSON.stringify({name,reason})+'\n')
  }
}
for(const [type,names] of Object.entries(types)){
  if(args.includes('--photos')&&type==='videos'||args.includes('--videos')&&type==='photos')continue
  const todo=names.filter(n=>!existing.has(n)&&(!errors.has(n)||args.includes('--retry')))
  if(type==='videos')todo.sort((a,b)=>Number(a.endsWith('.mp4'))-Number(b.endsWith('.mp4')))
  let index=0
  async function worker(){
    while(index<todo.length&&!stopped){
      if(fs.existsSync(cache+'pause')){stopped=true;break}
      if(type==='videos'){
        const disk=await fsp.statfs(dir)
        if(disk.bavail>0&&disk.bavail*disk.bsize<2*1024**3){stopped=true;break}
        if(index>=todo.length||stopped)break
      }
      const name=todo[index++]
      await get(name)
      if(++done%100===0||isMovie(name))report()
    }
  }
  for(let i=0;i<(type==='photos'?3:2);i++)tasks.push(worker())
}
await Promise.all(tasks)
report()
await import('./check-media.mjs')
if(stopped)throw Error('取得制限、空き容量、pause ファイルを確認してください')
