# Cable Concrete® design engine

Hydraulic design and drawing generation for Cable Concrete® channel linings.
Pure ES modules, no dependencies, no network — the same code is intended to
run in the browser inside the app.

```
node design/validate.mjs
```

## What is here

| File | Does |
|---|---|
| `engine.mjs` | Manning normal-depth solve (trapezoidal/rectangular), shear, AASHTO freeboard, dual-criterion block selection |
| `section.mjs` | Dimensioned cross-section as SVG, from reach geometry |
| `validate.mjs` | Reproduces the eight Bauchi reaches and asserts the conclusions |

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

**Implemented and validated.** `safetyFactor()` is the NCMA TEK 11-12A (2011)
Table 1 moment balance — the method the manufacturer's own quote tool runs. It
reproduces the TEK's published worked example end to end, including every
intermediate quantity (a<sub>θ</sub>, θ, β, η₁, δ) and the final **SF = 2.43**.

The moment arms are not proprietary; they come from the unit's own dimensions:
`l1 = h/2`, `l2 = l4 = √(L²+W²)/2`, `l3 = 0.8h`.

Two cautions carried from the TEK. The equations divide by zero at θ₁ = 0, so a
vertical-sided section needs a negligible side slope substituted — the code
does this rather than return NaN. And TEK step 5 lists `Ws = 35 lb` where step 4
gives the submerged weight as 38 lb; only 38 reproduces the TEK's own answer, so
the step 5 figure appears to be an error in the document.

**Blocked on data.** The factor of safety needs the *individual block* plan
dimensions — length × width per block type. We hold thickness, mass per m²,
critical shear and mat size, but not the single-unit footprint, so `l2` cannot
be formed for CC G2 / CC 35 / CC 45 / CC 70. Until IECS supplies those, the app
runs the velocity-and-shear screen only.

**Still screening, not replacing.** Even with the full method, the screen earns
its place: it needs nothing but published permissible values, so it narrows four
blocks to a candidate before the heavier calculation runs, and it disagrees
loudly if the two ever diverge.

**No hydrology.** Discharge is an input. The Rational Method step needs the
Nigerian Highway Manual Vol IV IDF procedure, which we do not hold.

**Shear uses γRS, not γyS.** TEK specifies cross-section averaged bed shear on
the hydraulic radius, and published critical shear values are calibrated against
it. Depth-based shear overstates the load — by 33% on the TEK example — which
is conservative but is not the method.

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
