// Measurements follow the stove coordinate system (Y down). Every fitting
// is solid geometry so that its silhouette and reflections survive orbiting.
export function buildHardware(g) {
  const tau = Math.PI * 2, sin = Math.sin, cos = Math.cos;
  const line = (a, b, r, m, n = 10) => g.rod(a, b, r, r, m, n);
  const pipe = (path, r, m, n = 8) => g.tube(path, r, m, n);
  const join = (a, b, m) => {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      g.quad(a[i], a[j], b[j], b[i], m);
    }
  };
  const bead = (p, r, m, n = 10) => g.ball(p, [r,r,r], m, n);
  const ring = (x,y,z,r,w,m,n=32) => {
    const pts = [];
    for (let i=0;i<=n;i++) pts.push([x+r*cos(i*tau/n),y,z+r*sin(i*tau/n)]);
    pipe(pts,w,m,6);
  };
  // Close rolled collar at the hot plate, hemmed joint and black flue.
  g.lathe(820,-325,[
    [229,131],[225,132],[222,131],[220,120],[218,118],
    [193,118],[190,115],[188,111],[83,111],[81,114],
    [78,116],[58,116],[55,115],[54,112],[-662,112],[-665,115],
    [-683,115],[-686,112],[-2200,112]
  ].reverse(),'black',56);
  for (const y of [187,75,55,-684]) ring(820,y,-325,y===75?116:113,1.7,'iron',36);

  // Conical copper humidifier, with a soldered foot, rolled shoulder,
  // spun removable lid and folded lifting tab.
  const kettle = (profile,m='copper',n=64) => g.lathe(655,-130,profile.reverse(),m,n);
  kettle([
    [229,116],[228.4,120],[226,122],[221,122],[217,121],
    [210,119],[169,114.1],[69,103.1],[-26,94.3],[-32,94.5],
    [-33,96.4],[-35,97.2],[-37.5,96.8],[-39,94.4],
    [-43,93.8],[-51,90.1],[-57,85.3],[-62.3,79.1],[-67.3,70.2],
    [-70.2,63],[-71,59.7],[-73,59.7],[-74,55],[-75,1]
  ]);
  kettle([[225.6,122.2],[222.6,122.3],[221.2,122.2]],'#674127',48);
  kettle([[-71,60.2],[-73,60.3],[-75,59]],'#29170e',48);
  kettle([
    [-73.8,59],[-75,61],[-77.8,61.8],[-79.1,60.1],
    [-83.8,58.7],[-87.3,56],[-91.5,50],[-95.7,40],[-98.2,28],
    [-99.4,20],[-100.1,1]
  ],'copper',56);
  kettle([[-99.4,20.2],[-101.3,18],[-102,1]],'brass',32);
  // Local coordinates of the spout. The flattened, turned-down lip is open.
  const s = 0.62932, c = 0.77715;
  const K = (u,y,v) => [655+u*c+v*s,y,-130-u*s+v*c];
  const tab = [[-26,-99],[-21,-101],[-19,-105],[-19,-122],[-17,-125],
               [16,-125],[19,-122],[19,-105],[21,-101],[26,-99]];
  const tabLoop = j => {
    const [a,b]=tab[Math.max(0,j-1)], [c,d]=tab[Math.min(tab.length-1,j+1)];
    const [u,y]=tab[j], scale=1.2/Math.hypot(a-c,b-d), du=(d-b)*scale, dy=(a-c)*scale;
    return [K(u-du,y-dy,-11),K(u-du,y-dy,11),K(u+du,y+dy,11),K(u+du,y+dy,-11)];
  };
  for (let i=0;i<tab.length-1;i++) join(tabLoop(i),tabLoop(i+1),'brass');
  for (const u of [-23,23]) line(K(u,-99,0),K(u,-102,0),2.1,'brass');
  function nozzle(v,y,w,h,bend=0) {
    return [
      [-w+4,-h],[-w,-h+3],[-w,h-3],[-w+4,h],
      [w-4,h],[w,h-3],[w,-h+3],[w-4,-h]
    ].map(([a,b])=>K(a,y+b,v+b*bend));
  }
  const funnel = [
    nozzle(82,131,48,23),nozzle(102,126,46,21),
    nozzle(111,122,44.5,20),nozzle(180,97,42,16.4),
    nozzle(197,96,42,16.7),nozzle(209,98,43,17.8,-.16),
    nozzle(210,98,41.4,16.1,-.16)
  ];
  for (let i=1; i<funnel.length; i++) join(funnel[i-1],funnel[i],i===6?'brass':'copper');
  join(funnel[6],nozzle(179,98,40,14),'#6c3921');
  const inner=nozzle(179,98,40,14);
  for (let i=0; i<8; i++) g.tri(inner[i], inner[(i+1)%8], K(0,98,176),'#22150f');
  for (const i of [2,5]) pipe(funnel.slice(0,6).map(a=>a[i]),1.1,'brass',6);
  // The solder flange follows the radius of the vessel.
  const flange=[];
  for(let i=0;i<=34;i++) {
    const a=i*tau/34, u=52*cos(a), y=132+25*sin(a);
    flange.push(K(u,y,Math.sqrt((97+y*.107)**2-u*u)));
  }
  pipe(flange,2,'brass',7);
  for (const sign of [-1,1]) {
    bead(K(sign*48,131,102),2.7,'brass');
    // Stamped brass ears around the two bail pivots, rolled knuckles.
    const B=(u,y,v)=>K(sign*u,y,v);
    const ear=[];
    for(let i=0;i<26;i++) {
      const a=i*tau/26, v=(20+2.3*cos(5*a))*cos(a), y=-15+19*sin(a);
      ear.push(B(98-(v*v/196)+y*.084,y,v));
    }
    for(let i=0;i<26;i++) g.tri(ear[i],ear[(i+1)%26],B(100,-15,0),'brass');
    pipe(ear.concat([ear[0]]),1,'brass',5);
    for(const v of [-12,12]) bead(B(97,-12,v),2.4,'brass',8);
    line(B(100,-39,-7),B(100,-39,7),7,'brass',14);
    pipe([B(99,-13,0),B(101,-26,0),B(100,-39,0)],4.4,'brass');
    pipe([
      B(95,-35,10),B(94,-40,10),B(97,-46,10),B(103,-47,10),
      B(108,-43,10),B(108,-36,10),B(103,-31,10),B(97,-33,10),
      B(94,-39,10),B(99,-48,10),B(104,-66,9),B(105,-112,8),
      B(102,-148,6),B(97,-170,3),B(91,-182,2),B(82,-190,1),
      B(73,-193,0),B(49,-193,0)
    ],2.15,'steel',8);
    line(B(43,-193,0),B(58,-193,0),5.8,'brass',14);
  }
  const grip = [
    [-55,5],[-54,8],[-50,10],[-42,10.6],[-38,9.8],[-37,8.4],
    [-35,8.5],[-33,9.7],[-23,10.1],[0,10.9],[23,10.1],[33,9.7],
    [35,8.5],[37,8.4],[38,9.8],[42,10.6],[50,10],[54,8],[55,5]
  ];
  const gripLoop=([a,r])=>Array.from({length:14},(_,j)=>K(a,-193+sin(j*tau/14)*r,cos(j*tau/14)*r));
  for (let i=1;i<grip.length;i++) join(gripLoop(grip[i-1]),gripLoop(grip[i]),'wood');

  // Heat-driven fan. Splayed heat-sink fins are fixed to the thermoelectric
  // base; only the balanced propeller and retaining nut spin.
  const fx=1020, fy=109, fz=-150;
  const F=(x,y,z)=>[fx+x,fy+y,fz+z];
  g.box(F(0,116,-53),[77,8,102],'black');
  g.box(F(0,110,-53),[56,5,88],'iron');
  for(const t of [-1,1]){
    const rail=[
      [t*21,109],[t*20,68],[t*17,49],[t*12,27],[t*12,-15],[t*18,-23]
    ];
    for(let i=1;i<rail.length;i++) {
      const loop=([x,y])=>[F(x-3,y,-98),F(x+3,y,-98),F(x+3,y,-18),F(x-3,y,-18)];
      join(loop(rail[i-1]),loop(rail[i]),'black');
    }
  }
  g.box(F(0,-24,-57),[82,7,94],'black');
  g.box(F(0,-29,-57),[44,4,47],'steel');
  g.box(F(0,-35,-57),[85,8,97],'black');
  for(let i=-4;i<=4;i++) {
    const fin=(x,y,z,w)=>[F(x-w,y,z),F(x+w,y,z),F(x+w,y,-104),F(x-w,y,-104)];
    const top=fin(i*16,-120+Math.abs(i)*3,-12,1.7);
    const waist=fin(i*15.5,-114+Math.abs(i)*3,-9,1.7);
    join(fin(i*9.4,-39,-9,1.8),waist,'black');
    join(waist,top,'iron');
    g.quad(...top,'iron');
  }
  pipe([F(-29,-44,-51),F(-29,-119,-51),F(-25,-126,-51),F(25,-126,-51),
        F(29,-119,-51),F(29,-44,-51)],2,'steel',7);
  line(F(0,0,-70),F(0,0,-12),18,'black',24);
  line(F(0,0,-12),F(0,0,-8),16,'iron',24);
  line(F(0,0,-8),F(0,0,8),4,'steel',12);
  g.group('fan');
  line(F(0,0,-6),F(0,0,6),14,'steel',24);
  line(F(0,0,6),F(0,0,8),11.3,'iron',20);
  line(F(0,0,8),F(0,0,14),6.1,'steel',6);
  line(F(0,0,14),F(0,0,15),2.9,'black',8);
  const foil = [[6,0,7],[20,1,10],[31,1.5,13],[43,3,18],[56,4.5,23],
                [71,7,28],[87,10,29],[96,11,26],[101,11,19],[103,11,10],[104,11,.3]];
  for(const d of [-1,1]) {
    const P=([r,a,w],t)=>{
      const x=a+t*w, z=.27*t*w+Math.cos(t*1.57)*w*.13;
      return F(d*(r*.68-x*.733),d*(-r*.733-x*.68),z);
    };
    for(let i=1;i<foil.length;i++)for(let j=-4;j<4;j++) {
      g.quad(P(foil[i-1],j/4),P(foil[i],j/4),
             P(foil[i],(j+1)/4),P(foil[i-1],(j+1)/4),'steel');
    }
  }
  g.group('static');

  // Free-standing, forged fire irons. The ring screen leans against the back.
  const T=(x,y,z)=>[1494+x,y,-166+z];
  const screen=(a,b)=>T(-88+.924*a,795+.968*b,-65-.383*a+.251*b);
  const rim=[];
  for(let i=0;i<=64;i++) rim.push(screen(cos(i*tau/64)*151,sin(i*tau/64)*151));
  pipe(rim,3.3,'iron');
  for(let i=-32;i<=32;i++) {
    const x=i*4.6, end=Math.sqrt(151*151-x*x);
    g.quad(screen(x,-end),screen(x+.72,-end),screen(x+.72,end),screen(x,end),'#271f19');
    g.quad(screen(-end,x),screen(end,x),screen(end,x+.72),screen(-end,x+.72),'#231e18');
  }
  pipe([screen(-19,150),screen(-19,179),screen(-15,184),screen(15,184),screen(19,179),
        screen(19,150)],2.3,'brass',6);
  g.lathe(1494,-166,[[938,16],[926,17],[912,13],[896,9],[346,9],[343,15],
    [336,15],[330,10],[259,10],[253,14],[248,15],[246,9],[242,9]].reverse(),'black',18);
  bead(T(0,234,0),13,'iron',14);
  for(let i=0;i<3;i++) {
    const a=i*tau/3 + 0.54, S=(r,y)=>T(r*cos(a),y,r*sin(a));
    pipe([S(6,850),S(11,889),S(19,912),S(32,932),S(57,951),
      S(91,969),S(122,980),S(139,981)],8,'iron',10);
    g.ball(S(138,982),[13,8,13],'black',10);
  }
  // Four hooks, hanging loop grips and independent working ends.
  const axes=[[-87,2],[94,8],[-27,82],[22,-81]];
  for(let i=0;i<axes.length;i++) {
    const [x,z]=axes[i], L=(u,y,v=0)=>T(x+u,y,z+v);
    pipe([T(0,319,0),T(x*.72,319,z*.72),T(x*.95,317,z*.95),
      T(x*1.15,309,z*1.15),T(x*1.19,300,z*1.19),T(x*1.2,285,z*1.2)],5.5,'iron');
    bead(T(x*1.2,284,z*1.2),6,'iron');
    pipe([L(-15,317),L(-7,310),L(0,289),L(0,269),L(-6,252),
      L(-11,240),L(-9,225),L(-3,215),L(8,210),L(22,213),L(32,221),L(37,235),
      L(36,253),L(29,270),L(16,286),L(4,306),L(0,329),L(0,354)],7.5,'iron',10);
    line(L(0,333),L(0,343),9,'black');
    line(L(0,354),L(0,[629,799,637,894][i]),i===2?8.1:6.2,'iron');
    if(i===0) {
      // Natural broom, with separate bristle bundles held in two wire bands.
      const D=(radius,y,off)=>Array.from({length:18},(_,j)=>L(
        cos(j*tau/18)*radius+off,y,sin(j*tau/18)*radius*.56));
      join(D(9,598,0),D(24,644,0),'wood');
      join(D(24,644,0),D(36,846,-11),'wood');
      let rng=26501;
      const rand=()=>((rng=48271*rng%2147483647)/2147483647);
      const straw=['#8f6029','#c18b45','#e4ae60','#b47b35','#986121','#d19849','#b2864b'];
      for(let j=0;j<86;j++) {
        const a=j*tau/86;
        const q=(r,y,o)=>L(cos(a)*r+o,y,sin(a)*r*.56);
        const end=q(39+rand()*8,849+rand()*18,-11+rand()*4);
        const c=straw[Math.floor(rand()*straw.length)];
        g.rod(q(10,599+rand()*6,0),q(24,656,0),1.7,2.2,c,4);
        g.rod(q(24,656,0),end,2.2,.8,c,4);
      }
      for(const h of [626,630,650,655]) {
        const R=D(h<640?21.7:26,h,0);
        pipe(R.concat([R[0]]),1.8,'brass',5);
      }
    } else if(i===1) {
      // Shovel with curved back, rolled ears and an open front.
      const A=(x,y,z)=>L(x*.91-z*.42,y,x*.42+z*.91);
      const profile=[[-47,916],[-47,821],[-41,807],[-26,795],[0,790],
                     [26,795],[41,807],[47,821],[47,916]];
      for(let j=1;j<profile.length;j++){
        const B=(id,d)=>A(...profile[id],d);
        g.quad(B(j-1,-2),B(j,-2),B(j,18),B(j-1,18),'iron');
        g.tri(B(j-1,-2),B(j,-2),A(0,899,-2),'black');
      }
      g.tri(A(-47,916,-2),A(47,916,-2),A(0,899,-2),'black');
      g.quad(A(-47,916,-2),A(47,916,-2),A(47,916,93),A(-47,916,93),'iron');
      for(const d of [-47,47]) g.tri(A(d,916,18),A(d,916,93),A(d,843,18),'iron');
      for(const y of [804,834]) bead(A(0,y,0),4.6,'steel');
    } else if(i===2) {
      for(const d of [-1,1]) {
        pipe([L(5*d,347),L(7*d,517),L(5*d,639),L(11*d,678),L(22*d,716),
          L(33*d,752),L(37*d,790),L(30*d,833),L(17*d,871),L(4*d,903)],6.3,'iron',10);
        line(L(4*d,903),L(3*d,914),8,'black');
      }
      line(L(0,634,-11),L(0,634,11),6,'steel');
    } else {
      pipe([L(0,886),L(0,921),L(-6,932),L(-23,935),L(-30,929),L(-30,907)],5,'iron');
    }
  }
}

// Stationary alloy texture in world space. Noise perturbs the reflected
// direction before the soft window and lamp lobes are evaluated.
const grit = new Float32Array(65536);
let alloySeed = 78943;
for (let j = 0; j < grit.length; j++)
  grit[j] = (alloySeed = 48271 * alloySeed % 2147483647) / 2147483647 - .5;
function grain(x,y) {
  const i = Math.floor(x), j = Math.floor(y), k=(i + (j<<8)) & 65535;
  const a=x-i, b=y-j;
  return (grit[k]*(1-a)+grit[(k+1)&65535]*a)*(1-b)
    + (grit[(k+256)&65535]*(1-a)+grit[(k+257)&65535]*a)*b;
}
function sq(x){return x*x}
function pack(r,g,b) {
  return 0xff000000 | (Math.min(255,Math.max(0,b))<<16)
    | (Math.min(255,Math.max(0,g))<<8) | Math.min(255,Math.max(0,r));
}
export function metal(mat,x,y,z,nx,ny,nz,vx,vy,vz) {
  const steel = mat===3, brass=mat===5;
  const u=x+z*.5324, v=y+z*.197;
  const mote=grit[(Math.floor(u*2.1)+(Math.floor(v*2.1)<<8))&65535];
  const a=grain(.038*u,.045*v), b=grain(u*.133,v*.081), c=grain(u*.37,v*.57);
  const cast=a*.56+b*.36+c*.22, hair=grain(u*.031,y*2.31+z*.026);
  // Lathe marks, uneven hammering and the tiny changes in roughness
  // where a thin, darker layer of oxide collects.
  const rough = steel ? .44 : (brass ? .66 : 1);
  const dot = Math.max(0,nx*vx+ny*vy+nz*vz);
  const rx=2*dot*nx-vx+rough*(.085*a+.045*b+.041*c+.021*mote);
  const ry=2*dot*ny-vy+rough*(.09*b+.05*hair+.025*mote);
  const rz=2*dot*nz-vz;
  const up=Math.max(0,-ny);
  const sky=.16+.59*up+.21*Math.max(0,-ry)+.1*Math.max(0,-nx);
  const fresnel=sq(1-dot);
  const window=1/(1+180*sq(rx+.859)+36*sq(rz-.512)+3.3*sq(ry+.1));
  const trim=1/(1+2700*sq(rx+.81)+44*sq(rz-.479)+5*sq(ry+.25));
  const key=1/(1+7.1*sq(rx+.064)+4.4*sq(ry+.24)+4*sq(rz-.964));
  const hot=1/(1+147*sq(rx+.04)+7.6*sq(ry+.32)+16*sq(rz-.95));
  const rim=1/(1+130*sq(rx-.932)+17*sq(rz-.356)+1.6*sq(ry+.24));
  const strip=1/(1+2700*sq(rx+.475)+94*sq(rz-.87)+3*sq(ry+.08));
  const top=1/(1+50*sq(ry+.927)+16*sq(rx-.174)+17*sq(rz-.315));
  const mantle=1/(1+20*sq(ry-.878)+1.8*sq(rx+.28)+5*sq(rz-.43));
  const glint=(1.35*top+.32*rim+.59*strip+.78*hot+.11*mantle);
  const light=.52*sky+.078+.79*key+.22*mantle+.55*rim+.33*strip+.14*fresnel;
  const oxide=Math.min(1,Math.max(0,(cast-.142)*7));
  const pitting=Math.max(0,(mote-.41)*6)*oxide;
  const streak=Math.max(0,(hair-.396)*6);
  const texture=1+rough*(.12*mote+.4*cast-.39*oxide-.49*pitting+.113*hair);
  const white=(glint*118+rough*streak*29)*texture;
  const cool=(.76*window+.83*trim+.052*fresnel)*texture;
  const L=light*texture;
  if(steel) return pack(109*L+white+54*cool,95*L+white*.91+94*cool,83*L+white*.81+151*cool);
  if(brass) return pack(175*L+white+43*cool,112*L+.91*white+69*cool,44*L+.8*white+106*cool);
  const spots=grain(.024*u,.107*v);
  const scale=oxide*.45+Math.max(0,(spots+.32*c-.24)*2.8);
  return pack(179*L+white+21*cool-15*scale,88*L+.88*white+53*cool+3*scale,
    32*L+.78*white+91*cool+11*scale);
}
