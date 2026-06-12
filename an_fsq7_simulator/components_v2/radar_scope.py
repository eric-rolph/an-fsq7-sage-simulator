"""
Radar scope page styling (GLASS material).

The scope itself is rendered by assets/crt_radar.js (P14 cascade
phosphor, monochrome orange persistence, shape-based symbology). This
module contributes only the surrounding CSS: canvas glow, light-gun
cursor, and the Blue Room ambient lighting that SAGE direction centers
were famous for.

The legacy in-Python green renderer that used to live here (color-coded
tracks, pre-P14) was never injected into the page and was removed in
the palette-token migration; see git history if archaeology calls.
"""

# CSS for radar scope container
RADAR_SCOPE_CSS = """
<style>
/* Blue room ambient lighting (SAGE authentic environment) */
#radar-scope-canvas {
    image-rendering: crisp-edges;
    image-rendering: -moz-crisp-edges;
    image-rendering: -webkit-crisp-edges;
    cursor: crosshair;
    /* P14 phosphor orange glow on hover */
    box-shadow: 0 0 15px rgba(255, 180, 100, 0.2);
}

#radar-scope-canvas:hover {
    /* Enhanced P14 orange glow on hover */
    box-shadow: 0 0 25px rgba(255, 180, 100, 0.4);
}

/* Blue room indirect lighting simulation */
body {
    background: radial-gradient(circle at center,
        rgba(30, 50, 100, 0.15),
        rgba(10, 20, 50, 0.3));
}

/* Blue ambient glow on control panels */
.rx-Box, .rx-Flex {
    box-shadow: 0 0 10px rgba(80, 120, 200, 0.1);
}

/* Crosshair cursor when light gun armed */
.lightgun-armed #radar-scope-canvas {
    cursor: crosshair;
}

/* Animation for track selection pulse */
@keyframes pulse-ring {
    0% { r: 8; opacity: 1; }
    100% { r: 20; opacity: 0; }
}
</style>
"""
