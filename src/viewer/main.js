import {inspectLens} from './lenses.js'
import {readCatalog,kinds,matches} from '../catalog/index.js'
import {createTrafficSignal,statesFor} from '../runtime/index.js'
import {createStage} from './stage.js'
import {icon} from './icons.js'
const $=id=>document.getElementById(id)
const node=(tag,text,cls='')=>{
  const el=document.createElement(tag)
  if(text!=null)el.textContent=text
  el.className=cls
  return el
}
const btn=(text,action,cls='')=>{
  const el=node('button',text,cls)
  el.onclick=action
  return el
}
for(const el of document.querySelectorAll('[data-icon]')){
  el.innerHTML=icon(el.dataset.icon)
  if(el.parentElement.title)el.parentElement.setAttribute('aria-label',el.parentElement.title)
}
const catalog=await readCatalog()
const byId=new Map(catalog.map(r=>[r.id,r]))
const filters={},options={actual:false,measure:false,spin:false,wire:false}
let focused=byId.get(location.hash.slice(1))??catalog[0]
let compare=false,selected=[focused],signals=[],revision=0,shown=0,results=[],hintTimer,stage
const settings=['weather','time','date','direction','background','finish']
const labels={green:'青',yellow:'黄',red:'赤',off:'消灯',walk:'青',stop:'赤','walk-flash':'青点滅','yellow-flash':'黄点滅','red-flash':'赤点滅',left:'左折',straight:'直進',right:'右折'}
let blinkPeriod=1
$('compareResponse').onclick=async()=>{
  const mode=current()?.state
  const {compareResponse}=await import('./response.js')
  await compareResponse(mode==='red-flash'||mode==='red'?'red':'yellow',blinkPeriod,period=>{
    blinkPeriod=period
    const now=performance.now()/1000
    for(const s of signals)if(s.record.kind!=='pedestrian')s.setTiming({period},now)
    stage.invalidate()
  })
}
const stateMap=new Map()
Object.assign(labels,{'up-left':'左上','down-left':'左下','up-right':'右上'})
function hint(message){
  clearTimeout(hintTimer)
  $('hint').hidden=false
  $('hint').textContent=message
  hintTimer=setTimeout(()=>$('hint').hidden=true,3100)
}
function mobile(tab){
  document.body.dataset.tab=tab
  for(const b of $('mobile').children)b.classList.toggle('active',b.dataset.tab===tab)
}
for(const b of $('mobile').children)b.onclick=()=>mobile(b.dataset.tab)
for(const [key,name] of Object.entries({maker:'メーカー',family:'世代・系列',type:'筐体形式',light:'光源',available:'制作状況'})){
  const label=node('label',name),select=node('select')
  select.append(new Option('すべて',''))
  if(key==='available')select.append(new Option('3Dあり','yes'),new Option('未制作','no'))
  else for(const value of [...new Set(catalog.map(r=>r[key]).filter(Boolean))].sort())select.append(new Option(value,value))
  select.onchange=()=>{
    filters[key]=key==='available'?(select.value?select.value==='yes':undefined):select.value
    search()
  }
  label.append(select)
  $('more').append(label)
}
$('more').append(btn('条件をクリア',()=>{
  for(const el of $('more').querySelectorAll('select'))el.value=''
  $('query').value=''
  for(const key in filters)delete filters[key]
  $('tabs').firstChild.click()
},'outline'))
$('filters').onclick=()=>{
  $('more').hidden=!$('more').hidden
  $('filters').classList.toggle('active',!$('more').hidden)
}
for(const [key,name] of Object.entries({'':'すべて',horizontal:'横型',vertical:'縦型',arrow:'矢印',pedestrian:'歩行者'})){
  const button=btn(name,()=>{
    filters.kind=key
    for(const b of $('tabs').children)b.classList.toggle('active',b===button)
    search()
  },key?'':'active')
  $('tabs').append(button)
}
function items(){
  const target=$('results')
  for(const r of results.slice(shown,shown+50)){
    const b=btn(null,()=>choose(r),'item')
    b.dataset.id=r.id
    const preview=node('div',null,'thumb')
    if(r.available){
      const img=new Image()
      img.alt=''
      img.loading='lazy'
      img.src='./assets/thumbnails/'+r.id+'.png'
      preview.append(img)
    }else if(document.body.dataset.survey){
      const img=new Image()
      img.alt='参考写真';img.loading='lazy'
      img.onerror=()=>preview.innerHTML=icon('file')
      img.src='./private/'+r.id+'/0'
      preview.append(img)
    }else preview.innerHTML=icon('file')
    const name=node('span')
    name.append(node('small',r.maker),node('b',r.product||r.code),node('small',kinds[r.kind]+' ・ '+(r.available?r.family:r.code+' / 未制作')))
    b.append(preview,name,node('i'))
    target.append(b)
  }
  shown+=50
  highlight()
}
function highlight(){
  for(const b of $('results').children){
    if(!b.dataset.id)continue
    const active=selected.some(r=>r.id===b.dataset.id)
    b.classList.toggle('selected',active)
    b.lastChild.className=active?'dot':''
  }
}
function search(){
  results=catalog.filter(r=>matches(r,filters))
  $('total').textContent=results.length.toLocaleString('ja-JP')+' 件'
  $('results').replaceChildren()
  $('results').scrollTop=shown=0
  if(!results.length)$('results').append(node('p','条件に合う灯器がありません。'))
  items()
}
$('results').onscroll=e=>{
  const t=e.currentTarget
  if(shown<results.length&&t.scrollTop+t.clientHeight>=t.scrollHeight-250)items()
}
$('query').oninput=e=>{filters.query=e.target.value;search()}
function choose(r){
  if(compare){
    if(!r.available)return hint('比較できるのは3Dモデルのある灯器です')
    if(selected.includes(r)){
      if(selected.length>1)selected=selected.filter(x=>x!==r)
      focused=selected.at(-1)
    }else{
      if(selected.length===4)return hint('4件まで選択できます。選択済みの灯器をクリックすると外せます')
      selected.push(r)
      focused=r
    }
  }else selected=[focused=r]
  mobile('viewer')
  load()
}
const current=()=>signals.find(s=>s.record.id===focused.id)
function lightControls(){
  const output=$('lights'),signal=current()
  output.replaceChildren()
  if(!signal){output.append(node('p','3Dモデル未制作'));return}
  const choices=statesFor(focused),flashes=choices.filter(s=>s.includes('flash'))
  const change=state=>{
    if(focused.kind==='arrow'&&state!=='off'){
      const list=[signal.state].flat().filter(s=>s!=='off')
      const updated=list.includes(state)?list.filter(s=>s!==state):[...list,state]
      state=updated.length?updated:'off'
    }
    signal.setState(state,performance.now()/1000)
    stateMap.set(focused.id,state)
    stage.invalidate()
    lightControls()
  }
  for(const name of choices.filter(x=>!x.includes('flash'))){
    const b=btn(labels[name],()=>change(name),[signal.state].flat().includes(name)?'active':'')
    if(focused.kind!=='arrow')b.prepend(node('i',null,'lamp '+name))
    output.append(b)
  }
  if(flashes.length){
    const sel=node('select')
    sel.setAttribute('aria-label','点滅設定')
    sel.append(new Option('点滅なし',''))
    for(const f of flashes)sel.append(new Option(labels[f],f))
    sel.value=flashes.includes(signal.state)?signal.state:''
    sel.onchange=()=>change(sel.value||signal.state.split('-')[0])
    output.append(sel)
  }
  if(signal.spec.countdown){
    const select=node('select')
    select.setAttribute('aria-label','残り目盛')
    for(let k=0;k<=signal.spec.countdown;k++)select.append(new Option('残り '+k+' 目盛',k))
    select.value=signal.countdown
    select.onchange=()=>{signal.setCountdown(Number(select.value));stage.invalidate()}
    output.append(select)
  }
}
function rows(data){
  return Object.entries(data).flatMap(([name,value])=>[node('dt',name),node('dd',value||'不明')])
}
function info(){
  const r=focused,s=current(),mm=s?.spec.mm
  $('maker').textContent=r.originalMaker||r.maker
  $('model').textContent=r.product||r.code
  $('family').textContent=[kinds[r.kind]+'灯器',r.family,r.light].filter(Boolean).join('   /   ')
  $('details').replaceChildren(...rows({'メーカー':r.maker,'製品形式':r.product,'図鑑コード':r.code,'製造年月':r.date&&r.dateUncertain?r.date+'（要照合）':r.date,'種類':kinds[r.kind]+'灯器','筐体':r.family,'光源':r.light,'レンズ径':r.diameters.length?r.diameters.join(' / ')+' mm':null,'撮影地域':r.location}))
  if(r.oem)$('details').append(...rows({'OEM':r.oem}))
  if(r.detailCode&&r.detailCode.toLowerCase()!==r.code.toLowerCase())$('details').append(...rows({'詳細の表記':r.detailCode}))
  if(r.flags.length)$('details').append(...rows({'仕様':r.flags.join('・')}))
  const materials=s?[...new Set(s.object3D.children.map(m=>m.material.name.startsWith('lens')?'レンズ':m.material.name))]:[]
  $('stats').replaceChildren(...rows(s?{'幅 × 高さ × 奥行':mm.width+' × '+mm.height+' × '+mm.depth+' mm','灯間隔':mm.pitch?mm.pitch+' mm':'単灯','庇':mm.hoodLength?(s.spec.hoodLengths?.join(' / ')??mm.hoodLength)+' mm':'フードレス','三角形数':s.object3D.children.reduce((n,m)=>n+m.geometry.index.count/3,0).toLocaleString(),'材質':r.material,'マテリアル':materials.join('、')}:{'進捗':r.status}))
  const link=node('a','交通信号機図鑑で確認 ↗')
  link.href=r.source;link.target='_blank';link.rel='noopener noreferrer'
  const row=node('div',null,'labelrow')
  row.append(node('h2','調査・出典'),node('span',r.status,'badge'))
  $('survey').replaceChildren(row,node('p',s?'画像推定 ｜ 筐体寸法は庇・突起を除く概算です。'+(r.kind==='pedestrian'?'開口寸法も仮値です。':'レンズ径は図鑑の記載値です。'):'自動抽出・未照合 ｜ 形状は未制作です。'),link)
  if(r.available){
    const id=node('p','ID　'+r.id)
    id.className='id'
    $('survey').append(id)
  }
  $('lensInspect').disabled=!s
  $('lensInspect').onclick=s?()=>inspectLens(s,labels):null
  if(document.body.dataset.survey)$('survey').append(btn('手元の参考資料を開く',()=>evidence(r),'outline reference'))
  if(r.conflict)$('survey').append(node('p',r.conflict))
  if(r.review)$('survey').append(node('p',r.review))
  if(document.body.dataset.survey){
    const status=node('p')
    $('survey').append(status)
    const refresh=()=>fetch('./reports/acquisition.json',{cache:'no-store'}).then(r=>r.json()).then(r=>{
      status.textContent='保存済み　画像 '+r.photos.complete.toLocaleString()+' / '+r.photos.total.toLocaleString()+'　動画 '+r.videos.complete+' / '+r.videos.total+'　取得失敗 '+(r.photos.failed+r.videos.failed)+'件'
      if(r.videos.remaining||r.photos.remaining)setTimeout(()=>{if(status.isConnected)refresh()},30000)
    }).catch(()=>{})
    refresh()
  }
  $('empty').hidden=!!s
  $('empty').textContent=s?'':'この灯器の3Dモデルは未制作です'
  $('export').disabled=$('lod').disabled=!s
  $('slots').replaceChildren()
  for(const signal of signals){
    const el=node('div',null,'slot')
    if(compare)el.append(btn(signal.record.product||signal.record.code,()=>{focused=signal.record;info()},signal===s?'active':''))
    const d=signal.spec.mm
    if(options.measure)el.append(node('div',[d.width,d.height,d.depth].join(' × ')+' mm','dim'))
    $('slots').append(el)
  }
  $('count').textContent=compare?selected.length+'/4':''
  $('actual').hidden=!compare
  history.replaceState(null,'','#'+r.id)
  highlight()
  lightControls()
}
async function evidence(r){
  const url='./private/'+r.id
  const dialog=node('dialog')
  const title=node('div',null,'labelrow')
  title.append(node('h2',r.maker+' / '+r.code+'　参考資料（ローカル）'),btn('閉じる',()=>dialog.close(),'outline'))
  const grid=node('div',null,'evidence')
  dialog.append(title,grid)
  document.body.append(dialog)
  dialog.onclose=()=>dialog.remove()
  dialog.showModal()
  const kinds={1:'正面',2:'側面',3:'下面',4:'背面',5:'レンズ',p:'銘板',a:'交差点全景',b:'正面・青系',r:'正面・赤系',y:'正面・黄系',m:'動画'}
  const summary=node('p','資料を照合中…')
  dialog.insertBefore(summary,grid)
  const media=await fetch(url+'?inventory').then(r=>r.json()).catch(()=>null)
  if(!media||!media.every(item=>item.name)){
    summary.textContent='資料台帳を開けません。ローカル調査サーバーの起動状態を確認してください。'
    return
  }
  summary.textContent='保存済み '+media.filter(item=>item.bytes).length+' / '+media.length+'件　撮影方向はファイル名からの推定です。'
  media.forEach(({name,bytes,failure},i)=>{
    const fig=node('figure')
    const video=/\.(?:mp4|mpg|mov)$/i.test(name)
    const label=kinds[name.match(/_([a-z0-9]+)\.[^.]+$/i)?.[1]]??'その他'
    const caption=node('figcaption',label+'　')
    if(!bytes){
      caption.append(name)
      fig.append(node('p',failure?'取得失敗　'+failure:'未取得・取得中'),caption)
      grid.append(fig)
      return
    }
    const child=node(video?'video':'img')
    if(video){child.controls=true;child.preload='none'}
    else child.alt=label
    child.onerror=()=>child.replaceWith(node('p','ブラウザで開けません。下のファイル名から保存できます。'))
    child.src=url+'/'+i
    const file=node('a',name)
    file.href=child.src
    file.download=name
    caption.append(file,'　'+(bytes/1048576).toFixed(2)+' MB')
    fig.append(child,caption);grid.append(fig)
  })
}
async function load(){
  const stamp=++revision
  $('export').disabled=true
  try{
    const next=await Promise.all(selected.filter(r=>r.available).map(r=>createTrafficSignal({
      modelId:r.id,timing:r.kind==='pedestrian'?{}:{period:blinkPeriod},lod:Number($('lod').value),state:stateMap.get(r.id)??r.directions??({pedestrian:'walk',arrow:['left','straight','right']}[r.kind]??'green'),finish:$('finish').value,weathering:$('finish').value==='standard'?.1:0
    })))
    if(stamp!==revision){next.forEach(s=>s.dispose());return}
    stage.populate(next)
    signals.forEach(s=>s.dispose())
    signals=next
    info()
    stage.draw(performance.now()/1000,true)
    document.body.dataset.ready=focused.id
  }catch(err){hint('モデルの生成に失敗しました');console.error(err)}
}
$('compare').onclick=()=>{
  if(!compare&&!focused.available)return hint('先に3Dモデルを選択してください')
  compare=!compare
  $('compare').classList.toggle('active',compare)
  if(compare)hint('カタログから比較する灯器を追加してください')
  else selected=[focused]
  load()
}
$('export').onclick=async()=>{
  const s=current()
  if(!s)return
  $('export').disabled=true
  try{
    const url=URL.createObjectURL(new Blob([await s.exportGLB()],{type:'model/gltf-binary'}))
    const a=node('a')
    a.href=url;a.download=s.record.id+'.glb';a.click()
    setTimeout(()=>URL.revokeObjectURL(url),3000)
  }catch(error){console.error(error);hint('GLB出力に失敗しました')}
  finally{$('export').disabled=!current()}
}
$('lod').onchange=load
$('envButton').onclick=()=>$('environment').hidden=!$('environment').hidden
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.options'))$('environment').hidden=true})
function environment(){
  $('envButton').querySelector('span').textContent=$('weather').value
  stage.light(Object.fromEntries(settings.filter(k=>k!=='background'||$('background').dataset.set).map(k=>[k,$(k).value])))
}
for(const key of settings)$(key).oninput=()=>{
  if(key==='finish')load()
  if(key==='background')$('background').dataset.set='1'
  if(key==='weather')delete $('background').dataset.set
  environment()
}
$('date').value=new Date().toISOString().slice(0,10)
$('resetEnv').onclick=()=>{
  for(const k of settings)$(k).value=$(k).options?$(k).options[0].value:$(k).defaultValue
  $('date').value=new Date().toISOString().slice(0,10)
  delete $('background').dataset.set
  environment();load()
}
for(const k of Object.keys(options))$(k).onclick=()=>{
  $(k).classList.toggle('active',options[k]=!options[k])
  stage.options(options)
  info()
}
$('angle').onchange=()=>stage.angle($('angle').value)
$('reset').onclick=()=>{$('angle').selectedIndex=0;stage.angle('斜め前')}
$('expand').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('stage').requestFullscreen()
search()
try{
  stage=createStage($('canvas'))
  environment()
  await load()
  const frame=time=>{stage.draw(time/1000);requestAnimationFrame(frame)}
  requestAnimationFrame(frame)
}catch(e){console.error(e);$('empty').hidden=false;$('empty').textContent='3D表示には WebGL 2 が必要です'}
