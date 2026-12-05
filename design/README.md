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

**Deliberately not attempted.** Block selection screens on velocity *and*
shear against published limits. It is **not** the FHWA HEC-23 / NCMA
moment-balance factor of safety, which needs block plan dimensions, moment
arms and lift/drag coefficients that are not in our data. Where a project
requires that method, this engine sizes the channel and narrows the block; it
does not replace the stability calculation.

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
