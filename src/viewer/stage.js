import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'

const directions={'斜め前':[.47,.086,1],'正面':[0,0,1],'左側面':[-1,0,0],'右側面':[1,0,0],'背面':[0,0,-1],'上面':[0,1,.0001],'下面':[0,-1,.0001],'斜め後':[-.65,.28,-1]}
export function createStage(root,transparent=false){
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:transparent})
  renderer.setPixelRatio(transparent?1:Math.min(2,devicePixelRatio))
  renderer.setClearColor(0,0)
  root.append(renderer.domElement)
  const camera=new T.OrthographicCamera(-1,1,1,-1,.01,100)
  camera.position.set(...directions['斜め前']).setLength(5)
  const controls=new OrbitControls(camera,renderer.domElement)
  controls.minZoom=.35
  controls.maxZoom=10
  controls.autoRotateSpeed=1.15
  const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment()
  const env=pmrem.fromScene(room,.04)
  room.dispose()
  pmrem.dispose()
  let entries=[],width=1,height=1,dirty=true,actual=false,wire=false,measure=false
  const shadowMap=()=>{
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=128
    const c=canvas.getContext('2d'),g=c.createRadialGradient(64,64,0,64,64,64)
    g.addColorStop(0,'#172d4266');g.addColorStop(.55,'#172d422b');g.addColorStop(1,'#172d4200')
    c.fillStyle=g;c.fillRect(0,0,128,128)
    return new T.CanvasTexture(canvas)
  }
  const shadow=shadowMap()
  const defaults={weather:'昼間',direction:-42,time:'12:00',date:'2026-04-01'}
  let settings=defaults
  function light(input){
    settings={...defaults,...input}
    const {weather,direction,date,time}=settings
    const [color,strength,sky,background]=({
      昼間:[0xfff9ed,2.05,.78,'#dde4ea'],夕方:[0xffaa67,1.5,.42,'#e2c7bb'],夜間:[0xc1d4ff,.4,.125,'#182534'],曇天:[0xe5f3ff,.65,.87,'#c4cfd7'],雨天:[0xb2cee6,.5,.42,'#8a9daa'],冬季:[0xe9f5ff,1.75,1.1,'#dcebf6']
    })[weather]
    const night=weather==='夜間'
    const hour=Number(time.split(':')[0])+Number(time.split(':')[1])/60
    const tilt=(Number(date.split('-')[1])||4)-6
    const az=(Number(direction)+(hour-12)*15)*Math.PI/180
    const altitude=(.76+.18*Math.cos(tilt*.52))*Math.cos((hour-12)*Math.PI/12)
    const sun=Math.max(.05,Math.sin(altitude))
    for(const {scene,key,hemi,rim} of entries){
      key.position.set(Math.sin(az),Math.max(.08,sun),Math.cos(az))
      key.color.set(color)
      key.intensity=strength*sun*1.45
      scene.environmentIntensity=sky*(.35+.62*sun)
      hemi.intensity=sky*.74
      rim.intensity=sky*1.85
    }
    if(!transparent){
      root.parentElement.style.background=settings.background||'radial-gradient(ellipse at 46% 37%, '+(night?'#34475d':weather==='昼間'?'#fafbfc':background)+' 0%, '+background+' 95%)'
      root.parentElement.style.color=night?'#e8f1f8':''
    }
    dirty=true
  }
  function populate(signals){
    for(const e of entries){
      e.grid.geometry.dispose();e.grid.material.dispose()
      e.plane.geometry.dispose();e.plane.material.dispose()
      e.edges.geometry.dispose();e.edges.material.dispose()
      e.signal.object3D.removeFromParent()
    }
    entries=signals.map(signal=>{
      const scene=new T.Scene()
      scene.environment=env.texture
      const key=new T.DirectionalLight(),hemi=new T.HemisphereLight(0xcfe2ff,0xede3d8),rim=new T.DirectionalLight(0xe3f4ff)
      rim.position.set(2,3,-4)
      const {width:w,height:h,depth:d,hoodLength:l}=signal.spec.mm
      const scale=Math.max(w/1000,h/1000,(d+l*(signal.spec.faces?2:1))/1000)
      const ground=-h/2000-scale*.06
      const grid=new T.GridHelper(10,100,0x8297ab,0xa0b0be)
      grid.material.transparent=true
      grid.material.opacity=.105
      grid.material.depthWrite=false
      grid.position.y=ground
      const plane=new T.Mesh(new T.PlaneGeometry(Math.max(w/700,scale*.73),scale*.46),new T.MeshBasicMaterial({map:shadow,transparent:true,opacity:.66,depthWrite:false}))
      plane.rotation.x=-Math.PI/2;plane.position.y=ground+.001
      const bounds=new T.BoxGeometry(w/1000,h/1000,d/1000)
      const edges=new T.LineSegments(new T.EdgesGeometry(bounds),new T.LineBasicMaterial({color:0x108779,transparent:true,opacity:.75,depthTest:false}))
      bounds.dispose()
      edges.renderOrder=4
      scene.add(signal.object3D,key,hemi,rim,grid,plane,edges)
      return {scene,key,hemi,rim,signal,grid,plane,edges,scale}
    })
    light(settings)
    resize()
  }
  function resize(){
    width=root.clientWidth;height=root.clientHeight
    renderer.setSize(width,height,false)
    dirty=true
  }
  const observer=new ResizeObserver(resize)
  observer.observe(root)
  function angle(label){
    camera.position.set(...directions[label]).setLength(5)
    camera.zoom=1
    controls.target.set(0,0,0)
    controls.update()
    dirty=true
  }
  controls.addEventListener('change',()=>dirty=true)
  function draw(seconds,force=false){
    controls.update()
    for(const {signal} of entries)if(signal.update(seconds))dirty=true
    if(!dirty&&!force)return
    dirty=false
    renderer.setScissorTest(false)
    renderer.clear()
    renderer.setScissorTest(true)
    const sw=width/entries.length,aspect=sw/height
    const common=Math.max(...entries.map(e=>e.scale))
    for(const [i,e] of entries.entries()){
      const {scene,signal,plane,grid,edges}=e
      const {width:w,height:h,depth:d,hoodLength:l}=signal.spec.mm
      const ratio=transparent?1.23:aspect<.65?1.32:1.56
      const span=actual?common*Math.max(1,1/aspect):signal.spec.faces?e.scale*Math.max(1,1/aspect):Math.max(h/1000,(w*.96+(l+d)*.35)/(1000*aspect),e.scale*.74)
      const half=span*ratio/2
      camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half
      camera.updateProjectionMatrix()
      renderer.setViewport(Math.round(i*sw),0,Math.round(sw),height)
      renderer.setScissor(Math.round(i*sw),0,Math.round(sw),height)
      plane.visible=grid.visible=!transparent&&camera.position.y>.05&&camera.position.y<4.7
      edges.visible=measure
      for(const mesh of signal.object3D.children)mesh.material.wireframe=wire
      renderer.render(scene,camera)
    }
    renderer.setScissorTest(false)
  }
  return {renderer,light,populate,angle,draw,controls,resize,
    options(o){actual=o.actual;measure=o.measure;wire=o.wire;controls.autoRotate=o.spin;dirty=true},
    invalidate(){dirty=true},
    dispose(){populate([]);observer.disconnect();controls.dispose();shadow.dispose();env.dispose();renderer.dispose();renderer.domElement.remove()}}
}
