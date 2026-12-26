import fs from 'node:fs'
import {listModels} from '../src/runtime/index.js'
const [maker,kind,term]=process.argv.slice(2)
const list=await listModels({maker,kind,query:term,available:false})
const groups=Object.groupBy(list,r=>[r.maker,r.kind,r.family,r.group].join('/'))
const output=Object.entries(groups).map(([group,rows])=>({
  group,remaining:rows.length,ids:rows.map(x=>x.id),possibleSuppliers:[...new Set(rows.map(x=>x.bodySupplierCandidate).filter(Boolean))],
  unknownProduct:rows.filter(x=>!x.product||x.productUncertain).length
}))
output.sort((a,b)=>b.remaining-a.remaining)
if(!maker)fs.writeFileSync('reports/queue.json',JSON.stringify(output,null,2)+'\n')
console.table(output.slice(0,10).map(g=>({group:g.group,remaining:g.remaining,first:g.ids[0]})))
console.log('unmodeled',list.length,'groups',output.length)
