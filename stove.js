import {Mesh} from './mesh.js'
import {buildHardware} from './hardware.js'
import {buildWood} from './wood.js'
export function model(){
  const g=new Mesh(), B=(x0,y0,z0,x1,y1,z1,m='enamel')=>g.box([(x0+x1)/2,(y0+y1)/2,(z0+z1)/2],[x1-x0,y1-y0,z1-z0],m)
  function edge(a,b,c,d,m='face'){g.quad(a,b,c,d,m)}
  function front(x,y,r,b,z,h=12,m='face',s='enamel'){
    B(x,y,z-h,r,b,z-.02,s)
    edge([x,y,z],[r,y,z],[r,b,z],[x,b,z],m)
  }
  const cast=(a,b,r,m='enamel')=>g.rod(a,b,r,r,m,14)
  // Firebox, sloped baffle, ash pan and enamelled side walls
  B(411,262,-466,1155,762,-390,'lining')
  B(413,262,-392,1150,359,-17,'lining')
  B(431,728,-392,1132,776,-4,'lining')
  B(427,265,-407,474,749,-39,'lining');B(1096,265,-407,1141,749,-39,'lining')
  for(let k=0;k<2;k++){
    const x=k?1151:415,n=k?1:-1
    g.box([x,513,-233],[43,529,411],'enamel')
    g.box([x+n*23,514,-228],[5,446,348],'iron')
    g.box([x+n*26,514,-228],[6,422,327],'enamel')
    for(let y of [292,305,725,738])cast([x+n*28,y,-399],[x+n*28,y,-59],4.4)
    for(let z of [-400,-388,-70,-58])cast([x+n*28,292,z],[x+n*28,738,z],4)
    for(let z=-359;z<-80;z+=35){
      cast([x+n*28,353,z],[x+n*28,692,z],3.7)
      g.tube([[x+n*28,354,z],[x+n*28,342,z+6],[x+n*28,335,z+17],[x+n*28,342,z+29],[x+n*28,354,z+35]],3.6,'enamel')
    }
    for(let z of [-431,-51])g.box([x+n*10,518,z],[42,540,41],'enamel')
    cast([x+n*34,269,-18],[x+n*34,766,-18],3)
    // Legs taper and splay towards the floor.
    for(let z of [-35,-407]){
      let last
      for(let [y,s,w,d] of [[760,0,75,75],[779,0,86,88],[794,1,75,79],[808,1,70,75],[819,2,75,78],[827,3,63,66],[878,14,42,48],[954,34,26,38],[978,37,25,38],[985,39,32,43],[990,39,32,44]]){
        const a=x+n*s,c=z+(z>-200?1:-1)*s*.75
        let row=[[a-w/2,y,c-d/2],[a-w/2,y,c+d/2],[a+w/2,y,c+d/2],[a+w/2,y,c-d/2]]
        if(last)for(let i=0;i<4;i++)edge(last[i],last[(i+1)%4],row[(i+1)%4],row[i],i===1&&z>-200&&y<820?'face':'enamel')
        last=row
      }
    }
  }
  B(405,751,-445,1165,803,-3);B(458,796,-424,1100,915,-55,'black')
  B(477,850,-412,1090,928,-71,'iron');front(473,821,1099,912,-54)
  g.tube([[1074,831,-54],[1082,845,-27],[1092,868,-12]],6,'iron')
  g.rod([1092,859,-12],[1099,914,-4],7,11,'black')
  // Projected photographic enamel follows the stepped physical front casting.
  front(389,258,1175,346,-13,52)
  front(388,334,441,773,-8,49)
  front(1127,334,1176,773,-8,49)
  front(429,344,476,779,0,29)
  front(1092,343,1136,779,0,29)
  front(469,479,510,760,9,33)
  front(1058,479,1097,760,9,33)
  front(427,748,1133,788,3,32)
  front(466,695,1098,752,11,37)
  front(446,789,1125,818,16,35)
  // Elliptic arch has a mildly flattened crown, then rolls into the reveal.
  let arch=[[509,480],[511,467],[518,455],[527,444],[541,434],[556,426],[573,421],[605,415],[636,410],[682,406],[730,403],[786,402],[838,403],[889,406],[938,410],[974,415],[1005,423],[1022,431],[1039,442],[1049,454],[1056,466],[1059,481]]
  const sections=arch.map(([x,y],i)=>{
    let f=(x-784)/276,side=i<11?-1:1
    let a=[x+f*41,y-55,1],b=[x,y,9]
    if(i===0)a=[468,481,1]; if(i===arch.length-1)a=[1100,481,1]
    return [[x+f*80,337,-14],a,b,[x,y,-25]]
  })
  for(let i=1;i<sections.length;i++){
    let a=sections[i-1],b=sections[i]
    for(let j=0;j<3;j++)edge(a[j],b[j],b[j+1],a[j+1],j===2?'trim':'face')
  }
  for(let side of [0,1]){
    let r=sections[side?sections.length-1:0],x=side?1134:432
    edge(r[0],[x,337,-12],[x,482,2],r[1]);edge(r[1],r[2],[r[2][0],484,8],[x,482,2])
  }
  // Fine iron sunburst, deep vertical stiles and a horizontal glazing bar.
  front(763,394,811,745,14,38)
  B(772,352,-6,802,398,16,"trim")
  front(776,494,803,742,18,22)
  for(let [x1,x2] of [[510,765],[808,1059]]){
    front(x1,477,x2,484,9,18,'face','trim');front(x1,498,x2,507,10,19,'face','trim')
  }
  for(let x of [586,985])front(x-6,481,x+6,707,10.5,19,'face','trim')
  const bar=(points,r=3.5)=>g.tube(points.map(([x,y])=>[x,y,6]),r,'trim',9)
  for(let side of [1,-1]){
    let a=(p,r)=>bar(p.map(([x,y])=>[786+(x-786)*side,y]),r)
    a([[557,423],[751,469]]);a([[673,403],[757,462]])
    a([[759,401],[769,460]],3);a([[747,482],[748,472],[755,463],[765,457],[776,456]],4)
    a([[507,476],[523,470],[538,458],[550,443],[560,421]],3.7)
    a([[560,421],[583,423],[606,423],[635,419],[657,415],[673,404],[693,414],[714,415],[737,412],[756,403]],2.7)
  }
  // Latch axle, ceramic grip and hinges
  g.rod([787,378,10],[787,378,34],15,14,'brass',24)
  g.rod([787,378,32],[787,378,58],7,9,'steel')
  g.lathe(787,57,[[371,.5],[372,5],[376,8],[387,7],[394,10],[398,12],[401,10],[403,10]],'brass',28)
  g.lathe(787,57,[[402,1],[402,10],[405,10.8],[493,13],[496,12],[497,1]],'ceramic',32)
  g.lathe(787,57,[[496,10.5],[498,11.2],[502,9],[503,1]],'brass',20)
  for(let x of [408,1150]){
    for(let h of [442,748]){
      front(x-25,h+9,x+31,h+31,6,47)
      front(x-21,h+31,x+21,h+45,8,47)
    }
  }
  g.tube([[1169,395,-66],[1186,407,-53],[1204,440,-42]],4,'steel')
  g.rod([1189,410,-50],[1215,449,-38],7,9,'black')
  // Lip, warming plates with rolled rims and scroll supports.
  B(377,229,-470,1190,257,15)
  for(const x of [383,395,1170,1183])cast([x,229,-465],[x,229,11],3,'trim')
  for(const z of [-462,-450,-4,8])cast([378,229,z],[1189,229,z],3,'trim')
  for(let r of [144,151,159]) {
    let path=Array.from({length:65},(_,n)=>[655+r*Math.cos(n*Math.PI/32),229,-149+r*.88*Math.sin(n*Math.PI/32)])
    g.tube(path,2,'trim',6)
  }
  front(378,230,1188,260,19,32)
  for(let y of [230,249,257])cast([383,y,18],[1182,y,18],2.5,'trim')
  for(let s of [-1,1]){
    const X=t=>784+s*t
    g.box([X(499),243,-212],[198,20,421],'enamel')
    front(X(499)-99,235,X(499)+99,258,2,20)
    cast([X(409),255,3],[X(595),255,3],4)
    for(let z of [-66,-374]){
      for(let [dx,dy,r] of [[493,288,22],[435,340,18],[536,304,16]]){
        let p=[]
        for(let j=0;j<=22;j++)p.push([X(dx+r*Math.sin(j*Math.PI/11)),dy+r*Math.cos(j*Math.PI/11),z])
        g.tube(p,7.5,'enamel')
      }
      for(let i=0;i<3;i++)g.tube([[X(380),343+i*3,z],[X(408),343-i*6,z],[X(428),321-i*7,z],[X(462),318-i*6,z],[X(494),327-i*7,z],[X(521),315-i*6,z],[X(543),276-i*3,z],[X(536),252,z]],9-i,'enamel')
      g.tube([[X(451),251,z],[X(478),273,z],[X(487),300,z],[X(519),301,z],[X(551),263,z]],7,'enamel')
    }
    for(let d=438;d<597;d+=33)cast([X(d),234,-389],[X(d),234,-25],3,'trim')
    let x=X(552)
    g.rod([x,217,-48],[x,664,-48],2.5,2.5,'steel')
    let spiral=[]
    for(let t=0;t<6.01;t+=.065)spiral.push([x+Math.cos(t*6.28)*(7+t),191+t*7,-48+Math.sin(t*6.28)*(7+t)])
    g.tube(spiral,1.9,'steel',6)
    cast([x,664,-48],[x+s*12,664,-48],2,'steel')
  }
  buildHardware(g);buildWood(g)
  return Object.fromEntries(Object.entries(g.groups).map(([i,a])=>[i,new Float32Array(a)]))
}
