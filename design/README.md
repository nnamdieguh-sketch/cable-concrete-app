# Cable Concrete® design engine

Hydraulic design and drawing generation for Cable Concrete® channel linings.
Pure ES modules, no dependencies, no network — the same code is intended to
run in the browser inside the app.

```
node design/validate.mjs      # hydraulics, TEK 11-12A, and the IECS tool
node design/mirror-check.mjs  # the app's copy of the method against this one
```

## What is here

| File | Does |
|---|---|
| `engine.mjs` | Manning normal-depth solve (trapezoidal/rectangular), shear, AASHTO freeboard, dual-criterion block selection |
| `section.mjs` | Dimensioned cross-section as SVG, from reach geometry |
| `validate.mjs` | Reproduces the eight Bauchi reaches, the TEK worked example, and IECS's own tool |
| `mirror-check.mjs` | Holds the app's inline copy of the stability method to this one |

## Status — read this before trusting output

**Validated.** The hydraulics are standard closed-form methods and the engine
reproduces the eight cable-concrete reaches of the Bauchi ACReSAL design
(`docs/ded-review.md`). Block mass, permissible velocity, critical shear and
Manning's *n* come from the Cable Concrete® Engineering Binder via
`api/engineering-data.js`.

**Not validated.** The drawing conventions in `section.mjs` are a reasonable
engineering draughting style, not the client's. The Bauchi PDF contains no
drawing sheets — the Book of Drawings is a separate document we have not seen.
Nor have we seen a priced BEME, so quantity item wording and numbering are
ours rather than theirs. Both need fitting to the client's house format before
any output is put in front of a reviewer.

**Stability follows the manufacturer's own tool.** `iecsStability()` is the
method IECS run at cableconcrete.com, reverse-engineered from a full output of
7 December 2026 and held to it by `validate.mjs`. Four factors of safety —
overturning and sliding, each on the bed and on the side slope. Overturning is
the NCMA TEK 11-12 / HEC-23 moment balance; sliding follows the US Bureau of
Reclamation's *Design of Small Dams*.

Eleven of their twelve published values reproduce. The twelfth, CC 70 side
overturning, they publish as 3.85 — identical to the penny to CC 45, for a
block 55% thicker. Every other value of theirs moves with thickness. It is
recorded as a defect in their tool rather than matched, and it governs nothing.

**Sliding governs, and it is not close.** On every case checked, sliding on the
side slope is the critical mode, at between a half and a third of the
overturning figure. Anything reporting overturning alone reports the wrong
number — this engine did, until 7 December.

**Shear is γyS, not γRS.** Corrected after seeing their output: their tool takes
bed shear on the *maximum* depth and side shear at a flat 0.76 of it, and both
reproduce to the decimal across five blocks. The earlier note here argued for
γRS from a reading of TEK. The manufacturer's own implementation settles it, and
γyS is the more conservative of the two by about 25%.

**`safetyFactor()` is kept as a reference, not a design tool.** It remains the
TEK 11-12A Table 1 balance and still reproduces the TEK's worked example end to
end — a<sub>θ</sub>, θ, β, η₁, δ and the published **SF = 2.43**. Nothing in the
app designs on it now.

**Soil is an input.** Sliding resistance turns on the subgrade friction angle.
IECS default it to 30°, a medium sand. This market lines gullies cut in soft
alluvial clay, where 15–20° is honest. At 30° the blocks land between 1.0 and
1.5 on typical channels; at 20° none reaches unity unanchored.

**The app carries a second copy.** `index.html` is a plain script that must work
offline, so it cannot import this module; `dStability()` there mirrors
`iecsStability()` here. `mirror-check.mjs` lifts the app's copy out of the HTML
and holds the two to exact agreement across 84 factors of safety. Run it
whenever either changes — the two had already drifted 0.4% on a unit pitch
before it existed.

**Still screening, not replacing.** The velocity and shear screen earns its
place: it needs nothing but published permissible values, and the binder's
limits are the manufacturer's own statement of what an unanchored mat takes.
Stability then decides between the blocks that pass it.

**No hydrology.** Discharge is an input. The Rational Method step needs the
Nigerian Highway Manual Vol IV IDF procedure, which we do not hold.

## Two findings against the Bauchi design

Kept in `validate.mjs` because they are the clearest demonstration of what the
engine is for.

**Manning's *n*.** The report used 0.012 across all eight reaches — the
smooth-concrete value. CC 35 in channel flow is 0.022–0.027. Too low an *n*
overstates capacity, so every reach was sized for more flow than it will pass.
Water depths come out 0.15–0.53 m deeper at true roughness.

**RFG-3 does not contain its design flow.** 0.81 m needed against 0.80 m clear
depth. Marginal, but it does not fit, and nothing in the report reveals it.

Caveat on both: a grout-finished mat is smoother than an open-cell one, though
not 0.012, and grouting forfeits the permeability and vegetation that justify
the system. If those reaches were intended to be grouted, the numbers move —
but the report does not say so.
