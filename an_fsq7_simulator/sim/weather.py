"""
Weather system for advanced scenarios.

Models precipitation cells that drift across the sector and degrade the
radar picture, the way rain clutter degraded real SAGE-era search radars:

- Inside a cell, ground returns from precipitation produce clutter speckle
  on the situation display (rendered client-side from cell geometry).
- Tracks flying inside a strong cell are obscured: their returns weaken,
  auto-correlation cannot complete, and the operator must classify them
  manually using speed/heading judgment.

All coordinates are normalized scope units (0.0-1.0), matching
state_model.Track. Pure Python — no Reflex dependencies — so it is unit
testable and reusable by both the live state class and the sim package.
"""

from dataclasses import dataclass
from typing import Dict, List, Optional

# A cell must be at least this intense at a track's position to obscure it
OBSCURE_THRESHOLD = 0.35


@dataclass
class WeatherCell:
    """A drifting precipitation cell (rain shower or storm front)."""
    cell_id: str
    x: float                 # Center, normalized 0.0-1.0
    y: float
    radius: float            # Normalized scope units
    intensity: float         # 0.0 (none) - 1.0 (severe storm)
    drift_vx: float = 0.0    # Normalized units/sec
    drift_vy: float = 0.0
    kind: str = "rain"       # "rain" or "storm" (display hint only)

    def __post_init__(self):
        self.intensity = max(0.0, min(1.0, self.intensity))
        self.radius = max(0.01, self.radius)

    def clutter_at(self, x: float, y: float) -> float:
        """Clutter intensity contribution at a point (linear falloff to edge)."""
        dx = x - self.x
        dy = y - self.y
        dist_sq = dx * dx + dy * dy
        if dist_sq >= self.radius * self.radius:
            return 0.0
        dist = dist_sq ** 0.5
        return self.intensity * (1.0 - dist / self.radius)


class WeatherSystem:
    """Manages all active weather cells for the current scenario."""

    def __init__(self):
        self._cells: Dict[str, WeatherCell] = {}

    @property
    def cells(self) -> List[WeatherCell]:
        return list(self._cells.values())

    @property
    def is_active(self) -> bool:
        return bool(self._cells)

    def add_cell(self, cell: WeatherCell):
        """Add or replace a cell (keyed by cell_id)."""
        self._cells[cell.cell_id] = cell

    def remove_cell(self, cell_id: str) -> bool:
        """Remove a cell. Returns True if it existed."""
        return self._cells.pop(cell_id, None) is not None

    def clear(self):
        self._cells.clear()

    def tick(self, dt: float):
        """Drift cells across the scope; cells wrap at the boundary."""
        for cell in self._cells.values():
            cell.x += cell.drift_vx * dt
            cell.y += cell.drift_vy * dt
            # Wrap like tracks do, so long-lived fronts re-enter the scope
            if cell.x < -cell.radius:
                cell.x += 1.0 + 2 * cell.radius
            elif cell.x > 1.0 + cell.radius:
                cell.x -= 1.0 + 2 * cell.radius
            if cell.y < -cell.radius:
                cell.y += 1.0 + 2 * cell.radius
            elif cell.y > 1.0 + cell.radius:
                cell.y -= 1.0 + 2 * cell.radius

    def clutter_at(self, x: float, y: float) -> float:
        """Combined clutter intensity (0.0-1.0) at a point from all cells."""
        if not self._cells:
            return 0.0
        return min(1.0, max(c.clutter_at(x, y) for c in self._cells.values()))

    def obscures(self, x: float, y: float,
                 threshold: float = OBSCURE_THRESHOLD) -> bool:
        """Whether clutter at this point is strong enough to obscure a track."""
        return self.clutter_at(x, y) >= threshold

    def apply_to_tracks(self, tracks) -> int:
        """Set weather_obscured on every track; returns number obscured."""
        obscured = 0
        for track in tracks:
            track.weather_obscured = self.obscures(track.x, track.y)
            if track.weather_obscured:
                obscured += 1
        return obscured

    def to_dicts(self) -> List[dict]:
        """Serialize cells for the client-side renderer."""
        return [
            {
                "id": c.cell_id,
                "x": c.x,
                "y": c.y,
                "radius": c.radius,
                "intensity": c.intensity,
                "kind": c.kind,
            }
            for c in self._cells.values()
        ]
