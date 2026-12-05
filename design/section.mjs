// Dimensioned channel cross-section — generated from reach parameters.
// Emits SVG (for the report) and DXF R12 (for the engineer's CAD set).

export function geometry(p){
  const z = p.z, b = p.b, yD = p.yDesign, fb = p.freeboard, H = yD + fb;
  const halfTop = b/2 + z*H;
  const P_full  = b + 2*H*Math.sqrt(1+z*z);
  const P_des   = b + 2*yD*Math.sqrt(1+z*z);
  return { z,b,yD,fb,H, halfTop, topWidth: b + 2*z*H, P_full, P_des };
}

export function svg(p){
  const g = geometry(p);
  const PAD = {l:95, r:95, t:95, b:135};
  const W = 1180;
  const s = (W - PAD.l - PAD.r) / (g.topWidth + 3.0);     // px per metre
  const drawH = g.H * s;
  const Hpx = drawH + PAD.t + PAD.b;
  const cx = W/2;
  const yTop = PAD.t;                                      // world y=H  (bank level)
  const Y = m => yTop + (g.H - m) * s;                     // world level -> px
  const X = m => cx + m * s;                               // world offset -> px

  const o = [];
  const push = (...a) => o.push(...a);

  push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${Hpx}" width="100%" style="max-width:${W}px;background:#fff">`);
  push(`<defs>
    <marker id="ar" markerWidth="9" markerHeight="9" refX="8" refY="3" orient="auto"><path d="M0,0 L8,3 L0,6 Z" fill="#000"/></marker>
    <marker id="al" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M8,0 L0,3 L8,6 Z" fill="#000"/></marker>
    <pattern id="wtr" width="12" height="12" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
      <line x1="0" y1="0" x2="0" y2="12" stroke="#2f7da8" stroke-width="1" opacity=".45"/></pattern>
    <pattern id="grd" width="9" height="9" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
      <line x1="0" y1="0" x2="0" y2="9" stroke="#8d8a80" stroke-width="1" opacity=".55"/></pattern>
  </defs>`);
  const F = 'font-family="Arial,Helvetica,sans-serif"';

  // ground / earth body
  const gx = g.halfTop + 2.2;
  push(`<path d="M${X(-gx)},${Y(g.H)} L${X(-g.halfTop)},${Y(g.H)} L${X(-g.b/2)},${Y(0)} L${X(g.b/2)},${Y(0)} L${X(g.halfTop)},${Y(g.H)} L${X(gx)},${Y(g.H)} L${X(gx)},${Y(-0.55)} L${X(-gx)},${Y(-0.55)} Z" fill="url(#grd)" stroke="none"/>`);

  // design water
  push(`<path d="M${X(-(g.b/2 + g.z*g.yD))},${Y(g.yD)} L${X(-g.b/2)},${Y(0)} L${X(g.b/2)},${Y(0)} L${X(g.b/2 + g.z*g.yD)},${Y(g.yD)} Z" fill="url(#wtr)" stroke="none"/>`);
  push(`<line x1="${X(-(g.b/2+g.z*g.yD))}" y1="${Y(g.yD)}" x2="${X(g.b/2+g.z*g.yD)}" y2="${Y(g.yD)}" stroke="#2f7da8" stroke-width="1.6"/>`);
  push(`<text x="${X(g.b/2+g.z*g.yD)+8}" y="${Y(g.yD)-6}" ${F} font-size="12" fill="#2f7da8">DWL</text>`);

  // lining (cable concrete) drawn as a band of thickness t, exaggerated x6 for legibility
  const t = Math.max(p.blockT*6, 0.10);
  push(`<path d="M${X(-g.halfTop)},${Y(g.H)} L${X(-g.b/2)},${Y(0)} L${X(g.b/2)},${Y(0)} L${X(g.halfTop)},${Y(g.H)}" fill="none" stroke="#111" stroke-width="2.6"/>`);
  push(`<path d="M${X(-g.halfTop - t*g.z)},${Y(g.H - t)} L${X(-g.b/2 - t*g.z)},${Y(-t)} L${X(g.b/2 + t*g.z)},${Y(-t)} L${X(g.halfTop + t*g.z)},${Y(g.H - t)}" fill="none" stroke="#111" stroke-width="1.4"/>`);
  push(`<path d="M${X(-g.halfTop - t*g.z - 0.10*g.z)},${Y(g.H - t - 0.10)} L${X(-g.b/2 - t*g.z - 0.10*g.z)},${Y(-t-0.10)} L${X(g.b/2 + t*g.z + 0.10*g.z)},${Y(-t-0.10)} L${X(g.halfTop + t*g.z + 0.10*g.z)},${Y(g.H - t - 0.10)}" fill="none" stroke="#1b5e33" stroke-width="1.6" stroke-dasharray="7 4"/>`);

  // block ticks along the bed to read as articulated units
  for(let x=-g.b/2; x<=g.b/2+0.001; x+=g.b/12){
    push(`<line x1="${X(x)}" y1="${Y(0)}" x2="${X(x)}" y2="${Y(-t)}" stroke="#111" stroke-width="0.7"/>`);
  }

  // toe / edge anchor trenches 300 x 300 at both banks
  for(const sgn of [-1,1]){
    const xo = sgn*(g.halfTop + 0.15);
    push(`<rect x="${X(xo - 0.15)}" y="${Y(g.H)}" width="${0.30*s}" height="${0.30*s}" fill="none" stroke="#111" stroke-width="1.4"/>`);
  }

  // anchors
  const ns = p.anchorSpacing;
  for(let x=-g.halfTop+ns*0.5; x<g.halfTop; x+=ns){
    const frac=(Math.abs(x)-g.b/2)/(g.z*g.H);
    const lev = Math.abs(x)<=g.b/2 ? 0 : Math.min(g.H, frac*g.H);
    push(`<line x1="${X(x)}" y1="${Y(lev-t)}" x2="${X(x)}" y2="${Y(lev-t-0.55)}" stroke="#97231f" stroke-width="1.5"/>`);
    push(`<path d="M${X(x)-5},${Y(lev-t-0.55)} L${X(x)+5},${Y(lev-t-0.55)} L${X(x)},${Y(lev-t-0.78)} Z" fill="#97231f"/>`);
  }

  // dimensions
  const dim=(x1,x2,yl,txt)=>{
    push(`<line x1="${X(x1)}" y1="${yl}" x2="${X(x2)}" y2="${yl}" stroke="#000" stroke-width="1" marker-start="url(#al)" marker-end="url(#ar)"/>`);
    push(`<text x="${(X(x1)+X(x2))/2}" y="${yl-7}" ${F} font-size="13" font-weight="600" text-anchor="middle">${txt}</text>`);
  };
  dim(-g.b/2, g.b/2, Y(0)+46, `${g.b.toFixed(2)} m bed`);
  dim(-g.halfTop, g.halfTop, Hpx-52, `${g.topWidth.toFixed(2)} m top of section`);
  const vx = X(g.halfTop)+46;
  push(`<line x1="${vx}" y1="${Y(0)}" x2="${vx}" y2="${Y(g.yD)}" stroke="#000" stroke-width="1" marker-start="url(#al)" marker-end="url(#ar)"/>`);
  push(`<text x="${vx+7}" y="${(Y(0)+Y(g.yD))/2+4}" ${F} font-size="12.5" font-weight="600">${g.yD.toFixed(2)} m design depth</text>`);
  push(`<line x1="${vx}" y1="${Y(g.yD)}" x2="${vx}" y2="${Y(g.H)}" stroke="#000" stroke-width="1" marker-start="url(#al)" marker-end="url(#ar)"/>`);
  push(`<text x="${vx+7}" y="${(Y(g.yD)+Y(g.H))/2+4}" ${F} font-size="12.5" font-weight="600">${g.fb.toFixed(2)} m freeboard</text>`);
  push(`<text x="${X(-g.halfTop)-10}" y="${Y(g.H/2)}" ${F} font-size="12.5" font-weight="600" text-anchor="end">1V : ${g.z.toFixed(2)}H</text>`);

  // leaders
  const lead=(x,lev,dx,dy,txt,col)=>{
    push(`<line x1="${X(x)}" y1="${Y(lev)}" x2="${X(x)+dx}" y2="${Y(lev)+dy}" stroke="${col}" stroke-width="1"/>`);
    push(`<text x="${X(x)+dx+4}" y="${Y(lev)+dy+4}" ${F} font-size="12" fill="${col}">${txt}</text>`);
  };
  lead(-g.b/4, -t/2, -150, -58, `${p.blockName} — ${p.blockT*1000} mm`, '#111');
  lead(g.b/4, -t-0.10, 130, -92, 'Non-woven geotextile 6.1 oz/yd²', '#1b5e33');
  lead(g.halfTop*0.72, g.H*0.72, 112, 52, `Duckbill anchors @ ${ns.toFixed(2)} m c/c`, '#97231f');
  lead(g.halfTop+0.15, g.H-0.3, 86, 96, '300 × 300 edge anchor trench', '#111');

  // title block
  push(`<rect x="${W-430}" y="${Hpx-96}" width="412" height="80" fill="none" stroke="#000" stroke-width="1.3"/>`);
  push(`<text x="${W-418}" y="${Hpx-74}" ${F} font-size="13" font-weight="700">TYPICAL CROSS-SECTION — ${p.reach}</text>`);
  push(`<text x="${W-418}" y="${Hpx-56}" ${F} font-size="11.5">${p.project}</text>`);
  push(`<text x="${W-418}" y="${Hpx-39}" ${F} font-size="11.5">Chainage ${p.chainage} · Trapezoidal · Cable Concrete® lining</text>`);
  push(`<text x="${W-418}" y="${Hpx-22}" ${F} font-size="11.5">Q ${p.Q} m³/s · V ${p.V} m/s · S ${(p.S*100).toFixed(1)}% · FoS ${p.fos}</text>`);
  push(`<text x="18" y="${Hpx-22}" ${F} font-size="11" fill="#5a574f">Lining thickness shown exaggerated for clarity. Dimensions in metres.</text>`);
  push(`</svg>`);
  return o.join('\n');
}
