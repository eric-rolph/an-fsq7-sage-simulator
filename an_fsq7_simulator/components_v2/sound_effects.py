"""
Sound Effects System for SAGE Simulator

Authentic Cold War era radar and computer sound effects to enhance immersion.

Sound Categories:
- Radar sweep/ping sounds (continuous background)
- Track detection alerts (new contact)
- Button press/console clicks (mechanical switches)
- Light gun selection (CRT beam lock)
- Intercept launch (weapons release)
- Computer processing (data correlation)
- Alert tones (hostile designation)
- Tube failure/maintenance sounds

All sounds should be period-appropriate (1950s-1960s vintage electronics).

Recommended Sources (Creative Commons / Public Domain):
- Freesound.org radar/sonar packs
- Archive.org vintage military electronics
- NASA archives (early space program computer sounds)
"""

import reflex as rx
from typing import Dict, Optional
from dataclasses import dataclass

from . import panel_chrome


@dataclass
class SoundEffect:
    """Single sound effect definition"""
    id: str
    name: str
    file_path: str  # Path to audio file (mp3/wav/ogg)
    volume: float = 1.0  # 0.0 to 1.0
    loop: bool = False
    category: str = "effect"  # "ambient", "effect", "alert", "interface"
    description: str = ""


# ================================
# SOUND EFFECT LIBRARY
# ================================

SOUND_LIBRARY: Dict[str, SoundEffect] = {
    # AMBIENT BACKGROUND (LOOPS)
    "radar_sweep": SoundEffect(
        id="radar_sweep",
        name="Radar Sweep",
        file_path="/sounds/radar_sweep_loop.wav",
        volume=0.3,
        loop=True,
        category="ambient",
        description="Continuous rotating radar beam sweep (Freesound #371178 - Sonar sweep beep)"
    ),
    
    "computer_hum": SoundEffect(
        id="computer_hum",
        name="Computer Room Ambience",
        file_path="/sounds/computer_room_ambient.wav",
        volume=0.2,
        loop=True,
        category="ambient",
        description="Vacuum tube computer hum and cooling fans (Freesound #79100 - 1950s Computer)"
    ),
    
    "crt_hum": SoundEffect(
        id="crt_hum",
        name="CRT Display Hum",
        file_path="/sounds/crt_hum.wav",
        volume=0.15,
        loop=True,
        category="ambient",
        description="High voltage CRT transformer whine"
    ),
    
    # RADAR EVENTS
    "track_detected": SoundEffect(
        id="track_detected",
        name="New Track Detected",
        file_path="/sounds/radar_blip.wav",
        volume=0.6,
        category="effect",
        description="Short radar ping for new contact (Freesound #131708 - Radar Blip)"
    ),
    
    "track_correlated": SoundEffect(
        id="track_correlated",
        name="Track Correlated",
        file_path="/sounds/correlation_beep.wav",
        volume=0.5,
        category="effect",
        description="Computer confirms track correlation"
    ),
    
    "track_lost": SoundEffect(
        id="track_lost",
        name="Track Lost",
        file_path="/sounds/track_lost.wav",
        volume=0.4,
        category="effect",
        description="Descending tone for lost radar contact"
    ),
    
    # OPERATOR ACTIONS
    "lightgun_select": SoundEffect(
        id="lightgun_select",
        name="Light Gun Selection",
        file_path="/sounds/lightgun_click.wav",
        volume=0.7,
        category="interface",
        description="CRT beam detection click (like Star Trek tactical)"
    ),
    
    "button_press": SoundEffect(
        id="button_press",
        name="Console Button",
        file_path="/sounds/button_press.wav",
        volume=0.5,
        category="interface",
        description="Mechanical switch click (vintage toggle)"
    ),
    
    "button_release": SoundEffect(
        id="button_release",
        name="Button Release",
        file_path="/sounds/button_release.wav",
        volume=0.4,
        category="interface",
        description="Mechanical switch release"
    ),
    
    "keyboard_type": SoundEffect(
        id="keyboard_type",
        name="Keyboard Entry",
        file_path="/sounds/keyboard_click.wav",
        volume=0.45,
        category="interface",
        description="Teletype/electric typewriter key"
    ),
    
    # DESIGNATION & WEAPONS
    "hostile_alert": SoundEffect(
        id="hostile_alert",
        name="Hostile Designation Alert",
        file_path="/sounds/hostile_alert.wav",
        volume=0.8,
        category="alert",
        description="Warning tone for hostile track (Freesound #807657 - Scanning For Hostiles)"
    ),
    
    "intercept_launch": SoundEffect(
        id="intercept_launch",
        name="Intercept Launched",
        file_path="/sounds/intercept_launch.wav",
        volume=0.85,
        category="effect",
        description="Weapons release confirmation tone"
    ),
    
    "intercept_assign": SoundEffect(
        id="intercept_assign",
        name="Interceptor Assigned",
        file_path="/sounds/intercept_assign.wav",
        volume=0.6,
        category="effect",
        description="Computer calculating intercept solution"
    ),
    
    "engagement_success": SoundEffect(
        id="engagement_success",
        name="Engagement Successful",
        file_path="/sounds/engagement_success.wav",
        volume=0.7,
        category="alert",
        description="Target destroyed confirmation"
    ),
    
    # SYSTEM STATUS
    "program_load": SoundEffect(
        id="program_load",
        name="Program Loading",
        file_path="/sounds/program_load.wav",
        volume=0.5,
        category="effect",
        description="Magnetic drum/core memory access (Freesound #43762 - TI99 cassette)"
    ),
    
    "program_execute": SoundEffect(
        id="program_execute",
        name="Program Execute",
        file_path="/sounds/program_execute.wav",
        volume=0.55,
        category="effect",
        description="CPU cycle burst for program execution"
    ),
    
    "error_tone": SoundEffect(
        id="error_tone",
        name="System Error",
        file_path="/sounds/error_tone.wav",
        volume=0.75,
        category="alert",
        description="Error/fault warning (Freesound #811740 - Vintage Error)"
    ),
    
    "warning_tone": SoundEffect(
        id="warning_tone",
        name="Warning",
        file_path="/sounds/warning_tone.wav",
        volume=0.65,
        category="alert",
        description="Attention required tone"
    ),
    
    # MAINTENANCE
    "tube_failure": SoundEffect(
        id="tube_failure",
        name="Tube Failure",
        file_path="/sounds/tube_failure.wav",
        volume=0.6,
        category="alert",
        description="Vacuum tube failure pop/crackle"
    ),
    
    "tube_warmup": SoundEffect(
        id="tube_warmup",
        name="Tube Warming Up",
        file_path="/sounds/tube_warmup.wav",
        volume=0.4,
        category="effect",
        description="Filament heating noise"
    ),
    
    "tube_eject": SoundEffect(
        id="tube_eject",
        name="Tube Ejection",
        file_path="/sounds/tube_eject.wav",
        volume=0.5,
        category="effect",
        description="Mechanical tube removal"
    ),
    
    "tube_insert": SoundEffect(
        id="tube_insert",
        name="Tube Insertion",
        file_path="/sounds/tube_insert.wav",
        volume=0.5,
        category="effect",
        description="New tube socketed"
    ),
    
    # SCENARIO EVENTS
    "scenario_start": SoundEffect(
        id="scenario_start",
        name="Scenario Start",
        file_path="/sounds/scenario_start.wav",
        volume=0.7,
        category="effect",
        description="Mission begin chime"
    ),
    
    "scenario_complete": SoundEffect(
        id="scenario_complete",
        name="Scenario Complete",
        file_path="/sounds/scenario_complete.wav",
        volume=0.8,
        category="effect",
        description="Mission success fanfare"
    ),
    
    "scenario_failed": SoundEffect(
        id="scenario_failed",
        name="Scenario Failed",
        file_path="/sounds/scenario_failed.wav",
        volume=0.75,
        category="alert",
        description="Mission failure alarm"
    ),
}


# ================================
# SOUND PRESETS BY CONTEXT
# ================================

SOUND_PRESETS = {
    "track_lifecycle": {
        "new": "track_detected",
        "correlated": "track_correlated",
        "designated": "hostile_alert",
        "assigned": "intercept_assign",
        "intercepted": "engagement_success",
        "lost": "track_lost",
    },
    
    "console_actions": {
        "button": "button_press",
        "filter": "button_press",
        "overlay": "button_press",
        "lightgun": "lightgun_select",
    },
    
    "system_messages": {
        "INFO": None,  # Silent
        "ACTION": "button_press",
        "WARNING": "warning_tone",
        "ERROR": "error_tone",
        "SUCCESS": "engagement_success",
        "TRACK": "track_detected",
        "INTERCEPT": "intercept_launch",
        "FILTER": "button_press",
        "CPU": "program_execute",
    },
}


# ================================
# SOUND MANAGER COMPONENT
# ================================

def sound_settings_panel(
    ambient_volume: float,
    effects_volume: float,
    alerts_volume: float,
    mute_all: bool,
    state_class,
) -> rx.Component:
    """
    Sound settings control panel
    
    Args:
        ambient_volume: Ambient sound volume (0.0-1.0)
        effects_volume: Effects sound volume (0.0-1.0)
        alerts_volume: Alerts sound volume (0.0-1.0)
        mute_all: Whether all sounds are muted
        state_class: Reflex State class with sound event handlers
    """
    return rx.box(
        rx.vstack(
            panel_chrome.legend_plate("SOUND SETTINGS"),
            
            rx.divider(border_color="#1F262C"),
            
            # Master mute
            rx.hstack(
                rx.switch(
                    checked=~mute_all,  # Use ~ operator for Reflex Var inversion
                    on_change=state_class.toggle_sound_mute,
                    color_scheme="green"
                ),
                rx.text(
                    rx.cond(~mute_all, "SOUND ENABLED", "SOUND MUTED"),  # Use rx.cond instead of ternary
                    font_weight="bold",
                    color=rx.cond(~mute_all, "#D8DCD0", "#E04438"),  # Use rx.cond for color
                    font_family="'IBM Plex Mono', 'Courier New', monospace"
                ),
                spacing="3",
                align="center"
            ),
            
            rx.divider(border_color="#1F262C"),
            
            # Volume controls
            volume_slider(
                label="AMBIENT (radar sweep, computer hum)",
                value=ambient_volume,
                on_change=state_class.set_ambient_volume,
                color="amber"
            ),
            
            volume_slider(
                label="EFFECTS (button clicks, selections)",
                value=effects_volume,
                on_change=state_class.set_effects_volume,
                color="amber"
            ),
            
            volume_slider(
                label="ALERTS (warnings, hostiles, intercepts)",
                value=alerts_volume,
                on_change=state_class.set_alerts_volume,
                color="amber"
            ),
            
            rx.divider(border_color="#1F262C"),
            
            # Sound test buttons
            rx.text(
                "TEST SOUNDS",
                font_weight="bold",
                color="#8B949C",
                font_size="11px"
            ),
            rx.flex(
                test_sound_button("Radar Ping", "track_detected"),
                test_sound_button("Button Click", "button_press"),
                test_sound_button("Light Gun", "lightgun_select"),
                test_sound_button("Hostile Alert", "hostile_alert"),
                test_sound_button("Intercept", "intercept_launch"),
                test_sound_button("Error Tone", "error_tone"),
                spacing="2",
                wrap="wrap",
            ),
            
            rx.divider(border_color="#1F262C"),
            
            # Quick presets
            rx.text(
                "PRESETS",
                font_weight="bold",
                color="#8B949C",
                font_size="11px"
            ),
            rx.hstack(
                rx.button(
                    "SILENT",
                    size="1",
                    variant="soft",
                    on_click=lambda: state_class.set_sound_preset("silent"),
                    style={"font_family": "'IBM Plex Mono', monospace"}
                ),
                rx.button(
                    "SUBTLE",
                    size="1",
                    variant="soft",
                    on_click=lambda: state_class.set_sound_preset("subtle"),
                    style={"font_family": "'IBM Plex Mono', monospace"}
                ),
                rx.button(
                    "NORMAL",
                    size="1",
                    variant="soft",
                    on_click=lambda: state_class.set_sound_preset("normal"),
                    style={"font_family": "'IBM Plex Mono', monospace"}
                ),
                rx.button(
                    "IMMERSIVE",
                    size="1",
                    variant="soft",
                    on_click=lambda: state_class.set_sound_preset("immersive"),
                    style={"font_family": "'IBM Plex Mono', monospace"}
                ),
                spacing="2"
            ),
            
            spacing="3",
            width="100%"
        ),
        padding="20px",
        background="#101725",
        border="2px solid #1F262C",
        border_radius="8px",
        max_width="500px"
    )


def volume_slider(
    label: str,
    value: float,
    on_change,
    color: str = "amber"
) -> rx.Component:
    """Single volume control slider"""
    return rx.box(
        rx.vstack(
            rx.hstack(
                rx.text(label, font_size="11px", color="#8B949C"),
                rx.spacer(),
                rx.text(
                    (value * 100).to(str) + "%",  # Convert to string and add %
                    font_family="'IBM Plex Mono', 'Courier New', monospace",
                    font_weight="bold",
                    color="#D8DCD0"
                ),
                width="100%"
            ),
            rx.slider(
                default_value=value,  # Use default_value for Reflex Var
                min=0,
                max=1,
                step=0.05,  # 5% steps
                on_change=on_change,  # Already receives 0.0-1.0 value
                color_scheme=color,
                width="100%"
            ),
            spacing="2",
            width="100%"
        ),
        width="100%"
    )


def test_sound_button(label: str, sound_id: str, category: str = "effects") -> rx.Component:
    """Button to test a specific sound - calls JavaScript directly"""
    return rx.button(
        label,
        size="1",
        variant="outline",
        color_scheme="gray",
        on_click=rx.call_script(f"window.playSound('{sound_id}', '{category}', false)"),
        style={
            "font_family": "'IBM Plex Mono', monospace",
            "font_size": "10px"
        }
    )


def sound_status_indicator(is_playing: bool, current_sound: Optional[str]) -> rx.Component:
    """
    Small indicator showing current sound status
    """
    return rx.cond(
        is_playing and current_sound is not None,
        rx.badge(
            rx.hstack(
                rx.text("♪", font_size="10px"),
                rx.text(current_sound.replace("_", " ").upper(), font_size="9px"),
                spacing="1"
            ),
            color_scheme="green",
            variant="soft",
            size="1"
        ),
        rx.box()  # Empty when no sound playing
    )


# ================================
# SOUND DOCUMENTATION
# ================================

def sound_sources_documentation() -> rx.Component:
    """
    Documentation for where to obtain authentic SAGE-era sounds
    """
    return rx.box(
        rx.vstack(
            panel_chrome.legend_plate("Authentic SAGE Sound Sources"),
            
            rx.text(
                "For historical accuracy, use sounds from these Creative Commons / Public Domain sources:",
                color="#8B949C",
                margin_bottom="20px"
            ),
            
            # Freesound.org
            sound_source_card(
                title="Freesound.org",
                url="https://freesound.org",
                icon="♪",
                sounds=[
                    "#371178 - Sonar sweep beep (radar sweep loop)",
                    "#131708 - Radar Blip (track detection)",
                    "#807657 - Scanning For Hostiles (hostile alert)",
                    "#96694 - Battlezone Radar Noise (retro radar)",
                    "#79100 - 1950s Computer sounds (ambient hum)",
                    "#811740 - Vintage Error Report (error tone)",
                    "#43762 - TI99 cassette (program loading)",
                ]
            ),
            
            # Archive.org
            sound_source_card(
                title="Archive.org",
                url="https://archive.org",
                icon="•",
                sounds=[
                    "Military Electronics Collection (authentic 1950s-60s)",
                    "Cold War Documentary Audio (radar rooms, command centers)",
                    "NASA Mission Audio (early computer sounds)",
                ]
            ),
            
            # Sound characteristics
            rx.box(
                rx.vstack(
                    panel_chrome.legend_text("Period-Appropriate Sound Characteristics"),
                    rx.unordered_list(
                        rx.list_item("Vacuum tube electronics (warm, analog tone)"),
                        rx.list_item("Mechanical switches and relays (distinct clicks)"),
                        rx.list_item("CRT display interference (high-pitched whine)"),
                        rx.list_item("Rotating radar sweep (doppler-like whoosh)"),
                        rx.list_item("Magnetic drum/core memory (mechanical access sounds)"),
                        rx.list_item("Teletype keyboards (heavy mechanical keys)"),
                        rx.list_item("Alert tones (simple sine/square waves, not modern synths)"),
                    ),
                    spacing="2"
                ),
                padding="15px",
                background="#46535E",
                border="1px solid #1F262C",
                border_radius="4px"
            ),
            
            spacing="4",
            width="100%"
        ),
        padding="30px",
        max_width="800px"
    )


def sound_source_card(title: str, url: str, icon: str, sounds: list) -> rx.Component:
    """Card showing a sound source"""
    return rx.box(
        rx.vstack(
            rx.hstack(
                rx.text(icon, font_size="24px"),
                panel_chrome.legend_text(title),
                spacing="3"
            ),
            rx.link(
                url,
                href=url,
                is_external=True,
                color="#EFE8D8",
                text_decoration="underline"
            ),
            rx.unordered_list(
                *[rx.list_item(sound, color="#8B949C", font_size="12px") for sound in sounds],
                spacing="1",
                margin_left="20px"
            ),
            spacing="2",
            width="100%"
        ),
        padding="15px",
        background="#101725",
        border="1px solid #1F262C",
        border_radius="4px",
        width="100%"
    )


# ================================
# JAVASCRIPT SOUND PLAYER
# ================================

SOUND_PLAYER_SCRIPT = """
// SAGE-EXEC: executed by crt_radar.js's marked-script runner (inline scripts
// in the SSR'd page are inert). Guard below makes double execution harmless.
if (window.__SAGE_SOUND_PLAYER_INSTALLED__ === undefined) {
window.__SAGE_SOUND_PLAYER_INSTALLED__ = true;
// Web Audio API sound player for SAGE simulator
class SAGESoundPlayer {
    constructor() {
        this.context = new (window.AudioContext || window.webkitAudioContext)();
        this.sounds = new Map();
        this.volumes = {
            ambient: 0.3,
            effects: 0.7,
            alerts: 0.8,
            master: 1.0
        };
        this.muted = false;
        this.currentAmbient = null;
    }
    
    async loadSound(id, url) {
        try {
            const response = await fetch(url);
            const arrayBuffer = await response.arrayBuffer();
            const audioBuffer = await this.context.decodeAudioData(arrayBuffer);
            this.sounds.set(id, audioBuffer);
            console.log(`Loaded sound: ${id}`);
        } catch (error) {
            console.error(`Failed to load sound ${id}:`, error);
        }
    }
    
    play(soundId, category = 'effects', loop = false) {
        if (this.muted) return;

        const buffer = this.sounds.get(soundId);
        if (!buffer) {
            // No audio assets ship with the app: synthesize the sound.
            // Pure oscillator tones are period-appropriate for a 1958 console.
            this.synthesize(soundId, category);
            return;
        }

        const source = this.context.createBufferSource();
        const gainNode = this.context.createGain();

        source.buffer = buffer;
        source.loop = loop;

        const categoryVolume = this.volumes[category] || 0.5;
        gainNode.gain.value = categoryVolume * this.volumes.master;

        source.connect(gainNode);
        gainNode.connect(this.context.destination);

        source.start(0);

        if (loop && category === 'ambient') {
            if (this.currentAmbient) {
                this.currentAmbient.stop();
            }
            this.currentAmbient = source;
        }

        return source;
    }

    synthesize(soundId, category = 'effects') {
        // A suspended context queues oscillators against frozen time and
        // fires them all at once on the first user gesture - skip instead
        if (this.context.state !== 'running') return;
        // Each sound is a sequence of tone segments:
        // [wave, startHz, endHz, durSec, gain, delaySec]
        const DEFS = {
            track_detected:     [['sine', 820, 820, 0.12, 0.5, 0]],
            track_correlated:   [['sine', 980, 980, 0.07, 0.35, 0], ['sine', 1240, 1240, 0.09, 0.35, 0.09]],
            track_lost:         [['sine', 600, 280, 0.35, 0.4, 0]],
            lightgun_select:    [['square', 620, 620, 0.05, 0.4, 0], ['square', 930, 930, 0.07, 0.4, 0.06]],
            button_press:       [['square', 1800, 1800, 0.025, 0.3, 0]],
            button_release:     [['square', 1400, 1400, 0.02, 0.2, 0]],
            keyboard_type:      [['square', 2100, 2100, 0.02, 0.25, 0]],
            hostile_alert:      [['square', 420, 420, 0.14, 0.5, 0], ['square', 520, 520, 0.14, 0.5, 0.16],
                                 ['square', 420, 420, 0.14, 0.5, 0.32], ['square', 520, 520, 0.14, 0.5, 0.48]],
            intercept_assign:   [['sine', 500, 700, 0.18, 0.4, 0], ['sine', 700, 700, 0.1, 0.35, 0.2]],
            intercept_launch:   [['sawtooth', 300, 720, 0.45, 0.35, 0]],
            engagement_success: [['sine', 880, 880, 0.1, 0.5, 0], ['sine', 1100, 1100, 0.1, 0.5, 0.12],
                                 ['sine', 1320, 1320, 0.2, 0.5, 0.24]],
            engagement_fail:    [['sine', 440, 380, 0.25, 0.45, 0], ['sine', 380, 300, 0.3, 0.45, 0.28]],
            defense_failed:     [['sine', 392, 392, 0.5, 0.55, 0], ['sine', 311, 311, 0.5, 0.55, 0.55],
                                 ['sine', 233, 233, 0.9, 0.55, 1.1]],
            error_tone:         [['square', 220, 220, 0.28, 0.4, 0]],
        };
        const def = DEFS[soundId];
        if (!def) return;
        const ctx = this.context;
        if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
        const catVol = (this.volumes[category] || 0.5) * this.volumes.master;
        const t0 = ctx.currentTime;
        def.forEach(([wave, f0, f1, dur, gain, delay]) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = wave;
            osc.frequency.setValueAtTime(f0, t0 + delay);
            if (f1 !== f0) osc.frequency.linearRampToValueAtTime(f1, t0 + delay + dur);
            g.gain.setValueAtTime(gain * catVol, t0 + delay);
            g.gain.exponentialRampToValueAtTime(0.001, t0 + delay + dur);
            osc.connect(g);
            g.connect(ctx.destination);
            osc.start(t0 + delay);
            osc.stop(t0 + delay + dur + 0.02);
        });
    }
    
    setVolume(category, value) {
        this.volumes[category] = Math.max(0, Math.min(1, value));
        if (category === 'ambient' && this.ambientGain) {
            this.ambientGain.gain.value = this.volumes.ambient * this.volumes.master * 0.18;
        }
    }

    startAmbientHum() {
        // The blue room's voice: transformer hum plus cooling-air rumble,
        // synthesized (no assets). Runs continuously; the AMBIENT slider
        // controls it live. Idempotent.
        if (this.ambientGain) return;
        const ctx = this.context;
        if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
        const master = ctx.createGain();
        master.gain.value = this.volumes.ambient * this.volumes.master * 0.18;
        master.connect(ctx.destination);
        this.ambientGain = master;
        [[58, 'sine', 1.0], [116, 'sine', 0.35], [172, 'triangle', 0.12]].forEach(([f, w, g]) => {
            const osc = ctx.createOscillator();
            const og = ctx.createGain();
            osc.type = w;
            osc.frequency.value = f;
            og.gain.value = g;
            osc.connect(og);
            og.connect(master);
            osc.start();
        });
        // Filtered noise for the air-handling rumble
        const len = ctx.sampleRate * 2;
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        let last = 0;
        for (let i = 0; i < len; i++) {
            // brown-ish noise
            last = (last + (Math.random() * 2 - 1) * 0.02) * 0.98;
            data[i] = last * 3;
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buf;
        noise.loop = true;
        const nf = ctx.createBiquadFilter();
        nf.type = 'lowpass';
        nf.frequency.value = 220;
        const ng = ctx.createGain();
        ng.gain.value = 0.5;
        noise.connect(nf); nf.connect(ng); ng.connect(master);
        noise.start();
        console.log('[SAGE Sound] Ambient room hum running');
    }
    
    setMute(muted) {
        this.muted = muted;
        if (this.ambientGain) {
            this.ambientGain.gain.value = muted
                ? 0 : this.volumes.ambient * this.volumes.master * 0.18;
        }
        if (muted && this.currentAmbient) {
            this.currentAmbient.stop();
            this.currentAmbient = null;
        }
    }
}

// Global instance
window.sageSoundPlayer = new SAGESoundPlayer();

// Helper functions
window.playSound = (soundId, category = 'effects', loop = false) => {
    window.sageSoundPlayer.play(soundId, category, loop);
};

window.setSoundVolume = (category, value) => {
    window.sageSoundPlayer.setVolume(category, value);
};

window.muteSounds = (muted) => {
    window.sageSoundPlayer.setMute(muted);
};

console.log('[SAGE Sound] Sound player initialized');

// Browsers require a user gesture before audio: the first click anywhere
// wakes the context and starts the room hum
document.addEventListener('click', function wakeAudio() {
    document.removeEventListener('click', wakeAudio);
    try {
        window.sageSoundPlayer.context.resume();
        window.sageSoundPlayer.startAmbientHum();
    } catch (e) { console.warn('[SAGE Sound] ambient start failed:', e); }
}, { once: false });
}
"""
