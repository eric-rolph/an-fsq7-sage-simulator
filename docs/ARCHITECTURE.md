# Architecture

How the AN/FSQ-7 SAGE simulator is put together. This describes the code as
it exists today; historical design documents live in `docs/archive/`.

## Entry Point

`rxconfig.py` points Reflex at `an_fsq7_simulator.interactive_sage`, which
defines the app, the page layout, and the central state class.

```
Browser ⇄ Reflex (websocket) ⇄ InteractiveSageState ⇄ simulation modules
```

## Technology

| Part | Built with |
|------|------------|
| Web app | [Reflex](https://reflex.dev) 0.8.28 or later (Python state, React pages, Radix UI components), updated over a websocket |
| Scope | Canvas 2D |
| Sound | Tones generated with the browser's Web Audio API |
| Panel animation | CSS keyframes |
| Packages | uv, with Python 3.10 or later |
| Tests | pytest, Hypothesis and Playwright |

The browser games in `game/` are a separate static site and don't use Reflex.

## Layers

### 1. Application & State — `interactive_sage.py` (~2,400 lines)

- Builds the page: CRT radar scope, SD console, control panels, overlays.
- `InteractiveSageState(OperatorWorkflowStateMixin)` centralizes UI state and
  event handlers (power, scenarios, light gun, classification, interceptors,
  keyboard shortcuts). The mixin lives in
  `components_v2/operator_workflow.py`.
- Drives the simulation tick loop and copies results into Reflex vars for
  rendering.

### 2. Domain Model — `state_model.py`

Dataclasses shared across the app and tests: `Track`, `Interceptor`,
`CpuTrace`/`ExecutionStep`, `TubeState`/`MaintenanceState`, `Mission`,
`SystemMessage`, `GeographicFeature`, `ScenarioDefinition`,
`ScenarioMetrics`. Also the tabular-display feature generation
(`generate_feature_a..d`, `update_track_display_features`) that feeds the
dot-matrix renderer.

### 3. Simulation Engine — `sim/`

| Module | Contents |
|--------|----------|
| `sim_loop.py` | `Simulator` — owns tick(), track physics, tube failures |
| `models.py` | `RadarTarget`, `VacuumTubeBank`, `Interceptor`, `MissionClock` |
| `modes.py` | `DisplayMode` and display-mode behavior |
| `scenarios.py` | `Scenario` definitions, `get_scenario`/`list_scenarios`/`load_scenario` |
| `scenario_events.py` | `EventType`, `ScenarioEvent`, `EventTimeline`, per-scenario timed event scripts |
| `weather.py` | `WeatherCell`/`WeatherSystem` — drifting precipitation, clutter, track obscuration |
| `ecm.py` | `Jammer`/`ECMEnvironment` — barrage jamming, carrier-borne ECM, confidence degradation |

### 4. Hardware Emulation

| Module | Contents |
|--------|----------|
| `cpu_core.py` | `CPUCore` — Q-7 style CPU: accumulator, 4 index registers, indexed addressing (see `docs/INDEXED_ADDRESSING.md`) |
| `sage_programs.py` | `SAGEPrograms` — track correlation, intercept calculation, and other period programs run on `CPUCore` |
| `drum_io_system.py` | `MagneticDrum`, `LightGunSystem`, `FSQ7_IO_System` — drum fields, status channels, light-gun I/O |

### 5. UI Components — `components_v2/` (26 modules)

One module per functional area, exported via the package `__init__`:
radar scope (`radar_scope.py` constants/CSS, `radar_scope_native.py` canvas
wrapper, `radar_inline_js.py` injected JS), SD console, light gun, track
lifecycle/classification panels, interceptor panel, scenario
selector/debrief, system inspector, network stations, geographic overlays,
sound effects, tube maintenance, tutorial system, keyboard shortcuts, CRT
effects, and supporting panels.

### 6. Browser-side JavaScript — `assets/`

| File | Purpose |
|------|---------|
| `crt_radar.js` | Canvas radar renderer (sweep, blips, trails, P14 phosphor) |
| `dot_matrix_font.js` | Authentic 5×7 dot-matrix character set |
| `tabular_track_display.js` | Tabular track feature rendering (features A–D) |

State flows one way: Python computes track/display state, the JS renderers
draw it on canvas each frame.

## Tests — `tests/`

| Suite | Scope |
|-------|-------|
| `unit/` | CPU core, drum I/O, state model, feature generation, modes |
| `sim/` | Simulator loop, scenarios, scenario events, track physics, interceptor logic |
| `property_based/` | Hypothesis invariants (numerical correctness, simulation properties) |
| `design_language/` | Layout invariants, mode-free UI, P14 monochrome contract |
| `browser/` | Playwright end-to-end tests (need a running dev server, see `docs/PLAYWRIGHT_SETUP.md`) |
| `manual/` | Standalone HTML harnesses for the `assets/` JS renderers |

Run the fast suites with `uv run --group dev python -m pytest tests/ --ignore=tests/browser`.
