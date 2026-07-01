"""
Panel chrome helpers (PANEL material).

Shared building blocks for the console-steel look so every panel
engraves its legends the same way:

- legend_plate: the dark recessed plate with letterspaced condensed
  type that titles a panel, like the engraved phenolic plates riveted
  to real SAGE consoles.
- legend_text: a bare engraved legend for section headings inside a
  panel (no plate behind it).
- lamp_dot: a small round indicator lamp, lit or dark.

Tokens come from an_fsq7_simulator.theme; see docs/DESIGN.md for the
Glass / Panel / Lamps / Paper material system.
"""

import reflex as rx

from .. import theme


def legend_plate(text, font_size: str = "12px") -> rx.Component:
    """Engraved legend plate that titles a panel."""
    return rx.box(
        rx.text(
            text,
            font_family=theme.FONT_LEGEND,
            font_size=font_size,
            font_weight="500",
            letter_spacing="2.5px",
            color=theme.PANEL_LEGEND,
        ),
        background=theme.PANEL_RECESS,
        padding="4px 10px",
        border_radius="2px",
        width="100%",
    )


def legend_text(text, font_size: str = "11px", dim: bool = False) -> rx.Component:
    """Bare engraved legend for a section heading inside a panel."""
    return rx.text(
        text,
        font_family=theme.FONT_LEGEND,
        font_size=font_size,
        font_weight="500",
        letter_spacing="1.5px",
        color=theme.PANEL_LEGEND_DIM if dim else theme.PANEL_LEGEND,
    )


def lamp_dot(lit, color: str = theme.LAMP_GREEN, size: str = "10px") -> rx.Component:
    """Round indicator lamp; `lit` may be a bool or a state Var."""
    return rx.box(
        width=size,
        height=size,
        border_radius="50%",
        background=rx.cond(lit, color, theme.LAMP_OFF),
        border=f"1px solid {theme.PANEL_EDGE}",
    )
