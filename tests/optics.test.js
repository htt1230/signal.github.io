import {test} from 'node:test'
import assert from 'node:assert/strict'
import {opticalUnits,createTrafficSignal,listModels} from '../src/runtime/index.js'
import fs from 'node:fs'

test('optics coverage, provenance and aperture bounds',async()=>{
 const report=JSON.parse(fs.readFileSync('reports/optics.json'))
 let count=0
 for(const r of await listModels({available:true})){
  const units=await opticalUnits(r.id)
  const s=await createTrafficSignal({modelId:r.id})
  assert.deepEqual(new Set(s.emitters.map(e=>e.name)),new Set(Object.keys(units)))
  for(const [key,u] of Object.entries(units)){
   count++
   assert.equal(u.id,r.id+'/'+key)
   assert.equal(report[u.id].source,r.source)
   assert.ok(u.evidence)
   for(const [x,y] of u.points??u.paths?.flat()??[]){
    assert.ok([x,y].every(n=>Number.isFinite(n)&&n>=0&&n<=1000),u.id)
    if(u.aperture==='round')assert(Math.hypot(x-500,y-500)<=500,u.id)
   }
   if(u.declared)assert.equal(u.points.length,u.declared)
   if(u.diffused)assert.equal(report[u.id].physicalLEDCount,null)
   if(u.aperture==='square')assert.ok(u.points?.length||u.paths?.length)
  }
  s.dispose()
 }
 assert.equal(count,Object.keys(report).length)
})
test('per-channel assignments do not change the original or register a product',async()=>{
 const modelId='v_ky23mlae1'
 const custom=await createTrafficSignal({modelId,optics:{green:'v_kyt14mspk2'},state:'green'})
 const base=await createTrafficSignal({modelId,state:'red'})
 assert.equal(base.spec.units.green.source,'電球')
 assert.equal(custom.spec.units.green.source,'LED')
 assert.equal(custom.spec.units.red.source,'電球')
 assert.equal(custom.object3D.userData.experimental,true)
 assert.equal(base.object3D.userData.experimental,false)
 assert.equal(custom.emitters.find(e=>e.name==='green').mesh.material.userData.unit,'v_kyt14mspk2/green')
 await assert.rejects(createTrafficSignal({modelId,optics:{red:'h_nst14s1189'}}))
 await assert.rejects(createTrafficSignal({modelId,optics:{stop:'ho_ky30la11'}}))
 base.dispose();custom.dispose()
})
test('independent LED patterns for pedestrian suppliers, arrows and colours',async()=>{
 const a=await opticalUnits('ho_nst14_1346a1'),b=await opticalUnits('ho_kot14t22k3j8')
 assert.notDeepEqual(a.walk.points,b.walk.points)
 assert.notDeepEqual(a.walk.points,a.stop.points)
 const c=await opticalUnits('ya_kyt14mspk32_3'),d=await opticalUnits('ya_seumtk2_3')
 assert.equal(c.left.points.length,48)
 assert.notEqual(d.left.points.length,48)
 const f=await opticalUnits('h_kgt14sns1191')
 assert.notDeepEqual(f.red.points,f.green.points)
 assert.notDeepEqual(f.yellow.points,f.green.points)
})
