"""
Simulation Control Panel

Provides pause/resume and speed multiplier controls for the simulation.
"""

import reflex as rx


def simulation_control_panel(
    is_paused: bool,
    speed_multiplier: float,
    world_time: int,
    on_pause,
    on_resume,
    on_set_speed,
    time_limit: int = 0,
    time_remaining: int = 0,
    on_end_scenario=None
) -> rx.Component:
    """
    Control panel for simulation pause/resume and speed adjustment.

    Args:
        is_paused: Whether simulation is currently paused
        speed_multiplier: Current speed multiplier (0.5x, 1x, 2x, 5x)
        world_time: World time in milliseconds
        on_pause: Callback to pause simulation
        on_resume: Callback to resume simulation
        on_set_speed: Callback to set speed multiplier
        time_limit: Scenario time limit in seconds (0 = no limit)
        time_remaining: Seconds left in the engagement window
        on_end_scenario: Callback to end the scenario and open the debrief
    """
    
    # Calculate world time in seconds for display
    world_time_seconds = world_time // 1000
    
    return rx.box(
        rx.vstack(
            # Header
            rx.heading("SIMULATION CONTROLS", size="5", color="#D8DCD0"
            ),
            
            # Status indicator
            # Status indicators
            rx.hstack(
                rx.vstack(
                    rx.text("STATUS:", font_size="12px", color="#8B949C"),
                    rx.cond(
                        is_paused,
                        rx.text("PAUSED", font_size="16px", color="#F2A93B", font_weight="bold"),
                        rx.text("RUNNING", font_size="16px", color="#D8DCD0", font_weight="bold")
                    ),
                    spacing="1",
                    align="start"
                ),
                rx.vstack(
                    rx.text("SPEED:", font_size="12px", color="#8B949C"),
                    rx.text(
                        f"{speed_multiplier}x",
                        font_size="16px",
                        color="#D8DCD0",
                        font_weight="bold"
                    ),
                    spacing="1",
                    align="start"
                ),
                rx.vstack(
                    rx.text("TIME:", font_size="12px", color="#8B949C"),
                    rx.text(
                        f"{world_time_seconds}s",
                        font_size="16px",
                        color="#D8DCD0",
                        font_weight="bold"
                    ),
                    spacing="1",
                    align="start"
                ),
                spacing="4",
                width="100%",
                justify="between"
            ),

            # Engagement window countdown (only for time-limited scenarios)
            rx.cond(
                time_limit > 0,
                rx.hstack(
                    rx.text("WINDOW:", font_size="12px", color="#8B949C"),
                    rx.text(
                        f"{time_remaining}s",
                        font_size="16px",
                        # Phosphor-style urgency: dims toward amber under 30s
                        color=rx.cond(time_remaining > 30, "#D8DCD0", "#F2A93B"),
                        font_weight="bold",
                        aria_live="polite",
                    ),
                    rx.text("remaining", font_size="12px", color="#8B949C"),
                    spacing="2",
                    width="100%",
                ),
                rx.fragment(),
            ),
            
            # Pause/Resume button
            rx.cond(
                is_paused,
                rx.button(
                    "▶ RESUME",
                    on_click=on_resume,
                    width="100%",
                    background="#2F4230",
                    color="#D8DCD0",
                    border="1px solid #1F262C",
                    _hover={"background": "#3E4953"},
                    cursor="pointer",
                    font_weight="bold",
                    font_size="16px",
                    padding="10px",
                    aria_label="Resume simulation. Keyboard shortcut: P key",
                    aria_pressed="false",
                ),
                rx.button(
                    "⏸ PAUSE",
                    on_click=on_pause,
                    width="100%",
                    background="#5C4A22",
                    color="#F2A93B",
                    border="1px solid #F2A93B",
                    _hover={"background": "#5C4A22"},
                    cursor="pointer",
                    font_weight="bold",
                    font_size="16px",
                    padding="10px",
                    aria_label="Pause simulation. Keyboard shortcut: P key",
                    aria_pressed="true",
                )
            ),
            
            # Speed multiplier buttons
            rx.vstack(
                rx.text("SPEED MULTIPLIER", font_size="12px", color="#8B949C"),
                rx.hstack(
                    rx.button(
                        "0.5x",
                        on_click=lambda: on_set_speed(0.5),
                        background=rx.cond(
                            speed_multiplier == 0.5,
                            "#2F4230",
                            "#2C353D"
                        ),
                        color=rx.cond(
                            speed_multiplier == 0.5,
                            "#D8DCD0",
                            "#8B949C"
                        ),
                        border=rx.cond(
                            speed_multiplier == 0.5,
                            "2px solid #6FBF73",
                            "1px solid #1F262C"
                        ),
                        _hover={"background": "#3E4953"},
                        cursor="pointer",
                        flex="1",
                        padding="8px",
                        aria_label="Set simulation speed to half speed",
                        aria_pressed=rx.cond(speed_multiplier == 0.5, "true", "false"),
                    ),
                    rx.button(
                        "1x",
                        on_click=lambda: on_set_speed(1.0),
                        background=rx.cond(
                            speed_multiplier == 1.0,
                            "#2F4230",
                            "#2C353D"
                        ),
                        color=rx.cond(
                            speed_multiplier == 1.0,
                            "#D8DCD0",
                            "#8B949C"
                        ),
                        border=rx.cond(
                            speed_multiplier == 1.0,
                            "2px solid #6FBF73",
                            "1px solid #1F262C"
                        ),
                        _hover={"background": "#3E4953"},
                        cursor="pointer",
                        flex="1",
                        padding="8px",
                        aria_label="Set simulation speed to normal speed",
                        aria_pressed=rx.cond(speed_multiplier == 1.0, "true", "false"),
                    ),
                    rx.button(
                        "2x",
                        on_click=lambda: on_set_speed(2.0),
                        background=rx.cond(
                            speed_multiplier == 2.0,
                            "#2F4230",
                            "#2C353D"
                        ),
                        color=rx.cond(
                            speed_multiplier == 2.0,
                            "#D8DCD0",
                            "#8B949C"
                        ),
                        border=rx.cond(
                            speed_multiplier == 2.0,
                            "2px solid #6FBF73",
                            "1px solid #1F262C"
                        ),
                        _hover={"background": "#3E4953"},
                        cursor="pointer",
                        flex="1",
                        padding="8px",
                        aria_label="Set simulation speed to double speed",
                        aria_pressed=rx.cond(speed_multiplier == 2.0, "true", "false"),
                    ),
                    rx.button(
                        "5x",
                        on_click=lambda: on_set_speed(5.0),
                        background=rx.cond(
                            speed_multiplier == 5.0,
                            "#2F4230",
                            "#2C353D"
                        ),
                        color=rx.cond(
                            speed_multiplier == 5.0,
                            "#D8DCD0",
                            "#8B949C"
                        ),
                        border=rx.cond(
                            speed_multiplier == 5.0,
                            "2px solid #6FBF73",
                            "1px solid #1F262C"
                        ),
                        _hover={"background": "#3E4953"},
                        cursor="pointer",
                        flex="1",
                        padding="8px",
                        aria_label="Set simulation speed to five times speed",
                        aria_pressed=rx.cond(speed_multiplier == 5.0, "true", "false"),
                    ),
                    spacing="2",
                    width="100%"
                ),
                spacing="2",
                width="100%",
                align="start"
            ),

            # End scenario -> opens the mission debrief with scoring.
            # Python-level conditional: on_end_scenario is a compile-time
            # callback reference, not a state Var.
            rx.button(
                "■ END SCENARIO / DEBRIEF",
                on_click=on_end_scenario,
                width="100%",
                background="#4A2622",
                color="#E8B0A8",
                border="1px solid #E8B0A8",
                _hover={"background": "#4A2622"},
                cursor="pointer",
                font_weight="bold",
                padding="10px",
                aria_label="End the current scenario and open the mission debrief",
            ) if on_end_scenario is not None else rx.fragment(),

            spacing="3",
            align="start",
            width="100%"
        ),
        padding="15px",
        background="#46535E",
        border="2px solid #1F262C",
        border_radius="8px",
        width="100%"
    )
