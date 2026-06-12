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


def _metric_box(title: str, label, pct, points, bar_color: str) -> rx.Component:
    """One scored component: label, progress bar, percent and weighted points."""
    return rx.box(
        rx.text(title, size="2", weight="bold"),
        rx.text(label, size="1"),
        rx.progress(value=pct, color_scheme=bar_color),
        rx.hstack(
            rx.text(f"{pct}%", size="1", color="cyan"),
            rx.text(points, size="1", color="lightgray"),
            justify="between",
            width="100%",
        ),
        padding="10px",
        border="1px solid rgba(0, 255, 0, 0.3)",
        border_radius="5px",
    )


def _learning_moment_row(moment) -> rx.Component:
    """One learning moment (rx.foreach item: Dict[str, str])."""
    is_warning = moment["severity"] == "warning"
    return rx.box(
        rx.hstack(
            rx.text(rx.cond(is_warning, "⚠️", "❌"), size="4"),
            rx.box(
                rx.text(
                    moment["title"],
                    weight="bold",
                    color=rx.cond(is_warning, "orange", "red"),
                    size="2",
                ),
                rx.text(moment["description"], size="1", color="white"),
                rx.text(
                    "💡 Tip: " + moment["tip"],
                    size="1",
                    color="cyan",
                    font_style="italic",
                ),
            ),
            spacing="3",
            align="start",
        ),
        padding="10px",
        border_left=rx.cond(is_warning, "3px solid orange", "3px solid red"),
        background="rgba(0, 0, 0, 0.3)",
        margin_bottom="8px",
    )


def _objective_row(objective) -> rx.Component:
    """One mission objective (rx.foreach item: str)."""
    return rx.hstack(
        rx.text("▸", size="3", color="cyan", weight="bold"),
        rx.text(objective, size="2", color="lightgray"),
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
                    rx.text("📋", size="8"),
                    rx.heading("MISSION DEBRIEF", size="7", color="green"),
                    spacing="3",
                ),
                padding="20px",
                background="rgba(0, 50, 0, 0.5)",
                border_bottom="2px solid rgba(0, 255, 0, 0.7)",
            ),

            # Content
            rx.box(
                rx.hstack(
                    # Left column: grade + objectives
                    rx.vstack(
                        rx.box(
                            rx.vstack(
                                rx.text("MISSION GRADE", size="2", color="white"),
                                rx.text(
                                    state.debrief_grade,
                                    size="9",
                                    weight="bold",
                                    color="lightgreen",
                                ),
                                rx.text(
                                    state.debrief_grade_text,
                                    size="3",
                                    color="lightgreen",
                                ),
                                rx.text(
                                    f"{state.debrief_score}/100",
                                    size="4",
                                    color="white",
                                ),
                                spacing="2",
                                align="center",
                            ),
                            padding="20px",
                            background="rgba(0, 0, 0, 0.6)",
                            border="2px solid green",
                            border_radius="10px",
                            text_align="center",
                            width="200px",
                        ),
                        rx.box(
                            rx.heading("MISSION OBJECTIVES", size="4", color="cyan"),
                            rx.vstack(
                                rx.foreach(state.debrief_objectives, _objective_row),
                                spacing="2",
                                align="start",
                            ),
                            rx.divider(margin="10px 0"),
                            rx.text("SUCCESS CRITERIA", size="2", weight="bold", color="white"),
                            rx.text(state.debrief_success_criteria, size="1", color="lightgray"),
                            padding="15px",
                            background="rgba(0, 20, 40, 0.4)",
                            border="1px solid rgba(0, 200, 255, 0.5)",
                            border_radius="8px",
                        ),
                        spacing="4",
                        width="300px",
                    ),

                    # Right column: score breakdown + learning moments
                    rx.vstack(
                        rx.box(
                            rx.heading("SCORE BREAKDOWN", size="4", color="green"),
                            rx.grid(
                                _metric_box(
                                    "TRACK DETECTION (30%)",
                                    state.debrief_detection_label,
                                    state.debrief_detection_pct,
                                    state.debrief_detection_points,
                                    "blue",
                                ),
                                _metric_box(
                                    "CLASSIFICATION (40%)",
                                    state.debrief_classification_label,
                                    state.debrief_classification_pct,
                                    state.debrief_classification_points,
                                    "green",
                                ),
                                _metric_box(
                                    "INTERCEPTS (30%)",
                                    state.debrief_intercept_label,
                                    state.debrief_intercept_pct,
                                    state.debrief_intercept_points,
                                    "orange",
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
                                            color="orange",
                                        ),
                                        rx.fragment(),
                                    ),
                                    padding="10px",
                                    border="1px solid rgba(0, 255, 0, 0.3)",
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
                                        rx.text("⚡", size="3"),
                                        rx.text(
                                            "ADVERSITY BONUS: " + state.debrief_adversity_label,
                                            size="2",
                                            color="yellow",
                                            weight="bold",
                                        ),
                                        spacing="2",
                                    ),
                                    padding="8px",
                                    margin_top="10px",
                                    border="1px solid rgba(255, 255, 0, 0.5)",
                                    border_radius="5px",
                                    background="rgba(40, 40, 0, 0.3)",
                                ),
                                rx.fragment(),
                            ),
                            padding="15px",
                            background="rgba(0, 40, 0, 0.4)",
                            border="1px solid rgba(0, 255, 0, 0.5)",
                            border_radius="8px",
                            margin_bottom="15px",
                        ),
                        rx.box(
                            rx.heading("LEARNING MOMENTS", size="4", color="yellow"),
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
                                    color="green",
                                    size="2",
                                    padding="10px",
                                ),
                            ),
                            padding="15px",
                            background="rgba(40, 40, 0, 0.3)",
                            border="1px solid rgba(255, 255, 0, 0.5)",
                            border_radius="8px",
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
                        color_scheme="blue",
                        cursor="pointer",
                    ),
                    rx.button(
                        "NEXT SCENARIO",
                        on_click=state.next_scenario,
                        size="3",
                        color_scheme="cyan",
                        cursor="pointer",
                    ),
                    spacing="4",
                    justify="center",
                ),
                padding="15px",
                background="rgba(0, 0, 0, 0.5)",
                border_top="1px solid rgba(0, 255, 0, 0.3)",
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
            border="2px solid rgba(0, 255, 0, 0.8)",
            border_radius="10px",
            box_shadow="0 0 30px rgba(0, 255, 0, 0.5)",
            z_index="9999",
        ),
        rx.fragment(),  # Empty when not showing debrief
    )
