// World axes follow the reference: millimetre-like units, +y down, +z toward the room.
export const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]), mul=(a,s)=>a.map(v=>v*s)
export const unit=a=>mul(a,1/(Math.hypot(...a)||1)), cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u]
const PI=Math.PI, up=[0,1,0], side=[1,0,0], none=[0,0]
const materials={iron:1,black:2,steel:3,copper:4,brass:5,wood:6,enamel:7,brick:8,tiles:9,face:10,lining:11,ceramic:12,glass:13,trim:14,char:20,endgrain:21,coal:22,ash:23,fresh:24}
const palette=new Map()
function params(m){
  if(!palette.has(m)){
    const v=parseInt(m.slice(1),16)||0
    palette.set(m,[materials[m]||0, (v>>16)/255, (v>>8&255)/255, (v&255)/255])
  }
  return palette.get(m)
}
export class Mesh {
  constructor(){this.groups={};this.group('static')}
  group(id){this.data=this.groups[id]||(this.groups[id]=[])}
  tri(a,b,c,m,u=none,v=none,w=none,na,nb,nc){
    if(!na) na=nb=nc=unit(cross(sub(b,a),sub(c,a)))
    const r=params(m)
    this.data.push(...a,...na,...r,...u,...b,...nb,...r,...v,...c,...nc,...r,...w)
  }
  quad(a,b,c,d,m,u=none,v=none,w=none,z=none,na,nb,nc,nd){
    this.tri(a,b,c,m,u,v,w,na,nb,nc);this.tri(a,c,d,m,u,w,z,na,nc,nd)
  }
  box([x,y,z],[sx,sy,sz],m){
    let pts=Array.from({length:8},(_,i)=>[x+(i&1?sx:-sx)/2,y+(i&2?sy:-sy)/2,z+(i&4?sz:-sz)/2])
    for(let f of [[0,2,3,1],[4,5,7,6],[0,4,6,2],[1,3,7,5],[0,1,5,4],[2,6,7,3]])this.quad(...f.map(i=>pts[i]),m)
  }
  rod(a,b,r,s,m,n=18,caps=true){
    let axis=unit(sub(b,a)),u=unit(cross(axis,Math.abs(axis[1])<.9?up:side)),v=cross(axis,u)
    let h=mul(axis,(r-s)/(Math.hypot(...sub(b,a))||1)),last
    for(let i=0;i<=n;i++){
      let f=2*PI*i/n,nm=add(mul(u,Math.cos(f)),mul(v,Math.sin(f)))
      let p=add(a,mul(nm,r)),q=add(b,mul(nm,s)),normal=unit(add(nm,h))
      if(i){
        let [l,k,j]=last
        this.quad(l,k,q,p,m,none,none,none,none,j,j,normal,normal)
        if(caps){this.tri(a,l,p,m);this.tri(b,q,k,m)}
      }
      last=[p,q,normal]
    }
  }
  tube(points,r,m,n=10){
    let prev,frame
    for(let i=0;i<points.length;i++){
      let d=unit(sub(points[Math.min(points.length-1,i+1)],points[Math.max(0,i-1)]))
      if(!frame) frame=unit(cross(d,Math.abs(d[1])<.9?up:side))
      let V=unit(cross(d,frame)),U=frame=cross(V,d),next=[]
      for(let j=0;j<=n;j++){
        let t=j*PI*2/n,nn=add(mul(U,Math.cos(t)),mul(V,Math.sin(t))),p=add(points[i],mul(nn,r))
        next.push([p,nn])
        if(prev&&j) this.quad(prev[j-1][0],prev[j][0],p,next[j-1][0],m,none,none,none,none,prev[j-1][1],prev[j][1],nn,next[j-1][1])
      }
      prev=next
    }
  }
  ball(center,[x,y,z],m,n=20){
    let rows=Math.ceil(n/2),prev
    for(let i=0;i<=rows;i++){
      let a=PI*i/rows,sa=Math.sin(a),ca=Math.cos(a),next=[]
      for(let j=0;j<=n;j++){
        let b=2*PI*j/n,dx=Math.cos(b)*sa,dz=Math.sin(b)*sa
        let p=add(center,[dx*x,ca*y,dz*z]),nn=unit([dx/x,ca/y,dz/z])
        next.push([p,nn])
        if(prev&&j)this.quad(prev[j-1][0],prev[j][0],p,next[j-1][0],m,none,none,none,none,prev[j-1][1],prev[j][1],nn,next[j-1][1])
      }
      prev=next
    }
  }
  lathe(x,z,path,m,n=48){
    for(let i=1;i<path.length;i++){
      let [ya,r]=path[i-1],[yb,s]=path[i],last
      for(let j=0;j<=n;j++){
        let a=2*PI*j/n,c=Math.cos(a),d=Math.sin(a),p=[x+c*r,ya,z+d*r],q=[x+c*s,yb,z+d*s],nn=unit([c*(yb-ya),r-s,d*(yb-ya)])
        if(j)this.quad(last[0],last[1],q,p,m,none,none,none,none,last[2],last[2],nn,nn)
        last=[p,q,nn]
      }
    }
  }
}
