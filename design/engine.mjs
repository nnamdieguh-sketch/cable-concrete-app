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
  // tau is the cross-section averaged bed shear, gamma*R*S — TEK 11-12A and
  // the critical shear values from flume testing are both on this basis.
  // tauMax (gamma*y*S) is the depth-based maximum, reported for reference
  // only: comparing it against a critical shear derived from gamma*R*S
  // overstates the load, by a third on the TEK worked example.
  return { A, P, R, V, Q: V*A,
           tau: GAMMA*R*S, tauMax: GAMMA*y*S, tauSide: 0.75*GAMMA*R*S };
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

/**
 * Screening check: velocity AND shear against the binder's published limits.
 *
 * What this returns is a UTILISATION MARGIN — permissible divided by design —
 * not the NCMA factor of safety. The two are different quantities and must not
 * be read against the same thresholds: safetyFactor() is the moment balance an
 * engineer signs, with a 1.3-1.5 target; this is the fast pass that narrows
 * four blocks to one before it runs.
 */
export function selectBlock(V, tau){
  return BLOCKS.map(bk => {
    const marginV = bk.vGood / V;
    const marginT = bk.tauC / tau;
    const margin  = Math.min(marginV, marginT);
    const gov     = marginT < marginV ? 'shear' : 'velocity';
    let lab;
    if (margin >= 1.5) lab='Ample';
    else if (margin >= 1.2) lab='Good margin';
    else if (margin >= 1.0) lab='At the published limit';
    else lab='EXCEEDED — heavier block or engineered design';
    return { ...bk, marginV, marginT, margin, gov, lab, ok: margin>=1.0 };
  });
}

// ── NCMA / FHWA factor of safety ─────────────────────────────────────────────
// TEK 11-12A (2011), Table 1. Moment balance about the downstream edge of a
// single unit at incipient failure. Failure is loss of intimate contact with
// the subgrade, not sliding.
//
// The method deliberately credits none of: inter-block restraint, the cables,
// mechanical anchors, or vegetation. For a cable-tied system every number it
// produces is therefore an understatement, and TEK says the method is already
// conservative by 20-50% besides.
//
// Moment arms come from the unit's own dimensions — no proprietary constants:
//   l1 = h/2            half the block height
//   l2 = l4 = √(L²+W²)/2   half the plan diagonal
//   l3 = 0.8h
const DEG = Math.PI/180;

export function safetyFactor(o){
  const {
    tauDes, tauC,            // design and critical shear, same units
    S0, Z,                   // bed slope (m/m) and side slope ratio Z:1
    h, L, W,                 // block height, plan length, plan width (m)
    Ws,                      // SUBMERGED block weight (N)
    V,                       // design velocity (m/s)
    dZ = 0.0127,             // protrusion above the matrix (m); TEK: 6-13 mm
    rho = 1000,              // water density (kg/m3)
    flowAligned = false,     // false -> use the diagonal 2*l2 for drag
  } = o;

  // TEK: "The equations cannot be solved for θ1 = 0 (division by 0); therefore
  // a negligible side slope must be entered." A vertical wall is likewise not
  // a case this method covers.
  //
  // Substituting a negligible slope is not enough on its own. a_θ is
  // sqrt(cos²θ1 - sin²θ0), so as the face approaches vertical cos θ1 goes to
  // zero and the radicand turns negative for any bed slope at all — the
  // substitution then yields NaN rather than an answer, and NaN propagates
  // silently into a drawing. The geometry is outside the method, so say so.
  const Zeff = (!isFinite(Z) || Z <= 0) ? 1e-6 : Z;

  const th0 = Math.atan(S0);        // bed slope angle
  const th1 = Math.atan(1/Zeff);    // side slope angle
  if (Math.cos(th1)**2 <= Math.sin(th0)**2) return null;

  // Moment arms. Derived from the unit's dimensions by the TEK relations
  // unless the manufacturer publishes their own, which override: IECS Table 2
  // gives l1 = 51.56 mm for CC 35 where h/2 would be 60.25, because their arm
  // is measured to the pivot of the tapered block rather than to mid-height,
  // and l2 as half the block WIDTH rather than half the plan diagonal.
  const l1 = o.l1 ?? h/2;
  const l2 = o.l2 ?? Math.sqrt(L*L + W*W)/2;
  const l4 = o.l4 ?? l2;
  const l3 = o.l3 ?? 0.8*h;

  const aTh = Math.sqrt(Math.cos(th1)**2 - Math.sin(th0)**2);
  const th  = Math.atan(Math.tan(th0)/Math.tan(th1));
  const n0  = tauDes/tauC;

  const r43 = l4/l3, r21 = l2/l1, root = Math.sqrt(1 - aTh*aTh);
  const beta = Math.atan(
    Math.cos(th0+th) / ( ((r43+1)*root)/(n0*r21) + Math.sin(th0+th) )
  );
  const n1 = ((r43 + Math.sin(th0+th+beta))/(r43+1))*n0;
  const delta = Math.PI/2 - beta - th;

  // Additional drag and lift from a unit standing proud of the matrix. Where
  // flow is not aligned with the block the diagonal governs, not the width.
  const bu = flowAligned ? W : 2*l2;
  const Fd = 0.5*dZ*bu*rho*V*V;     // N; TEK takes F'L equal to F'D
  const Fl = Fd;

  const num = r21*aTh;
  const den = root*Math.cos(beta) + n1*r21 + (l3*Fd*Math.cos(delta) + l4*Fl)/(l1*Ws);

  return { SF: num/den, aTh, th:th/DEG, beta:beta/DEG, delta:delta/DEG,
           n0, n1, l1, l2, l3, l4, Fd, Fl, bu };
}

/** TEK 11-12A target: 1.3-1.5 where the hydraulics are well understood. */
export function sfVerdict(SF, target = 1.5){
  if (SF >= target)       return 'Meets target';
  if (SF >= 1.3)          return 'Within the 1.3–1.5 band';
  if (SF >= 1.0)          return 'Stable but below target';
  return 'Below unity — not stable';
}
