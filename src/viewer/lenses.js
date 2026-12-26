import * as T from 'three'
export const scenarios=['昼間・点灯','昼間・消灯','夜間・点灯','夜間・消灯','直射日光','逆光','曇天','斜め45°']
export function opticalStudio(size=384){
 const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
 renderer.setSize(size,size)
 const scene=new T.Scene(),light=new T.DirectionalLight(),sky=new T.HemisphereLight(0xe2f2ff,0xb7bcc2)
 const cam=new T.OrthographicCamera(-.54,.54,.54,-.54,.01,10)
 cam.position.z=3
 scene.add(light,sky)
 function views(signal,name){
   const {mesh,ped}=signal.emitters.find(e=>e.name===name)
   const geo=mesh.geometry.clone().center()
   if(ped)geo.rotateX(Math.PI*.28).rotateY(Math.PI)
   geo.computeBoundingBox()
   const d=geo.boundingBox.getSize(new T.Vector3())
   const mat=mesh.material.clone(),unit=new T.Mesh(geo,mat)
   unit.scale.setScalar(1/Math.max(d.x,d.y))
   scene.add(unit)
   const result=scenarios.map((label,i)=>{
     const night=i===2||i===3
     renderer.setClearColor(night?0x09101b:0xd9e0e5)
     sky.intensity=night?.065:i===6?1.48:.77
     light.intensity=night?.1:i===6?.28:i===4?4:1.8
     light.position.set(i===4?.1:-.36,i===4?.12:.45,i===5?-1:1)
     unit.rotation.y=i===7?Math.PI/4:0
     mat.emissiveIntensity=i===1||i===3?0:mat.userData.power
     renderer.render(scene,cam)
     return renderer.domElement.toDataURL()
   })
   scene.remove(unit);geo.dispose();mat.dispose()
   return result
 }
 return {views,dispose(){renderer.dispose();renderer.forceContextLoss()}}
}
export function inspectLens(signal,labels){
 const el=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e}
 const dialog=el('dialog'),head=el('div'),title=el('h2','光学ユニット'),choice=el('select'),close=el('button','閉じる')
 const info=el('p'),grid=el('div'),note=el('p','発光点の位置と色は画像からの推定です。拡散面の光斑数から内部の素子数は特定できません。')
 dialog.className='studio'
 head.className='labelrow';grid.className='lens-grid'
 close.className='outline';close.onclick=()=>dialog.close()
 choice.setAttribute('aria-label','光学ユニット')
 for(const name of Object.keys(signal.spec.units))choice.append(new Option(labels[name]??name,name))
 head.append(title,choice,close);dialog.append(head,info,grid,note)
 document.body.append(dialog);dialog.showModal()
 const studio=opticalStudio(416)
 const update=()=>{
   const u=signal.spec.units[choice.value]
   info.textContent=[u.id,u.source,u.evidence,u.declared?u.declared+' 素子（図鑑記載）':u.points?'光点 '+u.points.length+'（推定）':'',u.cue].filter(Boolean).join('　')
   grid.replaceChildren(...studio.views(signal,choice.value).map((src,i)=>{
     const f=el('figure'),im=el('img')
     im.alt=scenarios[i];im.src=src
     f.append(im,el('figcaption',scenarios[i]));return f
   }))
 }
 choice.onchange=update
 dialog.onclose=()=>{studio.dispose();dialog.remove()}
 update()
}
