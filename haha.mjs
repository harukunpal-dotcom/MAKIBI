import {model} from '../dist/stove.js'
import {render,fanLayer} from '../dist/render.js'
import {Fire} from '../dist/fire.js'
import assert from 'node:assert/strict'
const mesh=model(), fire=new Fire()
const tex=[new Uint32Array(1586*992),new Uint32Array(1536*1024)]
for(const k of Object.keys(mesh)){console.log(k,mesh[k].length/36);assert(mesh[k].every(Number.isFinite))}
const s={heat:.81,burn:.91,boost:0,air:.68}
fire.advance(.01,s)
let count=0
for(let yaw of [0,-.94,.94])for(let pitch of [0,.49,-.295])for(let zoom of [.62,1,3.48]){
  let scene=render(mesh,tex,384,220,yaw,pitch,zoom,.54)
  assert(scene.cam.ey<990)
  const out=new Uint32Array(scene.base)
  fire.draw(scene,out,s);fanLayer(mesh,scene,1.2,out)
  assert(scene.depth.every(Number.isFinite));assert(scene.lookup.uv.every(Number.isFinite))
  assert(scene.lookup.n>0,'invisible glass')
  count++
}
console.log('Camera extremes',count)
const nFrames=22
for(let b of [0,.3,.6,.94,1.1]){
  let sum=0,delta=0,prev=0
  for(let i=0;i<nFrames;i++){
   fire.advance(1/30,{heat:.8,burn:b,air:Math.min(1,b*b*.83),boost:0})
   let e=0
   for(let plume of fire.plumes){for(let v of plume.field)e+=v}
   assert(Number.isFinite(e))
   if(i)delta+=Math.abs(prev-e);prev=e;sum+=e
  }
  console.log('air',Math.min(1,b*b*.83),'mean light',Math.round(sum/nFrames),'delta',Math.round(delta/nFrames))
  if(b)assert(delta>0);else assert(sum===0)
}
