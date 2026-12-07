// Cable Concrete® Engineering Data API
//
// Serves the proprietary hydraulic data tables, anchor schedules and
// competitive comparisons used by the Block Selection Tool. Keeping this
// out of the public index.html means a casual "View Source" no longer
// exposes the IECS Engineering Binder values.
//
// POST-only: anyone scraping would have to find the endpoint, send a POST
// with quiz answers, and get rate-limited before pulling enough samples to
// reconstruct the dataset.

// NOTE ON THE CC G2 MAT SIZE — do not "correct" this from the binder.
// The Engineering Binder's G2 specification states 2.44 x 6.1 m (8' x 20'),
// twice. That predates the product: CC G2 has since been redesigned onto the
// same 2.44 x 4.88 m mat as CC 35, CC 45 and CC 70, confirmed by IECS Africa
// in December 2026. The binder text is stale on this point, so a future reader
// checking the app against it will find a discrepancy that is not an error.
const B = {
  CCG2: { name: "CC G2", sub: "Permeable Paving & Gentle Slopes", duty: "paving", fosAvailable: false, h: "80–88 mm", wt: "25–28 lbs/sf", vel: "4.0 m/s (good)", oa: "40%", ms: "2.44m × 4.88m", ma: 11.9, c: "#4ade80", sh: "182 N/m²", nc: "0.019–0.022", nb: "0.03–0.035", bh: '2.5"', cb: "302/304 SS or polyester braided" },
  CC35: { name: "CC 35", duty: "revetment", fosAvailable: true, sub: "Channel Lining & Moderate Slopes", h: '114–127 mm (4.5")', wt: "37–40 lbs/sf", vel: "5.2 m/s (good) / 2.7 (poor)", oa: "20%", ms: "2.44m × 4.88m", ma: 11.9, c: "#60a5fa", sh: "325 N/m²", nc: "0.022–0.027", nb: "0.03–0.035", bh: '4.5"', cb: 'SS 1×19 5/32"/4mm' },
  CC45: { name: "CC 45", duty: "revetment", fosAvailable: true, sub: "Steep Slopes & High Velocity", h: '140–152 mm (5.5")', wt: "47–52 lbs/sf", vel: "6.1 m/s (good) / 3.5 (poor)", oa: "20%", ms: "2.44m × 4.88m", ma: 11.9, c: "#f59e0b", sh: "390 N/m²", nc: "0.024–0.029", nb: "0.03–0.035", bh: '5.5"', cb: 'SS 1×19 5/32"/4mm' },
  CC70: { name: "CC 70", duty: "revetment", fosAvailable: true, sub: "Shoreline, Coastal & Extreme Flow", h: '216–229 mm (8.5")', wt: "72–78 lbs/sf", vel: "7.6 m/s (good) / 4.0 (poor)", oa: "20%", ms: "2.44m × 4.88m", ma: 11.9, c: "#f87171", sh: "625 N/m²", nc: "0.028–0.033", nb: "0.03–0.035", bh: '8.5"', cb: 'SS 1×19 3/16"/4.8mm' },
};

// Individual block geometry, from the Engineering Binder specifications.
//
//   CC 35/45/70  "292.10mm (11.5") square top faces and 393.70mm (15.5")
//                 square bottoms. Variations between the mat systems are the
//                 block heights and weights."
//   CC G2        "190.5mm (7.5") hexagonal top faces and 228.6mm (9.0")
//                 hexagonal bottoms."
//
// Needed for the NCMA TEK 11-12A factor of safety, whose moment arms come from
// the unit's own dimensions. The BOTTOM face governs: the pivot is the block's
// downstream bottom edge, which is also the face in contact with the subgrade.
//
// The G2 block faces below are the binder's figures. The G2 MAT has since been
// redesigned to 2.44 x 4.88 m (see the note above B), so whether the block face
// changed with it is unconfirmed — worth checking with IECS before the factor
// of safety is relied on for CC G2.
//
// The hexagon's 228.6 mm is ACROSS FLATS, confirmed by IECS Africa, December
// 2026. The distinction matters: across corners it would give a 114.3 mm
// moment arm instead of 131.9 mm, about 15% on the CC G2 factor of safety.
//
// blocksPerMat gives the block weight, which the moment balance needs and the
// binder publishes only per square metre. For CC G2 the count is corroborated
// independently: 238 blocks on an 11.90 m2 mat is a 500 cm2 cell, and a
// 190.5 mm hexagonal top face covers 314 cm2 of it, leaving 37.2% open against
// the binder's stated "+/- 40% opening". Two separate figures agreeing.
// ── IECS Table 2 — the authoritative factor-of-safety dataset ───────────────
// From the Engineering Binder, "as presented in U.S. Department of
// Transportation Hydraulic Engineering Circular No. 23 (HEC-23)". These are
// IECS's own moment arms, submerged weights and critical shear stresses, and
// they supersede anything derived from block dimensions.
//
// Two things to note before using them.
//
// 1. The `sh` values in B above (182/325/390/625 N/m2) are NOT critical shear.
//    Critical shear for CC 35 is 1,177.9 Pa here, 3.6 times the 325 quoted in
//    B, and St Anthony Falls held CC 35 intact at 1,843 Pa without inducing
//    failure. Feeding `sh` to the moment balance as tau_c collapses the
//    result. `sh` is a permissible design value; the screen uses it correctly.
//
// 2. L2 = L4 = 196.9 mm is HALF THE BLOCK WIDTH (393.7/2), not half the plan
//    diagonal. TEK offers both and recommends the diagonal where flow is not
//    aligned with the block; IECS's published table takes the width, so
//    reproducing their numbers means calling safetyFactor with the width.
//
// L3 corroborates the TEK relation: 97.28 mm against 0.8h = 96.4 mm for
// CC 35. L1 does not — IECS use 51.56 mm where h/2 would be 60.25 mm, so
// their L1 is measured to the pivot of the tapered block rather than to
// mid-height. Their value governs.
//
// CC G2 IS ABSENT from Table 2, and that is not an omission to chase. G2 is
// principally a paving material — walkways, pedestrian paths, access roads —
// used on low-flow and gentle-slope duty where wind and traffic matter as
// much as water. The NCMA moment balance analyses a revetment unit
// overturning under hydraulic load, which is not the governing question for a
// paving block, and IECS Africa confirm the factor of safety may simply never
// have been calculated for it.
//
// So G2 keeps its published permissible velocity and shear and is screened on
// them, which is the right check for its duty. It does not get a factor of
// safety, and the tool says why rather than leaving a blank.
const IECS_BLOCK = {
  // L1-L4 in mm, submerged weight in kg, loading in kg/m2
  CC20:     { L1: 28.70, L2: 196.9, L3:  53.85, L4: 196.9, wSub:   9.84, load:  102.58, cell: 'closed' },
  CC35:     { L1: 51.56, L2: 196.9, L3:  97.28, L4: 196.9, wSub:  17.71, load:  184.65, cell: 'closed' },
  CC45:     { L1: 62.99, L2: 196.9, L3: 118.62, L4: 196.9, wSub:  21.65, load:  225.67, cell: 'closed' },
  CC70:     { L1: 97.28, L2: 196.9, L3: 183.39, L4: 196.9, wSub:  33.45, load:  348.75, cell: 'closed' },
  CC90OS:   { L1:103.12, L2: 401.1, L3: 183.39, L4: 401.1, wSub: 159.71, load: 1665.05, cell: 'closed' },
  CC35open: { L1: 62.99, L2: 196.9, L3: 118.62, L4: 196.9, wSub:  16.41, load:  171.03, cell: 'open' },
  CC55open: { L1: 97.28, L2: 196.9, L3: 183.39, L4: 196.9, wSub:  25.36, load:  264.34, cell: 'open' },
};

// Critical shear in Pascals at factor of safety 1.0, by bed slope and failure
// mode. Column order matches IECS_BLOCK above.
//
// The two sliding rows are worth reading side by side: cable interaction
// roughly doubles sliding resistance — CC 35 goes from 512.8 to 866.6 Pa on a
// level bed. The NCMA method credits none of it, which is the margin the
// standard leaves on the table for a cable-tied system.
const IECS_TAU_C = {
  order: ['CC20','CC35','CC45','CC70','CC90OS','CC35open','CC55open'],
  level:      { slope: 0.000, overturn: [1182.6,1177.9,1211.4,1297.6,2461.0,1321.5,1278.4],
                slideCable: [481.4,866.6,1059.1,1636.8,1953.6,804.4,1243.2],
                slideNoCable: [288.5,512.8,633.1,989.2,1156.0,476.0,735.6] },
  '1.5H:1V':  { slope: 0.667, overturn: [823.5,737.4,814.0,742.1,1709.3,794.8,636.8],
                slideCable: [87.8,158.0,193.1,298.4,356.2,670.3,1036.0],
                slideNoCable: [51.9,93.5,114.3,176.6,210.8,396.6,613.0] },
  '2H:1V':    { slope: 0.500, overturn: [957.6,885.8,933.7,900.1,1929.6,972.0,837.9],
                slideCable: [178.2,320.8,392.0,605.9,723.2,718.2,1110.0],
                slideNoCable: [105.5,189.8,232.0,358.5,427.9,425.0,656.8] },
  '3H:1V':    { slope: 0.333, overturn: [1062.9,1015.1,1053.4,1058.2,2149.8,1120.4,1015.1],
                slideCable: [276.6,498.0,608.6,940.5,1122.5,751.7,1161.8],
                slideNoCable: [163.7,294.6,360.1,556.5,664.2,444.8,687.5] },
  '4H:1V':    { slope: 0.250, overturn: [1106.0,1067.7,1110.8,1134.8,2250.4,1182.6,1091.7],
                slideCable: [329.8,593.7,725.6,1121.3,1338.4,766.1,1184.0],
                slideNoCable: [195.2,351.3,429.3,663.5,792.0,453.3,700.6] },
};

const BLOCK_GEOM = {
  CCG2: { tauCrit: null, shape: 'hex',    topMM: 190.5,  botMM: 228.6, acrossFlats: true, blocksPerMat: 238, wtMin: 122.07, thkMin: 80.0 },
  // 72 per mat across the square range, confirmed by IECS Africa. The figure
  // is self-corroborating: 72 blocks on a 2.44 x 4.88 m mat is a 406.7 mm
  // pitch, which is exactly 6 across by 12 along and leaves a 13.0 mm joint
  // against the 393.70 mm block bottom. The resulting block weights come to
  // 91-96% of a solid frustum of the same dimensions, which is about what
  // chamfers and cast-in cable voids should cost.
  // wtMin / thkMin are the binder specification table's MINIMUM block weight
  // and height. IECS's own quote tool designs on the minimum of both ranges,
  // so these are what reconcile with it.
  CC35: { tauCrit: null, shape: 'square', topMM: 292.10, botMM: 393.70, blocksPerMat: 72, wtMin: 180.65, thkMin: 114.3 },
  CC45: { tauCrit: null, shape: 'square', topMM: 292.10, botMM: 393.70, blocksPerMat: 72, wtMin: 229.47, thkMin: 139.7 },
  CC70: { tauCrit: null, shape: 'square', topMM: 292.10, botMM: 393.70, blocksPerMat: 72, wtMin: 356.00, thkMin: 215.9 },
};

const MILD = [
  { b: "CCG2", bm: "2.1", am: "4.0", bf: "7", af: "13" },
  { b: "CC35", bm: "2.7", am: "5.2", bf: "9", af: "17" },
  { b: "CC45", bm: "3.5", am: "6.1", bf: "11", af: "20" },
  { b: "CC70", bm: "4.0", am: "7.6", bf: "13", af: "25" }
];

const STEEP = [
  { b: "CCG2", bm: "2.0", am: "3.7", bf: "6.5", af: "12.1" },
  { b: "CC35", bm: "2.5", am: "4.9", bf: "8.4", af: "15.8" },
  { b: "CC45", bm: "3.3", am: "5.7", bf: "10.2", af: "18.6" },
  { b: "CC70", bm: "3.7", am: "7.1", bf: "12.1", af: "23.3" }
];

const MN = {
  CCG2: [
    { v: "1–3", d: "0.3–1", c: "0.019–0.022", cb: "0.019–0.021", bg: "0.030–0.035" },
    { v: "1–4", d: "1.0–2", c: "0.018–0.021", cb: "0.018–0.020", bg: "0.030–0.035" },
    { v: "1–6", d: ">2", c: "0.017–0.020", cb: "0.017–0.019", bg: "0.030–0.035" }
  ],
  CC35: [
    { v: "1–3", d: "0.3–1", c: "0.023–0.027", cb: "0.020–0.022", bg: "0.030–0.035" },
    { v: "1–4", d: "1.0–2", c: "0.022–0.025", cb: "0.020–0.021", bg: "0.030–0.035" },
    { v: "1–6", d: ">2", c: "0.021–0.024", cb: "0.020–0.021", bg: "0.030–0.035" }
  ],
  CC45: [
    { v: "1–3", d: "0.3–1", c: "0.026–0.029", cb: "0.020–0.024", bg: "0.030–0.035" },
    { v: "1–4", d: "1.0–2", c: "0.024–0.026", cb: "0.020–0.022", bg: "0.030–0.035" },
    { v: "1–6", d: ">2", c: "0.023–0.025", cb: "0.020–0.021", bg: "0.030–0.035" }
  ],
  CC70: [
    { v: "1–3", d: "0.3–1", c: "0.028–0.033", cb: "0.020–0.025", bg: "0.030–0.035" },
    { v: "1–4", d: "1.0–2", c: "0.028–0.033", cb: "0.020–0.025", bg: "0.030–0.035" },
    { v: "1–6", d: ">2", c: "0.028–0.033", cb: "0.020–0.025", bg: "0.030–0.035" }
  ]
};

const SAFL35 = [
  { r: 1, o: "1.0 ft", d: 24, v: 15.3, sh: "~20 lb/ft²" },
  { r: 2, o: "2.0 ft", d: 78, v: 18.4, sh: "~30 lb/ft²" },
  { r: 3, o: "3.0 ft", d: 152, v: 19.0, sh: "38.5 lb/ft²" },
  { r: 4, o: "3.5 ft", d: 198, v: 19.1, sh: "38.5 lb/ft²" }
];

const SAFL45 = [
  { r: 5, o: "1.0 ft", d: 26.5, v: 16.8, sh: "~18 lb/ft²" },
  { r: 6, o: "2.0 ft", d: 74, v: 18.0, sh: "~28 lb/ft²" },
  { r: 7, o: "3.0 ft", d: 147, v: 18.9, sh: "34.9 lb/ft²" },
  { r: 8, o: "3.5 ft", d: 185, v: 19.2, sh: "34.9 lb/ft²" }
];

const ANCHORS = [
  ["Anchor type", "Duckbill™ or equivalent — driven to undisturbed soil (typically 4 ft deep)"],
  ["3:1 slope, poor soil", "4 ft centres"],
  ["3:1 slope, good soil", "8 ft centres"],
  ["Steeper slopes / poor subsoil", "4 ft centres + mid-slope anchors for long slopes"],
  ["Subcritical flow (standard)", "Clamps @ 4–8 ft; 1 anchor per 16 ft centre; 1–2 per 8 ft side edge"],
  ["Mat placement", "Start downstream → work upstream. Upstream mat overlaps downstream filter cloth."],
  ["Clamping", "Min. 3 locations on long side, 1 on short side per adjoining mat"],
  ["Leading edge", "Block must be flush with channel invert; anchors at leading edge are essential"],
  ["Slope > 1%", "Expert advice required. Reduce velocities 25% at abrupt transitions."],
  ["Velocity warning", "Velocities > 5 m/s may abrade geotextile. Velocities > 8 m/s NOT recommended."]
];

const COMPS = [
  ["vs Angular Rock Rip-Rap", "Rip-rap requires large-stone quarries largely unavailable in SSA and shifts unpredictably under high velocity. Cable Concrete® is factory-engineered with defined shear resistance up to 625 N/m² (CC 70). Superior installation rate, no quarry logistics dependency."],
  ["vs Hand-Placed Concrete", "Monolithic concrete cracks under differential settlement and thermal cycling — common in Nigerian and East African expansive soils. Cable Concrete® articulates to follow ground movement while maintaining full erosion protection. No formwork or curing time."],
  ["vs Gabion Baskets", "Gabion wire corrodes in 5–15 years in tropical and coastal environments. Cable Concrete® uses 302/304 stainless steel cable with breaking strength up to 4,700 lbs (CC 70). No basket distortion under sustained flow."],
  ["vs Stone Pitching", "Stone pitching mortar joints erode at velocities above 3 m/s. Cable Concrete® CC 45 handles up to 6.1 m/s with good placement. University-tested by Minnesota SAFL and University of Windsor."]
];

// Supply-and-install rates from the Cable Concrete® Price Guide (Updated B).
// Rates are per square metre of supplied area and INCLUDE materials,
// geotextile, cable/rope, equipment, labour and installation. They EXCLUDE
// earthworks and taxes.
//
// Kept server-side alongside the hydraulic tables so (a) they never appear in
// View Source, and (b) they can be revised here when the Naira moves without
// touching the front end.
//
// `countries` gates which markets see an automatic estimate. Everywhere else
// the app shows a "request a price for your market" call to action instead of
// quoting Naira figures that wouldn't apply.
const PRICING = {
  currency: 'NGN',
  symbol: '₦',
  countries: ['Nigeria'],
  rates: {
    CCG2: { low: 30000, high: 45000 },
    CC35: { low: 45000, high: 50000 },
    CC45: { low: 50000, high: 55000 },
    CC70: { low: 70000, high: 80000 }
  },
  includes: 'Concrete mix (25 MPa), geotextile, stainless steel cable / rope, equipment, labour and installation',
  excludes: 'Earthworks and taxes',
  note: 'Project size, inflation and currency fluctuations can affect pricing and can sometimes make it slightly more expensive.'
};

module.exports = function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'POST only' });
  }
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({ B, BLOCK_GEOM, IECS_BLOCK, IECS_TAU_C, MILD, STEEP, MN, SAFL35, SAFL45, ANCHORS, COMPS, PRICING });
};
