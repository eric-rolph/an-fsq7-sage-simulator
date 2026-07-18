"""
State Model - Data Classes for SAGE Simulator

Defines all data structures used by components:
- Track data (radar targets)
- CPU execution trace
- Vacuum tube state
- Tutorial missions
- UI state
"""

from dataclasses import dataclass, field
from typing import List, Optional, Dict, Any
from enum import Enum


# ==========================================
# RADAR / TRACK DATA
# ==========================================

@dataclass
class Track:
    """Radar track (target) information"""
    id: str
    x: float  # Position in normalized coordinates (0.0-1.0)
    y: float  # Position in normalized coordinates (0.0-1.0)
    vx: float = 0.0  # Velocity X component (normalized units/sec)
    vy: float = 0.0  # Velocity Y component (normalized units/sec)
    altitude: int = 0  # Feet
    speed: int = 0  # Knots
    heading: int = 0  # Degrees (0-359)
    track_type: str = "unknown"  # "hostile", "friendly", "unknown", "missile"
    threat_level: str = "UNKNOWN"  # "CRITICAL", "HIGH", "MEDIUM", "LOW", "NONE"
    designation: str = ""  # Operator designation
    interceptor_assigned: bool = False
    time_detected: float = 0.0  # Seconds since scenario start
    selected: bool = False  # Light gun selection state
    trail: List[tuple[float, float]] = field(default_factory=list)  # Position history for trail rendering
    t_minus: Optional[float] = None  # Time to impact (for missiles)

    # Environmental degradation (advanced scenarios)
    jammed: bool = False  # Inside active ECM jamming - returns unreliable, IFF unreadable
    weather_obscured: bool = False  # Inside heavy precipitation - returns weakened by clutter

    # IFF interrogation (the operator's identification evidence)
    # unchallenged -> challenging -> valid | invalid | no_response | denied_jamming
    iff_status: str = "unchallenged"
    iff_challenge_started: Optional[float] = None  # sim seconds when challenge sent

    # Height finding: altitude was NOT free on SAGE - it was a round-trip
    # request to a human at a remote height-finder radar site
    # unknown -> requesting -> known
    height_status: str = "unknown"
    height_request_started: Optional[float] = None

    # Crosstell / flight-plan check: phoning the FAA or the adjacent sector
    # none -> checking -> plan_on_file | no_plan
    crosstell_status: str = "none"
    crosstell_started: Optional[float] = None
    
    # Correlation state (for system transparency and learning)
    correlation_state: str = "uncorrelated"  # "uncorrelated", "correlating", "correlated"
    confidence_level: str = "unknown"  # "low", "medium", "high", "unknown"
    correlation_reason: str = ""  # Why classified: "auto_iff", "auto_velocity", "manual", "visual"
    classification_time: Optional[float] = None  # When track was classified
    
    # Workflow state for parallel tasking
    workflow_step: str = "detect"  # detect, inspect, designate, assign, confirm
    workflow_interceptor_id: str = ""  # ID of interceptor assigned in workflow
    
    # Tabular display features (authentic SAGE format - C702-416L-ST Manual Figure 4-5)
    # These are generated from track data and displayed as 5x7 dot-matrix characters
    feature_a: str = ""  # Track identification (4 chars) - track ID/designation
    feature_b: str = ""  # Altitude & speed data (4 chars) - e.g., "35MD" = 35,000ft Medium speed
    feature_c: str = ""  # Classification & threat (4 chars) - e.g., "HS H" = Hostile High threat
    feature_d: str = ""  # Heading quadrant (2 chars) - e.g., "W " = Westbound
    position_mode: int = 0  # 0=RIGHT, 1=LEFT, 2=ABOVE, 3=BELOW (determines feature layout)


@dataclass
class Interceptor:
    """Interceptor aircraft available for assignment"""
    id: str
    aircraft_type: str  # "F-89 Scorpion", "F-102 Delta Dagger", "F-106 Delta Dart"
    base_name: str      # "Otis AFB", "Hanscom Field", "McGuire AFB"
    base_x: float       # Base location in normalized coordinates (0.0-1.0)
    base_y: float
    x: float = 0.0      # Current position (starts at base)
    y: float = 0.0
    status: str = "READY"  # READY, SCRAMBLING, AIRBORNE, ENGAGING, RETURNING, REFUELING
    fuel_percent: int = 100
    max_speed: int = 600  # knots
    current_speed: int = 0
    altitude: int = 0
    heading: int = 0  # degrees
    weapon_type: str = "AIM-4 Falcon"
    weapons_remaining: int = 4
    assigned_target_id: Optional[str] = None
    engagement_range: float = 10.0 / 600.0  # 10 nautical miles in normalized units
    
    def __post_init__(self):
        """Initialize position at base if not set"""
        if self.x == 0.0 and self.y == 0.0:
            self.x = self.base_x
            self.y = self.base_y


@dataclass
class UIState:
    """UI interaction state"""
    lightgun_armed: bool = False
    selected_track_id: str = ""
    active_filters: List[str] = field(default_factory=list)
    active_overlays: List[str] = field(default_factory=list)


# ==========================================
# CPU EXECUTION TRACE
# ==========================================

@dataclass
class CpuRegisters:
    """CPU register state at a point in time"""
    A: int = 0  # Accumulator
    B: int = 0  # B register
    PC: int = 0  # Program counter
    FLAGS: int = 0  # Status flags


@dataclass
class ExecutionStep:
    """Single instruction execution"""
    step_number: int
    instruction: str
    description: str
    registers: CpuRegisters
    memory_access: Optional[str] = None


@dataclass
class CpuTrace:
    """Complete program execution trace"""
    program_name: str
    status: str  # "loaded", "running", "complete", "error"
    steps: List[ExecutionStep]
    final_result: Optional[int] = None
    elapsed_ms: int = 0


# ==========================================
# VACUUM TUBE MAINTENANCE
# ==========================================

@dataclass
class TubeState:
    """Individual vacuum tube status"""
    id: int
    health: int  # 0-100
    status: str  # "ok", "degrading", "failed", "warming"
    temperature: int = 0  # Celsius
    hours_used: int = 0


@dataclass
class MaintenanceState:
    """System maintenance status"""
    tubes: List[TubeState]
    performance_penalty: float = 0.0  # 0.0-1.0 (system slowdown)
    failed_tube_count: int = 0
    last_maintenance: float = 0.0


# ==========================================
# TUTORIAL SYSTEM
# ==========================================

@dataclass
class MissionStep:
    """Single step in a tutorial mission"""
    text: str
    check_condition: str  # State condition to check (e.g., "lightgun_armed")
    hint: str = ""
    highlight_element: str = ""  # CSS selector to highlight


@dataclass
class Mission:
    """Tutorial mission definition"""
    id: str
    title: str
    description: str
    steps: List[MissionStep]
    reward_message: str = ""


# ==========================================
# SYSTEM MESSAGES
# ==========================================

@dataclass
class SystemMessage:
    """Operator action log message"""
    timestamp: str
    level: str  # "info", "warning", "critical"
    category: str  # "operator", "system", "intercept", "maintenance"
    message: str
    details: str = ""


# ==========================================
# GEOGRAPHIC DATA
# ==========================================

@dataclass
class GeographicFeature:
    """Coastline or border feature"""
    name: str
    points: List[tuple]  # List of (lat, lon) coordinates
    feature_type: str  # "coastline", "border", "airbase"


# ==========================================
# SCENARIO DATA
# ==========================================

@dataclass
class ScenarioDefinition:
    """Scenario configuration"""
    id: str
    name: str
    tier: str  # "basic", "intermediate", "advanced", "expert"
    description: str
    objectives: List[str]
    initial_tracks: int
    spawn_rate: float  # Tracks per minute
    duration: int  # Seconds
    success_criteria: Dict[str, Any]
    special_conditions: List[str]
    briefing: str


@dataclass
class ScenarioMetrics:
    """Performance metrics tracked during scenario execution"""
    # Detection metrics
    tracks_detected: int = 0
    tracks_total: int = 0
    
    # Classification metrics
    correct_classifications: int = 0
    total_classifications: int = 0
    
    # Intercept metrics
    successful_intercepts: int = 0
    attempted_intercepts: int = 0
    
    # Timing
    scenario_start_time: float = 0.0
    scenario_duration: float = 0.0
    
    # Objectives
    objectives: List[str] = field(default_factory=list)
    completed_objectives: List[bool] = field(default_factory=list)
    success_criteria: str = ""
    
    # Learning moments (mistakes/warnings)
    learning_moments: List[Dict[str, str]] = field(default_factory=list)

    # Environmental adversity (classifications made while jammed/obscured)
    adversity_classifications: int = 0
    adversity_bonus: float = 0.0  # Computed by calculate_overall_score

    # Time pressure
    time_limit_seconds: int = 0  # 0 = no limit
    time_expired: bool = False

    # Defense outcomes: the score's backbone
    cities_hit: int = 0          # hostiles that reached a defended city
    friendly_fire: int = 0       # friendly aircraft destroyed on operator's orders

    # Score penalties per catastrophic outcome
    CITY_HIT_PENALTY = 25.0
    FRIENDLY_FIRE_PENALTY = 35.0

    # Component scores (0-100 each, computed by calculate_overall_score)
    detection_score: float = 0.0
    classification_score: float = 0.0
    intercept_score: float = 0.0

    # Overall score (0-100)
    overall_score: float = 0.0

    # Bonus per classification made under ECM/weather, and its cap
    ADVERSITY_BONUS_PER_CLASSIFICATION = 3.0
    ADVERSITY_BONUS_CAP = 15.0

    def calculate_overall_score(self) -> float:
        """Calculate overall performance score.

        Weighted components (30% detection, 40% classification, 30%
        intercepts) plus a capped bonus for classifications the operator
        made while the track was jammed or weather-obscured — working a
        degraded picture is harder and scores accordingly.
        """
        self.detection_score = (self.tracks_detected / self.tracks_total * 100) if self.tracks_total > 0 else 0
        self.classification_score = (self.correct_classifications / self.total_classifications * 100) if self.total_classifications > 0 else 0
        self.intercept_score = (self.successful_intercepts / self.attempted_intercepts * 100) if self.attempted_intercepts > 0 else 0

        # Weighted average: 30% detection, 40% classification, 30% intercepts
        weighted = (self.detection_score * 0.3
                    + self.classification_score * 0.4
                    + self.intercept_score * 0.3)

        self.adversity_bonus = min(
            self.ADVERSITY_BONUS_CAP,
            self.adversity_classifications * self.ADVERSITY_BONUS_PER_CLASSIFICATION,
        )

        # Catastrophic outcomes dominate: a perfect procedure score means
        # nothing if a bomber got through or a friendly was shot down.
        penalties = (self.cities_hit * self.CITY_HIT_PENALTY
                     + self.friendly_fire * self.FRIENDLY_FIRE_PENALTY)

        self.overall_score = max(0.0, min(100.0, weighted + self.adversity_bonus - penalties))
        return self.overall_score
    
    def add_learning_moment(self, severity: str, title: str, description: str, tip: str):
        """Add a learning moment (mistake or warning)"""
        self.learning_moments.append({
            "severity": severity,  # "warning" or "error"
            "title": title,
            "description": description,
            "tip": tip
        })
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary for Reflex state"""
        return {
            "tracks_detected": self.tracks_detected,
            "tracks_total": self.tracks_total,
            "correct_classifications": self.correct_classifications,
            "total_classifications": self.total_classifications,
            "successful_intercepts": self.successful_intercepts,
            "attempted_intercepts": self.attempted_intercepts,
            "scenario_duration": self.scenario_duration,
            "objectives": self.objectives,
            "completed_objectives": self.completed_objectives,
            "success_criteria": self.success_criteria,
            "learning_moments": self.learning_moments,
            "adversity_classifications": self.adversity_classifications,
            "adversity_bonus": self.adversity_bonus,
            "time_limit_seconds": self.time_limit_seconds,
            "time_expired": self.time_expired,
            "cities_hit": self.cities_hit,
            "friendly_fire": self.friendly_fire,
            "detection_score": self.detection_score,
            "classification_score": self.classification_score,
            "intercept_score": self.intercept_score,
            "overall_score": self.overall_score
        }


def expected_classification(initial_type: str, threat_level: str) -> str:
    """Ground-truth classification for scoring, from a track's initial state.

    Returns the track_type the operator should end up assigning, or ""
    when the scenario defines no single right answer (any classification
    is accepted):
    - friendly/hostile/missile keep their identity
    - an aircraft at HIGH/CRITICAL threat is de-facto hostile
    - anything else (low-threat aircraft, unknowns) is judgment-call
    """
    initial_type = (initial_type or "").lower()
    if initial_type in ("friendly", "hostile", "missile"):
        return initial_type
    if initial_type == "aircraft" and threat_level in ("HIGH", "CRITICAL"):
        return "hostile"
    return ""


# ==========================================
# TABULAR DISPLAY FEATURE GENERATION
# ==========================================
# Based on C702-416L-ST Manual Figure 4-5 (authentic SAGE display format)

def generate_track_features(track: Track) -> Dict[str, str]:
    """
    Generate the 5-feature tabular display format for a track.
    Returns dict with keys: feature_a, feature_b, feature_c, feature_d
    
    Format per SAGE manual:
    - Feature A: Track identification (4 chars)
    - Feature B: Altitude & speed category (4 chars)
    - Feature C: Classification & threat level (4 chars)
    - Feature D: Heading quadrant (2 chars)
    - Feature E: Central point marker (rendered separately)
    """
    return {
        "feature_a": generate_feature_a(track),
        "feature_b": generate_feature_b(track),
        "feature_c": generate_feature_c(track),
        "feature_d": generate_feature_d(track)
    }


def generate_feature_a(track: Track) -> str:
    """
    Feature A: Track identification
    Format: 4 characters (alphanumeric)
    
    Examples from manual:
    - "FPTKG" (truncated to 4: "FPTK")
    - "GRB "
    - "C 6 "
    """
    # Use track ID, pad or truncate to 4 chars
    id_str = track.id or "UNK"
    
    # Remove common prefixes for cleaner display
    if id_str.startswith("TK"):
        id_str = id_str[2:]
    elif id_str.startswith("TRACK"):
        id_str = id_str[5:]
    
    # Truncate to 4 chars, pad with spaces if needed
    result = id_str[:4].ljust(4)
    return result


def generate_feature_b(track: Track) -> str:
    """
    Feature B: Altitude in thousands of feet - 2 characters.

    On the real display, speed lived in the VECTOR (its length is
    proportional to speed - C702 fig 4-9), so the old 2-char speed
    category here was redundant. The block now matches the manual's
    compact 3-row grid: A1-A4 / E D1-D2 B1-B2 / C1-C4 (fig 4-8).

    Examples: "35" = 35,000 feet; " 8" = 8,000 feet; "??" until a height
    request has come back (height was a round-trip to a height-finder site,
    never free).
    """
    if getattr(track, "height_status", "known") != "known":
        return "??"
    alt_thousands = track.altitude // 1000
    return str(alt_thousands).rjust(2)[:2]


def generate_feature_c(track: Track) -> str:
    """
    Feature C: Classification and threat level
    Format: 4 characters
    
    Encoding:
    - First 2 chars: Track type
      * "FR" = Friendly
      * "HS" = Hostile
      * "UN" = Unknown
      * "MS" = Missile
      * "BM" = Bomber
      * "FT" = Fighter
    - Last 2 chars: Threat level
      * " L" = Low
      * " M" = Medium
      * " H" = High
      * " C" = Critical
    
    Examples:
    - "HS H" = Hostile, High threat
    - "FR L" = Friendly, Low threat
    - "UN M" = Unknown, Medium threat
    """
    # Track type
    track_type = track.track_type.lower()
    if track_type == "friendly":
        type_str = "FR"
    elif track_type == "hostile":
        type_str = "HS"
    elif track_type == "unknown":
        type_str = "UN"
    elif track_type == "missile":
        type_str = "MS"
    elif track_type == "bomber":
        type_str = "BM"
    elif track_type == "fighter":
        type_str = "FT"
    else:
        type_str = "  "
    
    # Threat level
    threat = track.threat_level.upper()
    if threat == "CRITICAL":
        threat_str = " C"
    elif threat == "HIGH":
        threat_str = " H"
    elif threat == "MEDIUM":
        threat_str = " M"
    elif threat == "LOW":
        threat_str = " L"
    else:
        threat_str = "  "
    
    return type_str + threat_str


def generate_feature_d(track: Track) -> str:
    """
    Feature D: Heading quadrant
    Format: 2 characters
    
    Encoding (8 compass directions):
    - "N " = North (337.5° - 22.5°)
    - "NE" = Northeast (22.5° - 67.5°)
    - "E " = East (67.5° - 112.5°)
    - "SE" = Southeast (112.5° - 157.5°)
    - "S " = South (157.5° - 202.5°)
    - "SW" = Southwest (202.5° - 247.5°)
    - "W " = West (247.5° - 292.5°)
    - "NW" = Northwest (292.5° - 337.5°)
    
    Examples:
    - "W " = Westbound
    - "NE" = Northeast bound
    """
    heading = track.heading
    
    # Normalize heading to 0-360 range
    heading = heading % 360
    
    # Determine compass direction
    if heading >= 337.5 or heading < 22.5:
        return "N "
    elif heading >= 22.5 and heading < 67.5:
        return "NE"
    elif heading >= 67.5 and heading < 112.5:
        return "E "
    elif heading >= 112.5 and heading < 157.5:
        return "SE"
    elif heading >= 157.5 and heading < 202.5:
        return "S "
    elif heading >= 202.5 and heading < 247.5:
        return "SW"
    elif heading >= 247.5 and heading < 292.5:
        return "W "
    elif heading >= 292.5 and heading < 337.5:
        return "NW"
    else:
        return "  "


def calculate_position_mode(track: Track) -> int:
    """
    Determine best position mode for tabular display to avoid clutter.
    
    Position modes:
    - 0: RIGHT - Format to right of central point (E feature)
    - 1: LEFT - Format to left of central point
    - 2: ABOVE - Format above central point
    - 3: BELOW - Format below central point
    
    Simple heuristic based on screen quadrant:
    - Top-left quadrant (x < 0.5, y < 0.5): RIGHT
    - Top-right quadrant (x >= 0.5, y < 0.5): LEFT
    - Bottom-left quadrant (x < 0.5, y >= 0.5): RIGHT
    - Bottom-right quadrant (x >= 0.5, y >= 0.5): LEFT
    
    This prevents formats from running off screen edges.
    """
    x, y = track.x, track.y
    
    if x < 0.5 and y < 0.5:
        return 0  # RIGHT
    elif x >= 0.5 and y < 0.5:
        return 1  # LEFT
    elif x < 0.5 and y >= 0.5:
        return 0  # RIGHT
    else:
        return 1  # LEFT


def update_track_display_features(track: Track) -> None:
    """
    Update all tabular display features for a track in-place.
    Call this after track data changes (position, heading, altitude, etc.)
    """
    features = generate_track_features(track)
    track.feature_a = features["feature_a"]
    track.feature_b = features["feature_b"]
    track.feature_c = features["feature_c"]
    track.feature_d = features["feature_d"]
    track.position_mode = calculate_position_mode(track)
