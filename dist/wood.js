// All fuel geometry is static in stove space.  The extra billet can be moved
// independently when loading.  One unit is one pixel at the front door.
export function buildWood(g) {
  let seed = 17375039;
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const signed = () => rand() * 2 - 1;
  const tau = Math.PI * 2;
  function unit(v) {
    const length = Math.hypot(...v);
    return v.map(x => x / length);
  }

  function billet(a, b, radius, cells, offset, split, fresh = false) {
    const d = b.map((v, i) => v - a[i]);
    const axis = unit(d);
    const down = unit([-axis[1], axis[0], 0]);
    const front = [-axis[2] * down[1], axis[2] * down[0],
                   axis[0] * down[1] - axis[1] * down[0]];
    const sides = 18;
    const material = fresh ? 'fresh' : 'char';
    const crust = Array.from({length: sides}, () => signed());
    const phase = tau * rand();
    let prev = null;

    // Actual narrow recesses interrupt the silhouette at each cross-check.
    // The UV integer boundaries remain at their centers even on a bent log.
    const checks = Array.from({length: cells + 1}, (_, i) => {
      const end = !i || i === cells;
      const at = i + (end ? 0 : signed() * .275);
      const shift = rand() * tau;
      return crust.map((_, k) => {
        const an = k * tau / sides;
        return at + (end ? .065 : .16) * (signed() * .60 + Math.sin(2 * an + shift));
      });
    });
    for (let step = 0; step <= cells * 3; ++step) {
      const i = Math.floor(step / 3);
      const q = [0, .158, .835][step % 3];
      const end = !step || step === cells * 3;
      const points = [], coords = [], cross = [];
      for (let k = 0; k < sides; ++k) {
        const u = (checks[i][k] * (1 - q) + checks[Math.min(cells, i + 1)][k] * q) / cells;
        const theta = (k / sides - .5) * tau + .09 * Math.sin(4 * u + phase) + .018 * signed();
        const uneven = 1 + .085 * crust[k] + .052 * Math.sin(9 * u + phase) + .037 * signed();
        const depth = end ? .94 : (q ? 1 : .92 + .054 * signed());
        // A flat hewn face next to the remaining curved bark.
        const corner = Math.max(.001, Math.cos(theta - split));
        const cut = Math.min(uneven, (fresh ? .49 : .69) / corner);
        const r = radius * (fresh ? .78 + .22 * depth : depth) * cut;
        const y = r * Math.sin(theta);
        const z = r * Math.cos(theta);
        points.push(a.map((v, j) => v + d[j] * u + down[j] * (y + 2.4 * Math.sin(Math.PI * u)) + front[j] * z));
        coords.push([offset + i + q, k / sides]);
        cross.push([z / radius, y / radius]);
      }
      for (let k = 0; k < sides; ++k) {
        const j = (k + 1) % sides;
        if (prev) {
          g.quad(prev.points[k], points[k], points[j], prev.points[j], material,
            prev.coords[k], coords[k], j ? coords[j] : [coords[0][0], 1],
            j ? prev.coords[j] : [prev.coords[0][0], 1]);
        }
        if (end) {
          const l = step ? j : k, m = step ? k : j;
          // The extra piece has the same end grain map, with the u coordinate
          // displaced so that the shader can keep it fresh while it catches.
          const u0 = fresh ? 4 : 0;
          g.tri(step ? b : a, points[l], points[m], 'endgrain', [u0, 0],
            [u0 + cross[l][0], cross[l][1]], [u0 + cross[m][0], cross[m][1]]);
        }
      }
      prev = {points, coords};
    }
  }

  // A continuous glowing coal bed under the individual pieces of clinker.
  const bed = (x, z) => 699 - 17 * Math.min(1, (-z - 13) / 115)
    - 5.0 * Math.cos((x - 775) / 95) + 2.2 * Math.sin(x / 29 + z / 34);
  const nx = 36, nz = 14;
  const point = (i, j) => {
    const x = 491 + i * 583 / nx;
    const z = -359 + j * 344 / nz;
    return [x, bed(x, z) + signed() * 2.8, z];
  };
  const ground = Array.from({length: nz + 1}, (_, j) =>
    Array.from({length: nx + 1}, (_, i) => point(i, j)));
  const base = [0, -1];
  for (let j = 0; j < nz; ++j) {
    for (let i = 0; i < nx; ++i) {
      g.quad(ground[j][i], ground[j][i + 1], ground[j + 1][i + 1],
             ground[j + 1][i], 'coal', base, base, base, base);
    }
  }
  for (let i = 0; i < nx; ++i) {
    const a = ground[nz][i], b = ground[nz][i + 1];
    g.quad(a, b, [b[0],723,b[2]], [a[0],723,a[2]], 'ash', [.24,.45], [.24,.45], [.24,1], [.24,1]);
  }

  function coal(x, z, scale) {
    const n = 4 + Math.floor(4 * rand());
    const turns = rand() * tau;
    const rx = (6 + rand() * 12) * scale, rz = (8.5 + rand() * 11) * scale;
    const h = (8 + 15 * rand()) * scale * (z > -55 ? .83 : 1);
    x = Math.max(492 + rx * 1.18, Math.min(1073 - rx * 1.18, x));
    z = Math.max(-359 + rz * 1.18, Math.min(-15 - rz * 1.18, z));
    const y = bed(x, z) + 1.3;
    const peak = [x + .34 * rx * signed(), y - h, z + .34 * rz * signed()];
    const id = rand(), mat = rand() < .18 ? 'ash' : 'coal';
    const top = [], bottom = [], hUV = [];
    for (let i = 0; i < n; ++i) {
      const a = (i + .14 * signed()) * tau / n + turns;
      const r = 1 + .17 * signed();
      const dx = Math.cos(a) * r * rx, dz = Math.sin(a) * r * rz;
      const f = .64 + .19 * signed(), hh = .66 + .2 * signed();
      bottom.push([x + dx, y + 5, z + dz]);
      top.push([x + f * dx, y - h * hh, z + f * dz]);
      hUV.push([id, hh]);
    }
    for (let k = 0; k < n; ++k) {
      const j = (k + 1) % n;
      g.tri(peak, top[k], top[j], mat, [id, 1], hUV[k], hUV[j]);
      g.quad(top[k], bottom[k], bottom[j], top[j], mat,
             hUV[k], [id, 0], [id, 0], hUV[j]);
    }
  }
  for (let j = 0; j < 11; ++j) {
    for (let i = 0; i < 36; ++i) {
      coal(499 + (i + signed() * .46) * 16.2, -34 - (j + signed() * .42) * 28, .89 + rand() * .35);
    }
  }
  for (let i = 0; i < 108; ++i) coal(500 + 562 * rand(), -23 - rand() * 63, .47 + rand() * .31);
  billet([598, 655, -297], [1005, 634, -239], 36, 19, 48, -1.02);
  billet([530, 651, -77], [785, 634, -164], 29, 14, 0, -1.37);
  billet([801, 628, -138], [1010, 649, -73], 33, 11, 24, -1.66);
  g.group('extra');
  billet([650, 595, -129], [948, 598, -198], 27, 15, 72, -.84, true);
  g.group('static');
}

// CPU material for the software renderer. Noise lattice and incandescent
// spectrum are precomputed to keep the camera interaction responsive.
const woodLUT = new Float32Array(65536);
const hotR = new Float32Array(1024), hotG = new Float32Array(1024), hotB = new Float32Array(1024);
function ws(a, b, x) {
  if (x <= a) return 0;
  if (x >= b) return 1;
  const f = (x - a) / (b - a);
  return f * f * (3 - 2 * f);
}
{
  let seed = 3467433;
  for (let i = 0; i < 65536; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    woodLUT[i] = (Math.imul(seed ^ seed >>> 15, 0x85ebca6b) >>> 0) / 4294967296;
  }
  for (let i = 0; i < 1024; ++i) {
    const f = i / 819;
    hotR[i] = 1.08 * ws(.015,.45,f);
    hotG[i] = .13 * ws(.24,.53,f) + .79 * ws(.47,1.08,f);
    hotB[i] = .03 * ws(.35,.74,f) + .54 * ws(.78,1.22,f);
  }
}
function wn(x, y) {
  const i = Math.floor(x), j = Math.floor(y);
  const a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
  const k = (i + j * 257) & 65535;
  return (1 - v) * ((1 - u) * woodLUT[k] + u * woodLUT[(k + 1) & 65535])
    + v * ((1 - u) * woodLUT[(k + 257) & 65535] + u * woodLUT[(k + 258) & 65535]);
}
function wd(t) { return Math.abs(t - Math.round(t)); }
function woodRGB(r,g,b,flux,emit) {
  const i = Math.max(0, Math.min(1023, (flux * 819) | 0));
  return 0xff000000 | Math.min(255,(r + hotR[i] * emit) * 255)
    | (Math.min(255, (g + hotG[i] * emit) * 255) << 8)
    | (Math.min(255, (b + hotB[i] * emit) * 255) << 16);
}
export function woodColor(mat,x,y,z,nx,ny,nz,u,v,time,heat,extra) {
  const px = x + .27*y + .34*z, py = y - .76*z + .08*x;
  const patch = wn(.038*px,.038*py);
  const flake = mat===20 || mat===24 ? wn(24*u+2*v,263*v+3.7*u)
    : Math.abs(ny)>.67 ? wn(1.27*x,1.24*z) : wn(1.27*x+.82*z,1.25*y);
  const pulse = .54 * Math.sin(3.8*time + .051*x + .07*z) + .46 * Math.sin(6.5*time - .071*x + .028*z);
  const fire = (.085 + 1.05*heat) * (1 + .095*pulse);
  const emissivity = Math.min(1,1.26*Math.sqrt(heat));
  const face = .28 + .72 * Math.abs(ny);
  if (mat === 22 || mat === 23) {
    const grit = wn(.225*px,.225*py), depth = ws(.04,1,v);
    const shimmer = Math.sin(time * (1.54 + 3*u) + 30*u + .04*x);
    const energy = .643 + .34*(patch-.5) + .32*(grit-.5) + .26*(flake-.5)
      + .045*pulse + .07*shimmer - depth*((mat===23?.63:.27) + .67*u);
    const dust = ws(.22,.68,.41*grit+.59*flake) * depth * (.45+.55*face) * fire * (mat===23?1.75:1.12);
    return woodRGB(.03+.32*dust,.025+.226*dust,.021+.169*dust,energy*(.35+.76*heat),emissivity);
  }
  if (mat === 21) {
    const raw = u>2 ? extra : 0;
    if (u>2) u -= 4;
    const r = Math.sqrt(u*u+v*v) + .023*(flake-.5) + .041*wn(5.1*u,5.1*v);
    const a = Math.atan2(v,u+.0001);
    const ring = ws(.08,.34,wd(12*r+.27*Math.sin(4*a)));
    const fissure = (1-ws(.006,.042,wd(1.47*a+.08*Math.sin(14*r)+.075*(flake-.5)))) * ws(.3,.84,r);
    const bark = 1-ws(.77,.88,r);
    const l = (.44+.27*ring+.42*flake)*fire*(.42+.58*bark)*(1-fissure);
    return woodRGB(.03+(.23+.63*raw)*l,.025+(.149+.341*raw)*l,.021+(.098+.123*raw)*l,
      (.31*(1-bark)+fissure*.46+.12*patch)*(1-raw)*fire,emissivity);
  }
  const raw = mat === 24 ? extra : 0;
  const t = 12*v, warp = wn(3.8*u,2.2*t)-.5;
  const c = wd(u+.158*warp+.073*(flake-.5));
  const ang = t+.44*wn(1.23*u,1.22*t)+.15*warp+.062*flake;
  const longitudinal = wd(ang+.56*woodLUT[(Math.floor(u)+1542)&65535]);
  const groove = Math.min(c,longitudinal*(1.3+.53*patch));
  const border = 1-ws(.031,.107,groove), crack = 1-ws(.001,.041,groove);
  const grain = wn(5.4*u,35.5*t+2.8*warp);
  const block = woodLUT[(Math.floor(u)+Math.floor(ang)*257)&65535];
  const scale = wn(2.15*u,4.74*t);
  const ash = ws(.29,.71,.55*flake+.17*scale+.17*grain+.11*block) * (.64+.6*patch);
  const glow = ws(.28,.82,.33*patch+.26*block+.41*scale);
  const theta = 2*Math.PI*(v-.5), sn = Math.sin(theta);
  const base = .5+.5*sn, edge = Math.abs(sn*sn*sn*sn*sn);
  const l = (1-(.93-.85*raw)*border)*fire*(.61+.3*face+.31*edge+.25*(1-base));
  const dark = (1-raw)*l;
  const timber = raw > 0 ? raw*l*(.54+.41*grain+.22*scale)*(.72+.28*flake)*(.46+.54*ws(.37,.61,Math.cos(theta+.84))) : 0;
  const f = (.01+.15*edge+.57*crack+.09*border)*(.012+.81*glow*glow+.29*base)+base*base*.25*scale;
  const a = .16*edge*fire*(.5+.5*patch)*(1-raw);
  return woodRGB(.030+(.061+.46*ash)*dark+.83*timber+a,
    .025+(.035+.337*ash)*dark+.47*timber+.56*a,.021+(.019+.256*ash)*dark+.232*timber+.27*a,
    f*(.37+.67*heat),emissivity*(1-raw));
}
