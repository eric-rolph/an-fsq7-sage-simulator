"""
Light Gun Target Selection Component

Implements the authentic SAGE light gun metaphor:
1. Press 'D' to arm light gun → crosshair appears
2. Click on radar track → target selected
3. Track info populates Track Detail panel
4. LAUNCH INTERCEPT button becomes enabled

This makes the light gun interaction obvious and satisfying.
"""

import reflex as rx
from typing import Optional
from ..state_model import Track, UIState
from . import panel_chrome


def crosshair_cursor() -> rx.Component:
    """SVG crosshair cursor when light gun is armed"""
    return rx.html(
        """
        <svg width="40" height="40" viewBox="0 0 40 40" style="position: fixed; pointer-events: none; z-index: 9999;">
            <circle cx="20" cy="20" r="15" fill="none" stroke="#D8DCD0" stroke-width="2" opacity="0.8"/>
            <line x1="20" y1="5" x2="20" y2="15" stroke="#D8DCD0" stroke-width="2" opacity="0.8"/>
            <line x1="20" y1="25" x2="20" y2="35" stroke="#D8DCD0" stroke-width="2" opacity="0.8"/>
            <line x1="5" y1="20" x2="15" y2="20" stroke="#D8DCD0" stroke-width="2" opacity="0.8"/>
            <line x1="25" y1="20" x2="35" y2="20" stroke="#D8DCD0" stroke-width="2" opacity="0.8"/>
            <circle cx="20" cy="20" r="2" fill="#D8DCD0" opacity="0.8"/>
        </svg>
        """
    )


def track_detail_panel(track: Optional[Track], armed: bool, on_launch=None, on_clear=None) -> rx.Component:
    """
    Track Detail Panel (DD CRT equivalent)
    Shows selected target information
    
    Args:
        on_launch: Callback when launch button clicked (callable or None)
        on_clear: Callback when clear button clicked (callable or None)
    """
    # Can't use Python if with Vars - use rx.cond instead
    return rx.cond(
        track != None,
        _track_detail_content(track, armed, on_launch=on_launch, on_clear=on_clear),
        rx.box(
            panel_chrome.legend_plate("TARGET DETAIL"),
            rx.box(
                rx.text(
                    rx.cond(armed, "LIGHT GUN ARMED - SELECT TARGET", "NO TARGET SELECTED"),
                    color=rx.cond(armed, "#F2A93B", "#8B949C"),
                    font_size="0.9rem",
                    text_align="center",
                    font_style="italic",
                ),
                padding="2rem",
                border="1px dashed #2C353D",
                border_radius="4px",
                role="status",
                aria_live="polite",
            ),
            padding="1rem",
            background="#101725",
            border="1px solid #1F262C",
            border_radius="4px",
            role="region",
            aria_label="Target detail panel",
        )
    )


def _track_detail_content(track: Track | None, armed: bool, on_launch=None, on_clear=None) -> rx.Component:
    """Helper function for track detail content when track exists"""
    # Color coding by hostility - can't use dict.get() with Vars, use rx.match instead
    type_color = rx.match(
        track.track_type,
        ("hostile", "#E04438"),
        ("friendly", "#D8DCD0"),
        ("unknown", "#F2A93B"),
        ("missile", "#E8B0A8"),
        "#8B949C"  # default
    )
    
    threat_color = rx.match(
        track.threat_level,
        ("CRITICAL", "#E04438"),
        ("HIGH", "#F2A93B"),
        ("MEDIUM", "#F2A93B"),
        ("LOW", "#8B949C"),
        ("NONE", "#D8DCD0"),
        "#8B949C"  # default
    )
    
    return rx.box(
        # Header with track ID
        rx.hstack(
            panel_chrome.legend_plate("TARGET DETAIL"),
            rx.badge("SELECTED", color_scheme="green"),
            justify="between",
            width="100%",
            margin_bottom="1rem",
        ),
        
        # Track ID and Type
        rx.box(
            rx.hstack(
                rx.text("ID:", font_weight="bold", color="#D8DCD0", width="60px"),
                rx.text(
                    track.id,
                    font_family="'IBM Plex Mono', 'Courier New', monospace",
                    color="#F2A93B",
                    font_size="1.2rem",
                ),
                spacing="2",
            ),
            rx.hstack(
                rx.text("TYPE:", font_weight="bold", color="#D8DCD0", width="60px"),
                rx.badge(
                    track.track_type.upper(),
                    color_scheme=rx.cond(track.track_type == "hostile", "red", "green"),
                    font_size="0.9rem",
                ),
                spacing="2",
            ),
            spacing="3",
            margin_bottom="1rem",
        ),
        
        # Telemetry data
        rx.grid(
            # Altitude
            rx.box(
                rx.text("ALTITUDE", font_size="0.8rem", color="#8B949C"),
                rx.text(
                    f"{track.altitude:,} ft",
                    font_family="'IBM Plex Mono', 'Courier New', monospace",
                    color="#8B949C",
                    font_size="1.1rem",
                ),
            ),
            # Speed
            rx.box(
                rx.text("SPEED", font_size="0.8rem", color="#8B949C"),
                rx.text(
                    f"{track.speed:.0f} kts",
                    font_family="'IBM Plex Mono', 'Courier New', monospace",
                    color="#8B949C",
                    font_size="1.1rem",
                ),
            ),
            # Heading
            rx.box(
                rx.text("HEADING", font_size="0.8rem", color="#8B949C"),
                rx.text(
                    f"{track.heading:.0f}°",
                    font_family="'IBM Plex Mono', 'Courier New', monospace",
                    color="#8B949C",
                    font_size="1.1rem",
                ),
            ),
            # Threat level
            rx.box(
                rx.text("THREAT", font_size="0.8rem", color="#8B949C"),
                rx.badge(
                    track.threat_level,
                    color_scheme=rx.match(
                        track.threat_level,
                        ("CRITICAL", "red"),
                        ("HIGH", "red"),
                        "yellow"  # default for MEDIUM, LOW, NONE
                    ),
                    font_size="0.9rem",
                ),
            ),
            columns="2",
            spacing="4",
            margin_bottom="1rem",
        ),
        
        # Position data
        rx.box(
            rx.text("POSITION", font_size="0.8rem", color="#8B949C", margin_bottom="0.25rem"),
            rx.text(
                f"X: {track.x:.3f}  Y: {track.y:.3f}",
                font_family="'IBM Plex Mono', 'Courier New', monospace",
                color="#8B949C",
                font_size="0.9rem",
            ),
            margin_bottom="1rem",
        ),
        
        # Velocity vector
        rx.box(
            rx.text("VELOCITY", font_size="0.8rem", color="#8B949C", margin_bottom="0.25rem"),
            rx.text(
                f"VX: {track.vx:.4f}  VY: {track.vy:.4f}",
                font_family="'IBM Plex Mono', 'Courier New', monospace",
                color="#8B949C",
                font_size="0.9rem",
            ),
            margin_bottom="1rem",
        ),
        
        # Special: Missile countdown
        rx.cond(
            (track.track_type == "missile") & (track.t_minus != None),
            rx.box(
                rx.text("TIME TO IMPACT", font_size="0.8rem", color="#E04438", margin_bottom="0.25rem"),
                rx.text(
                    f"T-{track.t_minus:.1f}s",
                    font_family="'IBM Plex Mono', 'Courier New', monospace",
                    color="#E04438",
                    font_size="1.5rem",
                    font_weight="bold",
                ),
                padding="0.5rem",
                background="#3B2724",
                border="1px solid #E04438",
                border_radius="4px",
                text_align="center",
                margin_bottom="1rem",
            ),
            rx.box(),
        ),
        
        # Action buttons
        rx.vstack(
            rx.button(
                "LAUNCH INTERCEPT",
                on_click=on_launch if on_launch else lambda: None,
                background="#2C353D",
                color="#D8DCD0",
                border="2px solid #1F262C",
                width="100%",
                size="3",
                # disabled: TODO - Can't use Python comparison (track.track_type == "friendly")
                _hover={"background": "#2F4230"},
            ),
            rx.button(
                "CLEAR SELECTION",
                on_click=on_clear if on_clear else lambda: None,
                background="#3B2724",
                color="#E04438",
                border="1px solid #E04438",
                width="100%",
                size="2",
                _hover={"background": "#4A2622"},
            ),
            spacing="2",
            width="100%",
        ),
        
        padding="1rem",
        background="#101725",
        border="2px solid #1F262C",
        border_radius="4px",
    )


def light_gun_status_indicator(armed: bool, selected_id: Optional[str]) -> rx.Component:
    """Small status indicator for light gun state"""
    if armed and not selected_id:
        return rx.hstack(
            rx.box(
                width="10px",
                height="10px",
                background="#F2A93B",
                border_radius="50%",
                animation="pulse 1s infinite",
            ),
            rx.text(
                "LIGHT GUN ARMED",
                color="#F2A93B",
                font_size="0.9rem",
                font_weight="bold",
            ),
            spacing="2",
            padding="0.5rem 1rem",
            background="#3B3326",
            border="1px solid #F2A93B",
            border_radius="4px",
        )
    elif selected_id:
        return rx.hstack(
            rx.box(
                width="10px",
                height="10px",
                background="#2F4230",
                border_radius="50%",
            ),
            rx.text(
                f"TARGET {selected_id} SELECTED",
                color="#D8DCD0",
                font_size="0.9rem",
                font_weight="bold",
            ),
            spacing="2",
            padding="0.5rem 1rem",
            background="#2C353D",
            border="1px solid #1F262C",
            border_radius="4px",
        )
    else:
        return rx.box()


def light_gun_controls(on_arm=None) -> rx.Component:
    """Control panel for light gun
    
    Args:
        on_arm: Callback for ARM LIGHT GUN button
    """
    return rx.box(
        panel_chrome.legend_plate("LIGHT GUN"),
        
        rx.vstack(
            # Arm/Disarm button
            rx.button(
                "ARM LIGHT GUN (D)",
                on_click=on_arm if on_arm else lambda: None,
                background="#2C353D",
                color="#D8DCD0",
                border="2px solid #1F262C",
                width="100%",
                size="3",
                _hover={"background": "#2F4230"},
                aria_label="Arm light gun target selector. Keyboard shortcut: D key",
                aria_pressed="false",
            ),
            
            # Instructions
            rx.box(
                rx.text(
                    "INSTRUCTIONS:",
                    font_weight="bold",
                    color="#D8DCD0",
                    font_size="0.85rem",
                    margin_bottom="0.25rem",
                ),
                rx.text(
                    "1. Press 'D' or click ARM button",
                    color="#8B949C",
                    font_size="0.8rem",
                ),
                rx.text(
                    "2. Crosshair appears over scope",
                    color="#8B949C",
                    font_size="0.8rem",
                ),
                rx.text(
                    "3. Click on radar target",
                    color="#8B949C",
                    font_size="0.8rem",
                ),
                rx.text(
                    "4. Target info displays below",
                    color="#8B949C",
                    font_size="0.8rem",
                ),
                padding="0.75rem",
                background="#46535E",
                border="1px solid #2C353D",
                border_radius="4px",
            ),
            
            spacing="3",
            width="100%",
        ),
        
        padding="1rem",
        background="#101725",
        border="1px solid #1F262C",
        border_radius="4px",
    )


# Keyboard handler script (to be injected into page)
LIGHT_GUN_KEYBOARD_SCRIPT = """
<script>
document.addEventListener('keydown', function(e) {
    if (e.key === 'd' || e.key === 'D') {
        // Trigger light gun toggle
        // TODO: Send event to Reflex backend
        console.log('Light gun toggle requested');
    }
    if (e.key === 'Escape') {
        // Clear selection
        // TODO: Send event to Reflex backend
        console.log('Clear selection requested');
    }
});
</script>
"""
