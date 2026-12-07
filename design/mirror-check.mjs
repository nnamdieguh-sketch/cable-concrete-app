// The app carries its own copy of the stability method.
//
// index.html is a plain script, not a module, and it has to keep working with
// no network, so it cannot import engine.mjs. The method therefore exists
// twice: iecsStability() here and dStability() in the app. Two copies of a
// calculation drift, and this one already had: the app took the unit pitch as
// the block plus its joint (406.4 mm, 16 inches exactly) while the fixture in
// validate.mjs took it as the rounded metric mat width over six (406.67 mm).
// Four tenths of a millimetre, 0.4% on every factor of safety, and nothing
// anywhere would have said so.
//
// This lifts dStability() straight out of index.html, runs it against the
// engine over a spread of channels, and fails on any divergence. Run it
// whenever either copy is touched.
//
//   node design/mirror-check.mjs

import { readFileSync } from 'fs';
import { iecsStability } from './engine.mjs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

/** Pull one top-level `function name(...){...}` out of the page by brace depth. */
function lift(name){
  const at = html.indexOf(`function ${name}(`);
  if (at < 0) throw new Error(`${name} not found in index.html`);
  let i = html.indexOf('{', at), depth = 0;
  for (let j = i; j < html.length; j++){
    if (html[j] === '{') depth++;
    else if (html[j] === '}' && --depth === 0) return html.slice(at, j+1);
  }
  throw new Error(`${name} never closes`);
}

const consts = ['IECS_SIDE_SHEAR','IECS_CD','IECS_CL','JOINT_MM','MAT_W','MAT_L','GAMMA_W']
  .map(k => {
    const m = html.match(new RegExp(`(?:const|let|var)\\s+[^;\\n]*\\b${k}\\s*=\\s*([^,;\\n]+)`));
    if (!m) throw new Error(`constant ${k} not found in index.html`);
    return `const ${k} = ${m[1].trim()};`;
  }).join('\n');

// Block data as the API serves it, and the moment arms from IECS Table 2.
const GEOM = {
  CC35: { topMM: 292.10, botMM: 393.70, blocksPerMat: 72, wtMin: 180.65, thkMin: 114.3 },
  CC45: { topMM: 292.10, botMM: 393.70, blocksPerMat: 72, wtMin: 229.47, thkMin: 139.7 },
  CC70: { topMM: 292.10, botMM: 393.70, blocksPerMat: 72, wtMin: 356.00, thkMin: 215.9 },
};
const IECSB = {
  CC35: { L1: 51.56, L2: 196.9, L3:  97.28, L4: 196.9 },
  CC45: { L1: 62.99, L2: 196.9, L3: 118.62, L4: 196.9 },
  CC70: { L1: 97.28, L2: 196.9, L3: 183.39, L4: 196.9 },
};

const appSide = new Function('GEOM','IECSB',`
  ${consts}
  const IECS_KEY = { CC35:'CC35', CC45:'CC45', CC70:'CC70' };
  ${lift('dBlockPitch')}
  ${lift('dStability')}
  return { dStability, dBlockPitch };
`)(GEOM, IECSB);

const CASES = [
  // Q,   bed, side, bedSlope, phi
  [ 35,   6, 2.0, 0.010, 30], [ 35,   6, 2.0, 0.010, 20],
  [ 60,   8, 2.5, 0.012, 30], [100,  10, 3.0, 0.015, 30],
  [100,  10, 3.0, 0.015, 20], [ 20,   5, 1.5, 0.005, 35],
  [150,  12, 4.0, 0.020, 25],
];
const N = { CC35: 0.0245, CC45: 0.0265, CC70: 0.0305 };

let worst = 0, worstAt = '';
for (const [Q, b, Z, S, phi] of CASES){
  for (const key of Object.keys(GEOM)){
    // normal depth by bisection, same as the app
    let lo = 1e-4, hi = 20;
    for (let i = 0; i < 200; i++){
      const y = (lo+hi)/2, A = y*(b+Z*y), P = b + 2*y*Math.sqrt(1+Z*Z);
      ((1/N[key])*Math.pow(A/P, 2/3)*Math.sqrt(S)*A < Q) ? lo = y : hi = y;
    }
    const y = (lo+hi)/2, A = y*(b+Z*y), V = Q/A;
    const g = GEOM[key], arm = IECSB[key], pitch = appSide.dBlockPitch(key);

    const app = appSide.dStability(key, y, V, S, Z, 0.0127, phi);
    const eng = iecsStability({
      tauBed: 9810*y*S, V, S0: S, Z, phi,
      b: g.botMM/1000, bT: g.topMM/1000, h: g.thkMin/1000,
      W: g.wtMin*pitch*pitch*9.81,
      l1: arm.L1/1000, l2: arm.L2/1000, l3: arm.L3/1000, l4: arm.L4/1000,
    });
    for (const f of ['otBed','otSide','slBed','slSide']){
      const d = Math.abs(app[f] - eng[f]);
      if (d > worst){ worst = d; worstAt = `${key} ${f} at Q=${Q} phi=${phi}`; }
    }
  }
}

const cases = CASES.length * Object.keys(GEOM).length * 4;
console.log(`engine vs app: ${cases} factors of safety across ${CASES.length} channels`);
console.log(`worst divergence ${worst.toExponential(2)}${worstAt ? '  (' + worstAt + ')' : ''}`);
if (worst > 1e-9){
  console.error('\nThe app and the engine no longer agree. One copy has been changed');
  console.error('without the other — reconcile them before shipping.');
  process.exit(1);
}
console.log('The app and the engine agree exactly.');
