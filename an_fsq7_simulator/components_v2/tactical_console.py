"""Unified Docked Tactical Console & Contact Roster for AN/FSQ-7 SAGE Simulator.

Replaces the disjointed floating classification modal, multi-page workflow card,
and duplicate light-gun controls with one coherent right-hand tactical station
that NEVER occludes the radar scope, plus a clickable left-rail Contact Roster.
"""

from __future__ import annotations

import reflex as rx

from . import panel_chrome


def _mono(text, **kwargs) -> rx.Component:
    return rx.text(
        text,
        font_family="'IBM Plex Mono', 'Courier New', monospace",
        **kwargs,
    )


def contact_roster_panel(state_class) -> rx.Component:
    """Clickable live roster of tracks on the scope — alternate hook method to light gun."""

    def _track_row(track) -> rx.Component:
        is_sel = track.id == state_class.selected_track_id
        badge_color = rx.match(
            track.track_type,
            ("hostile", "#E04438"),
            ("missile", "#E04438"),
            ("friendly", "#6FBF73"),
            "#F2A93B",
        )
        type_label = rx.match(
            track.track_type,
            ("hostile", "HOS"),
            ("missile", "MSL"),
            ("friendly", "FRD"),
            "UNK",
        )
        return rx.box(
            rx.hstack(
                rx.box(
                    width="7px",
                    height="7px",
                    border_radius="50%",
                    background=badge_color,
                    flex_shrink="0",
                ),
                _mono(
                    track.id,
                    font_size="11px",
                    font_weight="bold",
                    color=rx.cond(is_sel, "#F2D8A0", "#D8DCD0"),
                ),
                rx.box(
                    _mono(type_label, font_size="9px", font_weight="bold", color=badge_color),
                    padding="1px 5px",
                    border=f"1px solid {badge_color}",
                    border_radius="3px",
                ),
                rx.spacer(),
                _mono(
                    f"{track.speed}kt",
                    font_size="10px",
                    color="#8B949C",
                ),
                rx.cond(
                    track.interceptor_assigned,
                    _mono("INT", font_size="9px", font_weight="bold", color="#6FBF73"),
                ),
                spacing="2",
                align="center",
                width="100%",
            ),
            on_click=lambda: state_class.hook_track_direct(track.id),
            padding="5px 8px",
            border_radius="4px",
            cursor="pointer",
            background=rx.cond(is_sel, "#3B3326", "#2C353D"),
            border=rx.cond(is_sel, "1px solid #F2A93B", "1px solid #1F262C"),
            _hover={"background": "#3E4953", "border_color": "#6FBF73"},
            width="100%",
        )

    return rx.box(
        rx.vstack(
            rx.hstack(
                panel_chrome.legend_text("ACTIVE TRACKS"),
                rx.spacer(),
                _mono(
                    state_class.active_track_count.to_string(),
                    font_size="11px",
                    font_weight="bold",
                    color="#F2A93B",
                ),
                width="100%",
                align="center",
            ),
            rx.cond(
                state_class.active_track_count > 0,
                rx.vstack(
                    rx.foreach(state_class.tracks, _track_row),
                    spacing="1",
                    width="100%",
                    max_height="170px",
                    overflow_y="auto",
                ),
                _mono("NO CONTACTS ON SCOPE", font_size="10px", color="#8B949C"),
            ),
            spacing="2",
            width="100%",
        ),
        padding="10px",
        background="#101725",
        border="1px solid #1F262C",
        border_radius="6px",
        width="100%",
    )


def interceptor_fleet_strip(state_class) -> rx.Component:
    """Live interceptor readiness & scramble strip always visible in right console."""

    def _fighter_row(fighter) -> rx.Component:
        status_color = rx.match(
            fighter.status,
            ("READY", "#6FBF73"),
            ("SCRAMBLING", "#F2A93B"),
            ("AIRBORNE", "#F2A93B"),
            ("INTERCEPTING", "#F2A93B"),
            ("ENGAGING", "#E04438"),
            ("RETURNING", "#EFE8D8"),
            "#8B949C",
        )
        can_assign = (
            (fighter.status == "READY")
            & (state_class.selected_track_id != "")
            & (
                (state_class.classifying_track_type == "hostile")
                | (state_class.classifying_track_type == "missile")
            )
        )
        has_target = (fighter.assigned_target_id != None) & (fighter.assigned_target_id != "")
        return rx.hstack(
            rx.vstack(
                rx.hstack(
                    _mono(fighter.id, font_size="11px", font_weight="bold", color="#D8DCD0", white_space="nowrap"),
                    _mono(fighter.aircraft_type, font_size="9px", color="#8B949C", white_space="nowrap"),
                    spacing="2",
                    align="center",
                ),
                rx.hstack(
                    _mono(fighter.status, font_size="9px", font_weight="bold", color=status_color),
                    _mono(f"FUEL {fighter.fuel_percent}%", font_size="9px", color="#8B949C"),
                    _mono(f"WPN {fighter.weapons_remaining}", font_size="9px", color="#8B949C"),
                    spacing="2",
                    align="center",
                ),
                spacing="0",
                align="start",
            ),
            rx.spacer(),
            rx.cond(
                can_assign,
                rx.button(
                    "SCRAMBLE",
                    on_click=lambda: state_class.scramble_specific_interceptor(fighter.id),
                    size="1",
                    color_scheme="amber",
                    cursor="pointer",
                    style={"font_family": "'IBM Plex Mono', monospace", "font_size": "10px"},
                ),
                rx.cond(
                    has_target,
                    _mono("→ " + fighter.assigned_target_id, font_size="10px", color="#F2A93B"),
                ),
            ),
            width="100%",
            align="center",
            padding="5px 8px",
            background="#2C353D",
            border="1px solid #1F262C",
            border_radius="4px",
        )

    return rx.box(
        rx.vstack(
            rx.hstack(
                panel_chrome.legend_text("INTERCEPTOR SQUADRON"),
                rx.spacer(),
                _mono(
                    state_class.ready_interceptors_count.to_string() + " READY",
                    font_size="10px",
                    font_weight="bold",
                    color="#6FBF73",
                ),
                width="100%",
                align="center",
            ),
            rx.vstack(
                rx.foreach(state_class.interceptors, _fighter_row),
                spacing="1",
                width="100%",
            ),
            spacing="2",
            width="100%",
        ),
        padding="10px",
        background="#101725",
        border="1px solid #1F262C",
        border_radius="6px",
        width="100%",
    )


def docked_tactical_console(state_class) -> rx.Component:
    """Single unified docked right-hand target dossier & action console.

    Replaces the floating classification modal, the separate workflow card,
    and the duplicate light-gun panel. Preserves all verification DOM IDs.
    """
    is_hostile = (state_class.classifying_track_type == "hostile") | (
        state_class.classifying_track_type == "missile"
    )
    has_selection = state_class.selected_track_id != ""

    idle_view = rx.vstack(
        rx.hstack(
            panel_chrome.legend_plate("TACTICAL CONSOLE"),
            rx.spacer(),
            rx.button(
                rx.cond(state_class.lightgun_armed, "GUN ARMED [D]", "ARM LIGHT GUN"),
                id="arm-lightgun-btn",
                on_click=state_class.toggle_lightgun_arm,
                size="1",
                color_scheme=rx.cond(state_class.lightgun_armed, "green", "gray"),
                cursor="pointer",
                style={"font_family": "'IBM Plex Mono', monospace", "font_size": "10px"},
            ),
            width="100%",
            align="center",
        ),
        rx.box(
            rx.vstack(
                _mono("CLICK ANY TRACK ON SCOPE OR ROSTER", font_size="11px", font_weight="bold", color="#F2D8A0"),
                _mono(
                    "Direct click hooks immediately. Use IFF [I], Height [E], and Crosstell [C] to verify before scrambling.",
                    font_size="10px",
                    color="#8B949C",
                    line_height="1.4",
                ),
                spacing="1",
                align="start",
            ),
            padding="10px",
            background="#2C353D",
            border="1px solid #46535E",
            border_radius="4px",
            width="100%",
        ),
        rx.grid(
            rx.box(
                _mono("CONTACTS", font_size="9px", color="#8B949C"),
                _mono(state_class.active_track_count.to_string(), font_size="20px", font_weight="bold", color="#D8DCD0"),
                padding="8px",
                background="#2C353D",
                border="1px solid #1F262C",
                border_radius="4px",
                text_align="center",
            ),
            rx.box(
                _mono("UNIDENTIFIED", font_size="9px", color="#8B949C"),
                _mono(state_class.unidentified_track_count.to_string(), font_size="20px", font_weight="bold", color="#F2A93B"),
                padding="8px",
                background="#2C353D",
                border="1px solid #1F262C",
                border_radius="4px",
                text_align="center",
            ),
            rx.box(
                _mono("HOSTILES", font_size="9px", color="#8B949C"),
                _mono(state_class.hostile_track_count.to_string(), font_size="20px", font_weight="bold", color="#E04438"),
                padding="8px",
                background="#2C353D",
                border="1px solid #1F262C",
                border_radius="4px",
                text_align="center",
            ),
            columns="3",
            spacing="2",
            width="100%",
        ),
        spacing="3",
        width="100%",
    )

    selected_view = rx.vstack(
        # Header with track id, light gun toggle, and clear button
        rx.hstack(
            panel_chrome.legend_plate("CLASSIFY TRACK " + state_class.selected_track_id),
            rx.spacer(),
            rx.button(
                rx.cond(state_class.lightgun_armed, "GUN ON", "ARM LIGHT GUN"),
                id="arm-lightgun-btn",
                on_click=state_class.toggle_lightgun_arm,
                size="1",
                variant="soft",
                color_scheme=rx.cond(state_class.lightgun_armed, "green", "gray"),
                cursor="pointer",
                style={"font_family": "'IBM Plex Mono', monospace", "font_size": "9px"},
            ),
            rx.button(
                "✕",
                on_click=state_class.close_classification_panel,
                size="1",
                variant="ghost",
                color="#8B949C",
                cursor="pointer",
                aria_label="Clear selection",
            ),
            width="100%",
            align="center",
        ),
        # Compact telemetry grid
        rx.grid(
            rx.box(
                _mono("SPEED", font_size="9px", color="#8B949C"),
                _mono(f"{state_class.classifying_speed} kts", font_size="12px", font_weight="bold", color="#D8DCD0"),
            ),
            rx.box(
                _mono("HDG", font_size="9px", color="#8B949C"),
                _mono(f"{state_class.classifying_heading}°", font_size="12px", font_weight="bold", color="#D8DCD0"),
            ),
            rx.box(
                _mono("SECTOR", font_size="9px", color="#8B949C"),
                _mono(state_class.classifying_position_text, font_size="11px", font_weight="bold", color="#D8DCD0"),
            ),
            rx.box(
                _mono("THREAT", font_size="9px", color="#8B949C"),
                _mono(
                    state_class.selected_track_city_eta,
                    font_size="11px",
                    font_weight="bold",
                    color="#F2A93B",
                ),
            ),
            columns="2",
            spacing="2",
            width="100%",
            padding="8px",
            background="#2C353D",
            border="1px solid #1F262C",
            border_radius="4px",
        ),
        # Evidence desk (IFF / Height / Crosstell)
        rx.vstack(
            panel_chrome.legend_text("EVIDENCE INTERROGATION"),
            # IFF row
            rx.hstack(
                _mono(
                    rx.match(
                        state_class.classifying_iff_status,
                        ("unchallenged", "IFF: NOT CHALLENGED"),
                        ("challenging", "IFF: INTERROGATING..."),
                        ("valid", "IFF: VALID FRIENDLY SQUAWK"),
                        ("invalid", "IFF: INVALID CODES"),
                        ("no_response", "IFF: NO RESPONSE"),
                        ("denied_jamming", "IFF: JAMMED"),
                        state_class.classifying_iff_status,
                    ),
                    font_size="10px",
                    font_weight="bold",
                    color=rx.match(
                        state_class.classifying_iff_status,
                        ("valid", "#6FBF73"),
                        ("invalid", "#E04438"),
                        ("no_response", "#F2A93B"),
                        ("denied_jamming", "#E04438"),
                        ("challenging", "#F2D8A0"),
                        "#8B949C",
                    ),
                ),
                rx.spacer(),
                rx.button(
                    "CHALLENGE IFF [I]",
                    id="classify-iff-btn",
                    on_click=state_class.challenge_iff,
                    size="1",
                    background="#46535E",
                    color="#D8DCD0",
                    border="1px solid #1F262C",
                    cursor="pointer",
                    disabled=(state_class.classifying_iff_status == "challenging"),
                    style={"font_family": "'IBM Plex Mono', monospace", "font_size": "10px"},
                ),
                width="100%",
                align="center",
            ),
            # Height row
            rx.hstack(
                _mono(
                    "ALT: " + state_class.classifying_height_text,
                    font_size="10px",
                    font_weight="bold",
                    color=rx.cond(state_class.classifying_height_status == "known", "#6FBF73", "#8B949C"),
                ),
                rx.spacer(),
                rx.button(
                    "HEIGHT [E]",
                    id="classify-height-btn",
                    on_click=state_class.request_height,
                    size="1",
                    background="#46535E",
                    color="#D8DCD0",
                    border="1px solid #1F262C",
                    cursor="pointer",
                    disabled=(state_class.classifying_height_status != "unknown"),
                    style={"font_family": "'IBM Plex Mono', monospace", "font_size": "10px"},
                ),
                width="100%",
                align="center",
            ),
            # Crosstell row
            rx.hstack(
                _mono(
                    rx.match(
                        state_class.classifying_crosstell_status,
                        ("none", "PLAN: NOT CHECKED"),
                        ("checking", "PLAN: CHECKING..."),
                        ("plan_on_file", "PLAN: ON FILE"),
                        ("no_plan", "PLAN: NO FLIGHT PLAN"),
                        state_class.classifying_crosstell_status,
                    ),
                    font_size="10px",
                    font_weight="bold",
                    color=rx.match(
                        state_class.classifying_crosstell_status,
                        ("plan_on_file", "#6FBF73"),
                        ("no_plan", "#F2A93B"),
                        ("checking", "#F2D8A0"),
                        "#8B949C",
                    ),
                ),
                rx.spacer(),
                rx.button(
                    "CROSSTELL [C]",
                    id="classify-crosstell-btn",
                    on_click=state_class.request_crosstell,
                    size="1",
                    background="#46535E",
                    color="#D8DCD0",
                    border="1px solid #1F262C",
                    cursor="pointer",
                    disabled=(state_class.classifying_crosstell_status != "none"),
                    style={"font_family": "'IBM Plex Mono', monospace", "font_size": "10px"},
                ),
                width="100%",
                align="center",
            ),
            spacing="2",
            width="100%",
            padding="8px",
            background="#2C353D",
            border="1px solid #1F262C",
            border_radius="4px",
        ),
        # Classification action buttons (always accessible for hooked track)
        rx.vstack(
            panel_chrome.legend_text("CLASSIFICATION"),
            rx.grid(
                rx.button(
                    "HOSTILE",
                    id="classify-hostile-btn",
                    on_click=state_class.classify_track_hostile,
                    size="2",
                    background=rx.cond(is_hostile, "#4A2622", "#3B2724"),
                    border="2px solid #E04438",
                    color="#E8B0A8",
                    cursor="pointer",
                    style={"font_family": "'IBM Plex Mono', monospace", "font_weight": "bold"},
                    aria_label="Classify track as hostile threat. Keyboard shortcut: H key",
                ),
                rx.button(
                    "FRIENDLY",
                    id="classify-friendly-btn",
                    on_click=state_class.classify_track_friendly,
                    size="2",
                    background=rx.cond(state_class.classifying_track_type == "friendly", "#2F4230", "#28332A"),
                    border="2px solid #6FBF73",
                    color="#D8DCD0",
                    cursor="pointer",
                    style={"font_family": "'IBM Plex Mono', monospace", "font_weight": "bold"},
                    aria_label="Classify track as friendly aircraft. Keyboard shortcut: F key",
                ),
                columns="2",
                spacing="2",
                width="100%",
            ),
            rx.grid(
                rx.button(
                    "UNKNOWN [U]",
                    id="classify-unknown-btn",
                    on_click=state_class.classify_track_unknown,
                    size="1",
                    variant="outline",
                    color_scheme="amber",
                    cursor="pointer",
                    style={"font_family": "'IBM Plex Mono', monospace"},
                ),
                rx.button(
                    "IGNORE",
                    id="classify-ignore-btn",
                    on_click=state_class.ignore_track,
                    size="1",
                    background="#2C353D",
                    border="1px solid #46535E",
                    color="#D8DCD0",
                    cursor="pointer",
                    style={"font_family": "'IBM Plex Mono', monospace"},
                ),
                columns="2",
                spacing="2",
                width="100%",
            ),
            spacing="2",
            width="100%",
        ),
        # Intercept section (appears immediately once classified HOSTILE or MISSILE)
        rx.cond(
            is_hostile,
            rx.box(
                rx.cond(
                    state_class.selected_track_intercepting,
                    rx.vstack(
                        rx.hstack(
                            _mono("INTERCEPT ACTIVE", font_size="11px", font_weight="bold", color="#6FBF73"),
                            rx.spacer(),
                            _mono("ETA " + state_class.intercept_eta_text, font_size="12px", font_weight="bold", color="#F2D8A0"),
                            width="100%",
                        ),
                        _mono(state_class.intercept_status_text, font_size="10px", color="#D8DCD0"),
                        spacing="1",
                        width="100%",
                    ),
                    rx.vstack(
                        rx.button(
                            "LAUNCH INTERCEPT",
                            id="launch-intercept-btn",
                            on_click=state_class.launch_intercept,
                            size="3",
                            color_scheme="amber",
                            width="100%",
                            cursor="pointer",
                            style={"font_family": "'IBM Plex Mono', monospace", "font_weight": "bold"},
                        ),
                        _mono(
                            "Press [A] or pick a READY fighter below",
                            font_size="9px",
                            color="#F2D8A0",
                            text_align="center",
                            width="100%",
                        ),
                        spacing="1",
                        width="100%",
                    ),
                ),
                padding="10px",
                background="#3B2724",
                border="2px solid #F2A93B",
                border_radius="6px",
                width="100%",
            ),
        ),
        spacing="2",
        width="100%",
    )

    return rx.box(
        rx.cond(has_selection, selected_view, idle_view),
        padding="12px",
        background="#101725",
        border="2px solid #1F262C",
        border_radius="6px",
        width="100%",
    )
