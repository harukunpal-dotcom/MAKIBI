// Turbulent reaction sheets at three different depths, sampled in world space.
// Gas released at the wood surface is advected upward. Long coherent motions
// break into finer curls as the plume rises, with shorter, faster jets in front.
const max=Math.max,min=Math.min,abs=Math.abs,sqrt=Math.sqrt,sin=Math.sin
const W=260,H=160,DX=2.5,X=460,Y=320
const Z=[-235,-126,-39],N=W*H
const lut=new Float32Array(65536)
let state=4610191
for(let i=0;i<lut.length;i++)lut[i]=(state=state*48271%2147483647)/1073741823.5-1
function noise(x,y){
  const i=Math.floor(x),j=Math.floor(y),k=(i+j*251)&65535,a=x-i,b=y-j
  const u=a*a*(3-2*a),v=b*b*(3-2*b)
  return (1-v)*(lut[k]+u*(lut[k+1&65535]-lut[k]))+v*(lut[k+251&65535]+u*(lut[k+252&65535]-lut[k+251&65535]))
}
const smooth=t=>t<0?0:t>1?1:t*t*(3-2*t)
const sq=x=>x*x
function interp(f,u,v){
  const i=u|0,j=v|0,a=u-i,b=v-j,k=i+j*W
  return (1-b)*(f[k]+a*(f[k+1]-f[k]))+b*(f[k+W]+a*(f[k+W+1]-f[k+W]))
}
const vents=[
  [[552,42,.61],[618,37,.8],[685,53,1],[781,44,.59],[838,50,.9],[909,37,1.03],[976,39,.67],[1023,24,.46]],
  [[539,23,.38],[592,25,.54],[648,24,.59],[722,26,.89],[775,25,.96],[879,21,.69],[941,28,.79],[997,23,.46]],
  [[537,15,.39],[601,20,.61],[676,16,.56],[736,15,.64],[813,16,.45],[866,19,.54],[944,13,.39],[991,14,.55]]
]
export class Plume{
  constructor(n){
    this.n=n;this.field=new Float32Array(N);this.glow=new Float32Array(N);this.tmp=new Float32Array(N)
    this.gas=new Float32Array(W*14)
    this.surface=new Float32Array(W)
    for(let i=0;i<W;i++){let x=X+i*DX;this.surface[i]=11*noise(x*.022,n*20+3)+7*noise(x*.06,17.1+n)}
  }
  step(clock,air,burn,boost){
    const n=this.n,field=this.field,gas=this.gas
    const base=n===0?644:n===1?646:675
    const strength=burn*(.83+air*.22+boost*.19)
    const height=[259,217,131][n]*strength
    const time=clock*(n===2?1.22:.92)+n*113
    const rise=time*(n===0?255:n===1?231:205)
    gas.fill(0)
    // Reconstruct the history of the gas at its source. A local burst
    // propagates from the wood upwards instead of blinking across a column.
    for(let row=0;row<14;row++){
      const release=time-row*.106
      for(let j=0;j<vents[n].length;j++){
        const p=vents[n][j],seed=j*13.17+n*7.43
        let hot=(.93+.42*noise(seed+1,release*2.08)+.27*noise(seed+70,release*4.65)+.19*noise(seed+49,release*.71))
        const center=p[0]+p[1]*.51*noise(seed-9,release*1.37)
        const width=p[1]*(.88+.24*noise(seed-17,release*2.36))
        const lo=max(0,Math.floor((center-X-2*width)/DX)),hi=min(W,Math.ceil((center-X+2*width)/DX))
        for(let i=lo;i<hi;i++){
          let dx=(i*DX+X-center)/width,d=1+1.72*dx*dx
          gas[row*W+i]+=hot*p[2]/(d*d)
        }
      }
    }
    field.fill(0)
    if(strength<.005){this.glow.fill(0);return}
    for(let j=max(1,Math.floor((base-height*1.6-42-Y)/DX));j<min(H-1,(base+34-Y)/DX);j++){
      let y=j*DX+Y,h=base-y
      const k=j*W,flow=(y+rise),top=smooth((h+4)/195),span=6+top*63
      const wind=top*(19*noise(time*.97,flow/135)+10*sin(.022*flow+n*13+time*1.4))
      for(let i=10;i<W-10;i++){
        const x=i*DX+X
        let altitude=h-this.surface[i]
        if(n===1)altitude-=11*(1-abs(x-785)*.004)+boost*37*smooth((149-abs(x-788))/55)
        const fade=smooth((altitude+17)/31)*smooth((x-484)*.028)*smooth((1092-x)*.028)
        if(fade<.005)continue
        // The backtrace through the draft varies by height, with a slow
        // inward bend and smaller rolling eddies superimposed on the flow.
        const ax=x+wind+(x-785)*top*.14
        let eddy=noise(ax*.0128+time*.47,flow*.0098)*span
        const bx=ax+eddy,by=flow+(n+1)*52+26*noise(14+ax*.012,flow*.013-time*.47)
        let roll=noise(bx*.025+by*.0062-time*.37,by*.0191-bx*.0063)*(.38*span+5.7)
        let s=bx+roll,sy=by-eddy*.47
        const fil=noise(s*.053+sy*.012,sy*.035-s*.011+time*.5)
        const fine=noise((s+fil*5)*.117-time*.41,sy*.082)
        let u=(s+fil*(3.2+top*6.1)+fine*(1.3+top*1.9)-X)/DX
        if(u<1||u>W-2)continue
        const charge=interp(gas,u,min(12.98,max(0,altitude+eddy*.27)/27))
        const fuel=1.14*charge+.103+.21*noise(s*.037+time*.26,sy*.017)+.065*fil
        const loss=max(0,altitude)/(height+1)*(.93-.34*noise(s*.016+4.77,sy*.016)-.11*fil-.07*fine)
        const energy=fuel-loss
        if(energy<-.25)continue
        const envelope=smooth((energy+.12)*3.15)*smooth((altitude+19)/25)
        const sheet=noise(s*.034+time*.83,sy*.009+time*.19)+.37*fil+.15*fine+.17*roll/19
        // Thin bright edges form where a sheet of vapor meets oxygen.
        const rim=1/(1+23*sq(sheet+.38*energy))
        const vein=1/(1+90*sq(sheet-.33))
        const value=(.065+.213*max(0,energy)+.54*rim+.209*vein+.189*sheet)*envelope
        const e=(n===2?.51:n===1?.89:1.01)*(.33+.83*strength)
        field[k+i]=max(0,value*fade*e)*min(1,strength*6)
      }
    }
    // Separable penumbra used for gas scattering and radiation on firebrick.
    const tmp=this.tmp,glow=this.glow
    for(let j=0;j<H;j++){
      let a=0,k=j*W
      for(let i=0;i<W;i++){a+=(field[k+i]-a)*.098;tmp[k+i]=a}
      for(let i=W-1;i>=0;i--){a+=(tmp[k+i]-a)*.098;tmp[k+i]=a}
    }
    for(let i=0;i<W;i++){
      let a=0
      for(let k=i;k<N;k+=W){a+=(tmp[k]-a)*.113;glow[k]=a}
      for(let k=i+W*(H-1);k>=0;k-=W){a+=(glow[k]-a)*.113;glow[k]=a}
    }
  }
}
// Precompute camera rays up to their first intersection with grille or fuel.
function mapRays(scene){
  const {l,r,t,bottom,tags,depth,cam}=scene,{w,h,ex,ey,ez,C,S,D,T,f}=cam
  const count=max(1,(r-l+1)*(bottom-t+1))
  const weight=new Float32Array(count*3),ids=new Int32Array(count),uv=new Float32Array(count*6),extra=new Float32Array(count*3)
  let n=0
  for(let j=t;j<=bottom;j++)for(let i=l;i<=r;i++){
    const p=j*w+i,mat=tags[p]
    if(mat!==11&&mat<20)continue
    const u=(i+.5-w*.5)/f,v=(j+.5-h*.5)/f
    const dx=C*u+S*(T*v-D),dy=T+D*v,dz=-S*u+C*(T*v-D)
    const maxd=1/depth[p]
    ids[n]=p
    for(let a=0;a<3;a++){
      const d=(Z[a]-ez)/dz
      let x=(ex+d*dx-X)/DX,y=(ey+d*dy-Y)/DX
      weight[n*3+a]=smooth((maxd-d)/27)
      if(d>maxd||d<0||x<0||x>=W-1||y<0||y>=H-1){x=0;y=0}
      uv[6*n+2*a]=x;uv[6*n+2*a+1]=y
    }
    const x=ex+dx*maxd,y=ey+dy*maxd,z=ez+dz*maxd
    extra[3*n]=x*.047-z*.016;extra[3*n+1]=y*.062+z*.054
    extra[3*n+2]=max(0,1-.000011*sq(x-785)-.000022*sq(y-554))
    n++
  }
  return {n,ids,uv,extra,weight}
}
const pack=(r,g,b)=>0xff000000|min(r,255)|(min(g,255)<<8)|(min(b,255)<<16)
export class Fire{
  constructor(){this.plumes=[0,1,2].map(i=>new Plume(i));this.particles=[];this.phase=0;this.light=.7;this.last=-1}
  ignite(k=10){
    let x=555+Math.random()*435,z=-60-Math.random()*125
    for(let i=0;i<k;i++)this.particles.push({x:x+20*Math.random(),y:634+26*Math.random(),z,vx:Math.random()*174-87,vy:-90-Math.random()*350,life:.34+Math.random()*.73,age:0,size:.41+Math.random()*.88})
  }
  advance(dt,s){
    this.phase+=dt*(.6+s.air*.42)
    if(!this.async)for(let p of this.plumes)p.step(this.phase,s.air,s.burn,s.boost)
    const t=this.phase
    this.light=(.84+.13*noise(t*4.3,12.43)+.09*noise(t*7.5,24.1)+.07*noise(t*2,100))*s.burn
    if(Math.random()<dt*2.75*s.burn)this.ignite(Math.random()<.32?3:1)
    for(let p of this.particles){
      p.age+=dt;p.x+=dt*(p.vx+44*noise(p.age*4,p.z));p.y+=dt*p.vy
      p.vy+=dt*164;p.vx*=Math.exp(-dt*1.74)
    }
    this.particles=this.particles.filter(p=>p.age<p.life&&p.y>366&&p.x>491&&p.x<1082)
  }
  draw(scene,out,s){
    const {base,tags,cam,depth}=scene
    if(!scene.lookup)scene.lookup=mapRays(scene)
    const {ids,uv,extra,n,weight}=scene.lookup
    const A=this.plumes[0],B=this.plumes[1],C=this.plumes[2],t=this.phase
    for(let k=0,j=0;k<n;k++,j+=6){
      const p=ids[k],col=base[p],mat=tags[p]
      let u=uv[j],v=uv[j+1],a=interp(A.field,u,v)*weight[k*3],g=interp(A.glow,u,v)
      u=uv[j+2];v=uv[j+3];a+=interp(B.field,u,v)*weight[k*3+1];g+=interp(B.glow,u,v)
      u=uv[j+4];v=uv[j+5];a+=interp(C.field,u,v)*weight[k*3+2];g+=interp(C.glow,u,v)
      let brightness=.31+.69*this.light,heat=s.heat
      if(mat>=20){
        let f=noise(extra[3*k]+t*.91,extra[k*3+1]+t*1.55)
        brightness=(.15+heat*.85+this.light*.12)*(.98+f*.293)
        if(mat===22||mat===23)brightness*=1.17
      }
      const glass=extra[k*3+2]*4
      const l=a+.054*g,soft=g*(mat===11?1.37:.28)
      const r=(col&255)*brightness+glass+soft*128+min(334,547*l)
      const green=(col>>8&255)*brightness*min(1,.4+.78*heat)+glass*.57+soft*42+max(0,278*l/(.83+.34*l)-6)
      const blue=(col>>16&255)*brightness+glass*.39+soft*6+max(0,(l-.53)*121)
      out[p]=pack(r,green,blue)
    }
    const w=cam.w,h=cam.h
    for(let p of this.particles){
      const [x,y,z]=cam.project(p.x,p.y,p.z),vel=cam.f/z,rad=p.size*vel
      const fade=min(1,(p.life-p.age)*3.4)
      for(let a=0;a<5;a++){
        let tx=x-p.vx*vel*.003*a,ty=y-p.vy*vel*.003*a
        for(let j=max(0,Math.floor(ty-rad-1));j<min(h,ty+rad+1);j++)for(let i=max(0,Math.floor(tx-rad-1));i<min(w,tx+rad+1);i++){
          let k=j*w+i
          if(1/z<=depth[k]||tags[k]!==11&&tags[k]<20)continue
          let c=out[k],l=fade*max(0,1-(sq(tx-i-.5)+sq(ty-j-.5))/(1+rad*rad))*(1-a*.18)
          out[k]=pack((c&255)+248*l,(c>>8&255)+123*l,(c>>16&255)+31*l)
        }
      }
    }
  }
}
