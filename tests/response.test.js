import test from 'node:test'
import assert from 'node:assert/strict'
import {Lamp,FLASH,timing} from '../src/runtime/response.js'
import {createTrafficSignal,createSignalBatch} from '../src/runtime/index.js'
const modelId='h_ko24mp2z',led='h_nst14m1176g'
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b)
test('step response and light-source isolation, even with mixed optics',async()=>{
 const s=await createTrafficSignal({modelId,state:'green',optics:{red:led}})
 const [g,y,r]=s.emitters
 const base=y.baseColor.g,tex=g.mesh.material.map,geo=g.mesh.geometry
 s.setState('yellow',10)
 assert.equal(y.lamp.target,1)
 assert.equal(y.lamp.value,0)
 s.update(10.04)
 assert(g.lamp.value>0&&g.lamp.value<1)
 assert(y.lamp.value>0&&y.lamp.value<1)
 assert(y.mesh.material.emissive.g<base)
 s.setState('red',10.04)
 assert.equal(r.lamp.value,1)
 assert(y.lamp.value>0)
 s.setState('off',10.07)
 assert.equal(r.lamp.value,0)
 s.update(11)
 assert.equal(y.lamp.value,0)
 assert.equal(s.update(12),false)
 assert.equal(g.mesh.material.map,tex)
 assert.equal(g.mesh.geometry,geo)
 s.dispose()
})
test('analytic integration matches fine integration across missed edges and phase offsets',()=>{
 for(const t of [timing(),timing({period:.31,duty:.38,phase:.17,heating:.091,cooling:.081})]){
  const lamp=new Lamp(true,t,1)
  lamp.command(FLASH,.071)
  let h=1
  for(let i=7100;i<250000;i++){
   const hot=((i+.5)/1e5+t.phase)%t.period<t.width
   h=(hot?1:0)+(h-(hot?1:0))*Math.exp(-(hot?t.up:t.down)/1e5)
   if(i%1000===999)near(lamp.sample((i+1)/1e5),h*h<.0002?0:h*h>.9998?1:h*h)
  }
 }
})
test('time jumps, 24 to 144 fps, repeat commands and period changes',()=>{
 const t=timing()
 for(const fps of [1,24,30,60,90,144]){
  const lamp=new Lamp(true,t,0)
  lamp.command(FLASH,.021)
  for(let i=1;i<fps*4.55;i++)lamp.command(FLASH,i/fps)
  const expected=new Lamp(true,t,FLASH).sample(4.55)
  near(lamp.sample(4.55),expected)
  near(lamp.command(FLASH,4.55,timing({period:.85})),expected)
  near(lamp.sample(100000.56),new Lamp(true,lamp.t,FLASH).sample(100000.56))
 }
})
test('single and instanced outputs stay synchronized through a normal switch',async()=>{
 for(const id of [modelId,led]){
  const options={modelId:id,state:'yellow-flash',timing:{period:1.35}}
  const a=await createTrafficSignal(options),b=await createSignalBatch(options,[{position:[0,0,0]}])
  for(const time of [.3,.678,.7,.76,.85,1.4,1.5,1.55,2]){
   if(time===1.5){a.setState('red',time);b.setState(0,'red',time)}
   a.update(time);b.update(time)
   for(const e of a.emitters){
    const v=b.object3D.children.find(c=>c.material.name==='lens-'+e.name).geometry.getAttribute('instanceLit').getX(0)
    near(v,e.lamp.value)
    if(id===led)assert(v===0||v===1)
   }
  }
  a.dispose();b.dispose()
 }
})


test('map adapter keeps the controller schedule and skips settled channels',async()=>{
 const {mountSignal,createLibraryController}=await import('../src/runtime/sapporo.js')
 const {Group}=await import('three')
 const target=new Group(),rows=[]
 const a=await mountSignal(target,{kind:'signal',modelId,axis:0},rows)
 const b=await mountSignal(target,{kind:'signal',modelId:led,axis:0},rows)
 const update=createLibraryController({signals:{green:3,blink:1,amber:2,clear:1}},rows,{})
 assert(update(0));assert.equal(update(2),false)
 update(4.61);update(4.65)
 const bv=rows[1].lens.emissiveIntensity
 assert(bv>0&&bv<rows[1].lens.userData.power)
 assert.equal(rows[4].lens.emissiveIntensity,rows[4].lens.userData.power)
 a.dispose();b.dispose()
})
