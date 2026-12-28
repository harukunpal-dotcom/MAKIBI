import {Plume} from './fire.js'
const planes=[0,1,2].map(n=>new Plume(n))
self.onmessage=({data:{phase,air,burn,boost,recycled}})=>{
  const result=[]
  for(let i=0;i<planes.length;i++){
    const p=planes[i]
    if(recycled.length){p.field=recycled[i].field;p.glow=recycled[i].glow}
    p.step(phase,air,burn,boost)
    result.push({field:p.field,glow:p.glow})
  }
  self.postMessage(result,result.flatMap(p=>[p.field.buffer,p.glow.buffer]))
}
