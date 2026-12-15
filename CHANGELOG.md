# Changelog

All notable changes to the AN/FSQ-7 SAGE Simulator will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

### Added

- [Radar Watch](docs/RADAR_WATCH.md) is the primary game. Compare two moving copies on the CRT, correct them with the light pen, align film and staff the direction center through nine photographic briefings. The crew and posting forecasts stay visible throughout play. Includes a separate daily deal and 25 intercom cues.
- [Dispatch Desk](docs/LIVE_WATCH.md), formerly Live Watch, remains available at `center/dispatch.html` with its original save and daily challenge.
- Moving reports, time-based requests, paired notices, saved display pictures, 30 voiced intercom lines and three shift endings.
- A crew roster with transfer times, a signature forecast, a shared work queue, four hands-on assignments, heat, limited drum space and five upgrades. The browser CPU runs a batch for every filing.

- Exercise North Star, a fictional 1963 command-post exercise with a round situation display, light pen, replay keys, 23 briefings, a voiced intercom and a shared watch board. Disputes, department calls and three-star ratings affect crew capacity across three watches.
- A computer desk that runs the repository’s array sum and copy examples in the browser. Trace tests compare both original and corrected runs against the Python simulator.
- Crew chief staffing proposals, keyboard shortcuts, saved callback decisions and browser tests covering the new desks on desktop and touch screens.

- Direction Center, a three-watch training simulation with a four-floor animated building,
  staff assignments, a duplex computer workload model, department calls and lasting improvements.
  Play the light pen and switchboard by hand or delegate both tasks to the crew.
- A shared home screen with separate progress for Direction Center and Night Shift.
  See the [field guide](docs/DIRECTION_CENTER.md) for controls, historical references and tests.
- Night Shift, a static browser game featuring six rescue shifts, a daily challenge,
  and Overtime waves. Route flights by drawing, tapping or keyboard. Replay up to
  eight seconds with the console's rewind control.
- Deterministic engine tests and a desktop and touch Playwright check. See
  [Night Shift](docs/NIGHT_SHIFT.md) for instructions.

### Changed
- **Engraved Chrome: emoji removed, legend plates, IBM Plex** (2026-06-12)
  - All ~40 pictographic emoji replaced with text legends or the
    engraved glyph set (`theme.ALLOWED_GLYPHS`); severity marks are now
    bare text-presentation glyphs (⚠ ✗ ✓), tips/hints are TIP:/HINT:
  - Panel titles converted to engraved legend plates and section
    headings to letterspaced legend text via the new
    `components_v2/panel_chrome.py` helpers (legend_plate, legend_text,
    lamp_dot)
  - Typography: IBM Plex Mono replaces Courier New (the old Google
    Fonts request for "Courier New" never resolved — Google doesn't
    host it); IBM Plex Sans Condensed for engraved legends; glass keeps
    the 5×7 dot-matrix character generator
  - Period copy: PAUSE→HOLD, END SCENARIO→END EXERCISE
  - New design test bans pictographic glyphs and U+FE0F outside the
    allowed engraved set
- **Visual System: Glass / Panel / Lamps / Paper** (2026-06-12)
  - New design-token module (`an_fsq7_simulator/theme.py`) replacing the
    accumulated ~37-color terminal-green chrome with the SAGE console
    material system: blue-gray panel steel with engraved legends,
    status carried by indicator-lamp colors (amber/red/green/white),
    P14 glass untouched
  - ~700 lines of chrome colors migrated; colored panel glows removed
    (panels are not emissive; lamps and CRTs are)
  - Network-station markers now P14 monochrome on the scope — type was
    already carried by symbol shape, color was redundant
  - Geographic overlay strokes on the scope corrected from legacy green
    to P14 orange; CRT bezel glow and tube docs corrected from P7 to P14
  - New design test enforces the token palette so the chrome cannot
    drift back into ad-hoc colors
  - Removed the dead pre-P14 green renderer (radar_inline_js.py and the
    unused RADAR_SCOPE_JAVASCRIPT/HTML constants)
  - docs/DESIGN.md updated: P14 cascade phosphor truth and the
    three-material system replace the stale "green for readability" era

### Added
- **Mission Debrief Scoring & Time Pressure** (2026-06-12)
  - Debrief panel now shows real data (was hardcoded placeholders) and
    is reachable: END SCENARIO button in simulation controls, plus
    automatic trigger when a timed scenario's engagement window expires
  - Detailed score breakdown: weighted detection/classification/
    intercept components, classification accuracy scored against ground
    truth captured at load/spawn time, adversity bonus (+3 per track
    classified while jammed/weather-obscured, capped at +15)
  - Scenario time limits (Scenario 7: 150s, 9: 240s, 10: 210s) with
    on-scope countdown, 30-second warning, and expiry learning moment
  - Misclassification learning moments name the tracks you got wrong

### Fixed
- Manual classification handlers crashed at runtime: five
  SystemMessage calls passed a nonexistent `level` argument (classify
  hostile/friendly/unknown, ignore track, launch intercept)

### Added (earlier)
- **Advanced Scenario Features: Weather & ECM** (2026-06-12)
  - `sim/weather.py`: drifting precipitation cells produce rain clutter;
    tracks inside heavy cells are obscured and require manual classification
  - `sim/ecm.py`: barrage jammers (fixed or riding an EW carrier track)
    deny IFF and degrade track confidence to LOW until jamming clears;
    destroying the carrier silences its jammer
  - Four new scenario event types: WEATHER_START/STOP, ECM_START/STOP
  - Three new scenarios: 8 Storm Front (intermediate), 9 ECM Corridor
    (advanced), 10 Combined Arms (expert)
  - Radar scope renders clutter speckle and jamming bearing strobes in
    authentic P14 monochrome; degraded contacts flicker scan-to-scan
  - 47 new tests (weather, ECM, environment events; 497 total)
- **Project Packaging & CI** (2026-06-12)
  - `pyproject.toml` with runtime deps and a dev dependency group, plus
    `uv.lock` — the documented `uv run ...` workflow now actually works
  - GitHub Actions workflow running the 450-test suite on push/PR
  - `tests/manual/` README for the standalone HTML visual harnesses

### Changed
- **Repo Cleanup** (2026-06-12)
  - Coverage/Hypothesis artifacts untracked; `.gitignore` reorganized
  - Root docs consolidated into `docs/` and `docs/archive/`
  - `docs/ARCHITECTURE.md` rewritten to describe the current code layout
    (old pre-refactor version archived)
  - `pytest.ini` folded into `pyproject.toml`; bare `pytest` now skips
    `tests/browser` by default (those need a running dev server)
  - Manual HTML test harnesses moved to `tests/manual/` with fixed
    asset paths

### Removed
- **Dead Code** (2026-06-12): `cpu_core_authentic.py`,
  `cpu_core_fractional.py`, `sage_programs_authentic.py`, root
  `scenarios.py`, `demo_sage.py`, `components_v2/performance_test.py`
  (~2,900 lines with zero live importers; recoverable from git history)

### Added (earlier)
- **Testing Infrastructure - Week 1 In Progress** (2025-11-17)
  - Pytest configuration with coverage reporting
  - 180 automated tests (76 unit, 73 simulation, 31 design_language)
  - Test fixtures for tracks, interceptors, scenarios
  - Unit tests:
    * CPU core (one's complement arithmetic, indexed addressing)
    * Light gun (selection logic, coordinate mapping)
    * Track correlation (state machine transitions)
    * Drum I/O (asynchronous field-based storage, status channels)
    * State model (Track, Interceptor, UIState, metrics) - NEW
  - Simulation tests:
    * Interceptor logic, scenarios, track physics
    * Sim_loop coordinator (power control, tick updates, target management) - NEW
    * Scenario events (event triggering, repeating events, factory functions) - NEW
  - Design language tests enforcing UI/display contracts:
    * Mode-free UI pattern (buttons disabled not hidden)
    * P14 monochrome display (shape-based symbology, no color coding)
    * Layout invariants (fixed panel positions, consistent structure)
  - 100% pass rate achieved (180/180 tests)
  - 16% code coverage (up from 8%, progressing toward 40% Week 1 goal)
  - High-impact coverage gains:
    * sim_loop.py: 15% → 94%
    * scenario_events.py: 0% → 79%
    * sim/models.py: 50% → 74%

---

## [1.0.0] - 2025-11-17

### Added

**Core Simulation (Priority 1-3)**
- Track correlation system with state machine (UNCORRELATED → CORRELATED)
- Interceptor assignment and launch capabilities
- System inspector overlay for debugging
- Light gun selection system with arm/select/clear workflow
- CPU core with authentic AN/FSQ-7 instruction set
- Drum I/O system for track persistence
- Real-time scenario simulation loop

**Scenarios & Events (Priority 4, 7)**
- 8 complete scenarios: Training, Heavy Load, Stealth, Waves, Intercept Demo, etc.
- Dynamic scenario events system (NEW_TRACK, SPEED_CHANGE, ALTITUDE_CHANGE, etc.)
- Performance metrics tracking (response time, classification accuracy, engagement success)
- Scenario debrief system with detailed analytics

**Display System (Priority 6)**
- P14 phosphor CRT simulation with authentic orange phosphor glow
- 2.5-second refresh cycle (historically accurate SAGE display drum timing)
- Phosphor persistence layer with continuous 60fps decay
- Vector-based track symbology (circles, squares, diamonds, triangles)
- Monochrome display (no color coding - historically accurate)
- Blue room ambient lighting simulation
- Geographic overlays (coastlines, range rings, SAGE stations)
- Network and station view with BOMARC/Nike site visualization

**Audio System (Priority 5)**
- Authentic 1950s radar sweep loop
- Track detection blips and correlation beeps
- Light gun click and selection sounds
- Intercept launch and hostile alerts
- System message beeps
- Volume controls (ambient, effects, alerts)

**User Interface (Priority 2, 3, 8)**
- Mode-free UI design (buttons disabled, not hidden)
- Track detail panel (right side, fixed layout)
- Interceptor assignment panel
- Track classification panel
- System messages panel with reactive updates
- Tube maintenance indicators
- Global action controls (ARM LIGHT GUN, LAUNCH INTERCEPT, CLEAR SELECTION)

**Developer Tools**
- Tutorial system with 8 interactive lessons
- Operator workflow guide
- System inspector with CPU trace
- Performance testing tools

### Technical Implementation

- **Frontend:** Reflex framework (Python → React)
- **Rendering:** Canvas 2D with JavaScript rendering loop
- **State Management:** Centralized Reflex state with event handlers
- **Data Injection:** Python → JSON → window globals → JavaScript
- **Package Manager:** UV (not conda/pip)

### Design Invariants

- **Mode-Free UI:** No hidden modes, buttons disabled when unavailable
- **Fixed Layout:** Detail panel always on right, action controls in bottom region
- **P14 Monochrome:** All symbology in orange phosphor, no color coding
- **Track Symbols:** Shape indicates type (circle=friendly, square=hostile, diamond=unknown, triangle=missile)
- **2.5-Second Refresh:** Computer updates display drum every 2.5 seconds (historically accurate)

### Documentation

- Complete user guide with operator workflows
- Architecture documentation
- Design philosophy and patterns
- Historical context and SAGE background
- Developer contribution guide
- Indexed addressing implementation notes
- High-fidelity emulation details

---

## [Unreleased]

### Planned Features

- Authentic tabular track display (Priority 8 completion)
- Multi-player support (multiple operator consoles)
- Historical scenarios (Cuban Missile Crisis, Berlin Airlift)
- SAGE command language interpreter
- Weather effects (rain clutter, storm cells)
- Accessibility improvements (keyboard navigation, screen reader support)

### Known Issues

- WebSocket warnings during hot reload (harmless, ignore)
- No automated test suite (manual testing only)
- Mobile/touch support limited (light gun requires mouse)

---

## Release Notes

### Version 1.0.0 - "Initial Release"

This release marks the completion of all 8 development priorities and represents a historically accurate simulation of the AN/FSQ-7 SAGE computer''s Situation Display console. The simulator faithfully reproduces the P14 phosphor CRT display, 2.5-second refresh cycle, vector symbology, and operator workflows used by Cold War air defense crews.

**Key Achievements:**
- ✅ All 8 development priorities complete
- ✅ 8 interactive scenarios with dynamic events
- ✅ Historically accurate P14 phosphor display
- ✅ Authentic 1950s audio design
- ✅ Complete operator workflows (detection → correlation → intercept)
- ✅ Comprehensive documentation (user guide, architecture, design)

**Target Audience:**
- Computer history enthusiasts
- Cold War researchers
- Aviation historians
- Software developers interested in historical computing
- Educators teaching computing history

**System Requirements:**
- Python 3.11+
- UV package manager
- Modern web browser (Chrome, Firefox, Edge, Safari)
- 4GB RAM minimum
- Audio output recommended

---

## Historical Context

The AN/FSQ-7 was the largest computer ever built (3 acres, 55,000 vacuum tubes) and served as the backbone of North American air defense from 1958-1983. This simulator preserves and educates about this remarkable Cold War technology.

**References:**
- SAGE Air Defense System (Wikipedia)
- Computer History Museum SAGE Collection
- MITRE Corporation SAGE Technical Reports
- MIT Lincoln Laboratory Archives

---

For more information, see:
- [README.md](README.md) - Feature overview
- [docs/USER_GUIDE.md](docs/USER_GUIDE.md) - Comprehensive user manual
- [docs/HISTORY.md](docs/HISTORY.md) - SAGE historical background
- [PROJECT_STATUS.md](docs/PROJECT_STATUS.md) - Current development status
