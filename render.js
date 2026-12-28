// A perspective-correct triangle rasterizer. A visibility buffer and ray lookups
// are retained for the moving fire, so the room only needs shading on orbit.
import {metal} from './hardware.js'
import {woodColor} from './wood.js'
const abs=Math.abs,min=Math.min,max=Math.max,sqrt=Math.sqrt
const sq=x=>x*x
const rand=(x,y)=>{let n=Math.imul(x|0,1597334677)^Math.imul(y|0,3812015801);n=Math.imul(n^(n>>>16),0x45d9f3b);return ((n^(n>>>13))&65535)/65535}
const color=(r,g,b)=>0xff000000|min(255,max(r,0))|(min(255,max(g,0))<<8)|(min(255,max(0,b))<<16)
const fall=x=>1/(1+x*x)
export async function textures(){
  return Promise.all(['stove.webp','bricks.webp'].map(async src=>{
    const img=new Image();img.src=src;await img.decode()
    const c=document.createElement('canvas');c.width=img.width;c.height=img.height
    const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0)
    return new Uint32Array(ctx.getImageData(0,0,c.width,c.height).data.buffer)
  }))
}
function camera(w,h,a,b,zoom){
  b=Math.max(b,-Math.asin(Math.min(.99,385*zoom/1830)))
  const C=Math.cos(a),S=Math.sin(a),D=Math.cos(b),T=Math.sin(b),ww=w/h
  let f=1770*min(w/(ww<.90?908:1352),h/898)
  const d=1830/zoom, cy=506+min(1,max(0,(zoom-1)*1.2))*54
  const ex=784+S*D*d,ey=cy-T*d,ez=-60+C*D*d
  return {f,w,h,C,S,D,T,ex,ey,ez,project(x,y,z){
    const X=x-ex,Y=y-ey,Z=z-ez,sz=S*X+C*Z,depth=T*Y-D*sz
    return [w*.5+f*(C*X-S*Z)/depth,h*.5+f*(T*sz+D*Y)/depth,depth]
  }}
}
function raster(data,cam,buffs,base=0,angle=0){
  const {w,h,C,S,D,T,f,ex,ey,ez}=cam
  const {depth,idx,wa,wb}=buffs
  let px=new Float32Array(3),py=new Float32Array(3),iz=new Float32Array(3),ca=Math.cos(angle),sa=Math.sin(angle)
  for(let o=0;o<data.length;o+=36){
    for(let i=0;i<3;i++){
      const k=o+12*i
      let X=data[k]-ex,Y=data[k+1]-ey,Z=data[k+2]-ez
      if(angle){let x=data[k]-1020,y=data[k+1]-109;X=1020+ca*x-sa*y-ex;Y=109+sa*x+ca*y-ey}
      const ze=S*X+C*Z,dd=T*Y-D*ze
      iz[i]=1/dd;px[i]=.5*w+f*(C*X-S*Z)/dd;py[i]=.5*h+f*(T*ze+D*Y)/dd
    }
    if(iz[0]<=0||iz[1]<=0||iz[2]<=0)continue
    const l=max(0,Math.ceil(min(px[0],px[1],px[2])-.5)),r=min(w-1,Math.floor(max(px[0],px[1],px[2])-.5))
    if(l>r)continue
    const t=max(0,Math.ceil(min(py[0],py[1],py[2])-.5)),b=min(h-1,Math.floor(max(py[0],py[1],py[2])-.5))
    if(t>b)continue
    const ax=px[0]-px[2],ay=py[0]-py[2],bx=px[1]-px[2],by=py[1]-py[2]
    const inv=1/(ax*by-bx*ay),du=by*inv,dv=-ay*inv
    const a=iz[0],m=iz[1],c=iz[2]
    for(let j=t;j<=b;j++){
      const y=j+.5-py[2]
      let u=(l+.5-px[2])*du-y*bx*inv,v=(l+.5-px[2])*dv+y*ax*inv
      for(let i=l,p=j*w+l;i<=r;i++,u+=du,v+=dv,p++){
        if(u<-.00001||v<-.00001||u+v>1.00001)continue
        const d=a*u+m*v+c*(1-u-v)
        if(d>depth[p]){
          depth[p]=d;idx[p]=o+base;wa[p]=a*u/d;wb[p]=m*v/d
        }
      }
    }
  }
}
function room(ex,ey,ez,dx,dy,dz,brick) {
  // Two firebrick walls meet behind the flue. Tiled hearth is a third plane.
  
  let lt=(-1050+.45*(784-ex)-ez)/(dz+.45*dx),rt=(-1050+.45*(ex-784)-ez)/(dz-.45*dx)
  let fl=dy>.0001?(990-ey)/dy:1e6
  if(lt<0)lt=1e6;if(rt<0)rt=1e6
  let d=min(lt,rt,fl),x=ex+dx*d,y=ey+dy*d,z=ez+dz*d,ax=abs(x-784)
  if(d>7000)return 0xff0a0c10
  if(d===fl){
    let u=(x+z+2200)*.0024,v=(x-z+3200)*.0024,tx=abs(u-Math.round(u)),ty=abs(v-Math.round(v))
    let g=rand(x*1.7,z*1.7)
    let light=.22+.27*fall((z+80)/660)+.35*fall(ax/455)*fall((z-520)/440)
    let shadow=1-.96*min(1,max(0,(613-ax)/255))*min(1,max(0,(290-z)/290))
    let a=(.8+.16*g+.13*rand(Math.floor(u),Math.floor(v)))*(min(tx,ty)<.006?.6:1)*shadow*light
    return color(134*a,85*a,55*a)
  }
  let u=(ax*1.095+86+(x<784?0:483))*(1536/885),v=(y+1090)*(1024/593)
  let i=(Math.floor(u)%1536+1536)%1536,j=(Math.floor(v)%1024+1024)%1024
  const col=brick[i+1536*j],r=col&255,g=col>>8&255,b=col>>16&255
  let l=.16+.19*fall((y-270)/420)+.51*fall((ax-753)/358)*fall((y-260)/455)
  l*=.42+.58*min(1,ax/880);l*=.45+.55*min(1,(1000-y)/260)
  l*=1-.63*fall((ax-578)/72)*fall((y-433)/153)
  const blue=fall((x+112)/545)*fall((y+75)/345)
  return color(r*(.96*l+.04*blue),g*(.69*l+.115*blue),b*(.41*l+.28*blue))
}
function surface(data,i,a,b,x,y,z,vx,vy,vz,tex,extra){
  const mat=data[i+6],c=1-a-b
  if(mat===10){
    if(y>260&&y<752&&(x>1164&&x<1180||x>380&&x<394))x=x<784?395+(394-x)*.56:1164-(x-1164)*.52
    let xx=x-.5,yy=(abs(x-787)<17&&y>357&&y<507?y+158:y)-.5,p=xx|0,q=yy|0,u=xx-p,v=yy-q,off=q*1586+p
    const A=tex[off],B=tex[off+1],C=tex[off+1586],D=tex[off+1587]
    let R=(1-u)*(1-v),G=u*(1-v),H=(1-u)*v,I=u*v
    let r=(A&255)*R+(B&255)*G+(C&255)*H+(D&255)*I
    let g=((A>>8)&255)*R+((B>>8)&255)*G+((C>>8)&255)*H+((D>>8)&255)*I
    let k=((A>>16)&255)*R+((B>>16)&255)*G+((C>>16)&255)*H+((D>>16)&255)*I
    let edge=fall((x-784)/295)*fall((y-540)/171), shine=fall((x-853-vx*600)/70)*.05
    return color(r*1.09+7*edge+40*shine,g*1.02+1.5*edge+16*shine,k+12*shine)
  }
  if(mat===11){
    let grain=rand(x+.51*z,y+.26*z),side=abs(x-784)>302?1:0
    let t=side?z:x
    let lum=(.16+.64*fall((y-624)/120))*(.6+.33*grain+.11*rand(t/14,y/14))
    let s=abs((t+943)%122-61)>59.6?.57:1
    return color(9+lum*47*s,4+lum*13*s,2+lum*4*s)
  }
  let nx=data[i+3]*a+data[i+15]*b+data[i+27]*c,ny=data[i+4]*a+data[i+16]*b+data[i+28]*c,nz=data[i+5]*a+data[i+17]*b+data[i+29]*c
  let dot=nx*vx+ny*vy+nz*vz,inv=(dot<0?-1:1)/sqrt(nx*nx+ny*ny+nz*nz+.0000001)
  nx*=inv;ny*=inv;nz*=inv;dot*=inv
  if(mat>=20){
    const u=data[i+10]*a+data[i+22]*b+data[i+34]*c,v=data[i+11]*a+data[i+23]*b+data[i+35]*c
    return woodColor(mat,x,y,z,nx,ny,nz,u,v,0,.835,extra)
  }
  if(mat>=3&&mat<=5)return metal(mat,x,y,z,nx,ny,nz,vx,vy,vz)
  let grain=rand(3*x+z,y*3-.54*z)-.5
  let nl=max(0,-nx*.52-ny*.75+nz*.38),l=.32+nl*.65+.09*grain+.08*dot
  if(mat===0)return color(264*l*data[i+7],225*l*data[i+8],174*l*data[i+9])
  if(mat===6)return color(121*l+grain*13,67*l,29*l)
  let rx=2*dot*nx-vx+grain*.029,ry=2*dot*ny-vy+grain*.018,rz=2*dot*nz-vz
  let sharp=mat===7||mat===14?1:.23
  let warm=1/(1+sharp*(110*sq(rx-.68)+43*sq(rz-.67)+7*sq(ry+.3)))
  let top=1/(1+sharp*(94*sq(ry+.86)+21*sq(rz-.49)+3*sq(rx)))
  let cool=1/(1+sharp*(320*sq(rx+.914)+36*sq(rz-.39)+3*sq(ry+.11)))
  let streak=1/(1+sharp*(4900*sq(rx+.32)+95*sq(rz-.927)+9*sq(ry+.15)))
  let rim=sq(1-dot), spec=(sharp*.83+.17)*(82*warm+121*top+169*streak+18*rim)
  if(mat===12)return color(112+146*l+spec,88+136*l+spec*.76,63+108*l+spec*.6)
  if(mat===7||mat===14){
    if(y<=400&&y>350&&abs(x-787)<=15.2&&z>=15.85&&z<=16.1)return color(30+6*grain,15+3*grain,9+3*grain)
    let e=mat===7?.74:.63
    if(y>213&&y<244&&ny<-.8){
      const d=sqrt(sq(x-655)+sq(z+130)),d2=sqrt(sq(x-820)+sq(z+325))
      const ao=.94-.8*fall((d-104)/48)-.6*fall((d2-90)/39)-.41*fall((x-1020)/84)*fall((z+151)/62)
      let hilite=fall((x-621+vx*200)/118)*fall((z+48)/161)
      return color((37+21*grain+61*hilite)*ao,(16+10*grain+31*hilite)*ao,(12+10*grain+18*hilite)*ao)
    }
    if(abs(nx)>.91&&abs(x-784)>357) e*=.73+.22*fall((y-304)/180)
    if(abs(nz)>.91&&z<0)e*=.72
    let lit=min(1,max(0,1-abs(x-784)/360))*fall((y-552)/155)*max(0,ny*.9-nx*(x-784)*.002-.12)
    return color(7+36*l*e+spec*1.21+30*cool+178*lit,3+8*l*e+spec*.88+40*cool+66*lit,3+7*l*e+spec*.71+74*cool+13*lit)
  }
  let power=(mat===1?1:.55),steel=(.52+power*.48)*(spec*.52+19*cool+2+24*l+grain*6)
  return color(steel*1.09,steel*.89,steel*.76+9*cool)
}
export function render(model,textures,w,h,a,b,zoom,extra){
  const cam=camera(w,h,a,b,zoom),n=w*h
  const {ex,ey,ez,C,S,D,T,f}=cam
  let idx=new Int32Array(n).fill(-1),depth=new Float32Array(n),wa=new Float32Array(n),wb=new Float32Array(n)
  const base=new Uint32Array(n),tags=new Uint8Array(n)
  let data=model.static
  raster(data,cam,{idx,depth,wa,wb})
  if(extra>0){
    let billet=model.extra
    if(extra<.45){
      const sink=(1-extra/.45)**2
      billet=billet.slice()
      for(let i=0;i<billet.length;i+=12){
        billet[i+1]+=sink*(667-billet[i+1])*.94
        billet[i+2]+=sink*(-157-billet[i+2])*.68
      }
    }
    raster(billet,cam,{idx,depth,wa,wb},data.length)
  }
  let l=w,r=0,t=h,bottom=0
  for(let j=0,p=0;j<h;j++){
    const sy=(j+.5-h*.5)/f,dy=T+D*sy
    for(let k=0;k<w;k++,p++){
      const sx=(k+.5-w*.5)/f,dx=C*sx+S*(T*sy-D),dz=-S*sx+C*(T*sy-D)
      let i=idx[p]
      if(i<0){base[p]=room(ex,ey,ez,dx,dy,dz,textures[1]);continue}
      const dist=1/depth[p],x=ex+dx*dist,y=ey+dy*dist,z=ez+dz*dist,iv=-1/sqrt(1+sx*sx+sy*sy)
      let arr=data
      if(i>=data.length){i-=data.length;arr=model.extra}
      const mat=arr[i+6];tags[p]=mat
      base[p]=surface(arr,i,wa[p],wb[p],x,y,z,dx*iv,dy*iv,dz*iv,textures[0],extra)
      if(mat>=20||mat===11){
        l=min(l,k);r=max(r,k);t=min(t,j);bottom=max(bottom,j)
      }
    }
  }
  return {base,tags,depth,cam,l,r,t,bottom}
}
export function fanLayer(model,rendered,angle,buf){
  const {cam,depth}=rendered,{w,h}=cam
  let [u,v,d]=cam.project(1020,109,-150),r=Math.ceil(cam.f*123/max(1,d-122))
  if(u+r<0||u-r>w||v+r<0||v-r>h)return
  const x0=max(0,Math.floor(u-r)),x1=min(w,Math.ceil(u+r)),y0=max(0,Math.floor(v-r)),y1=min(h,Math.ceil(v+r))
  let fbuf=rendered.rot
  if(!fbuf)fbuf=rendered.rot={idx:new Int32Array(w*h),depth:new Float32Array(w*h),wa:new Float32Array(w*h),wb:new Float32Array(w*h)}
  for(let y=y0;y<y1;y++){
    fbuf.depth.set(depth.subarray(y*w+x0,y*w+x1),y*w+x0)
    fbuf.idx.fill(-1,y*w+x0,y*w+x1)
  }
  raster(model.fan,cam,fbuf,0,angle)
  for(let j=y0;j<y1;j++)for(let i=x0,p=j*w+i;i<x1;i++,p++)if(fbuf.idx[p]>=0){
    let k=fbuf.idx[p],l=(model.fan[k+6]===3?92:30)+19*(1-(i-u)/r)+14*Math.sin(angle*2+.5)
    let a=buf[p]
    buf[p]=color((a&255)*.34+l*.98,(a>>8&255)*.34+l*.81,(a>>16&255)*.34+l*.67)
  }
}
