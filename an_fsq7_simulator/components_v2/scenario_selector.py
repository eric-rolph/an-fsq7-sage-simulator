"""
Scenario Selector Component

Provides UI controls to switch between different demo scenarios
for testing and demonstration purposes.
"""

import reflex as rx
from an_fsq7_simulator.sim import scenarios as sim_scenarios

from . import panel_chrome


def scenario_selector_panel(
    current_scenario: str,
    on_select_scenario,
    best_grade=None,
) -> rx.Component:
    """
    Scenario selection dropdown and load button
    
    Args:
        current_scenario: Currently loaded scenario name
        on_select_scenario: Callback(scenario_name: str) when scenario selected
    
    Returns:
        rx.Component with scenario selector UI
    """
    
    # Get all available scenarios from the scenarios module
    scenarios = list(sim_scenarios.SCENARIOS.keys())
    
    return rx.box(
        rx.vstack(
            panel_chrome.legend_plate("SCENARIO SELECTOR"),
            rx.hstack(
                rx.select(
                    scenarios,
                    value=current_scenario,
                    on_change=on_select_scenario,
                    size="2",
                    color_scheme="green",
                    style={
                        "background": "#46535E",
                        "border": "1px solid #1F262C",
                        "color": "#D8DCD0",
                        "font-family": "'IBM Plex Mono', 'Courier New', monospace",
                    },
                    aria_label="Select simulation scenario",
                    role="combobox",
                ),
                rx.text(f"Current: {current_scenario}", color="#D8DCD0", size="2"),
                spacing="3",
                width="100%",
            ),
            rx.cond(
                best_grade != None,
                rx.text(
                    best_grade,
                    color="#F2D8A0",
                    size="1",
                    font_family="'IBM Plex Mono', 'Courier New', monospace",
                    font_weight="bold",
                ),
            ),
            rx.text(
                "Select a scenario to test different track configurations",
                color="#6FBF73",
                size="1",
            ),
            spacing="3",
            width="100%",
        ),
        padding="15px",
        background="#101725",
        border="2px solid #1F262C",
        border_radius="5px",
    )


def mission_briefing_panel(
    description,
    objectives,
    success_criteria,
    time_limit_text,
) -> rx.Component:
    """Pre-play mission briefing: what you're defending and how you're judged.

    Args are Reflex Vars (briefing_* computed vars on InteractiveSageState).
    """
    return rx.box(
        rx.vstack(
            panel_chrome.legend_plate("MISSION BRIEFING"),
            rx.text(
                description,
                color="#D8DCD0",
                size="2",
                font_family="'IBM Plex Mono', 'Courier New', monospace",
            ),
            rx.text("OBJECTIVES:", color="#8B949C", size="1", font_weight="bold"),
            rx.foreach(
                objectives,
                lambda o: rx.text(
                    "■ " + o,
                    color="#6FBF73",
                    size="1",
                    font_family="'IBM Plex Mono', 'Courier New', monospace",
                ),
            ),
            rx.text(
                "SUCCESS: " + success_criteria,
                color="#8B949C",
                size="1",
                font_style="italic",
            ),
            rx.cond(
                time_limit_text != "",
                rx.text(
                    time_limit_text,
                    color="#F2A93B",
                    size="1",
                    font_weight="bold",
                    font_family="'IBM Plex Mono', 'Courier New', monospace",
                ),
            ),
            rx.text(
                "Defended cities are marked on the scope. A hostile that "
                "reaches one has beaten you.",
                color="#E04438",
                size="1",
            ),
            spacing="2",
            width="100%",
            align_items="start",
        ),
        padding="15px",
        background="#101725",
        border="2px solid #1F262C",
        border_radius="5px",
    )
