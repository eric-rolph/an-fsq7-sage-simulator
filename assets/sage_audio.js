// AN/FSQ-7 SAGE Web Audio Synthesizer (1959 Cold War electronics — zero external WAV files)
(function () {
    class SAGEAudioEngine {
        constructor() {
            this.ctx = null;
            this.muted = false;
            this.effectsVol = 0.6;
            this.alertsVol = 0.8;
            this.ambientVol = 0.2;
        }

        _syncFromBridge() {
            const b = document.getElementById('sage-data-bridge');
            if (!b) return;
            if (b.dataset.soundMute !== undefined) {
                this.muted = b.dataset.soundMute === '1';
            }
            if (b.dataset.soundEffects !== undefined) {
                const v = parseFloat(b.dataset.soundEffects);
                if (!Number.isNaN(v)) this.effectsVol = v;
            }
            if (b.dataset.soundAlerts !== undefined) {
                const v = parseFloat(b.dataset.soundAlerts);
                if (!Number.isNaN(v)) this.alertsVol = v;
            }
        }

        _ensureContext() {
            if (!this.ctx) {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (!AudioCtx) return null;
                this.ctx = new AudioCtx();
            }
            if (this.ctx.state === 'suspended') {
                this.ctx.resume().catch(() => {});
            }
            return this.ctx;
        }

        _tone(freq, dur, type, gainVal, delay = 0, freqEnd = null) {
            const ctx = this._ensureContext();
            if (!ctx || gainVal <= 0.001) return;
            const now = ctx.currentTime + delay;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, now);
            if (freqEnd !== null) {
                osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + dur);
            }
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.linearRampToValueAtTime(gainVal, now + 0.008);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + dur + 0.02);
        }

        play(soundId, category = 'effects') {
            this._syncFromBridge();
            if (this.muted) return;
            const base = category === 'alerts' ? this.alertsVol : this.effectsVol;
            const vol = Math.min(0.45, Math.max(0, base * 0.35));
            if (vol <= 0.001) return;

            switch (soundId) {
                case 'lightgun_select':
                    // Crisp CRT photomultiplier snap + high phosphor ping
                    this._tone(1680, 0.045, 'triangle', vol, 0, 2150);
                    this._tone(880, 0.07, 'sine', vol * 0.55, 0.03);
                    break;
                case 'iff_chirp':
                    this._tone(1120, 0.06, 'sine', vol * 0.7, 0);
                    this._tone(1480, 0.08, 'sine', vol * 0.7, 0.075);
                    break;
                case 'hostile_alert':
                    this._tone(620, 0.14, 'sawtooth', vol * 0.75, 0);
                    this._tone(480, 0.18, 'sawtooth', vol * 0.75, 0.16);
                    break;
                case 'friendly_ok':
                    this._tone(660, 0.07, 'sine', vol * 0.6, 0);
                    this._tone(990, 0.09, 'sine', vol * 0.6, 0.08);
                    break;
                case 'intercept_launch':
                    this._tone(440, 0.11, 'triangle', vol * 0.85, 0, 880);
                    this._tone(880, 0.15, 'triangle', vol * 0.85, 0.12, 1320);
                    break;
                case 'engagement_success':
                    this._tone(784, 0.09, 'sine', vol * 0.8, 0);
                    this._tone(1046, 0.11, 'sine', vol * 0.8, 0.10);
                    this._tone(1568, 0.18, 'sine', vol * 0.75, 0.22);
                    break;
                case 'city_hit':
                    this._tone(190, 0.35, 'sawtooth', vol, 0, 110);
                    this._tone(145, 0.35, 'square', vol * 0.8, 0.22, 95);
                    break;
                case 'tube_replace':
                    this._tone(320, 0.05, 'square', vol * 0.5, 0);
                    this._tone(520, 0.09, 'sine', vol * 0.6, 0.06, 740);
                    break;
                case 'button_press':
                default:
                    this._tone(950, 0.025, 'square', vol * 0.35, 0, 420);
                    break;
            }
        }
    }

    const engine = new SAGEAudioEngine();
    window.sageAudio = engine;
    window.sageSound = engine;
    window.playSound = function (soundId, category) {
        try {
            engine.play(soundId, category);
        } catch (e) {
            // AudioContext may be blocked before first user gesture
        }
    };
})();
