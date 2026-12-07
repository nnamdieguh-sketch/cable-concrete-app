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

/**
 * NCMA TEK 11-12A (2011) Table 1 moment balance, kept as the reference
 * implementation it has always been — validate.mjs holds it to the TEK's
 * own worked example end to end.
 *
 * It is NOT what the app designs on any more. The manufacturer's own tool
 * computes four factors rather than one, takes shear on the maximum depth
 * rather than the hydraulic radius, and checks sliding, which governs. Use
 * iecsStability() below for anything that has to reconcile with IECS.
 */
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
/**
 * Verdict on a governing factor of safety.
 *
 * IECS publish minimum 1.0 and optimum 1.5 on their own tool's output. The
 * defaults here are stricter, and the app prints both so a reader can see
 * which standard a reach is being held to. Nothing below the minimum is a
 * failure of the product: the binder's limits are for UNANCHORED mats, and
 * anchorage is the engineer's instrument for the rest.
 */
export function sfVerdict(SF, min = 1.5, target = 2.0){
  if (SF >= target) return 'Meets target unanchored';
  if (SF >= min)    return 'Acceptable unanchored';
  if (SF >= 1.0)    return 'Stable unanchored; anchorage required to reach target';
  return 'Below unity unanchored; anchorage essential — refer to IECS';
}

// ── IECS STABILITY METHOD ────────────────────────────────────────────────────
// Reverse-engineered from the output of IECS's own quote tool at
// cableconcrete.com (version 2017.01), which is the benchmark an IECS engineer
// will check a design against. Every constant below is fixed by their
// published figures, not chosen here; the regression in validate.mjs holds
// this to their five-block output.
//
// Their tool differs from the bare TEK 11-12A moment balance in four ways that
// matter, and each one makes it more conservative:
//
//   1. Bed shear is gamma*y*S on the MAXIMUM depth, not gamma*R*S on the
//      hydraulic radius. On the case we tested that is 25% more load.
//   2. Side shear is a fixed 0.76 of bed shear, and the side is checked
//      separately. Their own constant, shearStressSideC.
//   3. Sliding is computed as well as overturning, after "Design of Small
//      Dams" (USBR). On every block of the case we tested, SLIDING GOVERNS —
//      overturning runs two to three times higher. A tool that reports only
//      overturning reports the wrong number.
//   4. Drag carries the full bed shear over the block's plan area plus a
//      protrusion term; lift carries 0.326 of it plus the same protrusion.
//
// The 0.280 and 0.326 coefficients are empirical fits to their published
// output. Their derivation is not public — the disclaimer says the equations
// are "calibrated using laboratory studies conducted at University of
// Minnesota, Colorado State, University of Windsor". They reproduce CC 35,
// CC 45 and CC 70 to within half a percent, which is the range this market
// supplies.
const IECS_SIDE_SHEAR = 0.76;    // tau_side / tau_bed
const IECS_CD         = 0.280;   // protrusion drag coefficient
const IECS_CL         = 0.326;   // share of plan shear carried as lift

/**
 * Four factors of safety for one block: overturning and sliding, bed and side.
 *
 * @param o.tauBed   bed shear, Pa — gamma * y * S
 * @param o.V        mean velocity, m/s
 * @param o.y        flow depth, m         @param o.S0  bed slope (tangent)
 * @param o.Z        side slope, Z:1       @param o.phi subgrade friction angle, degrees
 * @param o.b        block base width, m   @param o.bT  block top width, m
 * @param o.h        block thickness, m    @param o.W   block weight in air, N
 * @param o.l1..l4   moment arms, m — IECS Table 2
 * @param o.dZ       protrusion, m
 */
export function iecsStability(o){
  const { tauBed, V, S0, Z, phi, b, bT, h, W, l1, l2, l3, l4, dZ = 0.0127 } = o;
  const th0 = Math.atan(S0), th1 = Math.atan(1/Z), tanPhi = Math.tan(phi*Math.PI/180);
  const tauSide = tauBed * IECS_SIDE_SHEAR;

  // Submerged weight: buoyancy acts on the unit's full frustum envelope, which
  // is what reproduces their figures to a tenth of a newton.
  const A1 = b*b, A2 = bT*bT;
  const vol = (h/3) * (A1 + A2 + Math.sqrt(A1*A2));
  const Ws  = W - vol * 1000 * 9.81;

  const plan = b*b;
  const prot = IECS_CD * 0.5 * 1000 * V*V * dZ * b;   // protrusion drag and lift
  const F = tau => ({ D: tau*plan + prot, L: IECS_CL*tau*plan + prot });
  const bed = F(tauBed), side = F(tauSide);

  // Overturning about the unit's downstream edge. The destabilising gravity
  // moment uses the BED slope on both faces — a unit on the bank is tipped
  // downstream by the channel's fall, not by the batter it sits on; the batter
  // only reduces the stabilising normal component through cos(th1).
  const ot = (th, f) => (Ws*Math.cos(th)*l2) /
                        (Ws*Math.sin(th0)*l1 + f.D*l3 + f.L*l4);

  // Sliding. On the bank the driving force is the vector sum of the downslope
  // weight component and the drag, which acts along the channel.
  const slBed  = ((Ws*Math.cos(th0) - bed.L) * tanPhi) /
                 (Ws*Math.sin(th0) + bed.D);
  const slSide = ((Ws*Math.cos(th1) - side.L) * tanPhi) /
                 Math.hypot(Ws*Math.sin(th1), Ws*Math.sin(th0) + side.D);

  const r = { otBed: ot(th0, bed), otSide: ot(th1, side), slBed, slSide,
              tauBed, tauSide, Ws, W, vol,
              FdBed: bed.D, FlBed: bed.L, FdSide: side.D, FlSide: side.L };
  r.governing = Math.min(r.otBed, r.otSide, r.slBed, r.slSide);
  r.mode = r.governing === r.slSide ? 'sliding, side slope'
         : r.governing === r.slBed  ? 'sliding, bed'
         : r.governing === r.otSide ? 'overturning, side slope'
         : 'overturning, bed';
  return r;
}
