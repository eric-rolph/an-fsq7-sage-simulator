"""
Scenario definitions for the AN/FSQ-7 SAGE simulator.

Each scenario defines initial conditions (target positions, headings, threats)
to allow quick testing and demonstration of different operational situations.

Updated for Priority 4: Scenario System Enhancement
- Learning objectives for educational value
- Success criteria for mission completion
- Difficulty ratings
"""

from typing import List, Dict, Any
from .models import RadarTarget


class Scenario:
    """Defines a mission scenario with initial conditions and learning objectives."""
    
    def __init__(
        self,
        name: str,
        description: str,
        targets: List[RadarTarget],
        learning_objectives: List[str] = None,
        success_criteria: str = "Complete all objectives",
        difficulty: str = "beginner",  # "beginner", "intermediate", "advanced", "expert"
        objectives: List[str] = None,
        time_limit_seconds: int = 0  # 0 = no time limit; otherwise debrief auto-opens at expiry
    ):
        self.name = name
        self.description = description
        self.targets = targets
        self.learning_objectives = learning_objectives or []
        self.success_criteria = success_criteria
        self.difficulty = difficulty
        self.objectives = objectives or ["Detect and track all targets", "Classify threats correctly", "Assign interceptors"]
        self.time_limit_seconds = time_limit_seconds


# Pre-defined scenarios
SCENARIOS = {
    "Demo 1 - Three Inbound": Scenario(
        name="Demo 1 - Three Inbound",
        description="3 inbound aircraft from different headings, mixed threat levels",
        targets=[
            RadarTarget(
                target_id="K101",
                x=100, y=100,
                heading=45,
                speed=450,
                altitude=25000,
                target_type="AIRCRAFT",
                threat_level="HIGH"
            ),
            RadarTarget(
                target_id="K102",
                x=700, y=100,
                heading=135,
                speed=380,
                altitude=30000,
                target_type="AIRCRAFT",
                threat_level="MEDIUM"
            ),
            RadarTarget(
                target_id="K103",
                x=400, y=500,
                heading=0,
                speed=520,
                altitude=35000,
                target_type="AIRCRAFT",
                threat_level="LOW"
            ),
        ],
        learning_objectives=[
            "Practice basic track detection and identification",
            "Learn to prioritize threats by level",
            "Master light gun selection and track detail viewing"
        ],
        success_criteria="Detect all 3 tracks and correctly identify threat levels",
        difficulty="beginner",
        objectives=[
            "Detect all 3 inbound tracks",
            "Classify each track by threat level",
            "Assign interceptors to HIGH threats first"
        ]
    ),
    
    "Demo 2 - Mixed Friendly/Unknown": Scenario(
        name="Demo 2 - Mixed Friendly/Unknown",
        description="Mix of friendly, unknown, and hostile aircraft",
        objectives=[
            "Identify every contact before committing weapons",
            "Use IFF and crosstell - not every unknown is hostile",
            "Intercept only confirmed hostiles",
        ],
        success_criteria="All contacts identified; no friendly engaged",
        targets=[
            RadarTarget(
                target_id="K201",
                x=200, y=300,
                heading=90,
                speed=300,
                altitude=15000,
                target_type="FRIENDLY",
                threat_level="LOW"
            ),
            RadarTarget(
                target_id="K202",
                x=600, y=400,
                heading=270,
                speed=600,
                altitude=40000,
                target_type="UNKNOWN",
                threat_level="HIGH"
            ),
            RadarTarget(
                target_id="K203",
                x=400, y=200,
                heading=180,
                speed=450,
                altitude=28000,
                target_type="AIRCRAFT",
                threat_level="MEDIUM"
            ),
            RadarTarget(
                target_id="K204",
                x=100, y=500,
                heading=45,
                speed=350,
                altitude=20000,
                target_type="FRIENDLY",
                threat_level="LOW"
            ),
            RadarTarget(
                target_id="K205",
                x=700, y=300,
                heading=225,
                speed=750,
                altitude=50000,
                target_type="MISSILE",
                threat_level="HIGH"
            ),
        ]
    ),
    
    "Demo 3 - High Threat Saturation": Scenario(
        name="Demo 3 - High Threat Saturation",
        description="Multiple high-threat targets approaching simultaneously",
        objectives=[
            "Triage: work the fastest, closest threats first",
            "Keep every bomber outside the bomb release line",
            "Manage your interceptor force - it is finite",
        ],
        success_criteria="No hostile crosses a bomb release line",
        targets=[
            RadarTarget(
                target_id="K301",
                x=50, y=50,
                heading=45,
                speed=800,
                altitude=45000,
                target_type="MISSILE",
                threat_level="HIGH"
            ),
            RadarTarget(
                target_id="K302",
                x=750, y=50,
                heading=135,
                speed=750,
                altitude=42000,
                target_type="MISSILE",
                threat_level="HIGH"
            ),
            RadarTarget(
                target_id="K303",
                x=50, y=550,
                heading=315,
                speed=700,
                altitude=48000,
                target_type="AIRCRAFT",
                threat_level="HIGH"
            ),
            RadarTarget(
                target_id="K304",
                x=750, y=550,
                heading=225,
                speed=720,
                altitude=46000,
                target_type="AIRCRAFT",
                threat_level="HIGH"
            ),
            RadarTarget(
                target_id="K305",
                x=400, y=100,
                heading=180,
                speed=680,
                altitude=44000,
                target_type="MISSILE",
                threat_level="HIGH"
            ),
            RadarTarget(
                target_id="K306",
                x=400, y=500,
                heading=0,
                speed=690,
                altitude=47000,
                target_type="AIRCRAFT",
                threat_level="HIGH"
            ),
        ]
    ),
    
    "Demo 4 - Patrol Route": Scenario(
        name="Demo 4 - Patrol Route",
        description="Friendly patrol aircraft with unknown contacts",
        objectives=[
            "Exercise restraint - do not launch on friendlies",
            "Identify all traffic; most of it is routine",
            "Hold fire unless a track is confirmed hostile",
        ],
        success_criteria="Zero friendly-fire incidents; all traffic identified",
        targets=[
            RadarTarget(
                target_id="K401",
                x=150, y=300,
                heading=90,
                speed=280,
                altitude=18000,
                target_type="FRIENDLY",
                threat_level="LOW"
            ),
            RadarTarget(
                target_id="K402",
                x=650, y=300,
                heading=270,
                speed=280,
                altitude=18000,
                target_type="FRIENDLY",
                threat_level="LOW"
            ),
            RadarTarget(
                target_id="K403",
                x=400, y=400,
                heading=0,
                speed=450,
                altitude=32000,
                target_type="UNKNOWN",
                threat_level="MEDIUM"
            ),
            RadarTarget(
                target_id="K404",
                x=300, y=150,
                heading=135,
                speed=380,
                altitude=25000,
                target_type="UNKNOWN",
                threat_level="MEDIUM"
            ),
        ]
    ),
    
    # ========================================
    # EDUCATIONAL SCENARIOS (Priority 4)
    # ========================================
    
    "Scenario 5 - Correlation Training": Scenario(
        name="Scenario 5 - Correlation Training",
        description="Learn manual track classification with ambiguous targets requiring operator judgment",
        targets=[
            # Unknown aircraft with unclear IFF
            RadarTarget(
                target_id="K501",
                x=150, y=200,
                heading=90,
                speed=420,
                altitude=28000,
                target_type="UNKNOWN",
                threat_level="UNKNOWN"
            ),
            # Friendly with intermittent IFF
            RadarTarget(
                target_id="K502",
                x=650, y=350,
                heading=270,
                speed=380,
                altitude=22000,
                target_type="UNKNOWN",  # Should be classified as FRIENDLY
                threat_level="UNKNOWN"
            ),
            # Hostile with no IFF response
            RadarTarget(
                target_id="K503",
                x=400, y=100,
                heading=180,
                speed=550,
                altitude=35000,
                target_type="UNKNOWN",  # Should be classified as HOSTILE
                threat_level="UNKNOWN"
            ),
            # Commercial airliner off-course
            RadarTarget(
                target_id="K504",
                x=200, y=500,
                heading=45,
                speed=320,
                altitude=31000,
                target_type="UNKNOWN",  # Should be classified as FRIENDLY
                threat_level="UNKNOWN"
            ),
        ],
        learning_objectives=[
            "Practice manual track correlation when IFF is ambiguous",
            "Learn to use speed, altitude, and heading to infer track type",
            "Master light gun selection for detailed track inspection",
            "Understand when to escalate uncertain tracks to higher authority"
        ],
        success_criteria="Correctly classify all 4 tracks using manual correlation within 3 minutes",
        difficulty="intermediate",
        objectives=[
            "Select each uncorrelated track with light gun",
            "Analyze speed, altitude, heading patterns",
            "Manually classify all tracks correctly",
            "Complete within 180 seconds"
        ]
    ),
    
    "Scenario 6 - Equipment Degradation": Scenario(
        name="Scenario 6 - Equipment Degradation",
        description="Handle vacuum tube failures while maintaining air defense during active threats",
        targets=[
            # Wave 1: Initial hostiles
            RadarTarget(
                target_id="K601",
                x=100, y=150,
                heading=60,
                speed=480,
                altitude=26000,
                target_type="AIRCRAFT",
                threat_level="HIGH"
            ),
            RadarTarget(
                target_id="K602",
                x=700, y=200,
                heading=120,
                speed=500,
                altitude=29000,
                target_type="AIRCRAFT",
                threat_level="HIGH"
            ),
            # Friendlies that need routing
            RadarTarget(
                target_id="K603",
                x=300, y=450,
                heading=0,
                speed=340,
                altitude=18000,
                target_type="FRIENDLY",
                threat_level="LOW"
            ),
            # Additional hostile during tube failures
            RadarTarget(
                target_id="K604",
                x=500, y=100,
                heading=150,
                speed=520,
                altitude=32000,
                target_type="AIRCRAFT",
                threat_level="CRITICAL"
            ),
        ],
        learning_objectives=[
            "Learn to prioritize critical targets during system degradation",
            "Practice rapid tube replacement under pressure",
            "Understand how performance penalty affects processing rates",
            "Master decision-making when system capacity is reduced"
        ],
        success_criteria="Maintain 70%+ system performance and intercept all CRITICAL threats",
        difficulty="advanced",
        objectives=[
            "Replace failed tubes within 30 seconds of failure",
            "Keep system performance above 70%",
            "Assign interceptors to all CRITICAL threats",
            "Complete scenario without missing high-priority targets"
        ]
    ),
    
    "Scenario 7 - Saturated Defense": Scenario(
        name="Scenario 7 - Saturated Defense",
        description="Defend against overwhelming attack with limited interceptor resources - prioritization is key",
        targets=[
            # Bomber wave - high priority
            RadarTarget(
                target_id="K701",
                x=100, y=100,
                heading=45,
                speed=420,
                altitude=28000,
                target_type="AIRCRAFT",
                threat_level="CRITICAL"
            ),
            RadarTarget(
                target_id="K702",
                x=150, y=250,
                heading=60,
                speed=410,
                altitude=26000,
                target_type="AIRCRAFT",
                threat_level="CRITICAL"
            ),
            # Fighter escorts - medium priority
            RadarTarget(
                target_id="K703",
                x=200, y=150,
                heading=50,
                speed=580,
                altitude=32000,
                target_type="AIRCRAFT",
                threat_level="HIGH"
            ),
            RadarTarget(
                target_id="K704",
                x=250, y=300,
                heading=55,
                speed=590,
                altitude=31000,
                target_type="AIRCRAFT",
                threat_level="HIGH"
            ),
            # Reconnaissance aircraft - lower priority
            RadarTarget(
                target_id="K705",
                x=650, y=400,
                heading=270,
                speed=350,
                altitude=42000,
                target_type="AIRCRAFT",
                threat_level="MEDIUM"
            ),
            # Decoy drones - distraction
            RadarTarget(
                target_id="K706",
                x=500, y=150,
                heading=135,
                speed=280,
                altitude=15000,
                target_type="UNKNOWN",
                threat_level="LOW"
            ),
            RadarTarget(
                target_id="K707",
                x=550, y=200,
                heading=140,
                speed=290,
                altitude=16000,
                target_type="UNKNOWN",
                threat_level="LOW"
            ),
            # Missile launch platform - CRITICAL
            RadarTarget(
                target_id="K708",
                x=300, y=100,
                heading=90,
                speed=460,
                altitude=24000,
                target_type="AIRCRAFT",
                threat_level="CRITICAL"
            ),
        ],
        learning_objectives=[
            "Learn strategic prioritization when overwhelmed",
            "Practice rapid threat assessment under time pressure",
            "Master interceptor resource allocation",
            "Understand the cost of engaging low-priority targets"
        ],
        success_criteria="Intercept all 3 CRITICAL threats before they penetrate defensive perimeter",
        difficulty="expert",
        objectives=[
            "Identify all CRITICAL threats (bombers and missile platform)",
            "Assign all 3 available interceptors to CRITICAL targets only",
            "Ignore or defer LOW and MEDIUM threats",
            "Achieve intercept before targets reach 200-mile range"
        ],
        # Scenario events warn the intercept window closes at ~120s
        time_limit_seconds=150
    ),

    "Scenario 8 - Storm Front": Scenario(
        name="Scenario 8 - Storm Front",
        description="A frontal system sweeps the sector; rain clutter obscures contacts and a hostile uses the storm as cover",
        targets=[
            # Friendly transport on an airway, will pass through the front
            RadarTarget(
                target_id="K801",
                x=150, y=550,
                heading=15,
                speed=310,
                altitude=18000,
                target_type="FRIENDLY",
                threat_level="LOW"
            ),
            # Friendly patrol orbiting on station
            RadarTarget(
                target_id="K802",
                x=600, y=500,
                heading=300,
                speed=420,
                altitude=28000,
                target_type="FRIENDLY",
                threat_level="LOW"
            ),
            # Unknown at the storm's leading edge - hard to classify in clutter
            RadarTarget(
                target_id="K803",
                x=240, y=220,
                heading=70,
                speed=440,
                altitude=26000,
                target_type="UNKNOWN",
                threat_level="MEDIUM"
            ),
            # Clear-air unknown for contrast (auto-correlates normally)
            RadarTarget(
                target_id="K804",
                x=650, y=200,
                heading=200,
                speed=380,
                altitude=22000,
                target_type="UNKNOWN",
                threat_level="MEDIUM"
            ),
        ],
        learning_objectives=[
            "Recognize rain clutter on the situation display",
            "Understand why returns inside precipitation are unreliable",
            "Practice manual classification when auto-correlation fails in clutter"
        ],
        success_criteria="Classify every track, including contacts obscured by the storm front",
        difficulty="intermediate",
        objectives=[
            "Identify the storm cells as weather, not targets",
            "Manually classify the contact hidden inside the storm",
            "Keep tracking friendlies as they transit the front"
        ]
    ),

    "Scenario 9 - ECM Corridor": Scenario(
        name="Scenario 9 - ECM Corridor",
        description="A raid approaches behind a standoff jammer; the picture inside the jam zone is unreliable until the EW carrier is killed",
        targets=[
            # EW carrier - the jammer rides this track (see scenario events)
            RadarTarget(
                target_id="K901",
                x=400, y=80,
                heading=90,
                speed=400,
                altitude=40000,
                target_type="AIRCRAFT",
                threat_level="HIGH"
            ),
            # Strike aircraft inside the future jam corridor
            RadarTarget(
                target_id="K902",
                x=300, y=120,
                heading=80,
                speed=470,
                altitude=34000,
                target_type="AIRCRAFT",
                threat_level="HIGH"
            ),
            RadarTarget(
                target_id="K903",
                x=500, y=130,
                heading=100,
                speed=465,
                altitude=33000,
                target_type="AIRCRAFT",
                threat_level="HIGH"
            ),
            # Friendly interceptor patrol south of the corridor
            RadarTarget(
                target_id="K904",
                x=400, y=600,
                heading=0,
                speed=450,
                altitude=30000,
                target_type="FRIENDLY",
                threat_level="LOW"
            ),
        ],
        learning_objectives=[
            "Recognize jamming strobes on the situation display",
            "Understand how ECM denies IFF and degrades track confidence",
            "Learn to prioritize the jammer carrier to restore the picture"
        ],
        success_criteria="Destroy the EW carrier, then classify and intercept the strike aircraft",
        difficulty="advanced",
        objectives=[
            "Locate the jamming source from the bearing strobes",
            "Assign an interceptor to the EW carrier (K901)",
            "Classify the strike aircraft once jamming clears"
        ],
        time_limit_seconds=240
    ),

    "Scenario 10 - Combined Arms": Scenario(
        name="Scenario 10 - Combined Arms",
        description="A large raid exploits a storm front and layered jamming; the ultimate test of operating with a degraded picture",
        targets=[
            # EW carrier leading the raid from the northwest
            RadarTarget(
                target_id="K1001",
                x=150, y=150,
                heading=60,
                speed=410,
                altitude=41000,
                target_type="AIRCRAFT",
                threat_level="HIGH"
            ),
            # Lead bombers
            RadarTarget(
                target_id="K1002",
                x=100, y=250,
                heading=55,
                speed=450,
                altitude=36000,
                target_type="AIRCRAFT",
                threat_level="CRITICAL"
            ),
            RadarTarget(
                target_id="K1003",
                x=200, y=100,
                heading=65,
                speed=445,
                altitude=37000,
                target_type="AIRCRAFT",
                threat_level="CRITICAL"
            ),
            # Unknown loitering near the future storm sector
            RadarTarget(
                target_id="K1004",
                x=620, y=180,
                heading=180,
                speed=360,
                altitude=24000,
                target_type="UNKNOWN",
                threat_level="MEDIUM"
            ),
        ],
        learning_objectives=[
            "Operate with weather clutter and jamming degrading the picture simultaneously",
            "Prioritize interceptors between the jammer carrier and bombers",
            "Maintain situational awareness when auto-correlation is unreliable"
        ],
        success_criteria="Stop both CRITICAL bombers despite weather and ECM degradation",
        difficulty="expert",
        objectives=[
            "Silence the lead jammer by killing K1001",
            "Intercept both CRITICAL bombers",
            "Manually classify contacts emerging from the storm sector"
        ],
        time_limit_seconds=210
    ),
}


def get_scenario(name: str) -> Scenario:
    """Get a scenario by name."""
    return SCENARIOS.get(name)


def list_scenarios() -> List[str]:
    """Get list of available scenario names."""
    return list(SCENARIOS.keys())


def load_scenario(simulator, name: str):
    """
    Load a scenario into the simulator.
    Clears existing targets and spawns scenario targets.
    """
    scenario = get_scenario(name)
    if scenario:
        simulator.radar_targets.clear()
        simulator.radar_targets.extend(scenario.targets)
        simulator.tracked_objects_count = len(scenario.targets)
        simulator.high_threat_count = sum(1 for t in scenario.targets 
                                          if t.threat_level == "HIGH")

