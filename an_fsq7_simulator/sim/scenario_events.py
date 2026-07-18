"""
Scenario event system for dynamic mission scenarios.

Defines timed events that occur during scenarios to create realistic, dynamic
air defense situations. Events can:
- Spawn new tracks (reinforcements, new waves)
- Change track behavior (course changes, speed adjustments)
- Trigger equipment failures (tube degradation)
- Update threat levels (escalation)
- Provide narrative context (system messages)

Event Timeline System:
- Events are scheduled based on scenario_elapsed_time
- Multiple events can trigger simultaneously
- Events can be one-time or repeating
- Some events are conditional (e.g., "spawn wave 2 if wave 1 not intercepted")
"""

from typing import List, Dict, Any, Callable, Optional
from dataclasses import dataclass, field
from enum import Enum
import math


class EventType(Enum):
    """Types of scenario events"""
    SPAWN_TRACK = "spawn_track"           # Spawn new radar target
    COURSE_CHANGE = "course_change"        # Target changes heading/speed
    THREAT_ESCALATION = "threat_escalation"  # Threat level increases
    EQUIPMENT_FAILURE = "equipment_failure"  # Tube failure
    SYSTEM_MESSAGE = "system_message"      # Display message to operator
    INTERCEPTOR_READY = "interceptor_ready"  # Interceptor becomes available
    REMOVE_TRACK = "remove_track"          # Track leaves scope or is destroyed
    WAVE_SPAWN = "wave_spawn"              # Spawn multiple tracks as wave
    WEATHER_START = "weather_start"        # Weather cell forms (rain clutter)
    WEATHER_STOP = "weather_stop"          # Weather cell dissipates
    ECM_START = "ecm_start"                # Jammer begins radiating
    ECM_STOP = "ecm_stop"                  # Jammer goes off the air


@dataclass
class ScenarioEvent:
    """
    A timed event within a scenario.
    
    Attributes:
        event_type: Type of event
        trigger_time: Time in seconds after scenario start when event triggers
        data: Event-specific data (track params, message text, etc.)
        condition: Optional condition function to check before triggering
        triggered: Whether event has already been triggered
        repeating: If True, event resets after triggering
        repeat_interval: Seconds between repeats (if repeating=True)
    """
    event_type: EventType
    trigger_time: float  # Seconds after scenario start
    data: Dict[str, Any]
    condition: Optional[Callable] = None
    triggered: bool = False
    repeating: bool = False
    repeat_interval: float = 0.0
    
    def should_trigger(self, elapsed_time: float, state: Any) -> bool:
        """Check if event should trigger now"""
        if self.triggered and not self.repeating:
            return False
        
        if elapsed_time < self.trigger_time:
            return False
        
        if self.condition and not self.condition(state):
            return False
        
        return True
    
    def mark_triggered(self):
        """Mark event as triggered, schedule next repeat if applicable"""
        self.triggered = True
        if self.repeating:
            self.trigger_time += self.repeat_interval


# ============================================================================
# EVENT FACTORY FUNCTIONS - Create common event patterns
# ============================================================================

def create_spawn_event(
    trigger_time: float,
    track_id: str,
    x: float,
    y: float,
    heading: float,
    speed: float,
    altitude: float,
    track_type: str = "AIRCRAFT",
    threat_level: str = "MEDIUM",
    message: Optional[str] = None
) -> ScenarioEvent:
    """Create a track spawn event"""
    return ScenarioEvent(
        event_type=EventType.SPAWN_TRACK,
        trigger_time=trigger_time,
        data={
            "track_id": track_id,
            "x": x,
            "y": y,
            "heading": heading,
            "speed": speed,
            "altitude": altitude,
            "track_type": track_type,
            "threat_level": threat_level,
            "message": message
        }
    )


def create_course_change_event(
    trigger_time: float,
    track_id: str,
    new_heading: Optional[float] = None,
    new_speed: Optional[float] = None,
    message: Optional[str] = None
) -> ScenarioEvent:
    """Create a course change event for existing track"""
    return ScenarioEvent(
        event_type=EventType.COURSE_CHANGE,
        trigger_time=trigger_time,
        data={
            "track_id": track_id,
            "new_heading": new_heading,
            "new_speed": new_speed,
            "message": message
        }
    )


def create_tube_failure_event(
    trigger_time: float,
    tube_ids: Optional[List[str]] = None,
    count: int = 1,
    message: Optional[str] = None
) -> ScenarioEvent:
    """Create equipment failure event"""
    return ScenarioEvent(
        event_type=EventType.EQUIPMENT_FAILURE,
        trigger_time=trigger_time,
        data={
            "tube_ids": tube_ids,  # Specific tubes, or None for random
            "count": count,
            "message": message
        }
    )


def create_system_message_event(
    trigger_time: float,
    message: str,
    category: str = "SCENARIO",
    details: Optional[str] = None
) -> ScenarioEvent:
    """Create system message event"""
    return ScenarioEvent(
        event_type=EventType.SYSTEM_MESSAGE,
        trigger_time=trigger_time,
        data={
            "message": message,
            "category": category,
            "details": details
        }
    )


def create_threat_escalation_event(
    trigger_time: float,
    track_id: str,
    new_threat_level: str,
    message: Optional[str] = None
) -> ScenarioEvent:
    """Create threat escalation event"""
    return ScenarioEvent(
        event_type=EventType.THREAT_ESCALATION,
        trigger_time=trigger_time,
        data={
            "track_id": track_id,
            "new_threat_level": new_threat_level,
            "message": message
        }
    )


def create_wave_spawn_event(
    trigger_time: float,
    wave_name: str,
    tracks: List[Dict[str, Any]],
    message: Optional[str] = None
) -> ScenarioEvent:
    """Create wave spawn event (multiple tracks at once)"""
    return ScenarioEvent(
        event_type=EventType.WAVE_SPAWN,
        trigger_time=trigger_time,
        data={
            "wave_name": wave_name,
            "tracks": tracks,
            "message": message
        }
    )


def create_weather_start_event(
    trigger_time: float,
    cell_id: str,
    x: float,
    y: float,
    radius: float,
    intensity: float,
    drift_vx: float = 0.0,
    drift_vy: float = 0.0,
    kind: str = "rain",
    message: Optional[str] = None
) -> ScenarioEvent:
    """Create a weather cell formation event (normalized coordinates)"""
    return ScenarioEvent(
        event_type=EventType.WEATHER_START,
        trigger_time=trigger_time,
        data={
            "cell_id": cell_id,
            "x": x,
            "y": y,
            "radius": radius,
            "intensity": intensity,
            "drift_vx": drift_vx,
            "drift_vy": drift_vy,
            "kind": kind,
            "message": message
        }
    )


def create_weather_stop_event(
    trigger_time: float,
    cell_id: str,
    message: Optional[str] = None
) -> ScenarioEvent:
    """Create a weather cell dissipation event"""
    return ScenarioEvent(
        event_type=EventType.WEATHER_STOP,
        trigger_time=trigger_time,
        data={
            "cell_id": cell_id,
            "message": message
        }
    )


def create_ecm_start_event(
    trigger_time: float,
    jammer_id: str,
    x: float = 0.5,
    y: float = 0.5,
    radius: float = 0.25,
    strength: float = 0.8,
    source_track_id: Optional[str] = None,
    message: Optional[str] = None
) -> ScenarioEvent:
    """Create an ECM jamming start event.

    If source_track_id is given, the jammer rides that track and dies
    with it; x/y are then only the initial position.
    """
    return ScenarioEvent(
        event_type=EventType.ECM_START,
        trigger_time=trigger_time,
        data={
            "jammer_id": jammer_id,
            "x": x,
            "y": y,
            "radius": radius,
            "strength": strength,
            "source_track_id": source_track_id,
            "message": message
        }
    )


def create_ecm_stop_event(
    trigger_time: float,
    jammer_id: str,
    message: Optional[str] = None
) -> ScenarioEvent:
    """Create an ECM jamming stop event"""
    return ScenarioEvent(
        event_type=EventType.ECM_STOP,
        trigger_time=trigger_time,
        data={
            "jammer_id": jammer_id,
            "message": message
        }
    )


# ============================================================================
# EVENT TIMELINE MANAGER
# ============================================================================

class EventTimeline:
    """Manages event timeline for a scenario"""
    
    def __init__(self, events: List[ScenarioEvent]):
        self.events = events
        self.scenario_start_time = 0.0
        self.last_check_time = 0.0
    
    def reset(self, start_time: float):
        """Reset timeline to beginning"""
        self.scenario_start_time = start_time
        self.last_check_time = start_time
        for event in self.events:
            event.triggered = False
    
    def get_elapsed_time(self, current_world_time: float) -> float:
        """Get time elapsed since scenario start"""
        return (current_world_time - self.scenario_start_time) / 1000.0
    
    def check_and_trigger(self, current_world_time: float, state: Any) -> List[ScenarioEvent]:
        """
        Check for events that should trigger and return them.
        
        Args:
            current_world_time: Current simulation time in milliseconds
            state: Simulator state (for condition checking)
        
        Returns:
            List of events that triggered
        """
        elapsed = self.get_elapsed_time(current_world_time)
        triggered_events = []
        
        for event in self.events:
            if event.should_trigger(elapsed, state):
                triggered_events.append(event)
                event.mark_triggered()
        
        self.last_check_time = current_world_time
        return triggered_events


# ============================================================================
# SCENARIO-SPECIFIC EVENT DEFINITIONS
# ============================================================================

def get_scenario_1_events() -> List[ScenarioEvent]:
    """Demo 1 - Three Inbound: Simple introduction with message prompts"""
    return [
        create_system_message_event(
            5.0,
            "THREE INBOUND CONTACTS DETECTED",
            category="DETECTION",
            details="Evaluate threat levels and prioritize HIGH threats"
        ),
        create_system_message_event(
            30.0,
            "REMINDER: Use light gun to select tracks",
            category="TUTORIAL",
            details="Press D key, then click on track to view details"
        ),
    ]


def get_scenario_2_events() -> List[ScenarioEvent]:
    """Demo 2 - Mixed Friendly/Unknown: Course changes and IFF updates"""
    return [
        create_system_message_event(
            5.0,
            "MIXED AIR PICTURE - VERIFY IFF",
            category="DETECTION",
            details="5 contacts detected. Classify before engaging."
        ),
        # Unknown turns toward defensive perimeter
        create_course_change_event(
            20.0,
            "K202",
            new_heading=180,  # Turn south toward targets
            message="K202 COURSE CHANGE - Now heading 180"
        ),
        # Missile accelerates
        create_course_change_event(
            15.0,
            "K205",
            new_speed=950,
            message="K205 ACCELERATING - Speed now 950 knots"
        ),
        create_threat_escalation_event(
            25.0,
            "K202",
            "CRITICAL",
            message="K202 ESCALATED TO CRITICAL"
        ),
    ]


def get_scenario_3_events() -> List[ScenarioEvent]:
    """Demo 3 - High Threat Saturation: Additional wave arrives"""
    return [
        create_system_message_event(
            5.0,
            "MULTIPLE HIGH THREATS - SATURATION ATTACK",
            category="WARNING",
            details="6 hostile contacts inbound. Prioritize intercepts."
        ),
        # Second wave spawns after 30 seconds
        create_wave_spawn_event(
            30.0,
            "Wave 2",
            [
                {
                    "track_id": "K307",
                    "x": 0.1, "y": 0.5,
                    "heading": 90, "speed": 720,
                    "altitude": 43000,
                    "track_type": "MISSILE",
                    "threat_level": "HIGH"
                },
                {
                    "track_id": "K308",
                    "x": 0.9, "y": 0.5,
                    "heading": 270, "speed": 700,
                    "altitude": 44000,
                    "track_type": "AIRCRAFT",
                    "threat_level": "HIGH"
                }
            ],
            message="SECOND WAVE DETECTED - 2 additional HIGH threats"
        ),
    ]


def get_scenario_5_events() -> List[ScenarioEvent]:
    """Scenario 5 - Correlation Training: Clues revealed over time"""
    return [
        create_system_message_event(
            5.0,
            "IFF AMBIGUOUS - Manual correlation required",
            category="CORRELATION",
            details="Use speed, altitude, heading to classify tracks"
        ),
        # K502 shows friendly IFF after 20 seconds
        create_system_message_event(
            20.0,
            "IFF RESPONSE: K502 transmitting friendly codes",
            category="IFF",
            details="Suggest classify as FRIENDLY"
        ),
        # K503 makes aggressive turn toward airspace
        create_course_change_event(
            25.0,
            "K503",
            new_heading=135,
            new_speed=600,
            message="K503 AGGRESSIVE MANEUVER - heading toward airspace"
        ),
        # K504 contacts tower
        create_system_message_event(
            35.0,
            "K504 RADIO CONTACT: Commercial flight requesting clearance",
            category="COMMS",
            details="Suggest classify as FRIENDLY"
        ),
    ]


def get_scenario_6_events() -> List[ScenarioEvent]:
    """Scenario 6 - Equipment Degradation: Tube failures during mission"""
    return [
        create_system_message_event(
            5.0,
            "NORMAL OPERATIONS - All systems green",
            category="STATUS"
        ),
        # First tube failure at 15 seconds
        create_tube_failure_event(
            15.0,
            tube_ids=None,  # Random tube
            count=2,
            message="TUBE FAILURE DETECTED - Performance degraded"
        ),
        # Critical target spawns during degradation
        create_spawn_event(
            25.0,
            track_id="K605",
            x=0.2, y=0.8,
            heading=45, speed=580,
            altitude=28000,
            track_type="MISSILE",
            threat_level="CRITICAL",
            message="CRITICAL THREAT INBOUND - Intercept immediately"
        ),
        # Second tube failure cascade
        create_tube_failure_event(
            40.0,
            count=3,
            message="MULTIPLE TUBE FAILURES - System performance <70%"
        ),
        # Friendly needs emergency routing during crisis
        create_spawn_event(
            50.0,
            track_id="K606",
            x=0.5, y=0.1,
            heading=180, speed=320,
            altitude=15000,
            track_type="FRIENDLY",
            threat_level="LOW",
            message="FRIENDLY declaring emergency - requesting safe routing"
        ),
    ]


def get_scenario_7_events() -> List[ScenarioEvent]:
    """Scenario 7 - Saturated Defense: Overwhelming multi-wave attack"""
    return [
        create_system_message_event(
            5.0,
            "LARGE RAID DETECTED - Multiple formations",
            category="WARNING",
            details="8 hostiles inbound. You have 3 interceptors. PRIORITIZE."
        ),
        # Decoys reveal themselves
        create_system_message_event(
            20.0,
            "K706 and K707 assessed as DECOYS",
            category="INTEL",
            details="Low altitude, slow speed. Do not waste interceptors."
        ),
        # Third wave - additional bomber
        create_spawn_event(
            35.0,
            track_id="K709",
            x=0.15, y=0.15,
            heading=60, speed=430,
            altitude=27000,
            track_type="AIRCRAFT",
            threat_level="CRITICAL",
            message="FOURTH BOMBER DETECTED - Total 4 CRITICAL threats"
        ),
        # Missile platform launches
        create_spawn_event(
            50.0,
            track_id="K710",
            x=0.35, y=0.12,  # Spawn near K708 (missile platform)
            heading=90, speed=850,
            altitude=60000,
            track_type="MISSILE",
            threat_level="CRITICAL",
            message="MISSILE LAUNCH DETECTED from K708"
        ),
        # Time pressure reminder
        create_system_message_event(
            60.0,
            "CRITICAL: Bombers approaching 200-mile perimeter",
            category="WARNING",
            details="Intercept window closing in 60 seconds"
        ),
    ]


def get_scenario_8_events() -> List[ScenarioEvent]:
    """Scenario 8 - Storm Front: Weather clutter degrades the radar picture"""
    return [
        create_system_message_event(
            5.0,
            "WEATHER ADVISORY: Frontal system approaching from northwest",
            category="WEATHER",
            details="Expect rain clutter. Tracks inside heavy precipitation require manual classification."
        ),
        # Leading rain shower drifts southeast across the scope
        create_weather_start_event(
            10.0,
            cell_id="WX-801",
            x=0.25, y=0.25,
            radius=0.16, intensity=0.55,
            drift_vx=0.004, drift_vy=0.003,
            kind="rain",
            message="PRECIPITATION RETURNS bearing 315 - rain clutter on scope"
        ),
        # Severe storm core follows
        create_weather_start_event(
            25.0,
            cell_id="WX-802",
            x=0.15, y=0.40,
            radius=0.20, intensity=0.85,
            drift_vx=0.005, drift_vy=0.002,
            kind="storm",
            message="SEVERE STORM CELL on scope - returns inside cell unreliable"
        ),
        # Hostile uses the storm as cover
        create_spawn_event(
            35.0,
            track_id="K805",
            x=0.18, y=0.42,
            heading=45, speed=510,
            altitude=31000,
            track_type="AIRCRAFT",
            threat_level="HIGH",
            message="INTERMITTENT CONTACT inside storm cell - classify manually"
        ),
        create_system_message_event(
            50.0,
            "REMINDER: Obscured tracks will not auto-correlate",
            category="TUTORIAL",
            details="Use light gun and judge speed/heading to classify contacts in clutter"
        ),
        # Leading shower dissipates late in the scenario
        create_weather_stop_event(
            80.0,
            cell_id="WX-801",
            message="Rain shower WX-801 dissipating - clutter clearing in northwest"
        ),
    ]


def get_scenario_9_events() -> List[ScenarioEvent]:
    """Scenario 9 - ECM Corridor: Standoff jammer screens a raid"""
    return [
        create_system_message_event(
            5.0,
            "RAID WARNING: Formation inbound from north under EW cover",
            category="WARNING",
            details="Expect jamming. Destroy the jammer carrier to restore the picture."
        ),
        # EW carrier (K901, defined in scenario) radiates from ingress -
        # it used to switch on at t=12, but under current pacing the carrier
        # can cross a bomb release line (and die, taking the jammer with it)
        # before then, so scenario 9's jamming never appeared at all
        create_ecm_start_event(
            2.0,
            jammer_id="ECM-901",
            radius=0.30, strength=0.85,
            source_track_id="K901",
            message="JAMMING STROBES bearing 000 - barrage noise, IFF unreadable"
        ),
        create_system_message_event(
            30.0,
            "TRACKS INSIDE JAM ZONE degraded to LOW confidence",
            category="ECM",
            details="Auto-correlation inoperative inside jamming. Priority: kill the jammer."
        ),
        # Second wave penetrates behind the jam screen
        create_wave_spawn_event(
            45.0,
            "Wave 2",
            [
                {
                    "track_id": "K905",
                    "x": 0.35, "y": 0.10,
                    "heading": 90, "speed": 480,
                    "altitude": 38000,
                    "track_type": "AIRCRAFT",
                    "threat_level": "HIGH"
                },
                {
                    "track_id": "K906",
                    "x": 0.55, "y": 0.08,
                    "heading": 100, "speed": 495,
                    "altitude": 39000,
                    "track_type": "AIRCRAFT",
                    "threat_level": "HIGH"
                },
            ],
            message="SECOND WAVE penetrating behind jam screen"
        ),
        create_system_message_event(
            70.0,
            "EW CARRIER still radiating - intercept K901 to clear jamming",
            category="ECM"
        ),
    ]


def get_scenario_10_events() -> List[ScenarioEvent]:
    """Scenario 10 - Combined Arms: Storm front plus jamming plus multi-wave raid"""
    return [
        create_system_message_event(
            5.0,
            "MAXIMUM ALERT: Large raid exploiting weather and ECM",
            category="WARNING",
            details="Storm front and jamming will degrade the picture. Prioritize ruthlessly."
        ),
        create_weather_start_event(
            8.0,
            cell_id="WX-1001",
            x=0.70, y=0.20,
            radius=0.18, intensity=0.75,
            drift_vx=-0.003, drift_vy=0.004,
            kind="storm",
            message="STORM CELL bearing 045 - heavy clutter"
        ),
        create_ecm_start_event(
            20.0,
            jammer_id="ECM-1001",
            radius=0.26, strength=0.80,
            source_track_id="K1001",
            message="JAMMING bearing 315 - EW carrier radiating"
        ),
        # Strike wave comes through the storm sector
        create_wave_spawn_event(
            35.0,
            "Strike Wave",
            [
                {
                    "track_id": "K1005",
                    "x": 0.72, "y": 0.15,
                    "heading": 225, "speed": 520,
                    "altitude": 35000,
                    "track_type": "AIRCRAFT",
                    "threat_level": "CRITICAL"
                },
                {
                    "track_id": "K1006",
                    "x": 0.80, "y": 0.25,
                    "heading": 235, "speed": 505,
                    "altitude": 36000,
                    "track_type": "AIRCRAFT",
                    "threat_level": "HIGH"
                },
            ],
            message="STRIKE WAVE emerging from storm sector"
        ),
        # Stationary barrage jammer joins from a standoff orbit
        create_ecm_start_event(
            55.0,
            jammer_id="ECM-1002",
            x=0.20, y=0.80,
            radius=0.20, strength=0.65,
            message="SECOND JAMMER bearing 225 - standoff barrage"
        ),
        # Standoff jammer expends and goes off the air
        create_ecm_stop_event(
            95.0,
            jammer_id="ECM-1002",
            message="Jamming bearing 225 has ceased"
        ),
        create_system_message_event(
            100.0,
            "Storm front weakening - picture improving",
            category="WEATHER"
        ),
        create_weather_stop_event(
            110.0,
            cell_id="WX-1001",
            message="Storm cell WX-1001 dissipated"
        ),
    ]


# Mapping of scenario names to event lists
SCENARIO_EVENTS = {
    "Demo 1 - Three Inbound": get_scenario_1_events(),
    "Demo 2 - Mixed Friendly/Unknown": get_scenario_2_events(),
    "Demo 3 - High Threat Saturation": get_scenario_3_events(),
    "Demo 4 - Patrol Route": [],  # No special events, just observation
    "Scenario 5 - Correlation Training": get_scenario_5_events(),
    "Scenario 6 - Equipment Degradation": get_scenario_6_events(),
    "Scenario 7 - Saturated Defense": get_scenario_7_events(),
    "Scenario 8 - Storm Front": get_scenario_8_events(),
    "Scenario 9 - ECM Corridor": get_scenario_9_events(),
    "Scenario 10 - Combined Arms": get_scenario_10_events(),
}


def get_events_for_scenario(scenario_name: str) -> List[ScenarioEvent]:
    """Get event list for a scenario.

    Returns a DEEP COPY: the module-level event objects are shared, and every
    browser session runs its own tick loop against its own timeline. With
    shared objects, one session firing an event marks it `triggered` for all
    sessions - events then nondeterministically fire in whichever session's
    tick got there first (found via a zombie playtest session eating scenario
    9's ECM_START).
    """
    import copy
    return copy.deepcopy(SCENARIO_EVENTS.get(scenario_name, []))
