import {textures,fanLayer} from './render.js'
import {Fire} from './fire.js'
const $=q=>document.querySelector(q),canvas=$('#room'),context=canvas.getContext('2d',{alpha:false})
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x))
const state={air:.68,burn:.955,heat:.79,fuel:.93,boost:0,fresh:0,paused:false}
const target={yaw:0,pitch:0,zoom:1},pointer=new Map()
const fire=new Fire(), audio=new Audio('crackle.mp3')
audio.preload='none';audio.loop=true
let audioOn=false, msgTimer, scene, model, image, pixels, running=false,changed=0,version=0,done=-1,high=false,waiting=true
let angle=0,stamp=performance.now(),clock=0
const sparks=[.989,4.666,5.537,7.055,8.28,9.788,13.761,14.221,15.447,16.561,17.215,17.712,19.667,21.217,21.825,22.629,23.987,28.102,33.47,35.032,38.08,38.949,39.718,40.221,40.953,41.776,43.06,49.134]
function notify(text){
  const el=$('#message');el.textContent=text;el.classList.add('active')
  clearTimeout(msgTimer);msgTimer=setTimeout(()=>el.classList.remove('active'),2050)
}
function label(btn,s,shortcut){btn.setAttribute('aria-label',s);btn.title=s+'（'+shortcut+'）'}
function syncAudio(){
  if(audioOn&&!state.paused&&!document.hidden){
    audio.volume=.08+state.burn*.63
    audio.play().catch(err=>{
      if(err.name==='AbortError')return
      audioOn=false;syncAudio();notify('音声を再生できませんでした')
    })
  }else audio.pause()
  $('#sound').classList.toggle('on',audioOn)
  label($('#sound'),audioOn?'薪の音をオフ':'薪の音をオン','M')
}
$('#sound').onclick=()=>{audioOn=!audioOn;syncAudio()}
function pause(){
  state.paused=!state.paused;syncAudio()
  $('#pause svg').innerHTML=state.paused?'<path d="M6 4v16l14-8z"/>':'<rect x="5.8" y="4.8" width="4.2" height="14.4" rx="1.2"/><rect x="14" y="4.8" width="4.2" height="14.4" rx="1.2"/>'
  label($('#pause'),state.paused?'再生':'一時停止','Space')
}
$('#pause').onclick=pause
function addLog(){
  if(state.paused)pause()
  if(state.fresh>.87){notify('加えた薪に火が移っています');return}
  state.fuel=1;state.fresh=1;state.boost=1
  
  change(true);fire.ignite(16);notify(state.air>0?'薪をくべました':'薪をくべました。空気量を上げると燃え始めます')
}
$('#add').onclick=addLog
function setAir(){
  const a=$('#air'),n=Number(a.value)
  state.air=n*.01;a.style.setProperty('--air',n+'%');$('output').innerHTML=n+'<span>%</span>'
  a.setAttribute('aria-valuetext',n+'%')
}
$('#air').oninput=setAir
function hide(){
  document.body.classList.toggle('hidden')
  canvas.focus({preventScroll:true})
}
$('#hide').onclick=hide
async function full(){
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{notify('このブラウザでは全画面表示を利用できません')}
}
$('#full').onclick=full
document.addEventListener('fullscreenchange',()=>{
  const fs=!!document.fullscreenElement
  label($('#full'),fs?'全画面表示を終了':'全画面表示','F')
  $('#full path').setAttribute('d',fs?'M4 9H9V4m11 5h-5V4M4 15H9v5m11-5h-5v5':'M8.5 4H4v4.5m11.5-4.5H20v4.5M4 15.5V20h4.5M20 15.5V20h-4.5')
})
function change(finish=false){version++;changed=finish?0:performance.now();high=false}
function reset(){target.zoom=1;target.pitch=target.yaw=0;change(true)}
function zoom(n,finish=false){target.zoom=clamp(n,.62,3.48);change(finish)}
function turn(x,y){
  target.yaw=clamp(target.yaw-x,-.94,.94)
  target.pitch=clamp(target.pitch+y,-.295,.49)
  change()
}
$('#near').onclick=()=>zoom(target.zoom*1.24,true)
$('#far').onclick=()=>zoom(target.zoom/1.24,true)
$('#reset').onclick=reset
canvas.onwheel=e=>{
  e.preventDefault()
  const mul=e.deltaMode===1?19:e.deltaMode===2?300:1
  zoom(target.zoom*Math.exp(clamp(-e.deltaY*mul*(e.ctrlKey?.009:.0015),-.45,.45)))
}
canvas.ondblclick=reset
let moved=false,lastTap=-1000
function dist(){let [a,b]=[...pointer.values()];return Math.hypot(a.x-b.x,a.y-b.y)}
canvas.onpointerdown=e=>{
  if(e.button!==0)return
  if(pointer.size===0)moved=false;else moved=true
  canvas.setPointerCapture(e.pointerId)
  pointer.set(e.pointerId,{x:e.clientX,y:e.clientY})
}
canvas.onpointermove=e=>{
  if(!pointer.has(e.pointerId))return
  const p=pointer.get(e.pointerId),start=pointer.size===2?dist():0
  const dx=e.clientX-p.x,dy=e.clientY-p.y
  if(!moved&&Math.hypot(dx,dy)<3)return
  moved=true;p.x=e.clientX;p.y=e.clientY
  if(start>1)zoom(target.zoom*dist()/start)
  else if(pointer.size===1)turn(dx*2.65/Math.max(500,innerWidth),dy*1.65/Math.max(400,innerHeight))
}
canvas.onpointerup=canvas.onpointercancel=e=>{
  pointer.delete(e.pointerId)
  if(moved){changed=performance.now()-65;return}
  if(document.body.classList.contains('hidden')){hide();return}
  if(e.pointerType==='touch'){
    if(performance.now()-lastTap<340)reset()
    lastTap=performance.now()
  }
}
window.addEventListener('keydown',e=>{
  if(e.metaKey||e.altKey||e.ctrlKey)return
  if(e.target.tagName==='INPUT'&&e.key.startsWith('Arrow'))return
  if(e.code==='Space'&&e.target.tagName==='BUTTON')return
  const key=e.key.toLowerCase()
  switch(key){
    case 'arrowleft':turn(.08,0);break
    case 'arrowright':turn(-.08,0);break
    case 'arrowup':turn(0,.06);break
    case 'arrowdown':turn(0,-.06);break
    case '+':case '=':zoom(target.zoom*1.12);break
    case '-':zoom(target.zoom/1.12);break
    case 'r':case '0':reset();break
    case 'm':$('#sound').click();break
    case 'h':hide();break
    case 'escape':document.body.classList.remove('hidden');break
    case 'f':full();break
    case ' ':pause();break
    case 'l':addLog();break
    default:return
  }
  e.preventDefault()
})
// Move the hot gas calculation off the UI thread. Recycle the previous
// frame's thermal maps by transferring ownership instead of copying.
const flow=new Worker('./flow.js',{type:'module'})
let busy=false,recycled=[],flowEnabled=true
flow.onmessage=e=>{
  recycled=fire.plumes.map(p=>({field:p.field,glow:p.glow}))
  fire.plumes=e.data
  busy=false
}
flow.onerror=()=>{flowEnabled=false;fire.async=false;fire.plumes=new Fire().plumes}
function computeFlow(){
  if(!flowEnabled||busy)return
  busy=true
  flow.postMessage({phase:fire.phase,air:state.air,burn:state.burn,boost:state.boost,recycled},
    recycled.flatMap(p=>[p.field.buffer,p.glow.buffer]))
  recycled=[]
}
const worker=new Worker('./worker.js',{type:'module'})
const fail=()=>{$('#loading').style.opacity=1;$('#loading').textContent='描画を開始できませんでした。ページを再読み込みしてください。'}
worker.onerror=fail
worker.onmessage=({data})=>{
  if(data.fan){model={fan:data.fan};waiting=false;requestScene();return}
  const {view,q}=data;scene=view;running=false;done=q.version;high=q.high
  const {w,h,C,S,T,D,ex,ey,ez,f}=view.cam
  view.cam.project=(x,y,z)=>{
    const X=x-ex,Y=y-ey,Z=z-ez,sz=S*X+C*Z,depth=T*Y-D*sz
    return [w*.5+f*(C*X-S*Z)/depth,h*.5+f*(T*sz+D*Y)/depth,depth]
  }
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  image=context.createImageData(w,h);pixels=new Uint32Array(image.data.buffer)
  if($('#loading').style.opacity!=='0')$('#loading').style.opacity='0'
  draw()
  requestScene()
}
function requestScene(){
  if(running||waiting||document.hidden)return
  const sharp=performance.now()-changed>184||!changed
  if(version===done&&(high||!sharp))return
  const quality=sharp?Math.min(1.6,devicePixelRatio*1.12):.68
  const area=sharp?Math.min(2110000,2400000/Math.pow(Math.max(1,target.zoom),1.02)):286000
  const scale=Math.min(quality,Math.sqrt(area/(innerWidth*innerHeight)))
  let w=Math.max(1,Math.round(innerWidth*scale)),h=Math.max(1,Math.round(innerHeight*scale))
  running=true;worker.postMessage({w,h,...target,version,high:sharp,fresh:state.fresh})
}
function draw(){
  pixels.set(scene.base)
  fire.draw(scene,pixels,state);fanLayer(model,scene,angle,pixels)
  context.putImageData(image,0,0)
  const [x,y]=scene.cam.project(784,565,-60)
  const light=$('.light')
  light.style.backgroundPosition=(x/scene.cam.w*100)+'% '+(y/scene.cam.h*100)+'%'
  light.style.opacity=Math.min(1,fire.light*1.13)
  canvas.style.opacity=Math.min(1,.72+.21*state.burn+.085*state.heat).toFixed(2)
  bloom(scene,pixels)
}
function tick(elapsed){
  const dt=Math.min(.092,elapsed)
  state.fuel=Math.max(0,state.fuel-dt*(.000026+.00046*state.air)*Math.min(1,state.burn*1.4))
  state.boost=Math.max(0,state.boost-dt*.052)
  if(state.fresh>0){
    let orig=state.fresh
    state.fresh=Math.max(0,state.fresh-dt*(.023+.977*state.burn)/76)
    if(Math.ceil(state.fresh*15)!==Math.ceil(orig*15))change(true)
  }
  const goal=clamp(1.10*Math.pow(state.air,.47)*Math.min(1,Math.sqrt(state.fuel*2.8))+.03*state.boost*state.air,0,1.18)
  state.burn+=(goal-state.burn)*(1-Math.exp(-dt*(goal<state.burn?1.28:1.6)))
  state.heat+=(Math.min(1,.17+state.burn*.69+Math.min(.21,state.fuel))-state.heat)*(1-Math.exp(-dt*.17))
  angle=(angle+dt*(.9+state.heat*10.15))%(Math.PI*2)
  if(audioOn&&!audio.paused){
    const now=audio.currentTime
    for(const k of sparks)if((clock<=now?clock<k&&now>=k:k>clock||k<=now)&&state.burn>.11)fire.ignite(k===8.28||k===21.825?7:2)
    clock=now;audio.volume=.021*state.heat+.64*state.burn
  }
  fire.advance(dt,state);computeFlow()
}
function frame(now){
  requestAnimationFrame(frame)
  if(!scene||document.hidden)return
  requestScene()
  if(state.paused){stamp=now;return}
  if(now-stamp<1000/49)return
  let elapsed=(now-stamp)/1000;stamp=now
  tick(elapsed);draw()
}
window.addEventListener('resize',()=>change())
document.addEventListener('visibilitychange',()=>{stamp=performance.now();syncAudio()})
textures().then(images=>{worker.postMessage({images},images.map(x=>x.buffer))}).catch(fail)
fire.advance(.01,state);fire.async=true;requestAnimationFrame(frame)
// Low-resolution scattering from the visible region only. The glow follows
// the local brightness even when a close view hides part of the firebox.
function bloom(scene,pixels){
  const {w,h}=scene.cam,N=14
  let cols=Math.ceil(w/N),rows=Math.ceil(h/N)
  if(!scene.halo){
    let c=document.createElement('canvas');c.width=cols;c.height=rows
    const g=c.getContext('2d'),img=g.createImageData(cols,rows)
    scene.halo={g,img,c,energy:new Float32Array(cols*rows)}
  }
  const {g,img,c,energy}=scene.halo
  energy.fill(0)
  for(let y=Math.max(scene.t,0);y<=scene.bottom;y+=4){
    let offset=Math.floor(y/N)*cols
    for(let x=Math.max(0,scene.l),p=y*w+x;x<=scene.r;x+=4,p+=4){
      const color=pixels[p],l=((color>>8)&255)-78
      if(l>0&&(color&255)>203&&(scene.tags[p]===11||scene.tags[p]>=20))energy[offset+Math.floor(x/N)]+=l*.0005
    }
  }
  for(let y=0;y<rows;y++){
    let a=0
    for(let i=y*cols;i<(y+1)*cols;i++){a+=(energy[i]-a)*.31;energy[i]=a}
    for(let i=(y+1)*cols-1;i>=y*cols;i--){a+=(energy[i]-a)*.31;energy[i]=a}
  }
  for(let x=0;x<cols;x++){
    let a=0
    for(let j=x;j<energy.length;j+=cols){a+=(energy[j]-a)*.31;energy[j]=a}
    for(let j=x+(rows-1)*cols;j>=0;j-=cols){
      a+=(energy[j]-a)*.31
      img.data[j*4]=110*a;img.data[j*4+1]=39*a;img.data[j*4+2]=5*a;img.data[j*4+3]=255
    }
  }
  g.putImageData(img,0,0)
  context.globalCompositeOperation='screen'
  context.drawImage(c,0,0,cols*N,rows*N)
  context.globalCompositeOperation='source-over'
}
