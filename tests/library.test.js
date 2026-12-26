import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {listModels,createTrafficSignal,createSignalBatch,createSelections} from '../src/runtime/index.js'
import {facilityModels,mountSignal,yawFor} from '../src/runtime/sapporo.js'
import fs from 'node:fs'

const modelId='v_ky23mlae1'
test('catalog identities and search',async()=>{
  const rows=await listModels()
  assert.equal(rows.length,1717)
  assert.equal(new Set(rows.map(r=>r.id)).size,rows.length)
  assert.equal(new Set(rows.map(r=>r.maker)).size,13)
  assert(rows.every(r=>r.code&&r.source.startsWith('https://sig-nal-z.com/sig_cole/')))
  assert((await listModels({kind:'vertical',maker:'京三製作所',query:'１Ｖ３３'})).some(r=>r.id===modelId))
  await assert.rejects(createTrafficSignal({modelId:rows.find(r=>!r.available).id}))
})
test('model geometry, LOD, coordinates and metadata',async()=>{
  const data={}
  for(const r of await listModels({available:true})){
    const stats=[]
    for(let lod=0;lod<3;lod++){
      const s=await createTrafficSignal({modelId:r.id,lod})
      const triangles=s.object3D.children.reduce((n,m)=>{
        for(const attr of Object.values(m.geometry.attributes))assert(attr.array.every(Number.isFinite),r.id+' '+attr.name)
        assert(m.geometry.index.array.every(i=>i<m.geometry.attributes.position.count))
        return n+m.geometry.index.count/3
      },0)
      assert(!lod||triangles<stats.at(-1).triangles,r.id)
      const size=new T.Box3().setFromObject(s.object3D).getSize(new T.Vector3())
      assert(size.x>=s.spec.mm.width/1000-.01&&size.y>=s.spec.mm.height/1000-.01)
      assert.equal(s.getAnchors().top[1],s.spec.mm.height/2000)
      if(!s.spec.faces)assert(s.emitters.every(e=>e.mesh.geometry.attributes.position.getZ(0)>0))
      stats.push({lod,triangles,draws:s.object3D.children.length,bounds:size.toArray()})
      s.dispose()
    }
    data[r.id]=stats
  }
  fs.writeFileSync('reports/geometry.json',JSON.stringify(data,null,2)+'\n')
})
test('lamp isolation, shared resources, blink clock, lifecycle',async()=>{
  const a=await createTrafficSignal({modelId,state:'red-flash'})
  const b=await createTrafficSignal({modelId,state:'green'})
  const red=s=>s.emitters.find(e=>e.name==='red').mesh.material
  assert.equal(a.object3D.children[0].geometry,b.object3D.children[0].geometry)
  assert.notEqual(red(a),red(b))
  a.update(.25)
  assert(red(a).emissiveIntensity>0)
  a.update(.55)
  assert(red(a).emissiveIntensity>0&&red(a).emissiveIntensity<1)
  a.update(.99)
  assert.equal(red(a).emissiveIntensity,0)
  a.update(1)
  assert.equal(red(b).emissiveIntensity,0)
  assert.throws(()=>b.setState('walk'))
  a.dispose();a.dispose();b.dispose()
})
test('arrow, pedestrian and instanced lights',async()=>{
  const a=await createTrafficSignal({modelId:'ya_kyt14mspk32_3',state:['left','right']})
  assert.deepEqual(a.emitters.map(e=>e.mesh.material.emissiveIntensity>0),[true,false,true])
  assert.throws(()=>a.setState('red'))
  a.dispose()
  const p=await createTrafficSignal({modelId:'ho_ky30la11',state:'walk-flash'})
  assert.throws(()=>p.setState('green'))
  p.dispose()
  const b=await createSignalBatch({modelId,lod:2},[{position:[0,0,0]},{position:[1,0,0]}])
  b.setState(1,'red-flash')
  const redChannel=b.object3D.children.find(m=>m.material.name==='lens-red').geometry.getAttribute('instanceLit')
  b.update(.3)
  assert(redChannel.getX(1)>.99)
  b.update(.55)
  assert(redChannel.getX(1)>0&&redChannel.getX(1)<1)
  b.update(.99)
  assert.deepEqual([...redChannel.array],[0,0])
  assert(b.object3D.children.every(m=>m.isInstancedMesh&&m.count===2))
  b.dispose()
})
test('countdown, legitimate arrow combinations and disposal',async()=>{
  const a=await createTrafficSignal({modelId:'ya_seumtk2_2',state:['right','straight']})
  assert.throws(()=>a.setState('left'))
  a.dispose()
  const p=await createTrafficSignal({modelId:'ho_kot14t11c4j8',state:'walk'})
  p.setCountdown(4)
  assert.equal(p.countdown,4)
  assert.throws(()=>p.setCountdown(9))
  assert.equal(p.object3D.children.filter(m=>m.material.name==='経過表示'&&m.material.emissiveIntensity>0).length,8)
  p.dispose()
})
test('junction persistence and Sapporo controller index',async()=>{
  const selection=createSelections()
  await selection.set('a',modelId)
  const saved=selection.save()
  await selection.restore(saved)
  assert.equal(selection.get('a'),modelId)
  assert.equal(yawFor({rotation:180}),0)
  assert((await facilityModels()).some(x=>x.id===modelId))
  const lenses=[],group=new T.Group()
  const head=await mountSignal(group,{modelId:'h_kot14sutk55',kind:'signal',axis:1},lenses)
  assert.deepEqual(lenses.map(r=>r.i),[2,1,0])
  assert.equal(group.children[0].position.y,5.1)
  head.dispose()
  assert.equal(lenses.length,0)
})
test('suspended pedestrian and vehicle circuits are isolated per face',async()=>{
  const s=await createTrafficSignal({modelId:'n_nw0spvx4_2',state:'green'})
  assert.equal(s.emitters.length,20)
  const lit=i=>s.emitters.filter(e=>e.face===i&&e.mesh.material.emissiveIntensity>0).map(e=>e.name)
  assert.deepEqual(lit(0),['green','walk'])
  assert.deepEqual(lit(1),['red','stop'])
  s.setFace(0,'yellow','stop')
  s.update(.6)
  assert.deepEqual(lit(0),['yellow','stop'])
  assert.deepEqual(lit(2),['green','walk'])
  s.dispose()
})
