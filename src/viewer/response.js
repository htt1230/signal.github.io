import * as T from 'three'
import {createTrafficSignal} from '../runtime/index.js'
import {Lamp,FLASH,timing} from '../runtime/response.js'

export async function compareResponse(initial,period,applyPeriod){
 const panel=document.createElement('dialog')
 panel.className='response'
 panel.setAttribute('aria-label','電球式とLED式の点滅比較')
 panel.innerHTML=`
 <div class="labelrow"><h2>点滅の比較</h2><button class="outline" data-close>閉じる</button></div>
 <div class="pulse-tools">
 <select aria-label="比較する灯色"><option value="yellow">黄点滅</option><option value="red">赤点滅</option></select>
 <label>点滅周期 <input aria-label="点滅周期" type="range" min="0.6" max="2" step="0.05"><output></output></label>
 <select aria-label="再生速度"><option value="1">等速</option><option value=".25">1/4 倍速</option><option value=".1">1/10 倍速</option></select>
 <button class="outline" data-pause>一時停止</button>
 </div>
 <div class="pulse-pair"><div>電球式 <small>小糸工業</small></div><div>LED式 <small>日本信号</small></div></div>
 <div class="pulse-stage"></div>
 <div class="pulse-pair levels"><b></b><b></b></div>
 <div class="pulse-legend"><span>電球式</span><span>LED式</span><small>相対発光強度</small></div>
 <svg viewBox="0 0 800 122" role="img" aria-label="点滅2周期の発光曲線">
 <path stroke="#d5dfe4" fill="none" d="M1 10H799M1 60H799M1 110H799M200 10V110M400 10V110M600 10V110"/>
 <path data-led stroke="#16809b" stroke-width="3" stroke-dasharray="6 4" fill="none"/>
 <path data-bulb stroke="#df8019" stroke-width="3" fill="none"/>
 <line stroke="#172733" stroke-width="2" y1="0" y2="120"/>
 </svg>
 <div class="pulse-time"><span>0 秒</span><span></span><span></span></div>
 <p>同じ点滅指令で比較しています。数値は各灯の定常点灯を100%とした計算値です。周期の変更はメインビューにも反映されます。</p>`
 const get=s=>panel.querySelector(s)
 const [choice,speed]=panel.querySelectorAll('select')
 const slider=get('input'),labels=panel.querySelectorAll('.levels b')
 choice.value=initial
 slider.value=period
 document.body.append(panel)
 panel.showModal()
 let closed=false,frame,renderer,signals=[],ring,trim
 function close(){
   closed=true;cancelAnimationFrame(frame)
   signals.forEach(s=>s.dispose())
   ring?.dispose();trim?.dispose();renderer?.dispose();renderer?.forceContextLoss()
   panel.remove()
 }
 panel.onclose=close
 get('[data-close]').onclick=()=>panel.close()
 const results=await Promise.allSettled(['h_ko24mp2z','h_nst14m1176g'].map(modelId=>createTrafficSignal({modelId,lod:0,timing:{period}})))
 signals=results.filter(r=>r.status==='fulfilled').map(r=>r.value)
 if(closed||signals.length!==2){
   signals.forEach(s=>s.dispose())
   if(!closed)get('.pulse-stage').textContent='比較用の灯器を読み込めませんでした。'
   return
 }
 renderer=new T.WebGLRenderer({antialias:true})
 renderer.setSize(1200,384,false)
 renderer.setClearColor(0xeaf0f3)
 get('.pulse-stage').append(renderer.domElement)
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-3.125,3.125,1,-1,.01,20)
 cam.position.z=5
 const key=new T.DirectionalLight(0xfff9e8,1.8)
 key.position.set(-.55,1,1)
 scene.add(new T.HemisphereLight(0xffffff,0xd6e6ef,1),key)
 ring=new T.TorusGeometry(.84,.045,12,96)
 trim=new T.MeshStandardMaterial({color:0x313e45,roughness:.46})
 const faces=signals.map((s,i)=>{
   const x=(i-.5)*3.125
   const rim=new T.Mesh(ring,trim)
   rim.position.x=x;scene.add(rim)
   return s.emitters.map(({mesh,name,lamp})=>{
     const view=mesh.clone(),box=new T.Box3().setFromObject(view)
     const scale=1.64/(box.max.x-box.min.x)
     view.scale.setScalar(scale)
     view.position.copy(box.getCenter(new T.Vector3())).multiplyScalar(-scale)
     view.position.x+=x
     scene.add(view)
     return {view,name,lamp}
   })
 })
 let seconds=0,paused=false,previous=performance.now(),dirty=true
 const cursor=get('line')
 function render(){
   for(const [i,s] of signals.entries()){
     s.update(seconds)
     for(const f of faces[i]){
       f.view.visible=f.name===choice.value
       if(f.view.visible)labels[i].textContent=Math.round(f.lamp.value*100)+'%'
     }
   }
   cursor.setAttribute('transform','translate('+((seconds%(2*period))*400/period)+' 0)')
   renderer.render(scene,cam)
   dirty=false
 }
 function reset(){
   period=Number(slider.value)
   get('output').textContent=period.toFixed(2)+' 秒'
   const ticks=panel.querySelectorAll('.pulse-time span')
   ticks[1].textContent=period.toFixed(2)+' 秒';ticks[2].textContent=(period*2).toFixed(2)+' 秒'
   const t=timing({period},choice.value)
   for(const bulb of [true,false]){
     const lamp=new Lamp(bulb,t,FLASH)
     const path=bulb?Array.from({length:801},(_,x)=>(x?'L':'M')+x+' '+(110-100*lamp.sample(x*period/400)).toFixed(2)).join(''):'M0 10H200V110H400V10H600V110H800'
     get(bulb?'[data-bulb]':'[data-led]').setAttribute('d',path)
   }
   // Start from two warm-up cycles. Phase is shared by the chart and both lenses.
   seconds+=2*period-seconds%(2*period)
   for(const s of signals){s.setTiming({period},seconds);s.setState(choice.value+'-flash',seconds)}
   seconds+=2*period
   previous=performance.now();dirty=true
 }
 slider.oninput=()=>{reset();applyPeriod(period)}
 choice.onchange=reset
 get('[data-pause]').onclick=()=>{
   paused=!paused
   get('[data-pause]').textContent=paused?'再生':'一時停止'
   previous=performance.now()
 }
 function tick(now){
   if(!paused)seconds+=Math.max(0,now-previous)*Number(speed.value)/1000
   previous=now
   if(!paused||dirty)render()
   frame=requestAnimationFrame(tick)
 }
 reset();tick(previous)
}
