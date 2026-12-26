import {createServer} from 'node:http'
import {readFile,stat} from 'node:fs/promises'
import {createReadStream} from 'node:fs'
import {pipeline} from 'node:stream/promises'
import {extname} from 'node:path'
import {pathToFileURL} from 'node:url'
const root=new URL(process.argv.includes('--dist')?'../dist/':'../',import.meta.url)
const types={'.mp4':'video/mp4','.mov':'video/quicktime','.mpg':'video/mpeg','.gif':'image/gif','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg'}
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg'}
export async function start(port=0){
  const survey=process.argv.includes('--survey')
  const refs=survey?JSON.parse(await readFile(new URL('survey/cache/manifest.json',root))):null
  const byId=new Map(Object.entries(refs?.pages??{}).filter(([k])=>k.includes('/')).map(([k,v])=>[k.split('/').pop().split('.')[0],v.map(url=>url.slice(9).replaceAll('/','_'))]))
  const server=createServer(async(req,res)=>{
    try{
      let path=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html'
      if(path==='favicon.ico'){res.writeHead(204);res.end();return}
      if(survey&&path.startsWith('private/')){
        if(req.headers.host!=='127.0.0.1:'+server.address().port||req.headers['sec-fetch-site']==='cross-site')throw Error()
        res.setHeader('Cache-Control','no-store')
        res.setHeader('Cross-Origin-Resource-Policy','same-origin')
        const [,id,index]=path.split('/')
        const media=byId.get(id)
        if(!media)throw Error()
        if(index===undefined){
          res.setHeader('Content-Type','application/json')
          if(req.url.endsWith('?inventory')){
            const failed=JSON.parse(await readFile(new URL('survey/cache/failed.json',root)).catch(()=>'{}'))
            const list=await Promise.all(media.map(async name=>{
              const path=new URL('survey/cache/photos/'+encodeURIComponent(name),root)
              const bytes=(await stat(path).catch(()=>null))?.size??0
              return {name,bytes,failure:bytes?null:failed[name]??null}
            }))
            res.end(JSON.stringify(list));return
          }
          res.end(JSON.stringify(media));return
        }
        const name=media[Number(index)]
        if(!name||!Object.hasOwn(refs.files,name)||!/^[a-z0-9_.%+-]+$/i.test(name))throw Error()
        const file=new URL('survey/cache/photos/'+encodeURIComponent(name),root)
        const type=extname(name).toLowerCase()
        const {size}=await stat(file)
        res.setHeader('Accept-Ranges','bytes')
        res.setHeader('Content-Type',types[type]||'application/octet-stream')
        const range=req.headers.range?.match(/^bytes=(\d*)-(\d*)$/)
        const start=range?.[1]?Number(range[1]):range?.[2]?Math.max(0,size-Number(range[2])):0
        const end=range?.[1]&&range[2]?Math.min(size-1,Number(range[2])):size-1
        if(start>end||!Number.isSafeInteger(start)){
          res.writeHead(416,{'Content-Range':'bytes */'+size});res.end();return
        }
        if(range){res.statusCode=206;res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size)}
        res.setHeader('Content-Length',end-start+1)
        if(req.method==='HEAD'){res.end();return}
        await pipeline(createReadStream(file,{start,end}),res).catch(()=>res.destroy())
        return
      }
      if(!/^(index\.html|data\/|src\/|vendor\/|assets\/|survey\/measurements\/|reports\/)/.test(path)||!/^[-a-z0-9_./]+$/i.test(path)||path.includes('..'))throw Error()
      const body=await readFile(new URL(path,root))
      res.setHeader('Content-Type',(mime[extname(path)]??'application/octet-stream')+'; charset=utf-8')
      res.end(survey&&path==='index.html'?body.toString().replace('<body>','<body data-survey="local">'):body)
    }catch{res.writeHead(404);res.end()}
  })
  await new Promise((ok,fail)=>server.once('error',fail).listen(port,'127.0.0.1',ok))
  return {url:'http://127.0.0.1:'+server.address().port+'/',close:()=>server.close()}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log((await start(Number(process.env.PORT)||4173)).url)
