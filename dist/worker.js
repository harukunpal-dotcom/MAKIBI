import {model} from './stove.js'
import {render} from './render.js'
let mesh,tex
self.onmessage=event=>{
  const q=event.data
  if(q.images){
    tex=q.images;mesh=model()
    postMessage({fan:mesh.fan})
    return
  }
  const view=render(mesh,tex,q.w,q.h,q.yaw,q.pitch,q.zoom,q.fresh)
  delete view.cam.project
  postMessage({view,q},[view.base.buffer,view.depth.buffer,view.tags.buffer])
}
