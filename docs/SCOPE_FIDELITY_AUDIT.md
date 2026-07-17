# Situation Display Fidelity Audit — July 2026

**Question:** How closely does the simulator's radar console match the real
AN/FSQ-7 Situation Display, per historical documentation?

**Primary sources used** (the first is the manual this codebase already cites —
we obtained and read the actual scans):

- **C702-416L-ST, *Situation Display Generator Element*** (IBM/USAF course
  manual, 366 pp, bitsavers.org) — cited below as *C702 p.N*
- **C686-416L-ST, *Introduction to AN/FSQ-7*** (1966, bitsavers.org)
- **31P2-2FSQ7 manual index**, *3-62-0 Display System* Vol 1–2 (Aug 1958)
- [USAF *Introduction to SAGE*](https://ed-thelen.org/SageIntro.html) (ed-thelen.org)
- [Casteel, *Recollections of the SAGE System*](https://ed-thelen.org/comp-hist/CasteelSageRecollections.html)
- [CHM Revolution: SAGE situation display console](https://www.computerhistory.org/revolution/real-time-computing/6/120/506),
  [Charactron (Wikipedia)](https://en.wikipedia.org/wiki/Charactron),
  [q7.neurotica.com SAGE pages](http://q7.neurotica.com/Oldtech/SAGE/)

---

## 1. Verdict

The simulator gets the **broad shape** right — a dark 19-inch circular scope,
computer-generated symbology with tabular data blocks and velocity vectors,
~2.5-second regeneration from the computer, light-gun selection, category
switches, off-centering/expansion — and several details are *provably*
authentic (the vector-never-crosses-format rule, computer-drawn coastlines,
message positioning modes N/S/E/W of the point feature). But it commits one
large structural anachronism — **a rotating PPI sweep, which the SD console
did not have** — plus a wrong phosphor model, wrong character rendering
technology, and an inverted brightness hierarchy. The current scope reads as
"1970s movie radar," not "1958 SAGE console."

## 2. The Fidelity Matrix

| Element | We render | The real SD console | Verdict | Source |
|---|---|---|---|---|
| **Rotating sweep** | A radius line rotating at 6°/s, stamped into the persistence layer every frame at 60 fps, producing a bright solid wedge dominating the scope ([crt_radar.js:424-470](../assets/crt_radar.js)) | **No rotating sweep existed.** The SD is a character-display CRT painted message-by-message from the TD/RD drums; the only "sweep" in the manual is the beam sweeping to draw a vector stroke. The scope had no antenna-synchronized anything | **WRONG — flagship anachronism** | *C702 pp. 24, 42, 61* (all "sweep" = vector stroke); ed-thelen *SageIntro* ("all SD messages are rewritten on the face of the CRT at short, regular intervals") |
| **Refresh cycle** | 2.5 s "computer refresh"; between refreshes only the sweep animates | TD and RD drums each read by the display generator **approximately every 2.6 seconds**; the whole picture repaints each cycle | **CORRECT** (call it 2.6) | *C702 p. 5* |
| **Phosphor color** | Constant orange `rgba(255,180,100)` for everything, always | **P14 cascade (2-layer) screen: purple fluorescence at the instant of excitation, then orange phosphorescence persisting "a little over a minute"** | **PARTIAL — missing the purple repaint flash; persistence far too short** | *C702 pp. 18, 40-41* |
| **Persistence decay** | Exponential fade over a few seconds (`persistenceDecay 0.009`/frame) | Afterglow persists **60+ seconds**; the display "grew dimmer every second between refresh cycles" then re-brightened on repaint — a visible breathing rhythm | **WRONG scale** | *C702 p. 41*; goois.net (Ulmann ch. 9) |
| **Character rendering** | 5×7 dot-matrix glyphs assembled from dots ([dot_matrix_font.js](../assets/dot_matrix_font.js)) | **Charactron-type shaped-beam tube: the beam is extruded through a stencil matrix disk with 63 characters in an 8×8 grid** — whole solid glyphs, never dots | **WRONG technology** (visual: solid strokes, not dot grids) | *C702 pp. 18 fig 2-4, 23, 41; matrix: p. 18 ("63 characters cut through the metal… 8×8")* |
| **Track data block layout** | Features A/B/C/D stacked as 4 separate text lines beside the point | **A compact 3-row grid beside the E (point) feature: A1-A4 / E·D1-D2·A5-A6 / C1-C4** (A has six characters, C four, D two); an F feature exists (mutually exclusive with A); real examples read like "GMB / R8 / C6" | **PARTIAL** — right idea, wrong geometry and feature widths | *C702 pp. 51-55, fig 4-8, fig 4-3* |
| **Vector (velocity leader)** | Line from point, length ∝ speed, capped, never crossing the format | Identical concept; **max length ≈ 2.1 inches** on the 19" tube (~11% of screen); *"it is impossible for the vector in a track message to sweep across the characters in the format"*; all vectors drawn in equal time with intensity compensation | **CORRECT** (one of the best parts of the current code) | *C702 pp. 53-55, fig 4-9* |
| **Blips / raw radar** | None — only track symbols | **RD (radar data) messages — digitized radar plots — were displayed alongside TD track data**: the RD drum held 18,432 point messages vs 1,536 track messages. Casteel: blips drawn **oldest-first each cycle** so trails form; that's where the "last seven scans" history lived | **MISSING layer** — the scope should show anonymous point returns (with clutter/false plots), out of which tracks are made | *C702 p. 5*; Casteel |
| **History trails** | 7 fading dots per track, JS-side ring buffer | Real trails emerged from **long phosphor persistence + oldest-first painting**, not a drawn trail; ~7 scans visible is the right order | **PARTIAL** — right look, wrong mechanism (acceptable simulation) | Casteel; IBM DSP refs already in code |
| **Coastlines / maps** | Computer-drawn faint vector polylines + city squares | **Authentic**: TD *vector messages* (4 chained vectors + G character group) drew "COASTLINES, FLIGHT PLANS, ETC."; an "attention square" of 4 vectors is a documented example. (The Kelvin Hughes photographic projector was for command-post wall display, not the console) | **CORRECT** | *C702 p. 52 figs 4-4, 4-9, 4-10; p. 18* |
| **Symbol colors** | Monochrome orange everywhere **except the blue intercept pairing line** `rgba(0,150,255)` ([crt_radar.js:797](../assets/crt_radar.js)) | Strictly single-phosphor monochrome; nothing blue ever | **one WRONG line** | *C702 p. 18* |
| **Interceptor symbol** | Filled triangle with rotation + glow | Interceptors were tracks like any other: point feature + character format (their identity carried in characters, not a pictographic airplane shape) | **PARTIAL** — forgivable game abstraction, but filled shapes are out of character (everything real was strokes/characters) | *C702 §4* |
| **Brightness control** | DIM/MED/BRIGHT buttons + slider write state that the renderer **never reads** (`this.brightness` set once, unused) | Master intensity control existed at the generator; vector-vs-character intensity balanced by hardware; operators worked a **dim** display in a dark blue-lit room | **PLACEBO — wire it** | *C702 p. 93* |
| **Category selection (S-switches)** | 13 filter buttons server-side filtering the track list | Real: **CAT/DAB lines from a category plugboard** gated which message categories painted, per console — concept matches | **CORRECT in spirit** | *C702 pp. 55, 75, 235* |
| **Off-centering / expansion** | 7×7 sector grid + 1/2/4/8× canvas zoom | Real consoles had off-centering and expansion controls | **CORRECT in spirit** | *C686 p. 21*; CHM console photos |
| **Light gun** | Arm (D key) → crosshair cursor → click; nearest track within 5% selected instantly | **Photomultiplier pistol detecting the repaint flash of a bright point/character**; selection resolves when the target is next painted (up to one 2.6-s cycle of latency); gun gain adjustable; audible alarms + warning lights confirmed elsewhere on console | **PARTIAL** — mechanism abstracted (fine), but instant response loses the characteristic beat of latency | *C702 pp. 4, 192-195 (Light Gun Model B theory)* |
| **Scope bezel/CRT effects** | Circular mask, vignette, no scanlines | Correct to omit scanlines (stroke-written tube, no raster); circular 19" face right | **CORRECT** | *C702 fig 2-4* |
| **Ambience** | Silent room, bright UI chrome around scope | Dim **blue** operations room, dim display; camera consoles photographed the blue P11 tube | **MISSING** (cosmetic layer) | CHM "blue room"; *C702 p. 18* |

## 3. Ranked corrections

**Unambiguous — just fix:**
1. **Kill the blue intercept line** → monochrome orange dashed. (1 line)
2. **Wire brightness** to a real intensity multiplier in the renderer, DIM/MED/BRIGHT presets included. (S)
3. **P14 two-stage phosphor**: paint symbols with a brief violet-white flash at
   repaint, decaying into long-lived orange; persistence time constant raised
   ~10× so the picture visibly "breathes" with the 2.6-s cycle. (M)
4. **Refresh constant 2.5 → 2.6 s** and repaint-in-place behavior (no
   animation between cycles except phosphor decay). (S)
5. **Solid-stroke Charactron-style glyphs** instead of dot matrices (render the
   same 5×7 skeletons as connected strokes, or a stencil-style font), sized to
   the real ~63-character repertoire. (M)
6. **Tabular block geometry**: compact 3-row grid (A1-A4 / E·D1-D2·A5-A6 /
   C1-C4) with 6-char A feature. (M)

**Design decisions — recommend, but the look changes noticeably:**
7. **Remove the rotating sweep entirely** (it is provably wrong), replacing its
   "aliveness" role with the authentic rhythm: the 2.6-s full-frame repaint
   flash (violet blink rippling across all symbols) + phosphor breathing.
   *Tradeoff: the sweep is the most-recognized "radar" visual cliché; players
   may miss it. The repaint flash is the honest and, arguably, more
   distinctive substitute.* (M)
8. **Add the RD blip layer**: anonymous digitized radar plots (points, some
   spurious) painted oldest-first each cycle, out of which correlated tracks
   emerge. This is both authentic and a gameplay upgrade — it makes
   "tracks are beliefs" visible and gives the ECM/weather systems something
   honest to degrade. (L)
9. **Light-gun repaint latency**: selection lands at the next 2.6-s repaint of
   the target (with the gun's audible confirm), not instantly. Small feel
   change, historically distinctive. (S)
10. **Blue-room presentation pass**: darken chrome around the scope, dim
    console lighting, scope as hero. (L, ties into the layout backlog)

## 4. What the real thing felt like (for the presentation pass)

A dim room lit blue. A 19-inch tube whose whole picture faded perceptibly
every second and was reborn every 2.6 — symbols flashing violet at the
instant of repaint, then settling into an orange afterglow that lingered over
a minute, so anything that moved dragged a comet-tail of its own past
positions. No sweep, no scanlines: just characters and strokes, extruded
through a stencil and thrown at the glass. The light gun was a pistol you
pressed to the tube; when the machine next painted the symbol under the
muzzle, the gun saw the flash, the console clicked, and the computer knew
which aircraft you meant.

*Companion docs: [EVALUATION_2026-07.md](EVALUATION_2026-07.md) (game-design
audit), manuals cached at `~/.pdf-toolkit-files/`.*
