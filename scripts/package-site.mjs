import fs from 'node:fs'
import {dirname} from 'node:path'
import {listModels} from '../src/runtime/index.js'
const paths=['index.html','vendor/three','src','data/optics','data/catalog.json','data/dimensions.json','data/sources.json','data/variants.json','survey/measurements/models.json']
for(const r of await listModels({available:true}))paths.push('assets/thumbnails/'+r.id+'.png')
for(const path of paths){
  const target='dist/'+path
  fs.mkdirSync(dirname(target),{recursive:true})
  fs.cpSync(path,target,{recursive:true,force:true})
}
if(fs.existsSync('dist/survey/cache')||fs.existsSync('dist/survey/inbox'))throw Error('配布対象外の調査資料が存在します')
console.log('dist/',paths.length,'entries')
