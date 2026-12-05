// Validation: reproduce the eight cable-concrete reaches of the Bauchi
// ACReSAL detailed engineering design (docs/ded-review.md, section 4) and
// assert the engine's conclusions about them.
//
// This is a regression test, not a proof. The reach geometry and design
// flows are the consultant's; the conclusions below are the engine's, and
// two of them contradict the report. That is the point of keeping it:
// if a change to engine.mjs stops reproducing these numbers, something
// moved that should not have.
//
//   node design/validate.mjs

import { flowAt, normalDepth, freeboard, selectBlock, safetyFactor } from './engine.mjs';

// Manning's n. The report used 0.012 throughout — the smooth-concrete value.
// The Engineering Binder gives 0.022–0.027 for CC 35 in channel flow; an
// open-cell articulated mat is not a float-finished slab. Too low an n
// overstates capacity, so a channel sized on 0.012 passes less than intended.
const N_REPORT = 0.012;
const N_CC35   = 0.0245;

// name, length km, bed m, top m, clear depth m, bed slope, Q25 m3/s
const REACHES = [
  ['RFG 1-2',   0.20,  9, 14, 1.2, 0.021,  57.75],
  ['RFG-2',     0.50, 13, 19, 2.0, 0.014, 111.47],
  ['RFG-3',     0.40,  6, 10, 0.8, 0.025,  30.44],
  ['LFG-1-1',   0.40,  3,  6, 0.8, 0.021,   4.94],
  ['LFG 1-2',   0.57,  3,  7, 0.8, 0.012,   7.52],
  ['LFG-1',     0.70,  4,  7, 0.8, 0.013,   9.52],
  ['LFG-3 up',  0.40,  9, 16, 2.0, 0.008,  78.15],
  ['LFG-3 lo',  0.70,  9, 16, 2.0, 0.008,  76.16],
];

// What the engine concluded on 5 Dec 2026. Any drift is a regression.
const EXPECTED = {
  'RFG 1-2':  { block:'CC 35', fits:true  },
  'RFG-2':    { block:'CC 45', fits:true  },
  'RFG-3':    { block:'CC 35', fits:false },   // overtops at true roughness
  'LFG-1-1':  { block:'CC G2', fits:true  },
  'LFG 1-2':  { block:'CC G2', fits:true  },
  'LFG-1':    { block:'CC G2', fits:true  },
  'LFG-3 up': { block:'CC 35', fits:true  },
  'LFG-3 lo': { block:'CC 35', fits:true  },
};

let failures = 0, area = 0;
const rows = [];

for (const [name, L, b, top, clear, S, Q] of REACHES) {
  const z  = ((top - b) / 2) / clear;          // from stated bed/top widths
  const yR = normalDepth(b, z, S, N_REPORT, Q);
  const y  = normalDepth(b, z, S, N_CC35,   Q);
  const f  = flowAt(b, y, z, S, N_CC35);
  const pick = selectBlock(f.V, f.tauBed).find(p => p.ok);
  const fits = y <= clear;

  const H = clear + freeboard(Q);
  area += (b + 2 * H * Math.sqrt(1 + z * z)) * L * 1000;

  const exp = EXPECTED[name];
  const okBlock = pick && pick.name === exp.block;
  const okFits  = fits === exp.fits;
  if (!okBlock || !okFits) {
    failures++;
    console.error(`  FAIL ${name}: got ${pick ? pick.name : 'none'}/fits=${fits}, ` +
                  `expected ${exp.block}/fits=${exp.fits}`);
  }
  rows.push({ name, Q, z, yR, y, clear, fits, V: f.V, tau: f.tauBed, pick });
}

const w = (s, n) => String(s).padStart(n);
console.log('Reach       Q25    z     y@0.012  y@0.0245   clear  fits   V      tau   block (FoS)');
console.log('-'.repeat(94));
for (const r of rows) {
  console.log(
    r.name.padEnd(11) + w(r.Q.toFixed(1), 5) + w(r.z.toFixed(2), 6) +
    w(r.yR.toFixed(2), 9) + w(r.y.toFixed(2), 10) + w(r.clear.toFixed(1), 8) +
    w(r.fits ? 'yes' : 'NO', 6) + w(r.V.toFixed(2), 7) + w(r.tau.toFixed(0), 6) +
    '  ' + (r.pick ? `${r.pick.name} (${r.pick.fos.toFixed(2)}, ${r.pick.gov})` : 'NONE ADEQUATE'));
}
console.log('-'.repeat(94));
console.log(`Lining area to top of section: ${Math.round(area).toLocaleString()} m²  ` +
            `(${Math.ceil(area / 11.90).toLocaleString()} mats at 11.90 m²)`);
console.log(`Report's own total for these reaches: 3.87 km of finger gully.`);

if (failures) { console.error(`\n${failures} regression(s).`); process.exit(1); }
console.log('\nAll reaches reproduce. Two findings stand against the report:');
console.log('  · RFG-3 does not contain Q25 at cable-concrete roughness (0.81 m needed, 0.80 m clear).');
console.log('  · RFG 1-2 carries almost no margin on CC 35; CC 45 or anchoring is indicated.');

// ── NCMA TEK 11-12A worked example ───────────────────────────────────────────
// The published design example, reproduced end to end. This is the only hard
// external check we have on the factor-of-safety implementation: every
// intermediate quantity is printed in the TEK, so a drift anywhere shows up.
//
// One note on the inputs. TEK step 4 gives the submerged unit weight as 38 lb;
// step 5 then lists "Ws = 35 lb (16 kg)". Only 38 lb reproduces the TEK's own
// published SF of 2.43 — 35 lb yields 2.31 — so the step 5 figure appears to
// be an error in the document.
console.log('\n── NCMA TEK 11-12A worked example ──');
{
  const r = safetyFactor({
    tauDes: 2.96, tauC: 30,        // psf
    S0: 0.03, Z: 3,
    h: 5/12, L: 18/12, W: 15/12,   // ft
    Ws: 38,                        // lb, submerged
    V: 10.1,                       // ft/s
    dZ: 0.0417,                    // ft = 13 mm
    rho: 1.94,                     // slugs/ft3
    flowAligned: false,            // TEK: "flow is not considered to align"
  });
  const exp = { aTh:[0.948,0.001], th:[5.16,0.03], beta:[19.4,0.02],
                n1:[0.08,0.006], delta:[65.4,0.06], SF:[2.43,0.01] };
  let bad = 0;
  for (const [k,[v,tol]] of Object.entries(exp)) {
    const got = r[k], ok = Math.abs(got - v) <= tol;
    if (!ok) bad++;
    console.log(`  ${k.padEnd(6)} ${got.toFixed(3).padStart(8)}  TEK ${String(v).padStart(6)}  ${ok ? 'ok' : 'FAIL'}`);
  }
  const arms = Math.abs(r.l1-0.208)<0.001 && Math.abs(r.l2-0.976)<0.001 && Math.abs(r.l3-0.333)<0.001;
  console.log(`  moment arms l1/l2/l3 ${r.l1.toFixed(3)}/${r.l2.toFixed(3)}/${r.l3.toFixed(3)} ft  ${arms?'ok':'FAIL'}`);
  if (bad || !arms) { console.error(`\n${bad + (arms?0:1)} regression(s) against TEK 11-12A.`); process.exit(1); }
  console.log('  Reproduces the published SF of 2.43.');
}
