"""
Scenario Debrief Panel - Priority 4 Feature

Displays post-scenario performance summary with:
- Overall grade and score (A-F, 0-100)
- Detailed score breakdown: weighted detection/classification/intercept
  components plus the adversity bonus for working a degraded picture
- Mission objectives and success criteria
- Learning moments (what went wrong, with tips)

All values bind to flat typed state vars (debrief_*) populated by
InteractiveSageState.complete_scenario() — see _populate_debrief_vars().

Aligns with all three personas:
- Ada: Learning assessment and improvement feedback
- Grace: Mission realism and after-action reports
- Sam: Score improvement and achievement tracking
"""

import reflex as rx

from . import panel_chrome


def _metric_box(title: str, label, pct, points, bar_color: str) -> rx.Component:
    """One scored component: label, progress bar, percent and weighted points."""
    return rx.box(
        rx.text(title, size="2", weight="bold"),
        rx.text(label, size="1"),
        rx.progress(value=pct, color_scheme=bar_color),
        rx.hstack(
            rx.text(f"{pct}%", size="1", color="#EFE8D8"),
            rx.text(points, size="1", color="#8B949C"),
            justify="between",
            width="100%",
        ),
        padding="10px",
        border="1px solid #1F262C",
        border_radius="5px",
    )


def _learning_moment_row(moment) -> rx.Component:
    """One learning moment (rx.foreach item: Dict[str, str])."""
    is_warning = moment["severity"] == "warning"
    return rx.box(
        rx.hstack(
            rx.text(rx.cond(is_warning, "⚠", "✗"), size="4"),
            rx.box(
                rx.text(
                    moment["title"],
                    weight="bold",
                    color=rx.cond(is_warning, "#F2A93B", "#E04438"),
                    size="2",
                ),
                rx.text(moment["description"], size="1", color="#D8DCD0"),
                rx.text(
                    "TIP: " + moment["tip"],
                    size="1",
                    color="#EFE8D8",
                    font_style="italic",
                ),
            ),
            spacing="3",
            align="start",
        ),
        padding="10px",
        border_left=rx.cond(is_warning, "3px solid #F2A93B", "3px solid #E04438"),
        background="rgba(0, 0, 0, 0.3)",
        margin_bottom="8px",
    )


def _objective_row(objective) -> rx.Component:
    """One mission objective (rx.foreach item: str)."""
    return rx.hstack(
        rx.text("▸", size="3", color="#EFE8D8", weight="bold"),
        rx.text(objective, size="2", color="#8B949C"),
        spacing="3",
    )


def scenario_debrief_panel(state) -> rx.Component:
    """
    Main debrief panel component - shows after scenario completion.

    Renders when state.scenario_complete is True, bound to the flat
    debrief_* vars set by complete_scenario().
    """
    return rx.cond(
        state.scenario_complete,
        rx.box(
            # Header
            rx.box(
                rx.hstack(
                    panel_chrome.legend_plate("MISSION DEBRIEF"),
                    spacing="3",
                ),
                padding="20px",
                background="rgba(47,66,48,0.5)",
                border_bottom="2px solid #1F262C",
            ),

            # Content
            rx.box(
                rx.hstack(
                    # Left column: grade + objectives
                    rx.vstack(
                        rx.box(
                            rx.vstack(
                                rx.text("MISSION GRADE", size="2", color="#D8DCD0"),
                                rx.text(
                                    state.debrief_grade,
                                    size="9",
                                    weight="bold",
                                    color=rx.match(
                                        state.debrief_grade,
                                        ("A", "#6FBF73"),
                                        ("B", "#6FBF73"),
                                        ("C", "#F2A93B"),
                                        "#E04438",
                                    ),
                                ),
                                rx.text(
                                    state.debrief_grade_text,
                                    size="3",
                                    color=rx.match(
                                        state.debrief_grade,
                                        ("A", "#6FBF73"),
                                        ("B", "#6FBF73"),
                                        ("C", "#F2A93B"),
                                        "#E04438",
                                    ),
                                ),
                                rx.text(
                                    f"{state.debrief_score}/100",
                                    size="4",
                                    color="#D8DCD0",
                                ),
                                rx.cond(
                                    state.debrief_best_grade != "",
                                    rx.text(
                                        state.debrief_best_grade,
                                        size="2",
                                        color="#F2D8A0",
                                    ),
                                ),
                                spacing="2",
                                align="center",
                            ),
                            padding="20px",
                            background="rgba(0, 0, 0, 0.6)",
                            border="1px solid #1F262C",
                            border_radius="10px",
                            text_align="center",
                            width="200px",
                        ),
                        rx.box(
                            panel_chrome.legend_text("MISSION OBJECTIVES"),
                            rx.vstack(
                                rx.foreach(state.debrief_objectives, _objective_row),
                                spacing="2",
                                align="start",
                            ),
                            rx.divider(margin="10px 0"),
                            rx.text("SUCCESS CRITERIA", size="2", weight="bold", color="#D8DCD0"),
                            rx.text(state.debrief_success_criteria, size="1", color="#8B949C"),
                            padding="15px",
                            background="#2C353D",
                            border="1px solid rgba(239,232,216,0.5)",
                            border_radius="8px",
                        ),
                        spacing="4",
                        width="300px",
                    ),

                    # Right column: score breakdown + learning moments
                    rx.vstack(
                        rx.box(
                            panel_chrome.legend_text("SCORE BREAKDOWN"),
                            rx.grid(
                                _metric_box(
                                    "TRACKS WORKED - LIGHT GUN (30%)",
                                    state.debrief_detection_label,
                                    state.debrief_detection_pct,
                                    state.debrief_detection_points,
                                    "amber",
                                ),
                                _metric_box(
                                    "CLASSIFICATION (40%)",
                                    state.debrief_classification_label,
                                    state.debrief_classification_pct,
                                    state.debrief_classification_points,
                                    "amber",
                                ),
                                _metric_box(
                                    "INTERCEPTS (30%)",
                                    state.debrief_intercept_label,
                                    state.debrief_intercept_pct,
                                    state.debrief_intercept_points,
                                    "amber",
                                ),
                                rx.box(
                                    rx.text("MISSION DURATION", size="2", weight="bold"),
                                    rx.text(state.debrief_duration_label, size="1"),
                                    # Time-limit status (only for timed scenarios)
                                    rx.cond(
                                        state.debrief_time_label != "",
                                        rx.text(
                                            state.debrief_time_label,
                                            size="1",
                                            color="#F2A93B",
                                        ),
                                        rx.fragment(),
                                    ),
                                    padding="10px",
                                    border="1px solid #1F262C",
                                    border_radius="5px",
                                ),
                                columns="2",
                                spacing="4",
                                width="100%",
                            ),
                            # Adversity bonus for classifying through ECM/weather
                            rx.cond(
                                state.debrief_adversity_label != "",
                                rx.box(
                                    rx.hstack(
                                        rx.text(
                                            "ADVERSITY BONUS: " + state.debrief_adversity_label,
                                            size="2",
                                            color="#F2A93B",
                                            weight="bold",
                                        ),
                                        spacing="2",
                                    ),
                                    padding="8px",
                                    margin_top="10px",
                                    border="1px solid rgba(242,169,59,0.5)",
                                    border_radius="5px",
                                    background="#3B3326",
                                ),
                                rx.fragment(),
                            ),
                            padding="15px",
                            background="#28332A",
                            border="1px solid #1F262C",
                            border_radius="8px",
                            margin_bottom="15px",
                        ),
                        rx.box(
                            panel_chrome.legend_text("LEARNING MOMENTS"),
                            rx.cond(
                                state.debrief_learning_moments.length() > 0,
                                rx.box(
                                    rx.foreach(
                                        state.debrief_learning_moments,
                                        _learning_moment_row,
                                    ),
                                ),
                                rx.text(
                                    "✓ No critical issues detected",
                                    color="#6FBF73",
                                    size="2",
                                    padding="10px",
                                ),
                            ),
                            padding="15px",
                            background="#3B3326",
                            border="1px solid rgba(242,169,59,0.5)",
                            border_radius="8px",
                        ),
                        # Historical interstitial: one true story per debrief,
                        # teaching what SAGE was and what it gave the world
                        rx.box(
                            panel_chrome.legend_text("FROM THE RECORD"),
                            rx.text(
                                state.debrief_history_title,
                                color="#F2D8A0",
                                font_weight="bold",
                                size="2",
                                margin_bottom="6px",
                            ),
                            rx.text(
                                state.debrief_history_text,
                                color="#D8DCD0",
                                size="2",
                                line_height="1.5",
                            ),
                            padding="15px",
                            background="#101725",
                            border="1px solid #46535E",
                            border_radius="8px",
                            margin_top="15px",
                        ),
                        spacing="4",
                        flex="1",
                    ),
                    spacing="5",
                    align="start",
                    width="100%",
                ),
                padding="20px",
            ),

            # Footer with actions
            rx.box(
                rx.hstack(
                    rx.button(
                        "CONTINUE",
                        on_click=state.close_debrief,
                        size="3",
                        color_scheme="green",
                        cursor="pointer",
                    ),
                    rx.button(
                        "REPLAY SCENARIO",
                        on_click=state.restart_scenario,
                        size="3",
                        color_scheme="amber",
                        cursor="pointer",
                    ),
                    rx.button(
                        "NEXT SCENARIO",
                        on_click=state.next_scenario,
                        size="3",
                        color_scheme="amber",
                        cursor="pointer",
                    ),
                    spacing="4",
                    justify="center",
                ),
                padding="15px",
                background="rgba(0, 0, 0, 0.5)",
                border_top="1px solid #1F262C",
            ),

            # Modal overlay
            position="fixed",
            top="50%",
            left="50%",
            transform="translate(-50%, -50%)",
            width="90%",
            max_width="1200px",
            max_height="90vh",
            overflow_y="auto",
            background="rgba(0, 0, 0, 0.95)",
            border="2px solid #1F262C",
            border_radius="10px",
            box_shadow="none",
            z_index="9999",
        ),
        rx.fragment(),  # Empty when not showing debrief
    )
