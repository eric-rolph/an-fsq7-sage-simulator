"""
Interactive SAGE Simulator - Main Integration

Wires together all interactive components:
- Radar scope with WebGL rendering
- CPU execution trace panel
- Light gun selection system
- SD Console controls
- Geographic overlays
- Tube maintenance mini-game
- Tutorial/mission system

Runs 500ms tick loop for realistic scenario advancement.
"""

import reflex as rx
import json
from typing import List, Set, Optional, Dict, Any
from datetime import datetime
import asyncio
import time
from .components_v2 import script_loader

# Import state model
from . import state_model

# Import simulation models and scenarios
from .sim import models as sim_models
from .sim import scenarios as sim_scenarios
from .sim import scenario_events  # NEW: Dynamic scenario events
from .sim import weather as sim_weather  # Weather clutter (advanced scenarios)
from .sim import ecm as sim_ecm  # ECM jamming (advanced scenarios)

# Import all our component modules
from .components_v2 import (
    scenarios_layered,
    execution_trace_panel,
    light_gun,
    sd_console,
    geographic_overlays,
    tube_maintenance,
    tutorial_system,
    radar_scope,
    network_stations,
    system_messages,  # NEW: Operator goal flow requirement #2
    scenario_selector,  # NEW: Scenario switching UI
    simulation_controls,  # NEW: Pause/play/speed controls
    crt_effects,  # NEW: Authentic P7 phosphor CRT display effects
    track_classification_panel,  # NEW: Manual track classification UI
    interceptor_panel,  # NEW: Interceptor assignment system
    system_inspector,  # NEW: System Inspector Overlay (Priority 3)
    scenario_debrief,  # NEW: Scenario Debrief Panel (Priority 4)
    sound_effects,  # NEW: Sound Effects & Audio Feedback (Priority 5)
    keyboard_shortcuts,  # NEW: Keyboard Shortcuts & Accessibility (Priority 1)
    operator_workflow,  # NEW: Operator Goal Flow (Requirement #1)
    tactical_console,  # Unified docked tactical station + contact roster
)
from .components_v2.operator_workflow import unified_action_panel, workflow_progress_bar
from .components_v2.radar_scope_native import radar_scope_with_init


# World pacing: knots -> normalized screen units per sim-second, for tracks
# and interceptors alike (ratios between aircraft stay honest). At 0.000018,
# a 450kt bomber crosses corner-to-center in ~55 sim-seconds - enough time to
# hook, interrogate IFF/height/crosstell, classify, and scramble at 1x normal
# speed without needing 0.5x crutch, while still losing cities if you dawdle.
KNOTS_TO_SCREEN = 0.000022


class InteractiveSageState(rx.State):
    """
    Main state container for the interactive SAGE simulator
    Single source of truth for all UI and simulation state
    """
    
    # ===== SIMULATION STATE =====
    tracks: List[state_model.Track] = []
    interceptors: List[state_model.Interceptor] = []
    world_time: int = 0  # milliseconds since start
    is_running: bool = False
    current_scenario_name: str = "Demo 1 - Three Inbound"
    is_paused: bool = False
    speed_multiplier: float = 1.0
    _background_task_started: bool = False  # Track if simulation loop is running
    _event_timeline: Any = None  # Backend-only: Timeline of scenario events
    scenario_elapsed_time: float = 0.0  # Seconds since scenario start
    active_events_count: int = 0  # Number of currently active scenario events

    # ===== ENVIRONMENT STATE (weather + ECM, advanced scenarios) =====
    _weather: Any = None  # Backend-only: sim_weather.WeatherSystem
    _ecm: Any = None  # Backend-only: sim_ecm.ECMEnvironment
    _prejam_confidence: Dict[str, str] = {}  # Confidence to restore when jamming clears
    weather_active: bool = False  # Any weather cell currently on the scope
    ecm_active: bool = False  # Any jammer currently radiating
    environment_json: str = '{"weather_cells": [], "jammers": []}'  # For JS renderer

    # ===== SCORING / TIME PRESSURE STATE =====
    _true_track_types: Dict[str, str] = {}  # Ground truth for classification scoring ("" = any accepted)
    _scenario_total_tracks: int = 0  # All tracks that ever appeared this scenario
    _adversity_classifications: int = 0  # Manual classifications made while jammed/obscured

    # RD (radar data) plots: the digitized returns the SD displayed alongside
    # track symbology (C702 p.5: the RD drum held 18,432 point messages vs
    # 1,536 TD track messages). Anonymous, noisy, sometimes spurious - the
    # raw material tracks are made of. Ring buffer of recent plots.
    _radar_plots: List[Dict[str, float]] = []

    # Persistent outcome records: scoring must survive track removal.
    # (Old scoring only looked at tracks still on scope at debrief time, so
    # splashing a bomber LOWERED your score and kills were never counted.)
    _classification_records: Dict[str, str] = {}  # track_id -> operator's call
    _tracks_worked: Set[str] = set()  # track ids the operator selected/inspected
    _intercept_attempts: int = 0     # interceptor assignments made
    _splashed_hostiles: int = 0      # ground-truth hostiles destroyed
    _splashed_friendlies: int = 0    # ground-truth friendlies destroyed (disaster)
    _leaked_hostiles: List[str] = []  # "city" names hit by bombers that got through
    cities_lost: int = 0  # public counter driving the CITIES LOST chip
    mission_started: bool = False  # BEGIN pressed; world holds until then
    _scenario_scored: bool = False  # latch: auto-debrief fires once per scenario
    _pre_identified_tracks: int = 0  # tracks that spawn already identified
    _time_warning_sent: bool = False  # 30-second warning issued
    scenario_time_limit: int = 0  # Seconds; 0 = no limit
    
    # ===== CPU STATE =====
    current_program: str = ""
    cpu_trace: state_model.CpuTrace = None
    execution_speed: str = "realtime"  # realtime | slow | step
    
    # ===== PERFORMANCE OPTIMIZATION STATE =====
    # Track last feature update values to avoid unnecessary regeneration
    _track_feature_cache: Dict[str, Dict[str, int]] = {}
    
    # ===== LIGHT GUN STATE =====
    lightgun_armed: bool = False
    selected_track_id: str = ""
    
    # ===== TRACK CLASSIFICATION PANEL STATE =====
    show_classification_panel: bool = False
    classifying_track_id: str = ""
    show_correlation_help: bool = False
    
    # ===== SD CONSOLE STATE =====
    active_filters: Set[str] = set()
    active_overlays: Set[str] = {"range_rings", "coastlines", "flight_paths"}
    scope_center_x: float = 0.0
    scope_center_y: float = 0.0
    scope_zoom: float = 1.0
    brightness: float = 0.75
    
    # ===== SYSTEM MESSAGES STATE =====
    system_messages_log: List[system_messages.SystemMessage] = []
    
    # ===== MAINTENANCE STATE =====
    maintenance: state_model.MaintenanceState = state_model.MaintenanceState(
        tubes=[state_model.TubeState(id=i, health=100, status="ok") for i in range(64)],
        performance_penalty=0.0
    )
    replacing_tube_id: int = -1
    
    # ===== TUTORIAL STATE =====
    current_mission_id: int = 0
    current_step_num: int = 0
    completed_missions: Set[int] = set()
    show_welcome: bool = True
    tutorial_active: bool = False
    
    # ===== SYSTEM INSPECTOR STATE (Priority 3) =====
    show_system_inspector: bool = False
    # CPU State
    cpu_accumulator: int = 0
    cpu_index_register: int = 0
    cpu_program_counter: int = 0
    cpu_current_instruction: str = "IDLE"
    cpu_memory_address: int = 0
    cpu_instruction_queue_depth: int = 0
    # Queue State
    radar_queue_depth: int = 0
    track_queue_depth: int = 0
    display_queue_depth: int = 0
    radar_processing_rate: int = 0
    track_processing_rate: int = 0
    display_processing_rate: int = 0
    
    # ===== SCENARIO DEBRIEF STATE (Priority 4) =====
    scenario_complete: bool = False
    scenario_start_time: float = 0.0
    scenario_metrics: Dict[str, Any] = {}

    # Flat, typed debrief fields for UI binding (set by complete_scenario).
    # The panel binds these directly instead of digging into the dict above.
    debrief_score: int = 0
    debrief_grade: str = "F"
    debrief_grade_text: str = "UNSATISFACTORY"
    debrief_history_title: str = ""
    debrief_history_text: str = ""
    _history_note_index: int = 0
    # Per-scenario best grades, persisted in the browser across sessions
    scenario_grades: str = rx.LocalStorage("{}")
    debrief_best_grade: str = ""  # best-so-far for the scenario just scored
    debrief_detection_pct: int = 0
    debrief_detection_label: str = ""
    debrief_detection_points: str = ""
    debrief_classification_pct: int = 0
    debrief_classification_label: str = ""
    debrief_classification_points: str = ""
    debrief_intercept_pct: int = 0
    debrief_intercept_label: str = ""
    debrief_intercept_points: str = ""
    debrief_duration_label: str = ""
    debrief_adversity_label: str = ""  # Empty = row hidden
    debrief_time_label: str = ""  # Empty = row hidden
    debrief_objectives: List[str] = []
    debrief_success_criteria: str = ""
    debrief_learning_moments: List[Dict[str, str]] = []
    
    # ===== SOUND EFFECTS STATE (Priority 5) =====
    ambient_volume: float = 0.3
    effects_volume: float = 0.7
    alerts_volume: float = 0.8
    mute_all: bool = False
    sound_enabled: bool = True
    
    # ===== NETWORK STATION VIEW STATE (Priority 6) =====
    show_network_view: bool = False
    selected_station_id: str = ""
    
    # ===== KEYBOARD SHORTCUTS STATE (Priority 1) =====
    keyboard_help_visible: bool = False
    show_performance_overlay: bool = False
    network_stations_data: str = "[]"  # JSON of all stations
    
    # ===== 7x7 SECTOR GRID STATE (IBM DSP Authentic Feature) =====
    show_sector_grid: bool = False
    expansion_level: int = 1  # 1x, 2x, 4x, 8x magnification
    selected_sector_row: int = 3  # 0-6 (center = 3)
    selected_sector_col: int = 3  # 0-6 (center = 3)
    
    @rx.var
    def selected_track(self) -> Optional[state_model.Track]:
        """Get the currently selected track object"""
        if not self.selected_track_id:
            return None
        return next((t for t in self.tracks if t.id == self.selected_track_id), None)
    
    @rx.var
    def current_workflow_step(self) -> str:
        """Get current workflow step for progress bar"""
        track = self.selected_track
        if track:
            return track.workflow_step
        return "detect"

    @rx.var
    def active_track_count(self) -> int:
        return len(self.tracks)

    @rx.var
    def active_interceptor_count(self) -> int:
        return len(self.interceptors)

    # ===== SCENARIO EVENT SYSTEM STATE (Dynamic Scenarios) =====
    
    # ========================
    # SIMULATION CONTROL
    # ========================
    
    def start_simulation(self):
        """Resume simulation"""
        self.is_running = True
        self.is_paused = False
    
    def stop_simulation(self):
        """Stop the world: the tick loop checks is_paused, not is_running,
        so both must be set or the sim keeps running behind the debrief."""
        self.is_running = False
        self.is_paused = True
    
    @rx.event(background=True)
    async def simulation_tick_loop(self):
        """
        Background task that updates track positions.
        Respects pause flag and speed multiplier.
        """
        while True:
            await asyncio.sleep(1.0)  # Always sleep 1 second
            
            async with self:
                # Skip update if paused
                if self.is_paused:
                    continue
                
                # Update positions with speed multiplier applied
                dt = 1.0 * self.speed_multiplier
                self.update_track_positions(dt=dt)

                # Update interceptor positions and status
                self.update_interceptor_positions(dt=dt)

                # Tracks/interceptors are plain dataclasses mutated in place;
                # reassign so Reflex marks them dirty and pushes fresh payloads
                # to the client every tick (otherwise the scope freezes).
                self.tracks = list(self.tracks)
                self.interceptors = list(self.interceptors)
                
                # Increment world time (milliseconds)
                self.world_time += int(1000 * self.speed_multiplier)

                # Apply weather drift and ECM effects (must precede correlation,
                # which reads the jammed/weather_obscured flags)
                self.apply_environment_effects(dt=dt)

                # Process track correlation
                self.process_track_correlation(dt=dt)

                # Resolve in-flight identification round trips
                self._resolve_iff_challenges()
                self._resolve_height_requests()
                self._resolve_crosstell_checks()

                # Generate this scan's RD plots (digitized radar returns)
                self._generate_radar_plots()
                
                # Check tube degradation periodically
                if self.world_time % 10000 == 0:  # Every 10 seconds
                    self.degrade_tubes()
                
                # Keep the message log bounded (it rides the data bridge
                # on every delta and the sound scanner re-parses it)
                if len(self.system_messages_log) > 250:
                    self.system_messages_log = self.system_messages_log[-200:]

                # Update system inspector metrics (Priority 3)
                self.update_system_inspector_metrics()
                
                # Process scenario events (Dynamic scenario system)
                self.process_scenario_events()

                # Raid resolved: every ground-truth hostile splashed or leaked
                # (and no more scripted events pending) -> auto-debrief. The
                # player shouldn't have to guess that the exercise is over.
                if (not self.scenario_complete
                        and not self._scenario_scored
                        and self._scenario_total_tracks > 0
                        and (self._splashed_hostiles or self._leaked_hostiles)):
                    hostiles_left = any(
                        self._true_track_types.get(t.id) in ("hostile", "missile")
                        for t in self.tracks
                    )
                    events_pending = (
                        self._event_timeline is not None
                        and any(
                            not e.triggered
                            and getattr(getattr(e, "event_type", None), "name", "")
                            not in ("SYSTEM_MESSAGE", "TUTORIAL")
                            for e in self._event_timeline.events
                        )
                    )
                    if not hostiles_left and not events_pending:
                        self.add_system_message(
                            "RAID RESOLVED - all hostile tracks accounted for. Stand by for debrief.",
                            category="SCENARIO",
                        )
                        self.complete_scenario()
                        continue

                # Time pressure: warn at 30s remaining, debrief at expiry
                if (self.scenario_time_limit > 0 and not self.scenario_complete
                        and not self._scenario_scored):
                    remaining = self.scenario_time_limit - self.scenario_elapsed_time
                    if remaining <= 30 and not self._time_warning_sent:
                        self._time_warning_sent = True
                        self.add_system_message(
                            "30 SECONDS REMAINING in engagement window",
                            category="WARNING",
                        )
                    if remaining <= 0:
                        self.add_system_message(
                            "TIME EXPIRED - Engagement window closed",
                            category="WARNING",
                        )
                        self.complete_scenario(time_expired=True)
    
    async def tick_loop(self):
        """Legacy main simulation loop - replaced by simulation_tick_loop"""
        while self.is_running:
            await asyncio.sleep(0.5)
            self.world_time += 500
            
            # Advance world (move tracks, spawn scenarios, resolve intercepts)
            # updated_tracks = scenarios_layered.advance_world(500, self.tracks, self.maintenance)
            # self.tracks = updated_tracks
            # TODO: Implement advance_world in scenarios_layered.py
            pass
            
            # Check tube degradation
            self.degrade_tubes()
            
            # Check mission progress
            if self.tutorial_active:
                self.check_mission_step()
    
    def degrade_tubes(self):
        """Random tube failures over time"""
        import random
        if random.random() < 0.001:  # 0.1% chance per tick
            healthy_tubes = [t for t in self.maintenance.tubes if t.status == "ok"]
            if healthy_tubes:
                tube = random.choice(healthy_tubes)
                tube.status = "degrading"
                tube.health = 50
    
    def update_track_positions(self, dt: float = 1.0):
        """
        Update all track positions based on velocity.
        
        Args:
            dt: Time delta in seconds (default 1.0 second per update)
        """
        leaked_ids = []
        for track in self.tracks:
            # Save current position to trail (keep last 7 scans - IBM DSP authentic)
            # IBM Documentation: "the last seven scans were always shown"
            # At 2.5-second refresh cycle: 7 scans = 17.5 seconds of history
            track.trail.append((track.x, track.y))
            if len(track.trail) > 7:
                track.trail = track.trail[-7:]

            # Update position based on velocity
            track.x += track.vx * dt
            track.y += track.vy * dt

            # A missile at impact time detonates: leak against nearest city
            if (track.track_type == "missile" and track.t_minus is not None
                    and track.t_minus <= 0.5):
                nearest = min(
                    geographic_overlays.MAJOR_CITIES,
                    key=lambda c: (track.x - c.x) ** 2 + (track.y - c.y) ** 2,
                )
                leaked_ids.append((track.id, nearest.label))
                continue

            # FAIL STATE: a ground-truth hostile that reaches a defended city
            # releases its weapon. This is what the whole game is about losing.
            if self._true_track_types.get(track.id) in ("hostile", "missile"):
                for city in geographic_overlays.MAJOR_CITIES:
                    dx = track.x - city.x
                    dy = track.y - city.y
                    if (dx * dx + dy * dy) ** 0.5 < 0.035:
                        leaked_ids.append((track.id, city.label))
                        break
            
            # Wrap around boundaries (0.0 to 1.0 normalized space)
            if track.x < 0.0:
                track.x += 1.0
            elif track.x > 1.0:
                track.x -= 1.0
                
            if track.y < 0.0:
                track.y += 1.0
            elif track.y > 1.0:
                track.y -= 1.0
            
            # Update t_minus for missiles (Time to Impact on Sector Center)
            if track.track_type == "missile":
                import math
                # Assume target is center of sector (0.5, 0.5)
                dx = 0.5 - track.x
                dy = 0.5 - track.y
                dist = math.sqrt(dx*dx + dy*dy)
                
                # Speed in normalized units per second
                speed_norm = math.sqrt(track.vx*track.vx + track.vy*track.vy)
                
                if speed_norm > 0:
                    track.t_minus = dist / speed_norm
                else:
                    track.t_minus = None
            
            # PERFORMANCE: Only regenerate tabular features if significant changes
            # Thresholds: 500ft altitude, 5° heading, 50 knots speed
            if track.id not in self._track_feature_cache:
                # First update - initialize tracking and generate features
                self._track_feature_cache[track.id] = {
                    'altitude': track.altitude,
                    'heading': track.heading,
                    'speed': track.speed
                }
                state_model.update_track_display_features(track)
            else:
                # Check if significant change occurred
                cache = self._track_feature_cache[track.id]
                altitude_changed = abs(track.altitude - cache['altitude']) > 500
                heading_changed = abs(track.heading - cache['heading']) > 5
                speed_changed = abs(track.speed - cache['speed']) > 50
                
                if altitude_changed or heading_changed or speed_changed:
                    # Update tracking and regenerate features
                    self._track_feature_cache[track.id] = {
                        'altitude': track.altitude,
                        'heading': track.heading,
                        'speed': track.speed
                    }
                    state_model.update_track_display_features(track)

        # Resolve leaks after the movement loop (mutating the list mid-loop is unsafe)
        for track_id, city in leaked_ids:
            self._leaked_hostiles.append(city)
            self.cities_lost = len(self._leaked_hostiles)
            self.tracks = [t for t in self.tracks if t.id != track_id]
            if track_id in self._track_feature_cache:
                del self._track_feature_cache[track_id]
            self.system_messages_log.append(
                system_messages.SystemMessage(
                    timestamp=datetime.now().strftime("%H:%M:%S"),
                    category="WARNING",
                    message=f"DEFENSE FAILED: {track_id} CROSSED BOMB RELEASE LINE - {city}",
                    details=f"Hostile penetrated the defense line over {city}. This is the outcome SAGE existed to prevent.",
                )
            )

    def update_interceptor_positions(self, dt: float = 1.0):
        """
        Update interceptor positions, handle status transitions, check for engagements.
        
        Args:
            dt: Time delta in seconds
        """
        import math
        
        for interceptor in self.interceptors:
            # Skip if at base or refueling
            if interceptor.status in ["READY", "REFUELING"]:
                continue
            
            # Find assigned target
            if not interceptor.assigned_target_id:
                continue
            
            target = next((t for t in self.tracks if t.id == interceptor.assigned_target_id), None)
            if not target:
                # Target lost, return to base
                interceptor.status = "RETURNING"
                interceptor.assigned_target_id = None
                continue
            
            # Handle status transitions
            if interceptor.status == "SCRAMBLING":
                # Rapid alert-pad scramble acceleration
                interceptor.current_speed = min(interceptor.current_speed + 150 * dt, interceptor.max_speed * 0.85)
                interceptor.altitude = min(interceptor.altitude + 1500 * dt, 40000)
                
                # Transition to AIRBORNE promptly once off the pad (~4-5 sim-seconds)
                if interceptor.current_speed >= interceptor.max_speed * 0.55:
                    interceptor.status = "AIRBORNE"
                    self.system_messages_log.append(
                        system_messages.SystemMessage(
                            timestamp=datetime.now().strftime("%H:%M:%S"),
                            category="INTERCEPT",
                            message=f"{interceptor.id} AIRBORNE - FIVE-MINUTE ALERT BIRDS ROLLING",
                            details=f"Proceeding to intercept {target.id}"
                        )
                    )
            
            elif interceptor.status == "AIRBORNE":
                # Continue accelerating on afterburner up to max intercept speed
                interceptor.current_speed = min(interceptor.current_speed + 120 * dt, interceptor.max_speed)
                # Move toward target
                dx = target.x - interceptor.x
                dy = target.y - interceptor.y
                distance = math.sqrt(dx*dx + dy*dy)
                
                if distance < 0.001:  # Already at target
                    continue
                
                # Update heading
                interceptor.heading = int(math.degrees(math.atan2(dy, dx)))

                # Same knots->normalized scale tracks use (KNOTS_TO_SCREEN):
                # an F-106 at 1200kt closes on a 450kt bomber at ~2.7x, which
                # is both honest and playable. The old /600 divisor made
                # fighters cross the whole scope every tick and overshoot.
                speed_factor = min(interceptor.current_speed * KNOTS_TO_SCREEN * dt, distance)

                # Move toward target (never past it)
                heading_rad = math.radians(interceptor.heading)
                interceptor.x += math.cos(heading_rad) * speed_factor
                interceptor.y += math.sin(heading_rad) * speed_factor
                
                # Consume fuel (rough approximation)
                fuel_consumption = 0.1 * dt  # 0.1% per second at full speed
                interceptor.fuel_percent = max(0, interceptor.fuel_percent - fuel_consumption)
                
                # Check weapon range
                if distance <= interceptor.engagement_range:
                    interceptor.status = "ENGAGING"
                    self.system_messages_log.append(
                        system_messages.SystemMessage(
                            timestamp=datetime.now().strftime("%H:%M:%S"),
                            category="INTERCEPT",
                            message=f"JUDY - {interceptor.id} has {target.id}, taking over the intercept",
                            details=f"Target in weapon range. Distance: {distance * 600:.1f} nm"
                        )
                    )
            
            elif interceptor.status == "ENGAGING":
                # Simulate engagement (simplified)
                # In real system this would involve weapons release, tracking, etc.
                if interceptor.weapons_remaining > 0:
                    import random
                    # Weapon doctrine: Genie fired singly (nuclear, Pk~0.85);
                    # Falcons fired in PAIRS (IR+SARH salvo, ~0.45 each ->
                    # ~0.70 per salvo). Sky Shield suggested real overall
                    # intercept rates near 25%, so this is still generous.
                    genie = "Genie" in (interceptor.weapon_type or "")
                    hit_probability = 0.85 if genie else 0.70
                    shots = 1 if genie else 2
                    if random.random() < hit_probability:
                        # Hit! Remove target and record the outcome permanently
                        # (scoring must not depend on what's still on scope)
                        removed_id = target.id
                        truth = self._true_track_types.get(removed_id, "hostile")
                        if truth == "friendly":
                            self._splashed_friendlies += 1
                            self.system_messages_log.append(
                                system_messages.SystemMessage(
                                    timestamp=datetime.now().strftime("%H:%M:%S"),
                                    category="WARNING",
                                    message=f"FRIENDLY DESTROYED: {removed_id} WAS FRIENDLY",
                                    details=f"{interceptor.id} destroyed a friendly aircraft. Board of inquiry convened."
                                )
                            )
                        else:
                            self._splashed_hostiles += 1
                            self.system_messages_log.append(
                                system_messages.SystemMessage(
                                    timestamp=datetime.now().strftime("%H:%M:%S"),
                                    category="INTERCEPT",
                                    message=f"SPLASH ONE: {removed_id} DESTROYED",
                                    details=f"{interceptor.id} successful engagement"
                                )
                            )
                        self.tracks = [t for t in self.tracks if t.id != removed_id]
                        # PERFORMANCE: Clean up feature cache for removed track
                        if removed_id in self._track_feature_cache:
                            del self._track_feature_cache[removed_id]
                        interceptor.status = "RETURNING"
                        interceptor.assigned_target_id = None
                        interceptor.weapons_remaining -= shots
                    else:
                        # Miss, try again
                        self.system_messages_log.append(
                            system_messages.SystemMessage(
                                timestamp=datetime.now().strftime("%H:%M:%S"),
                                category="INTERCEPT",
                                message=f"{interceptor.id} WEAPON MISS",
                                details=f"Re-engaging {target.id}"
                            )
                        )
                        interceptor.weapons_remaining = max(0, interceptor.weapons_remaining - shots)
                        if interceptor.weapons_remaining == 0:
                            interceptor.status = "RETURNING"
                            interceptor.assigned_target_id = None
                else:
                    # Out of weapons
                    interceptor.status = "RETURNING"
                    interceptor.assigned_target_id = None
            
            elif interceptor.status == "RETURNING":
                # Return to base
                dx = interceptor.base_x - interceptor.x
                dy = interceptor.base_y - interceptor.y
                distance = math.sqrt(dx*dx + dy*dy)
                
                if distance < 0.01:  # Close to base
                    interceptor.status = "REFUELING"
                    interceptor.current_speed = 0
                    interceptor.altitude = 0
                    interceptor.x = interceptor.base_x
                    interceptor.y = interceptor.base_y
                    self.system_messages_log.append(
                        system_messages.SystemMessage(
                            timestamp=datetime.now().strftime("%H:%M:%S"),
                            category="INTERCEPT",
                            message=f"{interceptor.id} LANDED",
                            details=f"Returned to {interceptor.base_name}"
                        )
                    )
                else:
                    # Fly home (same knots->normalized scale as outbound)
                    heading_rad = math.atan2(dy, dx)
                    interceptor.heading = int(math.degrees(heading_rad))
                    speed_factor = min(interceptor.current_speed * KNOTS_TO_SCREEN * dt, distance)
                    interceptor.x += math.cos(heading_rad) * speed_factor
                    interceptor.y += math.sin(heading_rad) * speed_factor

        # Refuel/rearm cycle: interceptors come back (the old code left them
        # REFUELING forever, making every aircraft single-use)
        for interceptor in self.interceptors:
            if interceptor.status == "REFUELING":
                interceptor.fuel_percent = min(100, interceptor.fuel_percent + 2 * dt)
                if interceptor.fuel_percent >= 100:
                    interceptor.status = "READY"
                    interceptor.weapons_remaining = max(interceptor.weapons_remaining, 2)
                    self.system_messages_log.append(
                        system_messages.SystemMessage(
                            timestamp=datetime.now().strftime("%H:%M:%S"),
                            category="INTERCEPT",
                            message=f"{interceptor.id} READY",
                            details=f"Refueled and rearmed at {interceptor.base_name}",
                        )
                    )

    def apply_environment_effects(self, dt: float = 1.0):
        """
        Advance weather/ECM and flag affected tracks (advanced scenarios).

        Runs every tick before correlation:
        - Weather cells drift; tracks inside heavy precipitation are
          weather_obscured (auto-correlation fails, returns flicker).
        - Carrier-borne jammers follow their source track and die with it;
          tracks inside jamming are jammed (IFF denied, confidence drops
          to low until the jamming clears).
        """
        if self._weather is None and self._ecm is None:
            return

        if self._weather is not None:
            self._weather.tick(dt)
            self._weather.apply_to_tracks(self.tracks)
            self.weather_active = self._weather.is_active

        if self._ecm is not None:
            self._ecm.update_positions(self.tracks)
            self._ecm.apply_to_tracks(self.tracks)
            self.ecm_active = self._ecm.is_active

            # Degrade confidence while jammed; restore when jamming clears.
            # Manual classifications reflect operator judgment, not radar
            # data quality, so they are never overwritten.
            for track in self.tracks:
                if track.jammed:
                    if track.id not in self._prejam_confidence:
                        self._prejam_confidence[track.id] = track.confidence_level
                    if track.correlation_reason != "manual":
                        track.confidence_level = "low"
                elif track.id in self._prejam_confidence:
                    restored = self._prejam_confidence.pop(track.id)
                    if track.correlation_reason != "manual":
                        track.confidence_level = restored

        # Refresh serialized environment for the radar renderer (skip the
        # state update when nothing changed, e.g. no active weather/ECM)
        new_environment_json = json.dumps({
            "weather_cells": self._weather.to_dicts() if self._weather else [],
            "jammers": self._ecm.to_dicts() if self._ecm else [],
        })
        if new_environment_json != self.environment_json:
            self.environment_json = new_environment_json

    def process_track_correlation(self, dt: float = 1.0):
        """
        Auto-correlation timer: uncorrelated → correlating → correlated.
        Simulates SAGE correlation subsystem processing radar returns.
        
        Real SAGE used:
        - IFF (Identify Friend or Foe) transponder responses
        - Velocity profile matching (compare to known aircraft)
        - Flight plan database lookup
        
        For educational simulation, we auto-correlate after 2-3 seconds
        unless track has anomalous characteristics requiring manual classification.
        """
        import random
        
        current_time = self.world_time / 1000.0  # Convert ms to seconds
        
        for track in self.tracks:
            # Skip already correlated tracks
            if track.correlation_state == "correlated":
                continue
            
            # New track: Start as uncorrelated
            if track.correlation_state == "" or track.correlation_state == "uncorrelated":
                # Check if enough time has passed to start correlating (0.5-1 second delay)
                time_since_detection = current_time - track.time_detected
                if time_since_detection > 0.5:
                    # Start correlation process
                    track.correlation_state = "correlating"
            
            # Correlating: Attempt auto-classification after 2-3 seconds
            elif track.correlation_state == "correlating":
                time_since_detection = current_time - track.time_detected
                
                # Determine if auto-correlation succeeds or fails
                # Success criteria (simulated):
                can_auto_classify = True
                confidence = "high"
                reason = "auto_iff"

                # Environmental degradation defeats auto-correlation:
                if track.jammed:  # ECM denies IFF interrogation entirely
                    can_auto_classify = False
                    confidence = "low"
                elif track.weather_obscured:  # Clutter masks the return
                    can_auto_classify = False
                    confidence = "medium"
                # Anomalous characteristics requiring manual classification:
                elif track.speed > 600:  # Hypersonic (likely missile)
                    can_auto_classify = False
                    confidence = "low"
                elif track.altitude > 60000:  # Extreme altitude
                    can_auto_classify = False
                    confidence = "low"
                elif track.track_type == "unknown":  # No IFF response
                    # 50% chance manual classification required
                    if random.random() < 0.5:
                        can_auto_classify = False
                        confidence = "medium"
                
                # Auto-correlate after 2-3 seconds if possible
                if time_since_detection > (2.0 + random.random()):
                    if can_auto_classify:
                        track.correlation_state = "correlated"
                        track.confidence_level = confidence
                        track.correlation_reason = reason
                        track.classification_time = current_time
                    else:
                        # Stays in correlating or goes back to uncorrelated
                        # (operator must manually classify)
                        track.correlation_state = "uncorrelated"
                        track.confidence_level = confidence
    
    def update_system_inspector_metrics(self):
        """
        Update System Inspector metrics (Priority 3)
        Simulates SAGE computer internal state for educational transparency
        """
        import random
        
        # Simulate CPU state (mock values for now - can integrate real CPU core later)
        self.cpu_accumulator = random.randint(0, 0xFFFFFFFF)
        self.cpu_index_register = len(self.tracks)  # Use track count as index
        self.cpu_program_counter = self.world_time % 0xFFFF
        
        # Current instruction based on what the simulation is doing
        if len(self.tracks) > 0:
            uncorrelated_count = sum(1 for t in self.tracks if t.correlation_state == "uncorrelated")
            if uncorrelated_count > 0:
                self.cpu_current_instruction = f"CORRELATE_TRACK ({uncorrelated_count} pending)"
            else:
                self.cpu_current_instruction = "UPDATE_POSITIONS"
        else:
            self.cpu_current_instruction = "IDLE"
        
        self.cpu_memory_address = (self.world_time * 7) % 0xFFFF
        self.cpu_instruction_queue_depth = min(len(self.tracks) // 2, 15)
        
        # Queue metrics
        self.radar_queue_depth = len(self.tracks) * 2  # Each track has 2 radar returns
        self.track_queue_depth = sum(1 for t in self.tracks if t.correlation_state != "correlated")
        self.display_queue_depth = min(len(self.tracks) + len(self.interceptors), 30)
        
        # Processing rates (simulated)
        self.radar_processing_rate = 45 + random.randint(-5, 5)
        self.track_processing_rate = 12 + random.randint(-2, 2)
        self.display_processing_rate = 60  # 60 FPS
    
    def process_scenario_events(self):
        """
        Process scenario event timeline - triggers dynamic events during scenarios.
        Called every simulation tick to check for events that should fire.
        """
        if not self._event_timeline:
            return
        
        # Check for events that should trigger
        triggered_events = self._event_timeline.check_and_trigger(self.world_time, self)
        
        # Process each triggered event
        for event in triggered_events:
            print(f"[EVENT] Triggered: {event.event_type.name} at {self.scenario_elapsed_time:.1f}s")
            self.handle_scenario_event(event)
            self.active_events_count += 1
        
        # Update scenario elapsed time for display
        self.scenario_elapsed_time = self._event_timeline.get_elapsed_time(self.world_time)
    
    def handle_scenario_event(self, event: scenario_events.ScenarioEvent):
        """Execute a specific scenario event"""
        import math
        
        if event.event_type == scenario_events.EventType.SPAWN_TRACK:
            # Spawn new track
            data = event.data
            heading_rad = math.radians(data["heading"])
            speed_scale = KNOTS_TO_SCREEN
            vx = math.cos(heading_rad) * data["speed"] * speed_scale
            vy = math.sin(heading_rad) * data["speed"] * speed_scale
            
            new_track = state_model.Track(
                id=data["track_id"],
                x=data["x"],
                y=data["y"],
                vx=vx,
                vy=vy,
                altitude=data["altitude"],
                speed=int(data["speed"]),
                heading=int(data["heading"]),
                track_type=data["track_type"].lower(),
                threat_level=data["threat_level"],
                time_detected=self.world_time / 1000.0
            )
            self.tracks.append(new_track)
            self._true_track_types[new_track.id] = state_model.expected_classification(
                data["track_type"], data["threat_level"])
            self._scenario_total_tracks += 1

            # System message if provided
            if data.get("message"):
                self.system_messages_log.append(
                    system_messages.SystemMessage(
                        timestamp=datetime.now().strftime("%H:%M:%S"),
                        category="DETECTION",
                        message=data["message"]
                    )
                )
        
        elif event.event_type == scenario_events.EventType.COURSE_CHANGE:
            # Change existing track course
            data = event.data
            track = next((t for t in self.tracks if t.id == data["track_id"]), None)
            if track:
                if data.get("new_heading") is not None:
                    heading_rad = math.radians(data["new_heading"])
                    speed_scale = KNOTS_TO_SCREEN
                    speed = data.get("new_speed", track.speed)
                    track.vx = math.cos(heading_rad) * speed * speed_scale
                    track.vy = math.sin(heading_rad) * speed * speed_scale
                    track.heading = int(data["new_heading"])
                
                if data.get("new_speed") is not None:
                    track.speed = int(data["new_speed"])
                    # Recalculate velocity with new speed
                    heading_rad = math.radians(track.heading)
                    speed_scale = KNOTS_TO_SCREEN
                    track.vx = math.cos(heading_rad) * track.speed * speed_scale
                    track.vy = math.sin(heading_rad) * track.speed * speed_scale
                
                if data.get("message"):
                    self.system_messages_log.append(
                        system_messages.SystemMessage(
                            timestamp=datetime.now().strftime("%H:%M:%S"),
                            category="TRACK",
                            message=data["message"]
                        )
                    )
        
        elif event.event_type == scenario_events.EventType.THREAT_ESCALATION:
            # Escalate threat level
            data = event.data
            track = next((t for t in self.tracks if t.id == data["track_id"]), None)
            if track:
                track.threat_level = data["new_threat_level"]
                
                if data.get("message"):
                    self.system_messages_log.append(
                        system_messages.SystemMessage(
                            timestamp=datetime.now().strftime("%H:%M:%S"),
                            category="WARNING",
                            message=data["message"]
                        )
                    )
        
        elif event.event_type == scenario_events.EventType.EQUIPMENT_FAILURE:
            # Trigger tube failures
            data = event.data
            tube_ids = data.get("tube_ids")
            count = data.get("count", 1)
            
            if tube_ids:
                # Specific tubes
                for tube_id in tube_ids:
                    if 0 <= tube_id < len(self.maintenance.tubes):
                        tube = self.maintenance.tubes[tube_id]
                        tube.status = "degrading"
                        tube.health = 50
            else:
                # Random tubes
                import random
                healthy_tubes = [t for t in self.maintenance.tubes if t.status == "ok"]
                for _ in range(min(count, len(healthy_tubes))):
                    if healthy_tubes:
                        tube = random.choice(healthy_tubes)
                        tube.status = "degrading"
                        tube.health = 50
                        healthy_tubes.remove(tube)
            
            if data.get("message"):
                self.system_messages_log.append(
                    system_messages.SystemMessage(
                        timestamp=datetime.now().strftime("%H:%M:%S"),
                        category="MAINTENANCE",
                        message=data["message"]
                    )
                )
        
        elif event.event_type == scenario_events.EventType.SYSTEM_MESSAGE:
            # Display system message
            data = event.data
            self.system_messages_log.append(
                system_messages.SystemMessage(
                    timestamp=datetime.now().strftime("%H:%M:%S"),
                    category=data.get("category", "SYSTEM"),
                    message=data["message"],
                    details=data.get("details")
                )
            )
        
        elif event.event_type == scenario_events.EventType.WAVE_SPAWN:
            # Spawn multiple tracks as wave
            data = event.data
            for track_data in data["tracks"]:
                heading_rad = math.radians(track_data["heading"])
                speed_scale = KNOTS_TO_SCREEN
                vx = math.cos(heading_rad) * track_data["speed"] * speed_scale
                vy = math.sin(heading_rad) * track_data["speed"] * speed_scale
                
                new_track = state_model.Track(
                    id=track_data["track_id"],
                    x=track_data["x"],
                    y=track_data["y"],
                    vx=vx,
                    vy=vy,
                    altitude=track_data["altitude"],
                    speed=int(track_data["speed"]),
                    heading=int(track_data["heading"]),
                    track_type=track_data["track_type"].lower(),
                    threat_level=track_data["threat_level"],
                    time_detected=self.world_time / 1000.0
                )
                self.tracks.append(new_track)
                self._true_track_types[new_track.id] = state_model.expected_classification(
                    track_data["track_type"], track_data["threat_level"])
                self._scenario_total_tracks += 1

            if data.get("message"):
                self.system_messages_log.append(
                    system_messages.SystemMessage(
                        timestamp=datetime.now().strftime("%H:%M:%S"),
                        category="WARNING",
                        message=data["message"]
                    )
                )

        elif event.event_type == scenario_events.EventType.WEATHER_START:
            # Weather cell forms on the scope
            data = event.data
            if self._weather is None:
                self._weather = sim_weather.WeatherSystem()
            self._weather.add_cell(sim_weather.WeatherCell(
                cell_id=data["cell_id"],
                x=data["x"],
                y=data["y"],
                radius=data["radius"],
                intensity=data["intensity"],
                drift_vx=data.get("drift_vx", 0.0),
                drift_vy=data.get("drift_vy", 0.0),
                kind=data.get("kind", "rain"),
            ))
            self.weather_active = True
            if data.get("message"):
                self.add_system_message(data["message"], category="WEATHER")

        elif event.event_type == scenario_events.EventType.WEATHER_STOP:
            # Weather cell dissipates
            data = event.data
            if self._weather is not None:
                self._weather.remove_cell(data["cell_id"])
                self.weather_active = self._weather.is_active
            if data.get("message"):
                self.add_system_message(data["message"], category="WEATHER")

        elif event.event_type == scenario_events.EventType.ECM_START:
            # Jammer begins radiating (fixed position or riding a carrier track)
            data = event.data
            if self._ecm is None:
                self._ecm = sim_ecm.ECMEnvironment()
            self._ecm.add_jammer(sim_ecm.Jammer(
                jammer_id=data["jammer_id"],
                x=data.get("x", 0.5),
                y=data.get("y", 0.5),
                radius=data.get("radius", 0.25),
                strength=data.get("strength", 0.8),
                source_track_id=data.get("source_track_id"),
            ))
            self.ecm_active = True
            if data.get("message"):
                self.add_system_message(data["message"], category="ECM")

        elif event.event_type == scenario_events.EventType.ECM_STOP:
            # Jammer goes off the air
            data = event.data
            if self._ecm is not None:
                self._ecm.remove_jammer(data["jammer_id"])
                self.ecm_active = self._ecm.is_active
            if data.get("message"):
                self.add_system_message(data["message"], category="ECM")

    def load_scenario(self, scenario_name: str):
        """Load a scenario and convert RadarTarget objects to Track objects"""
        if scenario_name not in sim_scenarios.SCENARIOS:
            return
        
        self.current_scenario_name = scenario_name
        scenario = sim_scenarios.SCENARIOS[scenario_name]
        
        # Convert RadarTarget to Track
        self.tracks = []
        # PERFORMANCE: Clear feature cache when loading new scenario
        self._track_feature_cache = {}
        for rt in scenario.targets:
            # Calculate velocity components from speed and heading
            # Speed in knots, heading in degrees (0=East, 90=North in radar coords)
            # Convert to normalized screen units per second
            import math
            heading_rad = math.radians(rt.heading)
            # Scale factor: knots to normalized coords/sec (game-feel knob,
            # see KNOTS_TO_SCREEN at module top)
            speed_scale = KNOTS_TO_SCREEN
            vx = math.cos(heading_rad) * rt.speed * speed_scale
            vy = math.sin(heading_rad) * rt.speed * speed_scale
            
            track = state_model.Track(
                id=rt.target_id,
                x=rt.x / 800.0,  # Normalize to 0.0-1.0 for radar scope renderer
                y=rt.y / 800.0,  # Normalize to 0.0-1.0 for radar scope renderer
                vx=vx,
                vy=vy,
                altitude=rt.altitude,
                speed=int(rt.speed),
                heading=int(rt.heading),
                track_type=rt.target_type.lower(),
                threat_level=rt.threat_level,
                time_detected=self.world_time / 1000.0
            )
            # Generate tabular display features (A/B/C/D)
            state_model.update_track_display_features(track)
            self.tracks.append(track)
        
        # Initialize interceptors at nearby airbases
        self.interceptors = [
            # The real late-1959 Boston Air Defense Sector alert force
            # (validated against squadron histories - speeds in KNOTS; the
            # old values were mph record figures mislabeled as knots)
            state_model.Interceptor(
                id="INT-001",
                aircraft_type="F-101B Voodoo (60th FIS)",
                base_name="Otis AFB",
                base_x=0.85, base_y=0.25,  # Cape Cod
                status="READY",
                fuel_percent=100,
                max_speed=985,  # ~Mach 1.72
                weapon_type="AIM-4 Falcon + AIR-2A Genie",
                weapons_remaining=4
            ),
            state_model.Interceptor(
                id="INT-002",
                aircraft_type="F-102A Delta Dagger (71st FIS)",
                base_name="Selfridge AFB",
                base_x=0.49, base_y=0.35,  # Detroit / Great Lakes sector
                status="READY",
                fuel_percent=100,
                max_speed=717,  # Mach 1.25
                weapon_type="AIM-4 Falcon",
                weapons_remaining=6
            ),
            state_model.Interceptor(
                id="INT-003",
                aircraft_type="F-89J Scorpion (58th FIS)",
                base_name="Suffolk County AFB",
                base_x=0.76, base_y=0.34,  # Long Island / NYC
                status="REFUELING",
                fuel_percent=45,
                max_speed=553,
                weapon_type="MB-1 Genie",
                weapons_remaining=2
            ),
        ]
        
        # Initialize scenario event timeline
        events = scenario_events.get_events_for_scenario(scenario_name)
        self._event_timeline = scenario_events.EventTimeline(events)
        self._event_timeline.reset(self.world_time)
        self.scenario_elapsed_time = 0.0
        self.active_events_count = 0

        # Reset environment (weather/ECM) for the new scenario
        self._weather = sim_weather.WeatherSystem()
        self._ecm = sim_ecm.ECMEnvironment()
        self._prejam_confidence = {}
        self.weather_active = False
        self.ecm_active = False
        self.environment_json = '{"weather_cells": [], "jammers": []}'

        # Reset scoring state: ground truth from initial track types,
        # plus counters fed by spawn events and classification handlers
        self._true_track_types = {
            rt.target_id: state_model.expected_classification(rt.target_type, rt.threat_level)
            for rt in scenario.targets
        }
        self._scenario_total_tracks = len(scenario.targets)
        self._pre_identified_tracks = sum(
            1 for rt in scenario.targets
            if (rt.target_type or "").lower() in ("hostile", "friendly")
        )
        self._adversity_classifications = 0
        self._classification_records = {}
        self._tracks_worked = set()
        self._intercept_attempts = 0
        self._splashed_hostiles = 0
        self._splashed_friendlies = 0
        self._leaked_hostiles = []
        self.cities_lost = 0
        self._scenario_scored = False
        self._radar_plots = []
        self.selected_track_id = ""
        self.classifying_track_id = ""
        self.show_classification_panel = False
        self.mission_started = False
        self._time_warning_sent = False
        self.scenario_time_limit = getattr(scenario, "time_limit_seconds", 0)
        self.scenario_complete = False
        
        # Log scenario load
        self.system_messages_log.append(
            system_messages.SystemMessage(
                timestamp=datetime.now().strftime("%H:%M:%S"),
                category="SCENARIO",
                message=f"Loaded: {scenario.name}",
                details=f"{len(self.tracks)} tracks, {len(self.interceptors)} interceptors"
            )
        )
    
    # (change_scenario is defined once, further down: it loads the scenario
    # AND resumes the world - a debrief leaves the sim paused.)

    def pause_simulation(self):
        """Pause the simulation loop"""
        self.is_paused = True
        self.system_messages_log.append(
            system_messages.SystemMessage(
                timestamp=datetime.now().strftime("%H:%M:%S"),
                category="SIMULATION",
                message="Simulation PAUSED",
                details=""
            )
        )
    
    def resume_simulation(self):
        """Resume the simulation loop"""
        self.is_paused = False
        self.system_messages_log.append(
            system_messages.SystemMessage(
                timestamp=datetime.now().strftime("%H:%M:%S"),
                category="SIMULATION",
                message="Simulation RESUMED",
                details=""
            )
        )
    
    def set_speed_multiplier(self, speed: float):
        """Set simulation speed multiplier"""
        self.speed_multiplier = speed
        self.system_messages_log.append(
            system_messages.SystemMessage(
                timestamp=datetime.now().strftime("%H:%M:%S"),
                category="SIMULATION",
                message=f"Speed set to {speed}x",
                details=""
            )
        )
    
    def on_page_load(self):
        """Called when the page loads - initialize demo scenario"""
        # React strict-mode double-mounts fire this twice: don't reload the
        # scenario (and double every 'Loaded:' message) on the second call
        if not self._background_task_started:
            self.load_scenario("Demo 1 - Three Inbound")
            self.is_paused = True  # hold on the briefing overlay
            self._background_task_started = True
            return InteractiveSageState.simulation_tick_loop
        return None
    
    
    # ========================
    # CPU EXECUTION
    # ========================
    
    def load_cpu_program(self, program_name: str):
        """Load a CPU program (from existing SAGE program list)"""
        self.current_program = program_name
        self.cpu_trace = state_model.CpuTrace(
            program_name=program_name,
            status="loaded",
            steps=[],
            final_result=None,
            elapsed_ms=0
        )
    
    def run_cpu_program(self):
        """Execute the loaded CPU program with trace"""
        if not self.current_program:
            return
        
        # TODO: Actually run the SAGE CPU emulator and capture trace
        # For now, mock execution
        self.cpu_trace.status = "running"
        
        # Simulate some execution steps
        self.cpu_trace.steps = [
            state_model.ExecutionStep(
                step_num=1,
                instruction_text="LOAD A, [0x100]",
                result_text="A = 42",
                registers=state_model.CpuRegisters(A=42, B=0, PC=1, FLAGS=0)
            ),
            state_model.ExecutionStep(
                step_num=2,
                instruction_text="LOAD B, [0x101]",
                result_text="B = 17",
                registers=state_model.CpuRegisters(A=42, B=17, PC=2, FLAGS=0)
            ),
            state_model.ExecutionStep(
                step_num=3,
                instruction_text="ADD A, B",
                result_text="A = 59",
                registers=state_model.CpuRegisters(A=59, B=17, PC=3, FLAGS=0)
            )
        ]
        
        self.cpu_trace.status = "completed"
        self.cpu_trace.final_result = "59"
        self.cpu_trace.elapsed_ms = 150
    
    def set_execution_speed(self, speed: str):
        """Change CPU execution speed (realtime, slow, or step)"""
        if speed in ["realtime", "slow", "step"]:
            self.execution_speed = speed
            self.add_system_message(f"CPU execution speed: {speed.upper()}")
        else:
            self.add_system_message(f"Invalid speed: {speed}")
    
    
    # ========================
    # LIGHT GUN
    # ========================
    
    def arm_lightgun(self):
        """Activate light gun (press D key)"""
        self.lightgun_armed = True

    def toggle_lightgun_arm(self):
        """Toggle light gun arm/disarm cleanly."""
        self.lightgun_armed = not self.lightgun_armed
        if not self.lightgun_armed:
            self.add_system_message("LIGHT GUN DISARMED", category="OPERATOR")
        else:
            self.add_system_message("LIGHT GUN ARMED - click any contact on scope", category="OPERATOR")

    def toggle_pause(self):
        """Toggle HOLD / RESUME cleanly for keyboard P / Space."""
        if self.is_paused:
            self.resume_simulation()
        else:
            self.pause_simulation()

    def disarm_lightgun(self):
        """Deactivate light gun (press ESC key)"""
        self.lightgun_armed = False
        self.selected_track_id = ""
        for track in self.tracks:
            track.selected = False
        self.tracks = list(self.tracks)

    def handle_track_click(self):
        """Legacy stub kept for backwards compatibility."""
        pass

    def handle_lightgun_click(self, payload: str):
        """Canvas click arrives as 'TRACK-ID@nonce' via the hidden click-bridge input.

        Direct clicking auto-arms the light gun so operators never hit silent
        dead clicks when hooking a contact on the scope.
        """
        track_id = payload.split("@", 1)[0].strip()
        if not track_id:
            return
        if not self.lightgun_armed:
            self.lightgun_armed = True
        self.select_track(track_id)

    def hook_track_direct(self, track_id: str):
        """Hook a track directly from the left-rail Active Tracks Roster."""
        if not track_id:
            return
        self.lightgun_armed = True
        self.select_track(track_id)

    def scramble_specific_interceptor(self, interceptor_id: str):
        """Scramble a specific READY interceptor onto the currently selected hostile."""
        if not self.selected_track_id:
            return
        target = next((t for t in self.tracks if t.id == self.selected_track_id), None)
        if not target or target.track_type not in ("hostile", "missile"):
            self.add_system_message("DESIGNATE HOSTILE before scrambling", category="OPERATOR")
            return
        self.assign_interceptor(interceptor_id, target.id)
        target.workflow_interceptor_id = interceptor_id
        target.workflow_step = "confirm"
        self.tracks = list(self.tracks)

    def select_track(self, track_id: str):
        """User clicked a track with armed light gun or roster."""
        if not self.lightgun_armed:
            self.lightgun_armed = True

        self.selected_track_id = track_id
        self.classifying_track_id = track_id

        # Mark track as selected in state
        for track in self.tracks:
            track.selected = (track.id == track_id)
        self.tracks = list(self.tracks)  # dataclass mutation -> force dirty

        # Keep classifying_track_id synced to the docked tactical console
        # (no floating modal occluding the radar scope)
        target = next((t for t in self.tracks if t.id == track_id), None)
        if target and target.track_type not in ("hostile", "friendly"):
            self.show_classification_panel = True
        if target and target.workflow_step == "detect":
            target.workflow_step = "inspect"
            self.tracks = list(self.tracks)
        if target:
            self._tracks_worked.add(target.id)
    
    def assign_interceptor(self, interceptor_id: str, track_id: str = ""):
        """Assign an interceptor to engage a hostile track"""
        # Use selected track if no track_id provided
        target_id = track_id if track_id else self.selected_track_id
        if not target_id:
            return
        
        # Find target track
        target = next((t for t in self.tracks if t.id == target_id), None)
        if not target:
            return
        
        # Find interceptor
        interceptor = next((i for i in self.interceptors if i.id == interceptor_id), None)
        if not interceptor or interceptor.status != "READY":
            return
        
        # Assign interceptor to target
        interceptor.assigned_target_id = target_id
        interceptor.status = "SCRAMBLING"
        target.interceptor_assigned = True
        self._intercept_attempts += 1
        self.tracks = list(self.tracks)
        self.interceptors = list(self.interceptors)
        # Note: intercept_launch sound triggered by JavaScript via window.playSound('intercept_launch', 'effect')
        
        # Calculate distance for logging
        import math
        distance = math.sqrt((interceptor.x - target.x)**2 + (interceptor.y - target.y)**2)
        # Convert normalized distance to nautical miles (screen is ~600nm)
        distance_nm = distance * 600
        
        # Log assignment
        self.system_messages_log.append(
            system_messages.SystemMessage(
                timestamp=datetime.now().strftime("%H:%M:%S"),
                category="INTERCEPT",
                message=f"INTERCEPTOR ASSIGNED: {interceptor_id} → {target_id}",
                details=f"{interceptor.aircraft_type} scrambling from {interceptor.base_name}. Distance: {distance_nm:.0f} nm"
            )
        )
    
    # ---- Live intercept geometry for the CONFIRM panel (replaces the old
    # hardcoded 50% bar and "00:45" literal) ----
    @rx.var
    def intercept_eta_text(self) -> str:
        """MM:SS to intercept for the selected track's engagement, from
        actual closing geometry at current sim speed."""
        import math
        target = next((t for t in self.tracks if t.id == self.selected_track_id), None)
        if not target:
            return "--:--"
        chaser = next(
            (i for i in self.interceptors if i.assigned_target_id == target.id), None)
        if not chaser:
            return "--:--"
        if chaser.status == "ENGAGING":
            return "00:00"
        dx = target.x - chaser.x
        dy = target.y - chaser.y
        dist = math.sqrt(dx * dx + dy * dy)
        cruise_kts = max(chaser.current_speed, chaser.max_speed * 0.85, 400)
        closing = cruise_kts * KNOTS_TO_SCREEN
        eta = int(dist / closing)
        if chaser.status == "SCRAMBLING":
            eta += 3
        return f"{eta // 60:02d}:{eta % 60:02d}"

    @rx.var
    def intercept_status_text(self) -> str:
        target = next((t for t in self.tracks if t.id == self.selected_track_id), None)
        chaser = target and next(
            (i for i in self.interceptors if i.assigned_target_id == target.id), None)
        if not chaser:
            return "No interceptor committed"
        return {
            "SCRAMBLING": f"{chaser.id} rolling - climbing to altitude",
            "AIRBORNE": f"{chaser.id} airborne - SAGE vectoring to target",
            "ENGAGING": f"{chaser.id} in weapon range - engaging",
            "RETURNING": f"{chaser.id} returning to base",
        }.get(chaser.status, chaser.status)

    # ========================
    # RD PLOTS (digitized radar returns - the raw material of tracks)
    # ========================

    def _generate_radar_plots(self):
        """Emit this scan's digitized radar returns.

        Each real aircraft produces a noisy plot near its position (weather
        can mask it, jamming denies it); clutter contributes spurious plots.
        The scope paints these as anonymous points - what the operator sees
        BETWEEN the computer's correlated track messages, and the honest
        visual reason an unidentified blip deserves suspicion.
        """
        import random
        t = self.world_time
        plots = []
        for track in self.tracks:
            if track.jammed:
                continue  # jamming denies the return entirely on that bearing
            if track.weather_obscured and random.random() < 0.45:
                continue  # clutter masks some scans
            plots.append({
                "x": round(track.x + random.gauss(0, 0.004), 4),
                "y": round(track.y + random.gauss(0, 0.004), 4),
                "t": t,
            })
        # Spurious clutter plots: a sparse background of false returns
        n_false = 1 if random.random() < 0.35 else 0
        if self.weather_active:
            n_false += random.randint(1, 3)
        for _ in range(n_false):
            plots.append({
                "x": round(random.random(), 4),
                "y": round(random.random(), 4),
                "t": t,
            })
        if plots:
            self._radar_plots = (self._radar_plots + plots)[-80:]

    @rx.var
    def radar_plots_json_var(self) -> str:
        """RD plot buffer for the data bridge"""
        return json.dumps(self._radar_plots)

    # ========================
    # IFF INTERROGATION (identification evidence with latency and denial)
    # ========================

    def challenge_iff(self):
        """Send an IFF/SIF interrogation at the track being classified.

        The response arrives seconds later through the tick loop - real
        interrogations were round-trips, and the bomber keeps flying while
        you wait. Jamming denies the interrogation entirely.
        """
        track_id = self.classifying_track_id or self.selected_track_id
        track = next((t for t in self.tracks if t.id == track_id), None)
        if not track:
            return
        if track.iff_status == "challenging":
            return  # interrogation already in flight
        track.iff_status = "challenging"
        track.iff_challenge_started = self.world_time / 1000.0
        self.tracks = list(self.tracks)
        self.add_system_message(
            f"IFF CHALLENGE: interrogating {track.id} - awaiting transponder response",
            category="IFF",
        )

    def _resolve_iff_challenges(self):
        """Resolve in-flight IFF interrogations after a 3-5s round trip."""
        import random
        now = self.world_time / 1000.0
        changed = False
        for track in self.tracks:
            if track.iff_status != "challenging" or track.iff_challenge_started is None:
                continue
            if now - track.iff_challenge_started < 2.0 + random.random() * 1.2:
                continue
            changed = True
            if track.jammed:
                track.iff_status = "denied_jamming"
                self.add_system_message(
                    f"IFF: {track.id} interrogation DENIED - active jamming on that bearing",
                    category="IFF",
                )
                continue
            truth = self._true_track_types.get(track.id, "")
            roll = random.random()
            if truth == "friendly":
                # 8% transponder failure: the honest false positive that made
                # real identification a judgment call, not a lookup
                track.iff_status = "valid" if roll < 0.92 else "no_response"
            elif truth in ("hostile", "missile"):
                track.iff_status = "invalid" if roll < 0.2 else "no_response"
            else:
                # Judgment-call tracks: LOW threat mostly squawks, MEDIUM is a coin flip
                if track.threat_level == "LOW":
                    track.iff_status = "valid" if roll < 0.8 else "no_response"
                else:
                    track.iff_status = "valid" if roll < 0.5 else "no_response"
            label = {
                "valid": "MODE 3 SQUAWK VALID - CODE 31",
                "invalid": "INVALID RESPONSE - wrong codes",
                "no_response": "NO RESPONSE",
            }[track.iff_status]
            self.add_system_message(
                f"IFF: {track.id} {label}",
                category="IFF",
            )
        if changed:
            self.tracks = list(self.tracks)

    @rx.var
    def classifying_iff_status(self) -> str:
        for track in self.tracks:
            if track.id == self.classifying_track_id:
                return track.iff_status
        return "unchallenged"

    # ========================
    # HEIGHT REQUEST (altitude is earned, not free - a round trip to a
    # human at a remote height-finder site)
    # ========================

    def request_height(self):
        track_id = self.classifying_track_id or self.selected_track_id
        track = next((t for t in self.tracks if t.id == track_id), None)
        if not track or track.height_status == "requesting":
            return
        if track.height_status == "known":
            return
        track.height_status = "requesting"
        track.height_request_started = self.world_time / 1000.0
        self.tracks = list(self.tracks)
        self.add_system_message(
            f"HEIGHT REQUEST: {track.id} passed to height-finder site - stand by",
            category="HEIGHT",
        )

    def _resolve_height_requests(self):
        """Height readings come back after an 8-14s round trip to the
        height-finder operator."""
        import random
        now = self.world_time / 1000.0
        changed = False
        for track in self.tracks:
            if track.height_status != "requesting" or track.height_request_started is None:
                continue
            if now - track.height_request_started < 8.0 + random.random() * 6.0:
                continue
            track.height_status = "known"
            changed = True
            state_model.update_track_display_features(track)
            self.add_system_message(
                f"HEIGHT: {track.id} reads {track.altitude:,} feet",
                category="HEIGHT",
            )
        if changed:
            self.tracks = list(self.tracks)

    @rx.var
    def classifying_height_text(self) -> str:
        for track in self.tracks:
            if track.id == self.classifying_track_id:
                if track.height_status == "known":
                    return f"{track.altitude:,} ft"
                if track.height_status == "requesting":
                    return "HEIGHT REQUEST PENDING..."
                return "UNKNOWN - REQUEST HEIGHT"
        return ""

    @rx.var
    def classifying_position_text(self) -> str:
        """Sector designator (7x7 off-centering grid), not raw floats"""
        for track in self.tracks:
            if track.id == self.classifying_track_id:
                col = chr(65 + min(6, max(0, int(track.x * 7))))
                row = min(7, max(1, int(track.y * 7) + 1))
                return f"SECTOR {row}-{col}"
        return ""

    @rx.var
    def classifying_height_status(self) -> str:
        for track in self.tracks:
            if track.id == self.classifying_track_id:
                return track.height_status
        return "unknown"

    # ========================
    # CROSSTELL (phone the FAA / adjacent sector for a flight plan)
    # ========================

    def request_crosstell(self):
        track_id = self.classifying_track_id or self.selected_track_id
        track = next((t for t in self.tracks if t.id == track_id), None)
        if not track or track.crosstell_status in ("checking", "plan_on_file", "no_plan"):
            return
        track.crosstell_status = "checking"
        track.crosstell_started = self.world_time / 1000.0
        self.tracks = list(self.tracks)
        self.add_system_message(
            f"CROSSTELL: checking {track.id} against filed flight plans - stand by",
            category="CROSSTELL",
        )

    def _resolve_crosstell_checks(self):
        """The phone call takes 6-12 seconds; the answer correlates with
        ground truth but isn't perfect - off-course friendlies exist."""
        import random
        now = self.world_time / 1000.0
        changed = False
        for track in self.tracks:
            if track.crosstell_status != "checking" or track.crosstell_started is None:
                continue
            if now - track.crosstell_started < 6.0 + random.random() * 6.0:
                continue
            changed = True
            truth = self._true_track_types.get(track.id, "")
            roll = random.random()
            if truth == "friendly":
                # 12% are off their filed plan - the honest ambiguity that
                # made real identification hard
                track.crosstell_status = "plan_on_file" if roll < 0.88 else "no_plan"
            elif truth in ("hostile", "missile"):
                track.crosstell_status = "no_plan"
            else:
                track.crosstell_status = "plan_on_file" if roll < 0.7 else "no_plan"
            label = ("FLIGHT PLAN ON FILE - matches filed route"
                     if track.crosstell_status == "plan_on_file"
                     else "NO FLIGHT PLAN on file for that track")
            self.add_system_message(f"CROSSTELL: {track.id} - {label}", category="CROSSTELL")
        if changed:
            self.tracks = list(self.tracks)

    @rx.var
    def classifying_crosstell_status(self) -> str:
        for track in self.tracks:
            if track.id == self.classifying_track_id:
                return track.crosstell_status
        return "none"

    # ========================
    # OPERATOR WORKFLOW (per-track detect->inspect->designate->assign->confirm)
    # These must live on this class: on an rx.State "mixin" base, Reflex ran
    # them against a separate state instance with no tracks (AttributeError).
    # ========================

    def _mark_tracks_dirty(self):
        """Tracks/interceptors are plain dataclasses mutated in place;
        reassign the lists so Reflex pushes the change to the client."""
        self.tracks = list(self.tracks)
        self.interceptors = list(self.interceptors)

    def advance_workflow(self, track_id: str):
        """Advance the workflow for a specific track to the next step"""
        self._mark_tracks_dirty()
        for track in self.tracks:
            if track.id == track_id:
                current = track.workflow_step
                if current == "detect":
                    track.workflow_step = "inspect"
                elif current == "inspect":
                    track.workflow_step = "designate"
                elif current == "designate":
                    track.workflow_step = "assign"
                elif current == "assign":
                    # Scramble the best available interceptor at this track
                    best_id = self.get_best_interceptor_for_track(track.id)
                    if best_id:
                        self.assign_interceptor(best_id, track.id)
                        track.workflow_interceptor_id = best_id
                        track.workflow_step = "confirm"
                    else:
                        self.add_system_message(
                            f"NO INTERCEPTORS READY for {track.id} - all committed or refueling",
                            category="WARNING",
                        )
                return

    def reset_workflow(self, track_id: str):
        """Reset workflow for a track (e.g. if lost or re-evaluated)"""
        self._mark_tracks_dirty()
        for track in self.tracks:
            if track.id == track_id:
                track.workflow_step = "detect"
                track.workflow_interceptor_id = ""
                return

    def confirm_hostile(self, track_id: str):
        """Operator confirms track is hostile"""
        self._mark_tracks_dirty()
        for track in self.tracks:
            if track.id == track_id:
                track.workflow_step = "assign"
                if track.track_type != "hostile":
                    track.track_type = "hostile"  # Operator judgment
                    track.threat_level = "HIGH"
                    self._classification_records[track.id] = "hostile"
                return

    def cancel_designation(self, track_id: str):
        """Operator cancels designation, goes back to inspect"""
        self._mark_tracks_dirty()
        for track in self.tracks:
            if track.id == track_id:
                track.workflow_step = "inspect"
                return

    def get_best_interceptor_for_track(self, track_id: str) -> str:
        """
        Auto-suggest best interceptor for a track based on:
        - Distance (closer is better)
        - Fuel (more fuel is better)
        - Status (READY only)
        - Speed (faster gets there sooner)
        """
        target = next((t for t in self.tracks if t.id == track_id), None)
        if not target:
            return ""
        
        import math
        best_interceptor = None
        best_score = -1
        
        for interceptor in self.interceptors:
            if interceptor.status != "READY":
                continue
            
            # Calculate distance
            distance = math.sqrt((interceptor.x - target.x)**2 + (interceptor.y - target.y)**2)
            
            # Scoring: lower distance, higher fuel, higher speed = better score
            # Normalize distance (0-1 screen units), invert so closer is better
            distance_score = 1.0 - min(distance, 1.0)
            fuel_score = interceptor.fuel_percent / 100.0
            speed_score = interceptor.max_speed / 2000.0  # Normalize to typical max speed
            
            # Weighted combination (distance is most important)
            total_score = (distance_score * 0.6) + (fuel_score * 0.2) + (speed_score * 0.2)
            
            if total_score > best_score:
                best_score = total_score
                best_interceptor = interceptor
        
        return best_interceptor.id if best_interceptor else ""
    
    def launch_intercept(self):
        """Scramble the best available interceptor at the selected hostile track."""
        if not self.selected_track_id:
            self.add_system_message(
                "NO TARGET DESIGNATED - select a track with the light gun first",
                category="OPERATOR",
            )
            return

        target = next((t for t in self.tracks if t.id == self.selected_track_id), None)
        if not target:
            return
        if target.track_type not in ["hostile", "missile"]:
            self.add_system_message(
                f"WEAPONS TIGHT: {target.id} is not declared hostile",
                category="OPERATOR",
            )
            return

        best_id = self.get_best_interceptor_for_track(target.id)
        if not best_id:
            self.add_system_message(
                "NO INTERCEPTORS READY - all aircraft committed or refueling",
                category="WARNING",
            )
            return

        self.assign_interceptor(best_id, target.id)
        for track in self.tracks:
            if track.id == target.id:
                track.workflow_step = "confirm"
                track.workflow_interceptor_id = best_id
        self.tracks = list(self.tracks)
    
    
    # ========================
    # TRACK CLASSIFICATION
    # ========================
    
    def classify_track_hostile(self):
        """Manually classify track as hostile"""
        target_id = self.classifying_track_id or self.selected_track_id
        if not target_id:
            return
        
        track = next((t for t in self.tracks if t.id == target_id), None)
        if track:
            if track.jammed or track.weather_obscured:
                self._adversity_classifications += 1
            track.track_type = "hostile"
            track.correlation_state = "correlated"
            track.confidence_level = "high"
            track.correlation_reason = "manual"
            track.classification_time = self.world_time / 1000.0
            self._classification_records[track.id] = "hostile"
            # Hostile identification moves the workflow straight to weapons assignment
            track.workflow_step = "assign"
            self.tracks = list(self.tracks)  # dataclass mutation -> force dirty
            # Note: hostile_alert sound triggered by JavaScript via window.playSound('hostile_alert', 'alert')
            
            self.system_messages_log.append(
                system_messages.SystemMessage(
                    timestamp=datetime.now().strftime("%H:%M:%S"),
                    category="WARNING",
                    message=f"HOSTILE CLASSIFIED: {track.id}",
                    details="Manual classification by operator"
                )
            )
        # Keep the track hooked in the docked tactical console so LAUNCH INTERCEPT is immediately ready
        self.show_classification_panel = False
    
    def classify_track_friendly(self):
        """Manually classify track as friendly"""
        target_id = self.classifying_track_id or self.selected_track_id
        if not target_id:
            return
        
        track = next((t for t in self.tracks if t.id == target_id), None)
        if track:
            if track.jammed or track.weather_obscured:
                self._adversity_classifications += 1
            track.track_type = "friendly"
            track.correlation_state = "correlated"
            track.confidence_level = "high"
            track.correlation_reason = "manual"
            track.classification_time = self.world_time / 1000.0
            self._classification_records[track.id] = "friendly"
            # Friendly: monitoring continues, no weapons work on this track
            track.workflow_step = "confirm"
            self.tracks = list(self.tracks)  # dataclass mutation -> force dirty
            
            self.system_messages_log.append(
                system_messages.SystemMessage(
                    timestamp=datetime.now().strftime("%H:%M:%S"),
                    category="SUCCESS",
                    message=f"FRIENDLY CLASSIFIED: {track.id}",
                    details="Manual classification by operator"
                )
            )
        
        self.show_classification_panel = False
    
    def classify_track_unknown(self):
        """Manually classify track as unknown"""
        target_id = self.classifying_track_id or self.selected_track_id
        if not target_id:
            return
        
        track = next((t for t in self.tracks if t.id == target_id), None)
        if track:
            if track.jammed or track.weather_obscured:
                self._adversity_classifications += 1
            track.track_type = "unknown"
            track.correlation_state = "correlated"
            track.confidence_level = "medium"
            track.correlation_reason = "manual"
            track.classification_time = self.world_time / 1000.0
            self._classification_records[track.id] = "unknown"
            # Unknown stays in designate: the operator must keep working it
            track.workflow_step = "designate"
            self.tracks = list(self.tracks)  # dataclass mutation -> force dirty
            
            self.system_messages_log.append(
                system_messages.SystemMessage(
                    timestamp=datetime.now().strftime("%H:%M:%S"),
                    category="INFO",
                    message=f"UNKNOWN CLASSIFIED: {track.id}",
                    details="Manual classification by operator"
                )
            )
        
        self.show_classification_panel = False
    
    def ignore_track(self):
        """Mark track to be ignored (remove from display)"""
        target_id = self.classifying_track_id or self.selected_track_id
        if not target_id:
            return
        # A real threat cannot be scrubbed off the scope: refusing to look
        # at a bomber does not make it land
        truth = self._true_track_types.get(target_id, "")
        if truth in ("hostile", "missile"):
            self.add_system_message(
                f"CANNOT SCRUB {target_id}: track shows no "
                "correlating flight plan - maintain surveillance",
                category="WARNING",
            )
            return
        
        # Remove track from list
        removed_id = target_id
        self.tracks = [t for t in self.tracks if t.id != removed_id]
        # PERFORMANCE: Clean up feature cache for removed track
        if removed_id in self._track_feature_cache:
            del self._track_feature_cache[removed_id]
        
        self.system_messages_log.append(
            system_messages.SystemMessage(
                timestamp=datetime.now().strftime("%H:%M:%S"),
                category="INFO",
                message=f"TRACK IGNORED: {removed_id}",
                details="Track removed from scope by operator"
            )
        )
        
        self.show_classification_panel = False
        self.classifying_track_id = ""
        self.selected_track_id = ""
    
    def close_classification_panel(self):
        """Clear track selection and return docked console to overview."""
        self.show_classification_panel = False
        self.classifying_track_id = ""
        self.selected_track_id = ""
        for track in self.tracks:
            track.selected = False
        self.tracks = list(self.tracks)
    
    def toggle_correlation_help(self):
        """Toggle correlation help panel"""
        self.show_correlation_help = not self.show_correlation_help
    
    
    # ========================
    # SD CONSOLE
    # ========================
    
    def toggle_filter(self, filter_name: str):
        """Toggle a category filter (S1-S13 buttons)"""
        # S1 ALL means "show everything": it clears the filter set rather
        # than adding a (previously meaningless) 'all' key that hid nothing
        if filter_name == "all":
            self.active_filters = set()
            action = "cleared - showing all tracks"
        elif filter_name in self.active_filters:
            self.active_filters.remove(filter_name)
            action = "disabled"
        else:
            self.active_filters.add(filter_name)
            action = "enabled"
        
        # Log the filter change
        self.system_messages_log.append(
            system_messages.SystemMessage(
                timestamp=datetime.now().strftime("%H:%M:%S"),
                category="FILTER",
                message=f"Filter {action.upper()}",
                details=f"Category: {filter_name.upper()}"
            )
        )
    
    def toggle_overlay(self, overlay_name: str):
        """Toggle a feature overlay (S20-S24 buttons)"""
        if overlay_name in self.active_overlays:
            self.active_overlays.remove(overlay_name)
            action = "disabled"
        else:
            self.active_overlays.add(overlay_name)
            action = "enabled"
        
        # Log the overlay change
        self.system_messages_log.append(
            system_messages.SystemMessage(
                timestamp=datetime.now().strftime("%H:%M:%S"),
                category="INFO",
                message=f"Overlay {action.upper()}",
                details=f"Display: {overlay_name.replace('_', ' ').upper()}"
            )
        )
    
    # ========================
    # 7x7 SECTOR GRID CONTROLS
    # ========================
    
    def toggle_sector_grid(self):
        """Toggle 7x7 sector grid overlay"""
        self.show_sector_grid = not self.show_sector_grid
        action = "ENABLED" if self.show_sector_grid else "DISABLED"
        self.add_system_message(f"7×7 Sector Grid {action}")
    
    def select_sector_row(self, row: int):
        """Select sector row (0-6, displayed as 1-7)"""
        self.selected_sector_row = row
        self.add_system_message(f"Selected Row {row + 1}")
    
    def select_sector_col(self, col: int):
        """Select sector column (0-6, displayed as A-G)"""
        self.selected_sector_col = col
        self.add_system_message(f"Selected Column {chr(65 + col)}")
    
    def set_expansion_level(self, level: int):
        """Set expansion magnification level (1x/2x/4x/8x)"""
        self.expansion_level = level
        sector_label = f"{self.selected_sector_row + 1}-{chr(65 + self.selected_sector_col)}"
        self.add_system_message(f"Magnification: {level}X | Sector {sector_label}")
    
    def toggle_system_inspector(self):
        """Toggle System Inspector Overlay (Shift+I) - Priority 3"""
        self.show_system_inspector = not self.show_system_inspector
        
        # Log the toggle
        action = "OPENED" if self.show_system_inspector else "CLOSED"
        self.system_messages_log.append(
            system_messages.SystemMessage(
                timestamp=datetime.now().strftime("%H:%M:%S"),
                category="INFO",
                message=f"System Inspector {action}",
                details="Press Shift+I to toggle"
            )
        )
    
    # ========================
    # KEYBOARD SHORTCUTS HANDLERS (Priority 1)
    # ========================
    
    def toggle_keyboard_help(self):
        """Toggle keyboard shortcuts help panel (?)"""
        self.keyboard_help_visible = not self.keyboard_help_visible
    
    def toggle_performance_overlay(self):
        """Toggle performance metrics overlay (Shift+P)"""
        self.show_performance_overlay = not self.show_performance_overlay
        action = "OPENED" if self.show_performance_overlay else "CLOSED"
        self.add_system_message(f"Performance Overlay {action}")

    def dismiss_panels(self):
        """Dismiss all active panels/modals (Esc)"""
        self.keyboard_help_visible = False
        self.show_system_inspector = False
        self.show_classification_panel = False
        self.show_network_view = False
        self.show_correlation_help = False
        # Also disarm light gun if armed
        if self.lightgun_armed:
            self.disarm_lightgun()
        
        self.add_system_message("Panels dismissed")
    
    # ========================
    # SCENARIO DEBRIEF HANDLERS (Priority 4)
    # ========================
    
    def close_debrief(self):
        """Close debrief panel and continue to next scenario"""
        self.scenario_complete = False
        self.scenario_metrics = {}
    
    def restart_scenario(self):
        """Restart current scenario"""
        self.scenario_complete = False
        self.scenario_metrics = {}
        self.load_scenario(self.current_scenario_name)
        self.mission_started = True
        self.start_simulation()
    
    def next_scenario(self):
        """Load next scenario in sequence"""
        scenarios = list(sim_scenarios.SCENARIOS.keys())
        current_idx = scenarios.index(self.current_scenario_name) if self.current_scenario_name in scenarios else 0
        next_idx = (current_idx + 1) % len(scenarios)
        next_scenario_name = scenarios[next_idx]
        
        self.scenario_complete = False
        self.scenario_metrics = {}
        self.load_scenario(next_scenario_name)
        self.start_simulation()
    
    def change_scenario(self, scenario_name: str):
        """Scenario picked from the selector: load it and make sure the
        world is actually running (a debrief leaves the sim paused)."""
        self.scenario_complete = False
        self.load_scenario(scenario_name)
        # World holds on the briefing overlay; BEGIN starts the clock
        self.is_running = True
        self.is_paused = True

    def begin_mission(self):
        """Operator has read the brief: start the clock."""
        self.mission_started = True
        self.start_simulation()
        self.add_system_message(
            f"EXERCISE BEGINS: {self.current_scenario_name}", category="SCENARIO")

    def end_scenario(self):
        """Operator ended the scenario (UI button) - score and debrief"""
        self.complete_scenario()

    def complete_scenario(self, time_expired: bool = False):
        """Complete current scenario, score it against ground truth, show debrief"""
        from .state_model import ScenarioMetrics

        metrics = ScenarioMetrics()
        metrics.scenario_duration = self.scenario_elapsed_time
        metrics.time_limit_seconds = self.scenario_time_limit
        metrics.time_expired = time_expired

        # Detection: how many of the tracks that ever appeared did the
        # operator actually work (select/inspect)? Uses persistent records -
        # scoring must never depend on what happens to still be on scope.
        metrics.tracks_total = max(self._scenario_total_tracks, len(self.tracks))
        metrics.tracks_detected = min(len(self._tracks_worked), metrics.tracks_total)

        # Classification: every operator identification ever made, scored
        # against ground truth ("" = scenario accepts any judgment)
        misclassified = []
        for track_id, called in self._classification_records.items():
            metrics.total_classifications += 1
            truth = self._true_track_types.get(track_id, "")
            if (truth == "" or called == truth
                    or (called == "hostile" and truth == "missile")):
                metrics.correct_classifications += 1
            else:
                misclassified.append(f"{track_id} (called {called}, was {truth})")

        # Intercept outcomes from persistent counters (the old code counted
        # interceptors in the 1-second ENGAGING window at debrief time, so
        # every completed kill scored as a failure)
        metrics.attempted_intercepts = self._intercept_attempts
        metrics.successful_intercepts = self._splashed_hostiles

        # Adversity: classifications the operator made while the track was
        # jammed or weather-obscured (counted by the classify handlers)
        metrics.adversity_classifications = self._adversity_classifications

        # Defense outcomes drive the score
        metrics.cities_hit = len(self._leaked_hostiles)
        metrics.friendly_fire = self._splashed_friendlies

        # Get objectives from scenario and actually evaluate them (the old
        # code marked every objective complete unconditionally)
        scenario = sim_scenarios.SCENARIOS.get(self.current_scenario_name)
        if scenario:
            metrics.objectives = scenario.objectives
            metrics.success_criteria = scenario.success_criteria
            metrics.completed_objectives = [
                self._evaluate_objective(o, metrics) for o in scenario.objectives
            ]

        # Defense outcomes: cities hit and friendlies downed are the score's
        # backbone, not footnotes
        for city in self._leaked_hostiles:
            metrics.add_learning_moment(
                "error",
                f"City Hit: {city}",
                f"A hostile bomber reached {city} and released its weapon",
                "Assign interceptors to hostiles EARLY - a bomber splashed at the coast can't reach a city",
            )
        if self._splashed_friendlies:
            metrics.add_learning_moment(
                "error",
                "Friendly Aircraft Destroyed",
                f"{self._splashed_friendlies} friendly aircraft shot down on your orders",
                "Identify before you shoot: check IFF, speed and heading before classifying HOSTILE",
            )

        # Learning moments
        unclassified = (metrics.tracks_total - metrics.total_classifications
                        - getattr(self, "_pre_identified_tracks", 0))
        if unclassified > 0:
            metrics.add_learning_moment(
                "warning",
                "Incomplete Classification",
                f"{unclassified} of {metrics.tracks_total} tracks were never classified",
                "Use light gun to manually classify uncorrelated tracks"
            )
        if misclassified:
            metrics.add_learning_moment(
                "error",
                "Misclassified Tracks",
                "; ".join(misclassified[:4]),
                "Judge speed, altitude and heading before classifying - hostiles fly fast and high toward the sector"
            )
        if metrics.attempted_intercepts == 0 and metrics.tracks_total > 0:
            metrics.add_learning_moment(
                "error",
                "No Interceptors Assigned",
                "No interceptors were scrambled to engage threats",
                "Select hostile tracks and click 'ASSIGN TO TARGET' to scramble interceptors"
            )
        if time_expired:
            metrics.add_learning_moment(
                "error",
                "Engagement Window Expired",
                f"The {metrics.time_limit_seconds}s time limit ran out before you ended the scenario",
                "Classify and assign interceptors early - threats do not wait"
            )

        metrics.calculate_overall_score()

        self._scenario_scored = True

        # Record the best grade for this scenario (browser-persistent)
        rank = {"A": 5, "B": 4, "C": 3, "D": 2, "F": 1}
        try:
            grades = json.loads(self.scenario_grades or "{}")
        except (ValueError, TypeError):
            grades = {}
        prior = grades.get(self.current_scenario_name, "")
        score = round(metrics.overall_score)
        new_grade = ("A" if score >= 90 else "B" if score >= 80 else
                     "C" if score >= 70 else "D" if score >= 60 else "F")
        if rank.get(new_grade, 0) > rank.get(prior, 0):
            grades[self.current_scenario_name] = new_grade
            self.scenario_grades = json.dumps(grades)
            self.debrief_best_grade = f"NEW BEST: {new_grade}"
        else:
            self.debrief_best_grade = f"BEST SO FAR: {prior}" if prior else ""

        self.scenario_metrics = metrics.to_dict()
        self._populate_debrief_vars(metrics)
        self.scenario_complete = True
        self.stop_simulation()

    # One true story per debrief - what SAGE was and what it gave the world.
    # Facts vetted against the research in docs/EVALUATION_2026-07.md §6.
    HISTORICAL_NOTES = [
        ("The night networked computing was born",
         "In September 1950, engineers fed live radar data from Hanscom Field "
         "over an ordinary telephone line into MIT's Whirlwind computer, which "
         "plotted the aircraft on a CRT in real time. That one demo - radar, "
         "phone line, computer, screen - became SAGE, and with it, real-time "
         "networked computing itself."),
        ("49,000 vacuum tubes, 99% uptime",
         "Each AN/FSQ-7 ran about 49,000 vacuum tubes (60,000 counting the "
         "whole installation). Tubes fail constantly - so SAGE ran 'marginal "
         "checking': deliberately lowering supply voltages to make weak tubes "
         "fail during maintenance windows instead of during a raid. Result: "
         "better than 99% availability from the least reliable component ever "
         "built at scale."),
        ("The duplex machine",
         "Every direction center held TWO complete computers, one active and "
         "one on hot standby, able to switch over mid-crisis. High-availability "
         "design - the thing that keeps banks and airlines running today - was "
         "invented so this screen would never go dark."),
        ("Your mouse started as a gun",
         "The light gun you just used descends from the Whirlwind light pen. "
         "Point at a thing on a screen and the computer knows which thing you "
         "mean: SAGE operators did it decades before the mouse. The lineage "
         "runs light gun, light pen, Sketchpad, GUI. There was also a "
         "cigarette lighter and an ashtray built into the console."),
        ("Your modem was born here",
         "SAGE direction centers exchanged radar data over ordinary phone "
         "lines using the first production modems - technology Bell released "
         "commercially as the Bell 101 in 1958. Every network connection you "
         "have ever used traces back to this air defense system."),
        ("The largest software project on Earth",
         "SAGE's programs ran to roughly half a million lines - unthinkable in "
         "the 1950s. The System Development Corporation trained thousands of "
         "programmers to write it; at one point roughly half the programmers "
         "in America worked on SAGE. Software engineering as a profession "
         "was invented to build what you are playing."),
        ("Obsolete on arrival, ran for 25 years",
         "The first direction center opened in June 1958 - eight months after "
         "Sputnik proved the threat would be missiles, which SAGE could not "
         "stop. It ran anyway, guarding against bombers until 1983. Its real "
         "payoff wasn't intercepts: it was IBM's rise, core memory, SABRE "
         "airline reservations, and air traffic control."),
        ("Geese, moonrise, and a 46-cent chip",
         "Real operators fought false alarms constantly: flocks of geese, the "
         "Moon rising through a radar beam over Thule in 1960, and later a "
         "failed 46-cent chip that put 'Soviet missiles inbound' on screens "
         "in 1980. The judgment you just exercised - is this real? - was the "
         "job, every shift."),
        ("More expensive than the Manhattan Project",
         "SAGE cost several times the Manhattan Project - on the order of "
         "$8-12 billion 1950s dollars. Twenty-plus concrete blockhouses, each "
         "with its 275-ton duplex computer, dim blue operations rooms, and "
         "crews on watch around the clock for a raid that never came."),
        ("The blinking panels never died",
         "When the last AN/FSQ-7s were demolished in 1983-84, their consoles "
         "and blinking panels went to Hollywood: they appear in WarGames, "
         "Independence Day, and dozens of films as 'what a computer looks "
         "like.' You have seen this machine your whole life without knowing "
         "its name."),
    ]

    def _evaluate_objective(self, objective: str, metrics) -> bool:
        """Judge a free-text objective against actual play outcomes.

        Keyword heuristics, but honest ones: an objective about intercepting
        fails if a city was hit or nothing was splashed; one about classifying
        fails below 70% accuracy; detection objectives require the operator to
        have worked most tracks. Anything unmatched falls back to 'no
        catastrophes' (no cities hit, no friendly fire).
        """
        text = objective.lower()
        no_catastrophe = not self._leaked_hostiles and not self._splashed_friendlies
        if "restraint" in text or "do not launch" in text or "hold fire" in text:
            return self._splashed_friendlies == 0
        if "classif" in text or "identif" in text:
            return (metrics.total_classifications > 0
                    and metrics.correct_classifications / metrics.total_classifications >= 0.7)
        if "intercept" in text or "engage" in text or "destroy" in text or "neutraliz" in text:
            return self._splashed_hostiles > 0 and not self._leaked_hostiles
        if "detect" in text or "track" in text:
            return (metrics.tracks_total > 0
                    and metrics.tracks_detected / metrics.tracks_total >= 0.7)
        return no_catastrophe

    def _populate_debrief_vars(self, metrics):
        """Flatten ScenarioMetrics into typed vars the debrief panel binds to"""
        score = round(metrics.overall_score)
        self.debrief_score = score

        # Rotate through the historical notes, one per debrief
        note = self.HISTORICAL_NOTES[self._history_note_index % len(self.HISTORICAL_NOTES)]
        self._history_note_index += 1
        self.debrief_history_title, self.debrief_history_text = note
        if score >= 90:
            self.debrief_grade, self.debrief_grade_text = "A", "EXCELLENT"
        elif score >= 80:
            self.debrief_grade, self.debrief_grade_text = "B", "GOOD"
        elif score >= 70:
            self.debrief_grade, self.debrief_grade_text = "C", "SATISFACTORY"
        elif score >= 60:
            self.debrief_grade, self.debrief_grade_text = "D", "NEEDS IMPROVEMENT"
        else:
            self.debrief_grade, self.debrief_grade_text = "F", "UNSATISFACTORY"

        self.debrief_detection_pct = round(metrics.detection_score)
        self.debrief_detection_label = f"{metrics.tracks_detected}/{metrics.tracks_total} tracks"
        self.debrief_detection_points = f"{metrics.detection_score * 0.3:.1f}/30"

        self.debrief_classification_pct = round(metrics.classification_score)
        self.debrief_classification_label = (
            f"{metrics.correct_classifications}/{metrics.total_classifications} correct"
        )
        self.debrief_classification_points = f"{metrics.classification_score * 0.4:.1f}/40"

        self.debrief_intercept_pct = round(metrics.intercept_score)
        self.debrief_intercept_label = (
            f"{metrics.successful_intercepts}/{metrics.attempted_intercepts} successful"
        )
        self.debrief_intercept_points = f"{metrics.intercept_score * 0.3:.1f}/30"

        self.debrief_duration_label = f"{metrics.scenario_duration:.0f} seconds"

        if metrics.adversity_classifications > 0:
            self.debrief_adversity_label = (
                f"{metrics.adversity_classifications} classified under ECM/weather: "
                f"+{metrics.adversity_bonus:.0f} bonus"
            )
        else:
            self.debrief_adversity_label = ""

        if metrics.time_limit_seconds > 0:
            status = "EXPIRED" if metrics.time_expired else "met"
            self.debrief_time_label = (
                f"Time limit {metrics.time_limit_seconds}s - {status}"
            )
        else:
            self.debrief_time_label = ""

        self.debrief_objectives = list(metrics.objectives)
        self.debrief_success_criteria = metrics.success_criteria
        self.debrief_learning_moments = list(metrics.learning_moments)
    
    # ========================
    # SOUND EFFECTS HANDLERS (Priority 5)
    # ========================
    
    def play_sound(self, sound_id: str, category: str = "effects"):
        """Trigger a sound effect (handled by JavaScript)"""
        # Sound playing is handled by JavaScript SAGESoundPlayer
        # This method exists to be called from event handlers
        pass
    
    def set_ambient_volume(self, volume: list[float]):
        """Set ambient sounds volume (0.0-1.0) - slider passes list[float]"""
        vol = volume[0] if volume else 0.5
        self.ambient_volume = max(0.0, min(1.0, vol))
        return rx.call_script(f"window.setSoundVolume('ambient', {self.ambient_volume})")
    
    def set_effects_volume(self, volume: list[float]):
        """Set effects sounds volume (0.0-1.0) - slider passes list[float]"""
        vol = volume[0] if volume else 0.5
        self.effects_volume = max(0.0, min(1.0, vol))
        return rx.call_script(f"window.setSoundVolume('effects', {self.effects_volume})")
    
    def set_alerts_volume(self, volume: list[float]):
        """Set alert sounds volume (0.0-1.0) - slider passes list[float]"""
        vol = volume[0] if volume else 0.5
        self.alerts_volume = max(0.0, min(1.0, vol))
        return rx.call_script(f"window.setSoundVolume('alerts', {self.alerts_volume})")
    
    def toggle_sound_mute(self):
        """Toggle all sounds on/off"""
        self.mute_all = not self.mute_all
        return rx.call_script(f"window.muteSounds({str(self.mute_all).lower()})")
    
    def set_sound_preset(self, preset: str):
        """Apply sound volume preset (silent/subtle/normal/immersive)"""
        presets = {
            "silent": (0.0, 0.0, 0.0),
            "subtle": (0.1, 0.3, 0.4),
            "normal": (0.3, 0.7, 0.8),
            "immersive": (0.5, 1.0, 1.0)
        }
        if preset in presets:
            self.ambient_volume, self.effects_volume, self.alerts_volume = presets[preset]
            # Update all three volumes in JavaScript
            return [
                rx.call_script(f"window.setSoundVolume('ambient', {self.ambient_volume})"),
                rx.call_script(f"window.setSoundVolume('effects', {self.effects_volume})"),
                rx.call_script(f"window.setSoundVolume('alerts', {self.alerts_volume})")
            ]
    
    # ========================
    # NETWORK STATION VIEW HANDLERS (Priority 6)
    # ========================
    
    def toggle_network_view(self):
        """Toggle network station overlay"""
        self.show_network_view = not self.show_network_view
    
    def select_station(self, station_id: str):
        """Select a station to view details"""
        self.selected_station_id = station_id
    
    def simulate_station_failure(self, station_id: str):
        """Simulate a radar station going offline"""
        # Future: update station status in network_stations_data
        pass
    
    def restore_station(self, station_id: str):
        """Bring a failed station back online"""
        # Future: restore station status in network_stations_data
        pass
    
    # ========================
    # KEYBOARD SHORTCUTS HANDLERS (Priority 1)
    # (toggle_keyboard_help lives with the other keyboard handlers above -
    # it was defined twice, which broke event-handler registration)
    # ========================

    def pan_scope(self, direction: str):
        """Pan scope view (arrow buttons)"""
        step = 0.05
        if direction == "up":
            self.scope_center_y -= step
        elif direction == "down":
            self.scope_center_y += step
        elif direction == "left":
            self.scope_center_x -= step
        elif direction == "right":
            self.scope_center_x += step
        
        # Log pan action
        self.system_messages_log.append(
            system_messages.SystemMessage(
                timestamp=datetime.now().strftime("%H:%M:%S"),
                category="ACTION",
                message="Scope Panned",
                details=f"Direction: {direction.upper()}"
            )
        )
    
    def center_scope(self):
        """Reset scope to center (⊙ button)"""
        self.scope_center_x = 0.0
        self.scope_center_y = 0.0
        
        # Log center action
        self.system_messages_log.append(
            system_messages.SystemMessage(
                timestamp=datetime.now().strftime("%H:%M:%S"),
                category="ACTION",
                message="Scope Centered",
                details="View reset to origin"
            )
        )
    
    def zoom_scope(self, direction: str):
        """Zoom in/out (+/- buttons)"""
        if direction == "in":
            self.scope_zoom = min(3.0, self.scope_zoom * 1.2)
        elif direction == "out":
            self.scope_zoom = max(0.5, self.scope_zoom / 1.2)
        elif direction == "fit":
            self.scope_zoom = 1.0
        
        # Log zoom action
        self.system_messages_log.append(
            system_messages.SystemMessage(
                timestamp=datetime.now().strftime("%H:%M:%S"),
                category="ACTION",
                message="Zoom Changed",
                details=f"{direction.upper()} (zoom: {self.scope_zoom:.2f}x)"
            )
        )
    
    def set_brightness(self, value: float):
        """Set scope brightness (slider)"""
        old_brightness = self.brightness
        self.brightness = max(0.2, min(1.0, value))
        
        # Only log if changed significantly (avoid spam from slider)
        if abs(self.brightness - old_brightness) > 0.05:
            self.system_messages_log.append(
                system_messages.SystemMessage(
                    timestamp=datetime.now().strftime("%H:%M:%S"),
                    category="ACTION",
                    message="Brightness Adjusted",
                    details=f"{int(self.brightness * 100)}%"
                )
            )
    
    def set_brightness_percent(self, percent: list[float]):
        """Set brightness from percentage (0-100) - rx.slider passes list"""
        value = percent[0] if percent else 75.0
        self.brightness = max(0.2, min(1.0, value / 100.0))
        
        # Log brightness change
        self.system_messages_log.append(
            system_messages.SystemMessage(
                timestamp=datetime.now().strftime("%H:%M:%S"),
                category="ACTION",
                message="Brightness Set",
                details=f"{int(value)}%"
            )
        )
    
    def set_brightness_preset(self, value: float):
        """Set brightness to preset value"""
        self.brightness = value
        
        # Log preset selection
        preset_name = "DIM" if value <= 0.4 else "MEDIUM" if value <= 0.7 else "BRIGHT"
        self.system_messages_log.append(
            system_messages.SystemMessage(
                timestamp=datetime.now().strftime("%H:%M:%S"),
                category="ACTION",
                message=f"Brightness: {preset_name}",
                details=f"{int(value * 100)}%"
            )
        )
    
    def rotate_scope(self, direction: str):
        """Rotate scope view (bonus feature - not yet implemented)"""
        # TODO: Implement scope rotation
        # For now, this is a placeholder for future rotation feature
        pass
    
    def clear_system_messages(self):
        """Clear all system messages from the log"""
        self.system_messages_log = []
    
    def add_system_message(self, message: str, category: str = "INFO", details: str = ""):
        """Helper method to add a system message to the log"""
        self.system_messages_log.append(
            system_messages.SystemMessage(
                timestamp=datetime.now().strftime("%H:%M:%S"),
                category=category,
                message=message,
                details=details
            )
        )
    
    
    # ========================
    # TUBE MAINTENANCE
    # ========================
    
    def start_tube_replacement(self, tube_id: int):
        """Begin 4-step tube replacement procedure"""
        self.replacing_tube_id = tube_id
        tube = self.maintenance.tubes[tube_id]
        tube.status = "warming_up"
        tube.health = 0
        
        # TODO: Start 5-second warmup timer
        # After 5 seconds: tube.status = "ok", tube.health = 100
    
    def complete_tube_replacement(self, tube_id: int):
        """Finish tube warmup"""
        tube = self.maintenance.tubes[tube_id]
        tube.status = "ok"
        tube.health = 100
        self.replacing_tube_id = -1
        
        # Recalculate performance penalty
        failed_count = sum(1 for t in self.maintenance.tubes if t.status == "failed")
        self.maintenance.performance_penalty = failed_count / 64.0
    
    def close_tube_modal(self):
        """Close the tube replacement modal without replacing"""
        self.replacing_tube_id = -1
        self.add_system_message("Tube replacement cancelled")
    
    
    # ========================
    # TUTORIAL SYSTEM
    # ========================
    
    def start_mission(self, mission_id: int):
        """Begin a tutorial mission"""
        self.current_mission_id = mission_id
        self.current_step_num = 0
        self.tutorial_active = True
        self.show_welcome = False
    
    def skip_tutorial(self):
        """User chose to skip tutorial"""
        self.tutorial_active = False
        self.show_welcome = False
    
    def check_mission_step(self):
        """Check if current mission step is completed"""
        if not self.tutorial_active:
            return
        
        mission = tutorial_system.TRAINING_MISSIONS[self.current_mission_id]
        if self.current_step_num >= len(mission.steps):
            # Mission complete!
            self.completed_missions.add(self.current_mission_id)
            self.tutorial_active = False
            return
        
        step = mission.steps[self.current_step_num]
        
        if self.evaluate_mission_condition(step.check_condition):
            self.current_step_num += 1

    def evaluate_mission_condition(self, condition: str) -> bool:
        """Evaluate a mission step condition"""
        if condition == "system_powered_on":
            return True  # Sim starts powered on
            
        elif condition == "system_operational":
            return True  # Sim starts operational
            
        elif condition == "overlay_coastlines_active":
            return "coastlines" in self.active_overlays
            
        elif condition == "lightgun_armed":
            return self.lightgun_armed
            
        elif condition == "target_selected":
            return self.selected_track_id != ""
            
        elif condition == "target_detail_visible":
            return self.selected_track_id != ""
            
        elif condition == "hostile_target_selected":
            track = next((t for t in self.tracks if t.id == self.selected_track_id), None)
            return track is not None and track.track_type == "hostile"
            
        elif condition == "intercept_launched":
            return any(i.status in ["SCRAMBLING", "AIRBORNE", "ENGAGING"] for i in self.interceptors)
            
        elif condition == "intercept_success":
            # Check if any interceptor is returning after engagement or has destroyed target
            # Simplified: just check if any interceptor is returning
            return any(i.status == "RETURNING" for i in self.interceptors)
            
        elif condition == "filter_hostile_active":
            return "hostile" in self.active_filters
            
        elif condition == "filter_friendly_active":
            return "friendly" in self.active_filters
            
        elif condition == "filter_all_active":
            return len(self.active_filters) == 0
            
        elif condition == "overlay_flight_paths_active":
            return "flight_paths" in self.active_overlays
            
        elif condition == "tube_failure_detected":
            # Check for failed or degrading tubes
            has_failure = any(t.status in ["failed", "degrading"] for t in self.maintenance.tubes)
            
            # FORCE FAILURE if none exists (to prevent waiting)
            if not has_failure:
                import random
                healthy_tubes = [t for t in self.maintenance.tubes if t.status == "ok"]
                if healthy_tubes:
                    tube = random.choice(healthy_tubes)
                    tube.status = "degrading"
                    tube.health = 50
                    self.add_system_message("WARNING: Tube failure detected", "MAINTENANCE")
                    return True
            
            return has_failure
            
        elif condition == "tube_selected_for_replacement":
            return self.replacing_tube_id != -1
            
        elif condition == "tube_replacement_started":
            if self.replacing_tube_id != -1:
                tube = self.maintenance.tubes[self.replacing_tube_id]
                return tube.status == "warming_up"
            return False
            
        elif condition == "tube_replacement_complete":
            # This is tricky as it happens over time. 
            # We'll assume if we were replacing and now it's OK, we're good.
            # For simplicity, just check if we have no failed tubes if we were previously replacing
            return not any(t.status in ["failed", "degrading"] for t in self.maintenance.tubes)
            
        elif condition == "program_selected":
            return self.current_program != ""
            
        elif condition == "program_loaded":
            return self.cpu_trace is not None and self.cpu_trace.status == "loaded"
            
        elif condition == "program_running":
            return self.cpu_trace is not None and self.cpu_trace.status == "running"
            
        elif condition == "program_complete":
            return self.cpu_trace is not None and self.cpu_trace.status == "completed"
            
        return False
    
    def previous_mission(self):
        """Navigate to the previous tutorial mission"""
        if self.current_mission_id > 0:
            self.current_mission_id -= 1
            self.current_step_num = 0
            self.add_system_message(f"Mission {self.current_mission_id + 1}: {tutorial_system.TRAINING_MISSIONS[self.current_mission_id].title}")
    
    def next_mission(self):
        """Navigate to the next tutorial mission"""
        if self.current_mission_id < len(tutorial_system.TRAINING_MISSIONS) - 1:
            self.current_mission_id += 1
            self.current_step_num = 0
            self.add_system_message(f"Mission {self.current_mission_id + 1}: {tutorial_system.TRAINING_MISSIONS[self.current_mission_id].title}")
    
    def open_full_tutorial(self):
        """Open the full tutorial view"""
        self.tutorial_active = True
        self.show_welcome = False
        self.add_system_message("Tutorial opened")
    
    def next_mission_step(self):
        """Manually advance to next step (for testing)"""
        mission = tutorial_system.TRAINING_MISSIONS[self.current_mission_id]
        if self.current_step_num < len(mission.steps) - 1:
            self.current_step_num += 1
        else:
            self.completed_missions.add(self.current_mission_id)
            self.tutorial_active = False
    
    
    # ========================
    # DATA SERIALIZATION
    # ========================
    
    def get_tracks_json(self) -> str:
        """Serialize tracks for WebGL renderer"""
        filtered_tracks = self.apply_filters(self.tracks)
        return json.dumps([{
            "id": t.id,
            "x": t.x,
            "y": t.y,
            "altitude": t.altitude,
            "speed": t.speed,
            "heading": t.heading,
            "track_type": t.track_type,
            "threat_level": t.threat_level,
            "selected": getattr(t, 'selected', False),
            "designation": getattr(t, 'designation', ''),
            "trail": getattr(t, 'trail', []),  # Include trail history for rendering
            "correlation_state": getattr(t, 'correlation_state', 'correlated'),
            "confidence_level": getattr(t, 'confidence_level', 'high'),
            "correlation_reason": getattr(t, 'correlation_reason', ''),
            # Environmental degradation (weather/ECM)
            "jammed": getattr(t, 'jammed', False),
            "weather_obscured": getattr(t, 'weather_obscured', False),
            # Identification evidence states
            "iff_status": getattr(t, 'iff_status', 'unchallenged'),
            "height_status": getattr(t, 'height_status', 'unknown'),
            "crosstell_status": getattr(t, 'crosstell_status', 'none'),
            # Tabular display features (A/B/C/D) - Priority 8
            "feature_a": getattr(t, 'feature_a', ''),
            "feature_b": getattr(t, 'feature_b', ''),
            "feature_c": getattr(t, 'feature_c', ''),
            "feature_d": getattr(t, 'feature_d', ''),
        } for t in filtered_tracks])
    
    def get_overlays_json(self) -> str:
        """Serialize active overlays"""
        return json.dumps(list(self.active_overlays))
    
    def get_geo_json(self) -> str:
        """Serialize geographic data"""
        # Build coastlines data
        coastlines = []
        for coastline in [geographic_overlays.EAST_COAST_OUTLINE, 
                         geographic_overlays.GREAT_LAKES_OUTLINE]:
            coastlines.append({
                "name": coastline.name,
                "style": coastline.style,
                "points": [[p.x, p.y] for p in coastline.points]
            })
        
        # Build cities data
        cities = [{
            "label": city.label,
            "x": city.x,
            "y": city.y
        } for city in geographic_overlays.MAJOR_CITIES]
        
        # Build range rings data (already dicts, just copy)
        range_rings = geographic_overlays.RANGE_RINGS
        
        # Build bearing markers (already dicts, just copy)
        bearing_markers = geographic_overlays.BEARING_MARKERS
        
        return json.dumps({
            "coastlines": coastlines,
            "cities": cities,
            "range_rings": range_rings,
            "bearing_markers": bearing_markers
        })
    
    def apply_filters(self, tracks: List[state_model.Track]) -> List[state_model.Track]:
        """Apply active filters to track list"""
        if not self.active_filters:
            return tracks
        
        filtered = []
        for track in tracks:
            # Check each filter
            if "hostile" in self.active_filters and track.track_type != "hostile":
                continue
            if "friendly" in self.active_filters and track.track_type != "friendly":
                continue
            if "unknown" in self.active_filters and track.track_type != "unknown":
                continue
            if "missile" in self.active_filters and track.track_type != "missile":
                continue
            if "alt_low" in self.active_filters and track.altitude > 10000:
                continue
            if "alt_med" in self.active_filters and (track.altitude < 10000 or track.altitude > 30000):
                continue
            if "alt_high" in self.active_filters and track.altitude < 30000:
                continue
            # S6/S7: airframe categories (previously placebo buttons)
            if "bomber" in self.active_filters and track.track_type not in ("bomber", "hostile"):
                continue
            if "fighter" in self.active_filters and track.track_type != "fighter":
                continue
            # S11/S12: radial motion relative to sector center (0.5, 0.5)
            if "inbound" in self.active_filters or "outbound" in self.active_filters:
                radial = (track.x - 0.5) * track.vx + (track.y - 0.5) * track.vy
                if "inbound" in self.active_filters and radial >= 0:
                    continue
                if "outbound" in self.active_filters and radial <= 0:
                    continue
            # S13: loitering = slow movers
            if "loitering" in self.active_filters and track.speed >= 200:
                continue

            filtered.append(track)
        
        return filtered
    
    @rx.var
    def classifying_track(self) -> Optional[state_model.Track]:
        """Get track being classified in classification panel (computed var)"""
        for track in self.tracks:
            if track.id == self.classifying_track_id:
                return track
        # Return default empty track if not found
        return state_model.Track(
            id="",
            x=0.0,
            y=0.0,
            altitude=0,
            speed=0,
            heading=0,
            track_type="unknown",
            correlation_state="uncorrelated",
            confidence_level="unknown"
        )
    
    @rx.var
    def _tracks_json_cached(self) -> str:
        """Uncached on purpose: cache=True failed to see deps through get_tracks_json(),
        so the payload froze at page-load values and the scope showed a still photo."""
        return self.get_tracks_json()
    
    @rx.var
    def tracks_json_var(self) -> str:
        """Embed filtered tracks as JSON for JavaScript access (computed var)"""
        return self._tracks_json_cached
    
    @rx.var
    def overlays_json_var(self) -> str:
        """Active overlays for the data bridge"""
        return self.get_overlays_json()

    # ---- Mission briefing (objectives shown BEFORE play, not just in the
    # debrief - a player can't aim at a goal they were never given) ----
    @rx.var
    def current_scenario_best_grade(self) -> str:
        try:
            grades = json.loads(self.scenario_grades or "{}")
        except (ValueError, TypeError):
            return ""
        g = grades.get(self.current_scenario_name, "")
        return f"BEST GRADE: {g}" if g else "NOT YET FLOWN"

    @rx.var
    def briefing_description(self) -> str:
        s = sim_scenarios.SCENARIOS.get(self.current_scenario_name)
        return s.description if s else ""

    @rx.var
    def briefing_objectives(self) -> List[str]:
        s = sim_scenarios.SCENARIOS.get(self.current_scenario_name)
        return list(s.objectives) if s else []

    @rx.var
    def briefing_success_criteria(self) -> str:
        s = sim_scenarios.SCENARIOS.get(self.current_scenario_name)
        return s.success_criteria if s else ""

    @rx.var
    def briefing_time_limit(self) -> str:
        s = sim_scenarios.SCENARIOS.get(self.current_scenario_name)
        if s and s.time_limit_seconds:
            return f"ENGAGEMENT WINDOW: {s.time_limit_seconds}s"
        return ""

    @rx.var
    def lightgun_armed_flag(self) -> str:
        """Light gun armed state for the data bridge (string for data-* attr)"""
        return "1" if self.lightgun_armed else "0"

    @rx.var
    def environment_json_var(self) -> str:
        """Weather/ECM payload for the data bridge"""
        return self.environment_json
    
    @rx.var
    def world_time_seconds(self) -> float:
        """Convert world_time from milliseconds to seconds for UI display"""
        return self.world_time / 1000.0

    @rx.var
    def scenario_time_remaining(self) -> int:
        """Seconds left in the engagement window (0 when no limit or expired)"""
        if self.scenario_time_limit <= 0:
            return 0
        return max(0, int(self.scenario_time_limit - self.scenario_elapsed_time))
    
    @rx.var
    def _geo_json_cached(self) -> str:
        """Static geography; uncached to match the other bridge payloads."""
        return self.get_geo_json()
    
    @rx.var
    def geo_json_var(self) -> str:
        """Embed geographic data as JSON for JavaScript access (computed var)"""
        return self._geo_json_cached
    
    def get_interceptors_json(self) -> str:
        """Convert interceptors list to JSON for JavaScript"""
        interceptors_data = [
            {
                "id": i.id,
                "x": i.x,
                "y": i.y,
                "heading": i.heading,
                "status": i.status,
                "assigned_target_id": i.assigned_target_id if i.assigned_target_id else None,
            }
            for i in self.interceptors
        ]
        return json.dumps(interceptors_data)
    
    @rx.var
    def _interceptors_json_cached(self) -> str:
        """Uncached: see _tracks_json_cached."""
        return self.get_interceptors_json()
    
    @rx.var
    def interceptors_json_var(self) -> str:
        """Embed interceptors as JSON for JavaScript access (computed var)"""
        return self._interceptors_json_cached
    
    @rx.var
    def sector_grid_json_var(self) -> str:
        """7x7 sector grid state for the data bridge"""
        return json.dumps({
            "show_sector_grid": self.show_sector_grid,
            "expansion_level": self.expansion_level,
            "selected_sector_row": self.selected_sector_row,
            "selected_sector_col": self.selected_sector_col,
        })
    
    def get_network_stations_json(self) -> str:
        """Convert network stations to JSON for JavaScript rendering"""
        stations_data = [
            {
                "id": s.id,
                "name": s.name,
                "station_type": s.station_type,
                "x": s.x,
                "y": s.y,
                "coverage_radius": s.coverage_radius,
                "status": s.status,
                "description": s.description
            }
            for s in network_stations.ALL_STATIONS
        ]
        return json.dumps(stations_data)
    
    @rx.var
    def _network_stations_json_cached(self) -> str:
        """Uncached: see _tracks_json_cached."""
        return self.get_network_stations_json()
    
    @rx.var
    def network_stations_json_var(self) -> str:
        """Network stations payload for the data bridge"""
        return self._network_stations_json_cached
    
    # Sound config is managed through UI event handlers directly calling JavaScript
    # Initial volumes are set in SOUND_PLAYER_SCRIPT constructor
    
    # Helper vars for classification panel (avoid nested property access issues)
    @rx.var
    def classifying_track_type(self) -> str:
        for track in self.tracks:
            if track.id == self.classifying_track_id:
                return track.track_type
        return "unknown"
    
    @rx.var
    def classifying_correlation_state(self) -> str:
        for track in self.tracks:
            if track.id == self.classifying_track_id:
                return track.correlation_state
        return "uncorrelated"
    
    @rx.var
    def classifying_confidence_level(self) -> str:
        for track in self.tracks:
            if track.id == self.classifying_track_id:
                return track.confidence_level
        return "unknown"
    
    @rx.var
    def classifying_altitude(self) -> int:
        for track in self.tracks:
            if track.id == self.classifying_track_id:
                return track.altitude
        return 0
    
    @rx.var
    def classifying_speed(self) -> int:
        for track in self.tracks:
            if track.id == self.classifying_track_id:
                return track.speed
        return 0
    
    @rx.var
    def classifying_heading(self) -> int:
        for track in self.tracks:
            if track.id == self.classifying_track_id:
                return track.heading
        return 0
    
    @rx.var
    def classifying_x(self) -> float:
        for track in self.tracks:
            if track.id == self.classifying_track_id:
                return track.x
        return 0.0
    
    @rx.var
    def classifying_y(self) -> float:
        for track in self.tracks:
            if track.id == self.classifying_track_id:
                return track.y
        return 0.0
    
    @rx.var
    def sector_label(self) -> str:
        """Computed sector label for display (e.g., '4-D | 2X')"""
        row_num = self.selected_sector_row + 1  # 0-6 -> 1-7
        col_letter = chr(65 + self.selected_sector_col)  # 0-6 -> A-G
        return f"SECTOR {row_num}-{col_letter} | {self.expansion_level}X"
    
    @rx.var
    def _system_messages_json_cached(self) -> str:
        """PERFORMANCE: Cached JSON serialization to avoid redundant json.dumps() calls"""
        messages_data = [
            {
                "timestamp": msg.timestamp,
                "category": msg.category,
                "message": msg.message,
                "details": msg.details if hasattr(msg, 'details') and msg.details else ""
            }
            for msg in self.system_messages_log
        ]
        return json.dumps(messages_data)
    
    @rx.var
    def system_messages_json_var(self) -> str:
        """System messages payload for the data bridge"""
        return self._system_messages_json_cached


    @rx.var
    def unidentified_track_count(self) -> int:
        return sum(1 for t in self.tracks if t.track_type not in ("hostile", "missile", "friendly"))

    @rx.var
    def hostile_track_count(self) -> int:
        return sum(1 for t in self.tracks if t.track_type in ("hostile", "missile"))

    @rx.var
    def ready_interceptors_count(self) -> int:
        return sum(1 for i in self.interceptors if i.status == "READY")

    @rx.var
    def selected_track_intercepting(self) -> bool:
        if not self.selected_track_id:
            return False
        for i in self.interceptors:
            if i.assigned_target_id == self.selected_track_id and i.status in ("SCRAMBLING", "AIRBORNE", "INTERCEPTING", "ENGAGING"):
                return True
        return False

    @rx.var
    def selected_track_city_eta(self) -> str:
        if not self.selected_track_id:
            return "--"
        target = next((t for t in self.tracks if t.id == self.selected_track_id), None)
        if not target:
            return "--"
        cities = geographic_overlays.GeographicOverlays.get_cities()
        if not cities:
            return f"{target.threat_level}"
        import math
        best_label = ""
        best_dist = 999.0
        for c in cities:
            d = math.hypot(target.x - c.x, target.y - c.y)
            if d < best_dist:
                best_dist = d
                best_label = c.label
        speed_units = max(1e-6, target.speed * KNOTS_TO_SCREEN)
        eta_s = max(0, int((best_dist - 0.03) / speed_units))
        return f"{best_label} ~{eta_s}s"

    @rx.var
    def tube_ok_count(self) -> int:
        return sum(1 for t in self.maintenance.tubes if t.status == "ok")

    @rx.var
    def tube_degrading_count(self) -> int:
        return sum(1 for t in self.maintenance.tubes if t.status == "degrading")

    @rx.var
    def tube_failed_count(self) -> int:
        return sum(1 for t in self.maintenance.tubes if t.status == "failed")

    @rx.var
    def formatted_clock(self) -> str:
        secs = max(0, int(self.world_time // 1000))
        return f"{secs // 60:02d}:{secs % 60:02d}"

    @rx.var
    def sound_mute_flag(self) -> str:
        return "1" if self.mute_all else "0"

    @rx.var
    def sound_effects_str(self) -> str:
        return f"{self.effects_volume:.2f}"

    @rx.var
    def sound_alerts_str(self) -> str:
        return f"{self.alerts_volume:.2f}"

    @rx.var
    def scenario_options(self) -> List[str]:
        return list(sim_scenarios.SCENARIOS.keys())


# ========================
# MAIN PAGE LAYOUT
# ========================

def _collapsed_drawer(label: str, panel: rx.Component) -> rx.Component:
    """A housekeeping panel folded into a native details/summary drawer."""
    return rx.el.details(
        rx.el.summary(
            label,
            style={
                "cursor": "pointer",
                "font_family": "'IBM Plex Sans Condensed', sans-serif",
                "font_size": "11px",
                "letter_spacing": "0.1em",
                "color": "#8B949C",
                "padding": "6px 10px",
                "background": "#101725",
                "border": "1px solid #1F262C",
                "border_radius": "4px",
                "user_select": "none",
            },
        ),
        panel,
        style={"width": "100%"},
    )


def _compact_workflow_strip(current_step) -> rx.Component:
    """Ultra-compact 5-step kill-chain strip inside the top command bar."""
    steps = [
        ("detect", "1 DETECT"),
        ("inspect", "2 HOOK"),
        ("designate", "3 ID"),
        ("assign", "4 SCRAMBLE"),
        ("confirm", "5 INTERCEPT"),
    ]
    return rx.hstack(
        *[
            rx.box(
                rx.text(
                    label,
                    font_family="'IBM Plex Mono', 'Courier New', monospace",
                    font_size="10px",
                    font_weight=rx.cond(current_step == key, "bold", "normal"),
                    color=rx.cond(current_step == key, "#101725", "#8B949C"),
                ),
                padding="3px 7px",
                border_radius="3px",
                background=rx.cond(current_step == key, "#F2A93B", "#2C353D"),
                border=rx.cond(current_step == key, "1px solid #F2D8A0", "1px solid #1F262C"),
            )
            for key, label in steps
        ],
        spacing="1",
        align="center",
    )


def index() -> rx.Component:
    """Main SAGE simulator page — zero-overflow single-screen command console."""
    return rx.fragment(
        keyboard_shortcuts.keyboard_shortcuts_component(
            InteractiveSageState.keyboard_help_visible,
            on_close_help=InteractiveSageState.toggle_keyboard_help,
            on_toggle_inspector=InteractiveSageState.toggle_system_inspector,
            on_dismiss_panels=InteractiveSageState.dismiss_panels,
        ),
        rx.box(
            rx.button(id="keyboard-help-trigger-btn", on_click=InteractiveSageState.toggle_keyboard_help),
            rx.button(id="dismiss-panels-trigger-btn", on_click=InteractiveSageState.dismiss_panels),
            rx.button(id="system-inspector-trigger-btn", on_click=InteractiveSageState.toggle_system_inspector),
            display="none",
        ),
        rx.box(
            # ===== TOP COMMAND BAR (48px) =====
            rx.hstack(
                rx.hstack(
                    rx.vstack(
                        rx.text(
                            "AN/FSQ-7 SAGE",
                            font_family="'IBM Plex Sans Condensed', sans-serif",
                            font_size="15px",
                            font_weight="bold",
                            letter_spacing="0.08em",
                            color="#D8DCD0",
                            line_height="1.05",
                        ),
                        rx.text(
                            "DC-02 BOSTON · 1959",
                            font_family="'IBM Plex Mono', monospace",
                            font_size="9px",
                            color="#8B949C",
                            line_height="1.05",
                        ),
                        spacing="0",
                        align="start",
                    ),
                    rx.select(
                        InteractiveSageState.scenario_options,
                        value=InteractiveSageState.current_scenario_name,
                        on_change=InteractiveSageState.change_scenario,
                        size="1",
                    ),
                    rx.text(
                        InteractiveSageState.current_scenario_best_grade,
                        font_family="'IBM Plex Mono', monospace",
                        font_size="10px",
                        color="#F2D8A0",
                        white_space="nowrap",
                    ),
                    spacing="2",
                    align="center",
                ),
                rx.spacer(),
                rx.hstack(
                    _compact_workflow_strip(InteractiveSageState.current_workflow_step),
                    rx.box(
                        rx.text(
                            rx.cond(
                                InteractiveSageState.cities_lost > 0,
                                "CITIES LOST: " + InteractiveSageState.cities_lost.to_string(),
                                "SECTOR SECURE",
                            ),
                            font_family="'IBM Plex Mono', monospace",
                            font_size="10px",
                            font_weight="bold",
                            color=rx.cond(InteractiveSageState.cities_lost > 0, "#E8B0A8", "#6FBF73"),
                        ),
                        padding="3px 8px",
                        border_radius="4px",
                        background=rx.cond(InteractiveSageState.cities_lost > 0, "#4A2622", "#28332A"),
                        border=rx.cond(InteractiveSageState.cities_lost > 0, "1px solid #E04438", "1px solid #2F4230"),
                    ),
                    spacing="2",
                    align="center",
                ),
                rx.spacer(),
                rx.hstack(
                    rx.text(
                        InteractiveSageState.formatted_clock,
                        font_family="'IBM Plex Mono', monospace",
                        font_size="13px",
                        font_weight="bold",
                        color="#F2D8A0",
                    ),
                    rx.button(
                        rx.cond(InteractiveSageState.is_paused, "RESUME", "HOLD"),
                        id="sim-pause-btn",
                        on_click=InteractiveSageState.toggle_pause,
                        size="1",
                        color_scheme=rx.cond(InteractiveSageState.is_paused, "green", "amber"),
                        cursor="pointer",
                        aria_label=rx.cond(
                            InteractiveSageState.is_paused,
                            "Resume simulation",
                            "Pause simulation. Keyboard shortcut: P key",
                        ),
                        style={"font_family": "'IBM Plex Mono', monospace", "font_size": "10px"},
                    ),
                    rx.hstack(
                        rx.button(
                            "0.5x",
                            id="speed-btn-05",
                            on_click=lambda: InteractiveSageState.set_speed_multiplier(0.5),
                            size="1",
                            variant=rx.cond(InteractiveSageState.speed_multiplier == 0.5, "solid", "outline"),
                            color_scheme="amber",
                            cursor="pointer",
                            aria_label="Set simulation speed to half speed",
                            style={"font_family": "'IBM Plex Mono', monospace", "font_size": "10px", "padding": "0 6px"},
                        ),
                        rx.button(
                            "1x",
                            id="speed-btn-1",
                            on_click=lambda: InteractiveSageState.set_speed_multiplier(1.0),
                            size="1",
                            variant=rx.cond(InteractiveSageState.speed_multiplier == 1.0, "solid", "outline"),
                            color_scheme="amber",
                            cursor="pointer",
                            aria_label="Set simulation speed to 1x",
                            style={"font_family": "'IBM Plex Mono', monospace", "font_size": "10px", "padding": "0 6px"},
                        ),
                        rx.button(
                            "2x",
                            id="speed-btn-2",
                            on_click=lambda: InteractiveSageState.set_speed_multiplier(2.0),
                            size="1",
                            variant=rx.cond(InteractiveSageState.speed_multiplier == 2.0, "solid", "outline"),
                            color_scheme="amber",
                            cursor="pointer",
                            aria_label="Set simulation speed to 2x",
                            style={"font_family": "'IBM Plex Mono', monospace", "font_size": "10px", "padding": "0 6px"},
                        ),
                        rx.button(
                            "5x",
                            id="speed-btn-4",
                            on_click=lambda: InteractiveSageState.set_speed_multiplier(5.0),
                            size="1",
                            variant=rx.cond(InteractiveSageState.speed_multiplier == 5.0, "solid", "outline"),
                            color_scheme="amber",
                            cursor="pointer",
                            aria_label="Set simulation speed to five times speed",
                            style={"font_family": "'IBM Plex Mono', monospace", "font_size": "10px", "padding": "0 6px"},
                        ),
                        spacing="1",
                    ),
                    rx.button(
                        "END EXERCISE",
                        on_click=InteractiveSageState.end_scenario,
                        size="1",
                        color_scheme="red",
                        variant="soft",
                        cursor="pointer",
                        aria_label="End the current scenario and open the mission debrief",
                        style={"font_family": "'IBM Plex Mono', monospace", "font_size": "10px"},
                    ),
                    rx.button(
                        "?",
                        on_click=InteractiveSageState.toggle_keyboard_help,
                        size="1",
                        variant="outline",
                        color_scheme="gray",
                        cursor="pointer",
                        aria_label="Keyboard shortcuts help",
                        style={"font_family": "'IBM Plex Mono', monospace", "font_size": "11px"},
                    ),
                    spacing="2",
                    align="center",
                ),
                width="100%",
                height="48px",
                padding="0 12px",
                align="center",
                background="#101725",
                border_bottom="1px solid #1F262C",
                flex_shrink="0",
            ),
            # ===== MAIN 3-COLUMN BLUE-ROOM CONSOLE =====
            rx.flex(
                # LEFT RAIL (255px)
                rx.vstack(
                    tactical_console.contact_roster_panel(InteractiveSageState),
                    sd_console.sd_console_master_panel(
                        InteractiveSageState.active_filters,
                        InteractiveSageState.active_overlays,
                        InteractiveSageState.brightness,
                        InteractiveSageState,
                    ),
                    _collapsed_drawer(
                        "MISSION ORDERS",
                        scenario_selector.mission_briefing_panel(
                            InteractiveSageState.briefing_description,
                            InteractiveSageState.briefing_objectives,
                            InteractiveSageState.briefing_success_criteria,
                            InteractiveSageState.briefing_time_limit,
                        ),
                    ),
                    _collapsed_drawer(
                        "VACUUM TUBE MAINTENANCE",
                        tube_maintenance.tube_maintenance_panel(
                            InteractiveSageState.maintenance,
                            on_replace_tube=InteractiveSageState.complete_tube_replacement,
                            ok_count=InteractiveSageState.tube_ok_count,
                            degrading_count=InteractiveSageState.tube_degrading_count,
                            failed_count=InteractiveSageState.tube_failed_count,
                        ),
                    ),
                    _collapsed_drawer(
                        "SOUND SETTINGS",
                        sound_effects.sound_settings_panel(
                            ambient_volume=InteractiveSageState.ambient_volume,
                            effects_volume=InteractiveSageState.effects_volume,
                            alerts_volume=InteractiveSageState.alerts_volume,
                            mute_all=InteractiveSageState.mute_all,
                            state_class=InteractiveSageState,
                        ),
                    ),
                    _collapsed_drawer(
                        "CPU TRACE",
                        execution_trace_panel.execution_trace_panel_compact(
                            InteractiveSageState.cpu_trace
                        ),
                    ),
                    rx.button(
                        rx.cond(
                            InteractiveSageState.show_network_view,
                            "RADAR VIEW",
                            "NETWORK VIEW",
                        ),
                        on_click=InteractiveSageState.toggle_network_view,
                        size="1",
                        width="100%",
                        style={
                            "background": rx.cond(
                                InteractiveSageState.show_network_view,
                                "#2F4230",
                                "#2C353D",
                            ),
                            "color": "#D8DCD0",
                            "border": "1px solid #46535E",
                            "font_family": "'IBM Plex Mono', monospace",
                            "cursor": "pointer",
                            "font_weight": "bold",
                        },
                    ),
                    rx.cond(
                        InteractiveSageState.show_network_view,
                        network_stations.network_legend_panel(),
                    ),
                    width="255px",
                    min_width="240px",
                    max_width="265px",
                    height="100%",
                    overflow_y="auto",
                    spacing="2",
                    padding="8px",
                    flex_shrink="0",
                ),
                # CENTER HERO SCOPE
                rx.center(
                    rx.box(
                        radar_scope_with_init(),
                        style={
                            "width": "min(calc(100vh - 68px), calc(100vw - 630px))",
                            "height": "min(calc(100vh - 68px), calc(100vw - 630px))",
                            "min_width": "420px",
                            "min_height": "420px",
                            "border": "2px solid #46535E",
                            "border_radius": "10px",
                            "box_shadow": "0 0 32px rgba(0, 0, 0, 0.75)",
                            "background": "#000000",
                        },
                    ),
                    flex="1",
                    height="100%",
                    padding="8px",
                    min_width="0",
                ),
                # RIGHT DOCKED TACTICAL STATION (340px)
                rx.vstack(
                    tactical_console.docked_tactical_console(InteractiveSageState),
                    tactical_console.interceptor_fleet_strip(InteractiveSageState),
                    system_messages.system_messages_panel(
                        messages=InteractiveSageState.system_messages_log,
                        max_height="175px",
                        on_clear=InteractiveSageState.clear_system_messages,
                    ),
                    width="340px",
                    min_width="320px",
                    max_width="355px",
                    height="100%",
                    overflow_y="auto",
                    spacing="2",
                    padding="8px",
                    flex_shrink="0",
                ),
                width="100%",
                height="calc(100vh - 48px)",
                overflow="hidden",
                align="stretch",
            ),
            width="100vw",
            height="100vh",
            overflow="hidden",
            background="#101725",
            display="flex",
            flex_direction="column",
            on_mount=InteractiveSageState.on_page_load,
        ),

        # Pre-mission briefing overlay
        rx.cond(
            ~InteractiveSageState.mission_started & ~InteractiveSageState.scenario_complete,
            rx.box(
                rx.vstack(
                    rx.text("MISSION BRIEFING", color="#8B949C",
                            letter_spacing="0.2em", font_size="12px"),
                    rx.heading(InteractiveSageState.current_scenario_name,
                               size="6", color="#D8DCD0"),
                    rx.text(InteractiveSageState.briefing_description,
                            color="#D8DCD0", size="3"),
                    rx.foreach(
                        InteractiveSageState.briefing_objectives,
                        lambda o: rx.text("■ " + o, color="#6FBF73", size="2",
                                          font_family="'IBM Plex Mono', monospace"),
                    ),
                    rx.text(
                        "Defended cities are marked on the scope. Click any track directly (or on the Active Tracks roster) to hook, interrogate IFF [I], classify [H/F], and scramble [A].",
                        color="#F2D8A0", size="2",
                    ),
                    rx.cond(
                        InteractiveSageState.briefing_time_limit != "",
                        rx.text(InteractiveSageState.briefing_time_limit,
                                color="#F2A93B", size="2", font_weight="bold"),
                    ),
                    rx.text(InteractiveSageState.current_scenario_best_grade,
                            color="#F2D8A0", size="2",
                            font_family="'IBM Plex Mono', monospace"),
                    rx.button(
                        "BEGIN",
                        id="begin-mission-btn",
                        on_click=InteractiveSageState.begin_mission,
                        size="4",
                        color_scheme="green",
                        cursor="pointer",
                        margin_top="12px",
                    ),
                    spacing="3",
                    align="center",
                    max_width="540px",
                ),
                position="fixed",
                top="50%",
                left="50%",
                transform="translate(-50%, -50%)",
                background="#101725",
                border="3px solid #46535E",
                border_radius="10px",
                padding="30px",
                z_index="1000",
                box_shadow="0 0 60px rgba(0,0,0,0.85)",
            ),
        ),

        # System Inspector Overlay (Shift+I)
        system_inspector.system_inspector_overlay(
            show=InteractiveSageState.show_system_inspector,
            accumulator=InteractiveSageState.cpu_accumulator,
            index_register=InteractiveSageState.cpu_index_register,
            program_counter=InteractiveSageState.cpu_program_counter,
            current_instruction=InteractiveSageState.cpu_current_instruction,
            memory_address=InteractiveSageState.cpu_memory_address,
            instruction_queue_depth=InteractiveSageState.cpu_instruction_queue_depth,
            radar_queue_depth=InteractiveSageState.radar_queue_depth,
            track_queue_depth=InteractiveSageState.track_queue_depth,
            display_queue_depth=InteractiveSageState.display_queue_depth,
            radar_processing_rate=InteractiveSageState.radar_processing_rate,
            track_processing_rate=InteractiveSageState.track_processing_rate,
            display_processing_rate=InteractiveSageState.display_processing_rate,
            active_tracks=InteractiveSageState.active_track_count,
            active_interceptors=InteractiveSageState.active_interceptor_count,
            world_time=InteractiveSageState.world_time,
            speed_multiplier=InteractiveSageState.speed_multiplier,
            on_close=InteractiveSageState.toggle_system_inspector,
        ),

        # Scenario Debrief Panel
        scenario_debrief.scenario_debrief_panel(InteractiveSageState),

        rx.html(crt_effects.CRT_DISPLAY_CSS),
        rx.html(radar_scope.RADAR_SCOPE_CSS),
        rx.html(tube_maintenance.TUBE_ANIMATIONS_CSS),

        # DATA BRIDGE (server -> canvas & audio)
        rx.el.div(
            id="sage-data-bridge",
            custom_attrs={
                "data-tracks": InteractiveSageState.tracks_json_var,
                "data-interceptors": InteractiveSageState.interceptors_json_var,
                "data-environment": InteractiveSageState.environment_json_var,
                "data-geo": InteractiveSageState.geo_json_var,
                "data-sector-grid": InteractiveSageState.sector_grid_json_var,
                "data-network-stations": InteractiveSageState.network_stations_json_var,
                "data-messages": InteractiveSageState.system_messages_json_var,
                "data-overlays": InteractiveSageState.overlays_json_var,
                "data-selected-track": InteractiveSageState.selected_track_id,
                "data-lightgun-armed": InteractiveSageState.lightgun_armed_flag,
                "data-brightness": InteractiveSageState.brightness,
                "data-radar-plots": InteractiveSageState.radar_plots_json_var,
                "data-sound-mute": InteractiveSageState.sound_mute_flag,
                "data-sound-effects": InteractiveSageState.sound_effects_str,
                "data-sound-alerts": InteractiveSageState.sound_alerts_str,
            },
            style={"display": "none"},
        ),

        # CLICK BRIDGE (canvas -> server)
        rx.el.input(
            id="sage-track-click-bridge",
            type="text",
            default_value="",
            on_change=InteractiveSageState.handle_lightgun_click,
            style={"display": "none"},
            aria_hidden="true",
            tab_index=-1,
        ),

        rx.script(network_stations.NETWORK_RENDERING_SCRIPT),
        crt_effects.load_crt_script(),
    )


# Create the Reflex app
app = rx.App(
    stylesheets=[
        "https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;700&family=IBM+Plex+Sans+Condensed:wght@400;600&display=swap"
    ],
    head_components=[
        rx.script(src="/dot_matrix_font.js"),
        rx.script(src="/tabular_track_display.js"),
        rx.script(src="/sage_audio.js"),
        rx.script(src="/sage_keyboard.js"),
        rx.script(src="/crt_radar.js"),
    ],
)
app.add_page(index, route="/")
