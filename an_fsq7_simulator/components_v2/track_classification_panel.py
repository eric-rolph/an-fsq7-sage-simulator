"""
Track Classification Panel

Manual track classification UI for uncorrelated tracks.
Supports Ada's learning objective: Understanding detect → correlate → classify workflow.

Design Principles:
- Shows why auto-correlation failed (system transparency)
- Provides clear classification options (hostile/friendly/unknown/ignore)
- Gives immediate visual feedback on radar scope (meaningful play)
- Mirrors real SAGE operator workflow (cognitive fidelity)
"""

import reflex as rx
from typing import Optional

from . import panel_chrome


def track_classification_panel(
    track_id: str = "",
    track_type: str = "unknown",
    correlation_state: str = "uncorrelated",
    confidence_level: str = "unknown",
    altitude: int = 0,
    speed: int = 0,
    heading: int = 0,
    x: float = 0.0,
    y: float = 0.0,
    on_classify_hostile = None,
    on_classify_friendly = None,
    on_classify_unknown = None,
    on_ignore = None,
    on_close = None,
    iff_status: str = "unchallenged",
    on_challenge_iff = None,
    height_text: str = "",
    height_status: str = "unknown",
    position_text: str = "",
    on_request_height = None,
    crosstell_status: str = "none",
    on_request_crosstell = None,
) -> rx.Component:
    """
    Track classification panel for manual correlation override.
    
    Appears when operator clicks uncorrelated track with light gun.
    Provides context and classification options.
    
    Args:
        track_id: Track identifier
        track_type: Current classification
        correlation_state: uncorrelated/correlating/correlated
        confidence_level: low/medium/high/unknown
        altitude: Track altitude in feet
        speed: Track speed in knots
        heading: Track heading in degrees
        x, y: Track position (normalized 0-1)
        on_classify_*: Event handlers for classification
        on_close: Handler for closing panel
    """
    
    # Determine why correlation failed (using rx.cond for Reflex Var compatibility)
    correlation_issue_text = rx.cond(
        speed > 600,
        "Velocity exceeds auto-correlation limits (>600 kts) - Possible Missile",
        rx.cond(
            altitude > 60000,
            "Altitude exceeds auto-correlation limits (>60k ft) - High Altitude Intruder",
            rx.cond(
                track_type == "unknown",
                "No IFF transponder response detected - Identification required",
                "Ambiguous radar return signature - Manual correlation required"
            )
        )
    )
    
    return rx.box(
        # Header
        rx.hstack(
            panel_chrome.legend_plate(f"CLASSIFY TRACK {track_id}"),
            rx.button(
                "✕",
                on_click=on_close,
                size="2",
                variant="ghost",
                color="#6FBF73",
                cursor="pointer",
            ),
            justify="between",
            width="100%",
            padding_bottom="1em",
            border_bottom="1px solid rgba(111,191,115,0.3)",
        ),
        
        # Correlation Status
        rx.vstack(
            panel_chrome.legend_text("CORRELATION STATUS"),
            rx.hstack(
                rx.box(
                    width="12px",
                    height="12px",
                    border_radius="50%",
                    background=rx.cond(
                        correlation_state == "uncorrelated",
                        "#F2A93B",
                        rx.cond(
                            correlation_state == "correlating",
                            "#F2A93B",
                            "#6FBF73"
                        )
                    ),
                    box_shadow="none",
                ),
                rx.text(
                    correlation_state.upper(),
                    color="#F2A93B",
                    font_family="'IBM Plex Mono', 'Courier New', monospace",
                ),
                align_items="center",
            ),
            rx.text(
                f"Confidence: {confidence_level.upper()}",
                color="#6FBF73",
                font_family="'IBM Plex Mono', 'Courier New', monospace",
                font_size="0.85em",
            ),
            align_items="start",
            spacing="2",
            padding_y="1em",
        ),
        
        # Correlation Issue
        rx.box(
            rx.box(
                panel_chrome.legend_text("WHY AUTO-CORRELATION FAILED:"),
                margin_bottom="0.5em",
            ),
            rx.text(
                correlation_issue_text,
                color="#F2A93B",
                font_family="'IBM Plex Mono', 'Courier New', monospace",
                font_size="0.85em",
                line_height="1.4",
            ),
            padding="1em",
            background="rgba(242, 169, 59, 0.1)",
            border="1px solid rgba(242, 169, 59, 0.3)",
            border_radius="4px",
            margin_bottom="1em",
        ),
        
        # Track Data
        rx.vstack(
            panel_chrome.legend_text("TRACK DATA"),
            rx.grid(
                rx.text("Altitude:", color="#6FBF73", font_family="'IBM Plex Mono', 'Courier New', monospace", font_size="0.85em"),
                rx.text(height_text, color="#6FBF73", font_family="'IBM Plex Mono', 'Courier New', monospace", font_size="0.85em"),
                rx.text("Speed:", color="#6FBF73", font_family="'IBM Plex Mono', 'Courier New', monospace", font_size="0.85em"),
                rx.text(f"{speed} kts", color="#6FBF73", font_family="'IBM Plex Mono', 'Courier New', monospace", font_size="0.85em"),
                rx.text("Heading:", color="#6FBF73", font_family="'IBM Plex Mono', 'Courier New', monospace", font_size="0.85em"),
                rx.text(f"{heading}°", color="#6FBF73", font_family="'IBM Plex Mono', 'Courier New', monospace", font_size="0.85em"),
                rx.text("Position:", color="#6FBF73", font_family="'IBM Plex Mono', 'Courier New', monospace", font_size="0.85em"),
                rx.text(position_text, color="#6FBF73", font_family="'IBM Plex Mono', 'Courier New', monospace", font_size="0.85em"),
                columns="2",
                spacing="2",
                width="100%",
            ),
            align_items="start",
            spacing="2",
            padding_y="1em",
            border_top="1px solid rgba(111,191,115,0.2)",
        ),
        
        # IFF interrogation: identification evidence, with real latency.
        # Real weapons directors challenged IFF before declaring - skipping
        # this step is how airliners get shot down.
        rx.vstack(
            panel_chrome.legend_text("IFF/SIF INTERROGATION"),
            rx.hstack(
                rx.text(
                    rx.match(
                        iff_status,
                        ("unchallenged", "NOT CHALLENGED"),
                        ("challenging", "INTERROGATING..."),
                        ("valid", "SQUAWKING VALID - FRIENDLY TRANSPONDER"),
                        ("invalid", "INVALID RESPONSE - WRONG CODES"),
                        ("no_response", "NO RESPONSE"),
                        ("denied_jamming", "DENIED - JAMMING ON BEARING"),
                        iff_status,
                    ),
                    color=rx.match(
                        iff_status,
                        ("valid", "#6FBF73"),
                        ("invalid", "#E04438"),
                        ("no_response", "#F2A93B"),
                        ("denied_jamming", "#E04438"),
                        ("challenging", "#F2D8A0"),
                        "#8B949C",
                    ),
                    font_family="'IBM Plex Mono', 'Courier New', monospace",
                    font_size="0.85rem",
                    font_weight="bold",
                ),
                rx.button(
                    "CHALLENGE IFF",
                    id="classify-iff-btn",
                    on_click=on_challenge_iff,
                    size="1",
                    background="#2C353D",
                    color="#D8DCD0",
                    border="1px solid #1F262C",
                    font_family="'IBM Plex Mono', 'Courier New', monospace",
                    cursor="pointer",
                    disabled=(iff_status == "challenging"),
                ),
                justify="between",
                width="100%",
                align="center",
            ),
            # Height finding: a round trip to a human at a remote site
            rx.hstack(
                rx.text(
                    "HEIGHT: " + height_text,
                    color=rx.cond(height_status == "known", "#6FBF73", "#8B949C"),
                    font_family="'IBM Plex Mono', 'Courier New', monospace",
                    font_size="0.85rem",
                    font_weight="bold",
                ),
                rx.button(
                    "REQUEST HEIGHT",
                    id="classify-height-btn",
                    on_click=on_request_height,
                    size="1",
                    background="#2C353D",
                    color="#D8DCD0",
                    border="1px solid #1F262C",
                    font_family="'IBM Plex Mono', 'Courier New', monospace",
                    cursor="pointer",
                    disabled=(height_status != "unknown"),
                ),
                justify="between",
                width="100%",
                align="center",
            ),
            # Crosstell: phone the FAA / adjacent sector for a flight plan
            rx.hstack(
                rx.text(
                    rx.match(
                        crosstell_status,
                        ("none", "FLIGHT PLAN: NOT CHECKED"),
                        ("checking", "FLIGHT PLAN: CHECKING..."),
                        ("plan_on_file", "FLIGHT PLAN ON FILE"),
                        ("no_plan", "NO FLIGHT PLAN"),
                        crosstell_status,
                    ),
                    color=rx.match(
                        crosstell_status,
                        ("plan_on_file", "#6FBF73"),
                        ("no_plan", "#F2A93B"),
                        ("checking", "#F2D8A0"),
                        "#8B949C",
                    ),
                    font_family="'IBM Plex Mono', 'Courier New', monospace",
                    font_size="0.85rem",
                    font_weight="bold",
                ),
                rx.button(
                    "CROSSTELL",
                    id="classify-crosstell-btn",
                    on_click=on_request_crosstell,
                    size="1",
                    background="#2C353D",
                    color="#D8DCD0",
                    border="1px solid #1F262C",
                    font_family="'IBM Plex Mono', 'Courier New', monospace",
                    cursor="pointer",
                    disabled=(crosstell_status != "none"),
                ),
                justify="between",
                width="100%",
                align="center",
            ),
            rx.text(
                "Evidence takes time - IFF 3-5s, height 8-14s, crosstell 6-12s. "
                "The contact keeps flying while you wait.",
                color="#8B949C",
                font_size="0.7rem",
                font_style="italic",
            ),
            align_items="start",
            spacing="1",
            width="100%",
            padding_y="0.75em",
            border_top="1px solid rgba(111,191,115,0.2)",
        ),

        # Classification Buttons
        rx.vstack(
            rx.box(
                panel_chrome.legend_text("MANUAL CLASSIFICATION"),
                margin_bottom="0.5em",
            ),
            rx.button(
                "HOSTILE",
                id="classify-hostile-btn",
                on_click=on_classify_hostile,
                width="100%",
                background="#3B2724",
                border="2px solid #E04438",
                color="#E04438",
                font_family="'IBM Plex Mono', 'Courier New', monospace",
                font_weight="bold",
                cursor="pointer",
                _hover={
                    "background": "#3B2724",
                    "box_shadow": "0 0 15px #E04438",
                },
                aria_label=f"Classify track {track_id} as hostile threat. Keyboard shortcut: H key",
                role="button",
            ),
            rx.button(
                "FRIENDLY",
                id="classify-friendly-btn",
                on_click=on_classify_friendly,
                width="100%",
                background="#28332A",
                border="2px solid #6FBF73",
                color="#6FBF73",
                font_family="'IBM Plex Mono', 'Courier New', monospace",
                font_weight="bold",
                cursor="pointer",
                _hover={
                    "background": "#28332A",
                    "box_shadow": "0 0 15px #6FBF73",
                },
                aria_label=f"Classify track {track_id} as friendly aircraft. Keyboard shortcut: F key",
                role="button",
            ),
            rx.button(
                "UNKNOWN",
                id="classify-unknown-btn",
                on_click=on_classify_unknown,
                width="100%",
                background="#3B3326",
                border="2px solid #F2A93B",
                color="#F2A93B",
                font_family="'IBM Plex Mono', 'Courier New', monospace",
                font_weight="bold",
                cursor="pointer",
                _hover={
                    "background": "#3B3326",
                    "box_shadow": "0 0 15px #F2A93B",
                },
                aria_label=f"Mark track {track_id} as unknown. Keyboard shortcut: U key",
                role="button",
            ),
            rx.button(
                "IGNORE TRACK",
                on_click=on_ignore,
                width="100%",
                background="rgba(139, 148, 156, 0.2)",
                border="1px solid #8B949C",
                color="#8B949C",
                font_family="'IBM Plex Mono', 'Courier New', monospace",
                cursor="pointer",
                _hover={
                    "background": "rgba(139, 148, 156, 0.3)",
                },
                aria_label=f"Ignore track {track_id} and remove from display",
                role="button",
            ),
            align_items="stretch",
            spacing="3",
            padding_top="1em",
            border_top="1px solid rgba(111,191,115,0.2)",
        ),
        
        # Panel styling
        position="fixed",
        right="30em",
        top="50%",
        transform="translateY(-50%)",
        width="350px",
        background="rgba(20,24,29,0.95)",
        border="2px solid #6FBF73",
        border_radius="8px",
        padding="1.5em",
        box_shadow="none",
        z_index="1000",
    )


def correlation_help_panel() -> rx.Component:
    """
    Help panel explaining correlation process (system transparency).
    Can be toggled on/off with ? key or help button.
    """
    return rx.box(
        rx.vstack(
            panel_chrome.legend_plate("TRACK CORRELATION"),
            rx.text(
                "The SAGE system automatically correlates raw radar returns into classified tracks using:",
                color="#6FBF73",
                font_family="'IBM Plex Mono', 'Courier New', monospace",
                font_size="0.9em",
                line_height="1.6",
            ),
            rx.vstack(
                rx.hstack(
                    rx.box(
                        "1",
                        width="24px",
                        height="24px",
                        border_radius="50%",
                        background="#2F4230",
                        color="#2A2620",
                        display="flex",
                        align_items="center",
                        justify_content="center",
                        font_weight="bold",
                    ),
                    rx.text(
                        "IFF Response - Identify Friend or Foe transponder signal",
                        color="#6FBF73",
                        font_family="'IBM Plex Mono', 'Courier New', monospace",
                        font_size="0.85em",
                    ),
                    align_items="center",
                    spacing="3",
                ),
                rx.hstack(
                    rx.box(
                        "2",
                        width="24px",
                        height="24px",
                        border_radius="50%",
                        background="#2F4230",
                        color="#2A2620",
                        display="flex",
                        align_items="center",
                        justify_content="center",
                        font_weight="bold",
                    ),
                    rx.text(
                        "Velocity Profile - Compare speed/altitude to known aircraft",
                        color="#6FBF73",
                        font_family="'IBM Plex Mono', 'Courier New', monospace",
                        font_size="0.85em",
                    ),
                    align_items="center",
                    spacing="3",
                ),
                rx.hstack(
                    rx.box(
                        "3",
                        width="24px",
                        height="24px",
                        border_radius="50%",
                        background="#2F4230",
                        color="#2A2620",
                        display="flex",
                        align_items="center",
                        justify_content="center",
                        font_weight="bold",
                    ),
                    rx.text(
                        "Flight Plan - Check against filed flight plans",
                        color="#6FBF73",
                        font_family="'IBM Plex Mono', 'Courier New', monospace",
                        font_size="0.85em",
                    ),
                    align_items="center",
                    spacing="3",
                ),
                spacing="3",
                width="100%",
                padding="1em 0",
            ),
            rx.text(
                "When auto-correlation fails, operators manually classify tracks using radar characteristics and tactical judgment.",
                color="#F2A93B",
                font_family="'IBM Plex Mono', 'Courier New', monospace",
                font_size="0.85em",
                line_height="1.6",
                padding="1em",
                background="#3B3326",
                border_left="3px solid #F2A93B",
            ),
            spacing="4",
            align_items="start",
        ),
        position="fixed",
        left="2em",
        bottom="2em",
        width="400px",
        background="rgba(20,24,29,0.95)",
        border="2px solid #6FBF73",
        border_radius="8px",
        padding="1.5em",
        box_shadow="none",
        z_index="900",
    )
