"""
Vacuum Tube Maintenance Mini-Game Component

Adds maintenance dimension to simulation:
- 8x8 grid of vacuum tubes
- Tubes degrade over time (ok → degrading → failed)
- Failed tubes cause performance penalties
- Click-to-replace interaction with animations
- Visual feedback (blinking, color coding)
- System performance indicator

This ties maintenance to simulation performance, making it meaningful.
"""

import reflex as rx
from typing import List
from ..state_model import TubeState, MaintenanceState
from . import panel_chrome


def tube_status_indicator(tube: TubeState, on_click=None) -> rx.Component:
    """
    Single tube status indicator
    
    States:
    - ok (health > 0.7): Green ▓
    - degrading (health 0.3-0.7): Yellow ▒, dimming
    - failed (health = 0): Red ✗, blinking
    - warming_up: Blue animation
    """
    
    # Use rx.cond for all conditional values
    bg_color = rx.cond(
        tube.status == "failed", "#3B2724",
        rx.cond(tube.status == "degrading", "#3B3326",
        rx.cond(tube.status == "warming_up", "#3B3326", "#2C353D"))
    )
    border_color = rx.cond(
        tube.status == "failed", "#E04438",
        rx.cond(tube.status == "degrading", "#F2A93B",
        rx.cond(tube.status == "warming_up", "#EFE8D8", "#D8DCD0"))
    )
    symbol = rx.cond(
        tube.status == "failed", "✗",
        rx.cond(tube.status == "degrading", "▒",
        rx.cond(tube.status == "warming_up", "◌", "▓"))
    )
    text_color = rx.cond(
        tube.status == "failed", "#E04438",
        rx.cond(tube.status == "degrading", "#F2A93B",
        rx.cond(tube.status == "warming_up", "#EFE8D8", "#D8DCD0"))
    )
    animation = rx.cond(
        tube.status == "failed", "blink 0.5s infinite",
        rx.cond(tube.status == "degrading", "pulse 2s infinite",
        rx.cond(tube.status == "warming_up", "glow 1s infinite", "none"))
    )
    
    return rx.box(
        rx.text(
            symbol,
            font_size="1rem",
            color=text_color,
            font_family="'IBM Plex Mono', 'Courier New', monospace",
            font_weight="bold",
        ),
        width="32px",
        height="32px",
        display="flex",
        align_items="center",
        justify_content="center",
        background=bg_color,
        border=f"2px solid {border_color}",
        border_radius="4px",
        cursor=rx.cond((tube.status == "failed") | (tube.status == "degrading"), "pointer", "default"),
        transition="all 0.2s",
        animation=animation,
        on_click=on_click,
        custom_attrs={"data-tube-id": tube.id.to_string()},
    )


def tube_rack_grid(tubes: List[TubeState], on_replace_tube=None) -> rx.Component:
    """Interactive 16-tube rack bay wired to tube replacement."""
    return rx.flex(
        rx.foreach(
            tubes[:16],
            lambda tube: tube_status_indicator(
                tube,
                on_click=(lambda: on_replace_tube(tube.id)) if on_replace_tube is not None else None,
            ),
        ),
        wrap="wrap",
        spacing="1",
        max_width="220px",
    )


def tube_replacement_modal(tube: TubeState, show: bool, on_replace=None, on_cancel=None) -> rx.Component:
    """
    Modal dialog for tube replacement sequence
    Shows: Pull tube → Insert new → Warmup animation
    
    Args:
        tube: Tube to replace
        show: Whether to show modal
        on_replace: Callback for replace button
        on_cancel: Callback for cancel button
    """
    if not show:
        return rx.box()
    
    return rx.box(
        rx.box(
            panel_chrome.legend_plate(f"REPLACE TUBE {tube.id}"),
            
            rx.vstack(
                # Tube info
                rx.box(
                    rx.text("Current Status:", font_weight="bold", color="#8B949C"),
                    rx.text(
                        tube.status.upper(),
                        color="#E04438",
                        font_size="1.2rem",
                        font_family="'IBM Plex Mono', 'Courier New', monospace",
                    ),
                    rx.text(
                        f"Health: {tube.health * 100}%",
                        color="#E8B0A8",
                    ),
                    padding="1rem",
                    background="#3B2724",
                    border="1px solid #E04438",
                    border_radius="4px",
                    margin_bottom="1rem",
                ),
                
                # Replacement steps
                rx.box(
                    rx.text("REPLACEMENT PROCEDURE:", font_weight="bold", color="#D8DCD0", margin_bottom="0.5rem"),
                    rx.ordered_list(
                        rx.list_item("Power down circuit"),
                        rx.list_item("Pull failed tube from socket"),
                        rx.list_item("Insert new tube"),
                        rx.list_item("Power on and warm up (5 seconds)"),
                        color="#8B949C",
                        spacing="1",
                    ),
                    padding="1rem",
                    background="#46535E",
                    border="1px solid #1F262C",
                    border_radius="4px",
                    margin_bottom="1rem",
                ),
                
                # Action buttons
                rx.hstack(
                    rx.button(
                        "REPLACE TUBE",
                        on_click=on_replace if on_replace else lambda: None,
                        background="#2C353D",
                        color="#D8DCD0",
                        border="2px solid #1F262C",
                        size="3",
                        _hover={"background": "#2F4230"},
                    ),
                    rx.button(
                        "CANCEL",
                        on_click=on_cancel if on_cancel else lambda: None,
                        background="#3B2724",
                        color="#E04438",
                        border="1px solid #E04438",
                        size="2",
                        _hover={"background": "#4A2622"},
                    ),
                    spacing="2",
                ),
                
                spacing="3",
                width="100%",
            ),
            
            max_width="500px",
            padding="2rem",
            background="#101725",
            border="3px solid #E04438",
            border_radius="8px",
            box_shadow="none",
        ),
        
        # Modal overlay
        position="fixed",
        top="0",
        left="0",
        width="100vw",
        height="100vh",
        display="flex",
        align_items="center",
        justify_content="center",
        background="rgba(0,0,0,0.8)",
        z_index="1000",
    )


def performance_gauge(performance: float) -> rx.Component:
    """
    Visual gauge showing system performance (0.0-1.0)
    Affected by failed tubes
    """
    # Use rx.cond for conditional color/status based on State Var
    color = rx.cond(
        performance >= 0.9, "#D8DCD0",
        rx.cond(
            performance >= 0.7, "#6FBF73",
            rx.cond(
                performance >= 0.5, "#F2A93B",
                rx.cond(
                    performance >= 0.3, "#F2A93B",
                    "#E04438"
                )
            )
        )
    )
    
    status = rx.cond(
        performance >= 0.9, "OPTIMAL",
        rx.cond(
            performance >= 0.7, "GOOD",
            rx.cond(
                performance >= 0.5, "DEGRADED",
                rx.cond(
                    performance >= 0.3, "POOR",
                    "CRITICAL"
                )
            )
        )
    )
    
    return rx.box(
        panel_chrome.legend_text("SYSTEM PERFORMANCE"),
        
        # Progress bar
        rx.box(
            rx.box(
                width=f"{performance * 100}%",
                height="100%",
                background=color,
                border_radius="4px",
                transition="all 0.3s",
            ),
            width="100%",
            height="30px",
            background="#1F262C",
            border="2px solid #2C353D",
            border_radius="4px",
            overflow="hidden",
            margin_bottom="0.5rem",
        ),
        
        # Status text
        rx.hstack(
            rx.text(
                f"{performance * 100:.1f}%",
                font_family="'IBM Plex Mono', 'Courier New', monospace",
                font_size="1.5rem",
                color=color,
                font_weight="bold",
            ),
            rx.badge(status, color_scheme=rx.cond(performance >= 0.9, "green", "red"), size="2"),
            justify="between",
            width="100%",
        ),
        
        padding="1rem",
        background="#101725",
        border="1px solid #1F262C",
        border_radius="4px",
    )


def tube_statistics(
    maintenance: MaintenanceState,
    ok_count=None,
    degrading_count=None,
    failed_count=None,
) -> rx.Component:
    """Live tube rack health counts (64 monitored tubes)."""
    ok_val = ok_count if ok_count is not None else 64
    deg_val = degrading_count if degrading_count is not None else 0
    fail_val = failed_count if failed_count is not None else 0

    return rx.box(
        panel_chrome.legend_text("TUBE RACK STATUS (64)"),
        rx.grid(
            rx.box(
                rx.text("OK", font_size="0.7rem", color="#8B949C"),
                rx.text(
                    ok_val,
                    font_family="'IBM Plex Mono', 'Courier New', monospace",
                    font_size="1.1rem",
                    color="#6FBF73",
                    font_weight="bold",
                ),
            ),
            rx.box(
                rx.text("WEAR", font_size="0.7rem", color="#8B949C"),
                rx.text(
                    deg_val,
                    font_family="'IBM Plex Mono', 'Courier New', monospace",
                    font_size="1.1rem",
                    color="#F2A93B",
                    font_weight="bold",
                ),
            ),
            rx.box(
                rx.text("FAILED", font_size="0.7rem", color="#8B949C"),
                rx.text(
                    fail_val,
                    font_family="'IBM Plex Mono', 'Courier New', monospace",
                    font_size="1.1rem",
                    color="#E04438",
                    font_weight="bold",
                ),
            ),
            columns="3",
            spacing="2",
            width="100%",
        ),
        padding="0.6rem",
        background="#101725",
        border="1px solid #1F262C",
        border_radius="4px",
    )


def tube_maintenance_panel(
    maintenance: MaintenanceState,
    on_replace_tube=None,
    ok_count=None,
    degrading_count=None,
    failed_count=None,
) -> rx.Component:
    """Interactive tube maintenance panel wired to live rack state."""
    return rx.box(
        performance_gauge(1.0 - maintenance.performance_penalty),
        rx.divider(margin_y="0.5rem"),
        tube_statistics(
            maintenance,
            ok_count=ok_count,
            degrading_count=degrading_count,
            failed_count=failed_count,
        ),
        rx.divider(margin_y="0.5rem"),
        rx.box(
            panel_chrome.legend_text("TUBE BAY (CLICK TO REPLACE)"),
            tube_rack_grid(maintenance.tubes, on_replace_tube=on_replace_tube),
            padding="0.5rem",
            background="#101725",
            border="1px solid #1F262C",
            border_radius="4px",
        ),
        padding="0.65rem",
        background="#101725",
        border="1px solid #1F262C",
        border_radius="6px",
        width="100%",
    )


# CSS animations for tube states
TUBE_ANIMATIONS_CSS = """
<style>
@keyframes blink {
    0%, 50% { opacity: 1; }
    51%, 100% { opacity: 0.3; }
}

@keyframes pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.6; }
}

@keyframes glow {
    0%, 100% { box-shadow: 0 0 5px rgba(242,169,59,0.3); }
    50% { box-shadow: 0 0 15px rgba(242,169,59,0.7); }
}
</style>
"""
