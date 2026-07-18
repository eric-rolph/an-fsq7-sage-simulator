"""
Design tokens for the AN/FSQ-7 simulator chrome.

The visual system is built on three materials, drawn from the real SAGE
direction centers (the "Blue Rooms"):

GLASS — emissive CRT surfaces. Monochrome P14 phosphor: a blue-white
    flash at the beam strike decaying into long orange persistence.
    Symbology differentiates by SHAPE, never color (enforced by
    tests/design_language/test_p14_monochrome.py). Glass colors live
    mostly in assets/crt_radar.js and components_v2/radar_scope.py.

PANEL — everything around the glass: blue-gray painted console steel
    with engraved legend plates. Panels are NOT emissive: no glows, no
    neon borders. Text is engraved legend, not colored status.

LAMPS — color belongs to lamps, not text. Backlit incandescent
    pushbuttons and indicator lamps carry status: amber (attention/
    armed), red (alarm), green (run/ok), warm white (info). A *_DIM
    variant is the backlit button face; *_TINT is the faint wash a lit
    lamp throws on surrounding steel.

PAPER — teleprinter output (reports, debriefs): warm stock, dark ink.

The design test tests/design_language/test_theme_tokens.py enforces
that component chrome only uses colors from ALLOWED_COLORS. To add a
color, add it here, deliberately.
"""

# ---------------------------------------------------------------- glass
GLASS_BLACK = "#050505"   # Tube face
P14_STRIKE = "#C9D6F2"    # Blue-white excitation flash (cascade phosphor)
P14_PERSIST = "#FFB464"   # Orange persistence (rgb(255, 180, 100))

# ---------------------------------------------------------------- panel
PANEL_ROOM = "#101725"     # Page background — the dark Blue Room
PANEL_FACE = "#46535E"     # Console panel faces
PANEL_FACE_HOVER = "#3E4953"
PANEL_RECESS = "#2C353D"   # Wells, inputs, unlit buttons, legend plates
PANEL_EDGE = "#1F262C"     # Borders, dividers, deepest recess
PANEL_LEGEND = "#D8DCD0"   # Primary engraved legend text
PANEL_LEGEND_DIM = "#8B949C"  # Secondary legend text

# ---------------------------------------------------------------- lamps
LAMP_AMBER = "#F2A93B"
LAMP_AMBER_DIM = "#5C4A22"   # Backlit amber button face
LAMP_AMBER_TINT = "#3B3326"  # Faint amber wash on steel
LAMP_AMBER_TEXT = "#F2D8A0"  # Legend on an amber-lit face
LAMP_RED = "#E04438"
LAMP_RED_DIM = "#4A2622"
LAMP_RED_TINT = "#3B2724"
LAMP_RED_TEXT = "#E8B0A8"
LAMP_GREEN = "#6FBF73"
LAMP_GREEN_DIM = "#2F4230"
LAMP_GREEN_TINT = "#28332A"
LAMP_WHITE = "#EFE8D8"
LAMP_OFF = "#39322C"         # Unlit filament well

# ---------------------------------------------------------------- paper
PAPER_STOCK = "#EDE6D6"
PAPER_INK = "#2A2620"

# ----------------------------------------------------------- typography
# Three materials, three voices. IBM Plex is the thematically perfect
# free family — IBM built the AN/FSQ-7. Loaded via Google Fonts in
# interactive_sage.py (rx.App stylesheets).
FONT_LEGEND = "'IBM Plex Sans Condensed', 'Arial Narrow', sans-serif"  # engraved panel legends
FONT_MONO = "'IBM Plex Mono', 'Courier New', monospace"  # teletype / readouts
# Glass keeps the 5x7 dot-matrix character generator (assets/dot_matrix_font.js)

# Engraved glyphs the chrome may use. Anything pictographic (emoji)
# breaks the console fiction; these render monochrome text-presentation
# and read as engraved geometry or period symbols.
# Enforced by tests/design_language/test_engraved_chrome.py.
ALLOWED_GLYPHS = set("✓✗✕⚠◉◆►▲▼▸•■●○△▽◇⬟♪→⊕◎⌖")

# Every color the panel chrome may use. The guardrail test normalizes
# hex literals found in component sources and asserts membership here.
ALLOWED_COLORS = {
    c.lower()
    for c in (
        GLASS_BLACK, P14_STRIKE, P14_PERSIST,
        PANEL_ROOM, PANEL_FACE, PANEL_FACE_HOVER, PANEL_RECESS,
        PANEL_EDGE, PANEL_LEGEND, PANEL_LEGEND_DIM,
        LAMP_AMBER, LAMP_AMBER_DIM, LAMP_AMBER_TINT, LAMP_AMBER_TEXT,
        LAMP_RED, LAMP_RED_DIM, LAMP_RED_TINT, LAMP_RED_TEXT,
        LAMP_GREEN, LAMP_GREEN_DIM, LAMP_GREEN_TINT,
        LAMP_WHITE, LAMP_OFF,
        PAPER_STOCK, PAPER_INK,
        "#000000",  # true black: scrims and shadow colors only
        "#111111",  # CRT bezel radial tone (glass-side CSS)
    )
}

# rgb() / rgba() tuples the chrome may use (any alpha). Mostly the
# tokens above in translucent form, plus the Blue Room ambient tints
# and the P14 phosphor used by glass-side CSS.
ALLOWED_RGB_TUPLES = {
    (0, 0, 0),         # scrims, scanlines, shadows
    (255, 180, 100),   # P14 persistence glow (glass)
    (20, 24, 29),      # PANEL_ROOM overlay
    (47, 66, 48),      # LAMP_GREEN_DIM wash
    (44, 53, 61),      # PANEL_RECESS tint
    (111, 191, 115),   # LAMP_GREEN edge
    (242, 169, 59),    # LAMP_AMBER edge/tint
    (224, 68, 56),     # LAMP_RED edge/tint
    (239, 232, 216),   # LAMP_WHITE edge
    (216, 220, 208),   # PANEL_LEGEND translucent
    (139, 148, 156),   # PANEL_LEGEND_DIM translucent
    (30, 50, 100),     # Blue Room ambient (glass-side CSS)
    (10, 20, 50),      # Blue Room ambient (glass-side CSS)
    (80, 120, 200),    # Blue Room panel wash (glass-side CSS)
}
