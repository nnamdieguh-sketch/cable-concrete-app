// Cable Concrete hydraulic design engine — proof of concept.
// Trapezoidal / rectangular normal-depth solve, shear, dual-criterion block check.

const GAMMA = 9810;                 // N/m3, water
const BLOCKS = [                    // from api/engineering-data.js
  { id:'CCG2', name:'CC G2', vGood:4.0, tauC:182, n:[0.019,0.022], mass:'25–28 lb/sf' },
  { id:'CC35', name:'CC 35', vGood:5.2, tauC:325, n:[0.022,0.027], mass:'37–40 lb/sf' },
  { id:'CC45', name:'CC 45', vGood:6.1, tauC:390, n:[0.024,0.029], mass:'47–52 lb/sf' },
  { id:'CC70', name:'CC 70', vGood:7.6, tauC:625, n:[0.028,0.033], mass:'72–78 lb/sf' },
];

const area  = (b,y,z) => (b + z*y)*y;
const perim = (b,y,z) => b + 2*y*Math.sqrt(1+z*z);

/** Manning: discharge for a given depth. */
export function flowAt(b, y, z, S, n){
  const A = area(b,y,z), P = perim(b,y,z), R = A/P;
  const V = (1/n) * Math.pow(R, 2/3) * Math.sqrt(S);
  return { A, P, R, V, Q: V*A, tauBed: GAMMA*y*S, tauAvg: GAMMA*R*S, tauSide: 0.75*GAMMA*y*S };
}

/** Normal depth for a target Q — bisection, converges to 1e-6 m. */
export function normalDepth(b, z, S, n, Q, yMax=20){
  let lo=1e-6, hi=yMax;
  for(let i=0;i<200;i++){
    const mid=(lo+hi)/2;
    if(flowAt(b,mid,z,S,n).Q < Q) lo=mid; else hi=mid;
  }
  return (lo+hi)/2;
}

/** AASHTO freeboard, per the Bauchi report's Table 3. */
export function freeboard(Q){
  if(Q<=3)   return 0.3;
  if(Q<=30)  return 0.6;
  if(Q<=300) return 0.9;
  return 1.2;
}

/** Dual-criterion check: velocity AND shear, both against the binder. */
export function selectBlock(V, tau){
  return BLOCKS.map(bk => {
    const fosV = bk.vGood / V;
    const fosT = bk.tauC / tau;
    const fos  = Math.min(fosV, fosT);
    const gov  = fosT < fosV ? 'shear' : 'velocity';
    let lab;
    if (fos >= 1.5) lab='Ample';
    else if (fos >= 1.2) lab='Good margin';
    else if (fos >= 1.0) lab='Within permissible';
    else lab='EXCEEDED — anchoring / heavier block';
    return { ...bk, fosV, fosT, fos, gov, lab, ok: fos>=1.0 };
  });
}
