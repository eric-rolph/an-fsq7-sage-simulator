"""
Electronic countermeasures (ECM) for advanced scenarios.

Models barrage jammers that degrade the radar picture, as Soviet bomber
formations were expected to do against SAGE:

- A jammer radiates noise over a radius. On the situation display this
  appears as bearing strobes radiating from scope center toward the jammer
  (rendered client-side), because azimuth is known but range is denied.
- Tracks inside the jamming radius are flagged jammed: their returns are
  unreliable, IFF is unreadable, auto-correlation fails, and confidence
  drops to "low" until the jamming clears.
- A jammer may ride a carrier track (source_track_id). If the carrier is
  destroyed or leaves the scope, the jammer dies with it — making the EW
  aircraft a high-value intercept target.

All coordinates are normalized scope units (0.0-1.0). Pure Python — no
Reflex dependencies.
"""

from dataclasses import dataclass
from typing import Dict, List, Optional

# Minimum jamming level at a track's position to consider it jammed
JAMMED_THRESHOLD = 0.25


@dataclass
class Jammer:
    """A noise jammer, either fixed or riding a carrier track."""
    jammer_id: str
    x: float                              # Normalized 0.0-1.0
    y: float
    radius: float                         # Normalized scope units
    strength: float                       # 0.0-1.0
    source_track_id: Optional[str] = None  # Carrier track to follow
    active: bool = True

    def __post_init__(self):
        self.strength = max(0.0, min(1.0, self.strength))
        self.radius = max(0.01, self.radius)

    def jamming_at(self, x: float, y: float) -> float:
        """Jamming level contribution at a point (linear falloff to edge)."""
        if not self.active:
            return 0.0
        dx = x - self.x
        dy = y - self.y
        dist_sq = dx * dx + dy * dy
        if dist_sq >= self.radius * self.radius:
            return 0.0
        dist = dist_sq ** 0.5
        return self.strength * (1.0 - dist / self.radius)


class ECMEnvironment:
    """Manages all jammers active in the current scenario."""

    def __init__(self):
        self._jammers: Dict[str, Jammer] = {}

    @property
    def jammers(self) -> List[Jammer]:
        return list(self._jammers.values())

    @property
    def is_active(self) -> bool:
        return any(j.active for j in self._jammers.values())

    def add_jammer(self, jammer: Jammer):
        """Add or replace a jammer (keyed by jammer_id)."""
        self._jammers[jammer.jammer_id] = jammer

    def remove_jammer(self, jammer_id: str) -> bool:
        """Remove a jammer. Returns True if it existed."""
        return self._jammers.pop(jammer_id, None) is not None

    def clear(self):
        self._jammers.clear()

    def update_positions(self, tracks):
        """
        Move carrier-borne jammers with their source tracks.

        A jammer whose carrier track no longer exists is deactivated —
        destroying the EW aircraft silences the jamming.
        """
        if not self._jammers:
            return
        tracks_by_id = {t.id: t for t in tracks}
        for jammer in self._jammers.values():
            if jammer.source_track_id is None:
                continue
            carrier = tracks_by_id.get(jammer.source_track_id)
            if carrier is None:
                jammer.active = False
            else:
                jammer.x = carrier.x
                jammer.y = carrier.y

    def jamming_at(self, x: float, y: float) -> float:
        """Combined jamming level (0.0-1.0) at a point from all jammers."""
        if not self._jammers:
            return 0.0
        return min(1.0, max(j.jamming_at(x, y) for j in self._jammers.values()))

    def is_jammed(self, x: float, y: float,
                  threshold: float = JAMMED_THRESHOLD) -> bool:
        return self.jamming_at(x, y) >= threshold

    def apply_to_tracks(self, tracks) -> int:
        """Set the jammed flag on every track; returns number jammed.

        The jammer's own carrier is not flagged — it radiates the noise,
        it doesn't suffer it, and its return stays visible as the strobe
        origin for the operator to target.
        """
        carrier_ids = {
            j.source_track_id for j in self._jammers.values()
            if j.active and j.source_track_id is not None
        }
        jammed = 0
        for track in tracks:
            if track.id in carrier_ids:
                track.jammed = False
                continue
            track.jammed = self.is_jammed(track.x, track.y)
            if track.jammed:
                jammed += 1
        return jammed

    def to_dicts(self) -> List[dict]:
        """Serialize active jammers for the client-side renderer."""
        return [
            {
                "id": j.jammer_id,
                "x": j.x,
                "y": j.y,
                "radius": j.radius,
                "strength": j.strength,
            }
            for j in self._jammers.values()
            if j.active
        ]
