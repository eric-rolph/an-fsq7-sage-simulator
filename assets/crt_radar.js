// SAGE DATA BRIDGE: read live state from the #sage-data-bridge div's data-*
// attributes, which React keeps in sync with server state on every diff.
// This replaces the old one-shot <script> tag injection (which never
// re-executed, leaving the scope showing a frozen snapshot of the world).
function readSAGEDataBridge() {
    const bridge = document.getElementById('sage-data-bridge');
    if (!bridge) return false;
    const parse = (name) => {
        const raw = bridge.dataset[name];
        if (raw === undefined || raw === '') return undefined;
        try { return JSON.parse(raw); }
        catch (e) { console.error('[SAGE Bridge] bad JSON for', name, e); return undefined; }
    };
    const tracks = parse('tracks');
    if (tracks !== undefined) window.__SAGE_TRACKS__ = tracks;
    const interceptors = parse('interceptors');
    if (interceptors !== undefined) window.__SAGE_INTERCEPTORS__ = interceptors;
    const environment = parse('environment');
    if (environment !== undefined) window.__SAGE_ENVIRONMENT__ = environment;
    const geo = parse('geo');
    if (geo !== undefined) window.__SAGE_GEO_DATA__ = geo;
    const sectorGrid = parse('sectorGrid');
    if (sectorGrid !== undefined) window.__SAGE_SECTOR_GRID__ = sectorGrid;
    const stations = parse('networkStations');
    if (stations !== undefined) window.__SAGE_NETWORK_STATIONS__ = stations;
    const messages = parse('messages');
    if (messages !== undefined) window.__SAGE_SYSTEM_MESSAGES__ = messages;
    const overlays = parse('overlays');
    if (overlays !== undefined) window.__SAGE_OVERLAYS__ = overlays;
    window.__SAGE_SELECTED_TRACK__ = bridge.dataset.selectedTrack || '';
    window.__SAGE_LIGHTGUN_ARMED__ = bridge.dataset.lightgunArmed === '1';
    if (bridge.dataset.brightness !== undefined) {
        window.__SAGE_BRIGHTNESS__ = parseFloat(bridge.dataset.brightness);
    }
    const plots = parse('radarPlots');
    if (plots !== undefined) window.__SAGE_RADAR_PLOTS__ = plots;
    return true;
}

// Enhanced CRT rendering with P7 phosphor simulation
class CRTRadarScope {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        if (!this.canvas) {
            console.error('[CRT] Canvas not found:', canvasId);
            return;
        }
        
        this.ctx = this.canvas.getContext('2d', { alpha: false });
        this.width = this.canvas.width;
        this.height = this.canvas.height;
        
        // P14 Phosphor (historically accurate SAGE situation display)
        // Monochrome orange phosphor - bright when electron beam hits, dims over 2-3 seconds
        // IBM DSP documentation shows all symbology in single orange color
        this.phosphorFast = 'rgba(255, 180, 100, 1.0)';      // Bright orange present position
        this.phosphorSlow = 'rgba(255, 180, 100, 0.7)';      // Orange afterglow (slow persistence)
        this.phosphorPersistence = 'rgba(255, 180, 100, 0.4)'; // Fading orange trail
        
        // Persistence layer for phosphor trails
        this.persistenceCanvas = document.createElement('canvas');
        this.persistenceCanvas.width = this.width;
        this.persistenceCanvas.height = this.height;
        this.persistenceCtx = this.persistenceCanvas.getContext('2d', { alpha: true });
        
        // Radar state
        this.tracks = [];
        this.interceptors = [];
        this.overlays = new Set(['range_rings', 'coastlines']);
        this.geoData = null;
        // Environment (weather clutter + ECM jamming, advanced scenarios)
        this.environment = { weather_cells: [], jammers: [] };
        // Per-refresh display degradation for jammed/obscured tracks
        // Map<trackId, {visible, jx, jy}> - recomputed each computer refresh
        this.trackDegradation = new Map();
        this.centerX = this.width / 2;
        this.centerY = this.height / 2;

        // Master intensity (wired to the console BRIGHTNESS controls via the
        // data bridge; C702 p.93 describes the master intensity control R2)
        this.masterIntensity = 0.95;

        // 7x7 Sector Grid State (IBM DSP authentic feature)
        this.show_sector_grid = false;
        this.expansion_level = 1;  // 1x, 2x, 4x, 8x
        this.selected_sector_row = 3;  // 0-6 (center = 3)
        this.selected_sector_col = 3;  // 0-6 (center = 3)

        // P14 phosphor (C702-416L-ST pp.40-41): a two-layer cascade screen.
        // "During excitation ... purple fluorescence of short persistence.
        //  After excitation ... an orange phosphorescence which persists a
        //  little over a minute."
        // We model the excitation flash explicitly (paintMode 'flash') and
        // give the orange afterglow a ~10s half-life - shorter than the real
        // minute for legibility, long enough that moving targets drag their
        // authentic comet-tail of past positions across refresh cycles.
        this.persistenceDecay = 0.002;       // per frame at ~60fps (~5s half-life)
        this.flashDurationMs = 420;          // violet excitation flash fade
        this.paintMode = 'afterglow';        // 'afterglow' | 'flash'
        this.flashFade = 1.0;

        // Display regeneration: the SDGE reads the TD and RD drums
        // "approximately every 2.6 seconds" (C702 p.5). There is NO rotating
        // sweep on an SD console - the whole picture repaints each cycle.
        this.lastComputerRefresh = 0;        // 0 = paint immediately on start
        this.refreshInterval = 2600;
        this.enableRefreshCycle = true;

        // Light gun (C702 ch.V): a photomultiplier that catches the repaint
        // flash of the symbol under the muzzle - so selection resolves at the
        // NEXT regeneration, not instantly.
        this.pendingLightGun = null;         // {trackId, x, y, clickTime}

        // Animation
        this.lastFrameTime = Date.now();

        console.log('[CRT] Initialized: P14 two-stage phosphor (violet flash, long orange afterglow)');
        console.log('[CRT] Regeneration cycle: 2.6s from display drums, no sweep (SD console authentic)');
        console.log('[CRT] Overlays:', Array.from(this.overlays));
        
        // Light gun click handler & hover feedback
        this.onTrackClick = null;
        this.hoveredTrackId = null;
        this._pendingLightGunTimer = null;
        this.canvas.addEventListener('click', (e) => this.handleClick(e));
        this.canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        this.canvas.addEventListener('mouseleave', () => {
            this.hoveredTrackId = null;
            this.canvas.style.cursor = window.__SAGE_LIGHTGUN_ARMED__ ? 'crosshair' : 'default';
        });
        
        this.animationId = null;
        this.stopped = false;
        this.animationId = requestAnimationFrame(() => this.render());
    }
    
    stop() {
        console.log('[CRT] Stopping radar scope animation');
        this.stopped = true;
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
    }
    
    _screenToNorm(clientX, clientY) {
        const rect = this.canvas.getBoundingClientRect();
        let nx = (clientX - rect.left) / rect.width;
        let ny = (clientY - rect.top) / rect.height;
        if (this.expansion_level > 1) {
            const sw = 1 / 7, sh = 1 / 7;
            const cx = this.selected_sector_col * sw + sw / 2;
            const cy = this.selected_sector_row * sh + sh / 2;
            nx = cx + (nx - 0.5) / this.expansion_level;
            ny = cy + (ny - 0.5) / this.expansion_level;
        }
        return { x: nx, y: ny };
    }

    _findNearestTrack(nx, ny, threshold = 0.065) {
        let nearestTrack = null;
        let nearestDist = threshold;
        if (this.tracks && this.tracks.length > 0) {
            this.tracks.forEach(track => {
                const dx = track.x - nx;
                const dy = track.y - ny;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < nearestDist) {
                    nearestDist = dist;
                    nearestTrack = track;
                }
            });
        }
        return nearestTrack;
    }

    handleMouseMove(e) {
        const pt = this._screenToNorm(e.clientX, e.clientY);
        const hit = this._findNearestTrack(pt.x, pt.y, 0.055);
        this.hoveredTrackId = hit ? hit.id : null;
        this.canvas.style.cursor = (hit || window.__SAGE_LIGHTGUN_ARMED__) ? 'crosshair' : 'default';
    }

    handleClick(e) {
        const pt = this._screenToNorm(e.clientX, e.clientY);
        const clickX = pt.x;
        const clickY = pt.y;
        console.log('[CRT] Canvas clicked at:', clickX.toFixed(3), clickY.toFixed(3));

        const nearestTrack = this._findNearestTrack(clickX, clickY, 0.065);
        if (nearestTrack) {
            // Brief photomultiplier capture flash (~180ms) for tactile light-gun
            // feel without forcing a frustrating 2.6s wait on every hook.
            this.pendingLightGun = {
                trackId: nearestTrack.id,
                x: nearestTrack.x,
                y: nearestTrack.y,
                clickTime: Date.now(),
            };
            if (this._pendingLightGunTimer) {
                clearTimeout(this._pendingLightGunTimer);
            }
            this._pendingLightGunTimer = setTimeout(() => {
                this._pendingLightGunTimer = null;
                this.resolvePendingLightGun();
            }, 180);
            console.log('[CRT] Light gun locked on', nearestTrack.id);
        } else {
            console.log('[CRT] No track found near click (tracks:', this.tracks ? this.tracks.length : 0, ')');
        }
    }

    resolvePendingLightGun() {
        // Called at each regeneration: the gun catches the repaint flash
        if (!this.pendingLightGun) return;
        const pending = this.pendingLightGun;
        this.pendingLightGun = null;
        const track = (this.tracks || []).find(t => t.id === pending.trackId);
        if (!track) {
            console.log('[CRT] Light gun target', pending.trackId, 'gone before repaint');
            return;
        }
        this.tracks.forEach(t => t.selected = false);
        track.selected = true;
        if (this.onTrackClick) {
            this.onTrackClick(track);
        }
        if (typeof window.playSound === 'function') {
            window.playSound('lightgun_select', 'effects');
        }
        console.log('[CRT] Light gun caught repaint of', track.id);
    }
    
    render() {
        // Check if stopped or canvas invalid
        if (this.stopped || !this.canvas || !this.canvas.isConnected || !this.ctx) {
            if (!this.stopped) {
                console.warn('[CRT] Canvas disconnected from DOM, stopping render loop');
            }
            return;
        }
        
        const now = Date.now();
        this.lastFrameTime = now;

        // Slow P14 afterglow decay (~10s half-life; the real orange
        // phosphorescence persisted over a minute - C702 p.41)
        this.persistenceCtx.globalCompositeOperation = 'source-over';
        this.persistenceCtx.fillStyle = `rgba(0, 0, 0, ${this.persistenceDecay})`;
        this.persistenceCtx.fillRect(0, 0, this.width, this.height);

        // Display regeneration: every 2.6s the SDGE re-reads the drums and
        // repaints EVERYTHING (C702 p.5). Between regenerations nothing is
        // painted - the picture just decays. This rhythm - flash, breathe,
        // flash - is the authentic "aliveness" of an SD console. No sweep.
        const timeSinceRefresh = now - this.lastComputerRefresh;
        const shouldRefresh = this.enableRefreshCycle
            ? (timeSinceRefresh >= this.refreshInterval)
            : true;

        if (shouldRefresh) {
            this.updateTrackData();
            // Clutter speckle rolls fresh each regeneration
            this.drawWeatherOnPersistence();
            this.drawJammingOnPersistence();
            // Stamp POINT features into the afterglow layer: successive
            // regenerations of a moving target leave the authentic comet
            // tail of past positions. (Stamping the full character blocks
            // too smears text into soup - real P14 did exactly that, which
            // is partly why the displays were so dim/fuzzy; we trade that
            // last bit of realism for legible labels.)
            this.stampPointsToPersistence();
            this.lastComputerRefresh = now;
            // The light gun catches the repaint of its held symbol
            this.resolvePendingLightGun();
        }

        // Composite to the visible canvas
        this.ctx.fillStyle = '#000';
        this.ctx.fillRect(0, 0, this.width, this.height);
        this.ctx.save();

        // Subtle circular CRT bezel ring (keeps corner-ingress contacts visible & clickable!)
        const scopeRadius = Math.min(this.width, this.height) / 2;
        this.ctx.strokeStyle = 'rgba(255, 180, 100, 0.14)';
        this.ctx.lineWidth = 1.5;
        this.ctx.beginPath();
        this.ctx.arc(this.width / 2, this.height / 2, scopeRadius - 2, 0, Math.PI * 2);
        this.ctx.stroke();

        // Sector zoom applies to the composite (stamps are stored unzoomed)
        if (this.expansion_level > 1) {
            this.applySectorZoom();
        }

        // Afterglow layer: the fading comet-tails of past point positions.
        // Master intensity implements the console BRIGHTNESS control.
        this.ctx.globalAlpha = this.masterIntensity;
        this.ctx.drawImage(this.persistenceCanvas, 0, 0);

        // Current frame in steady orange phosphorescence. Track positions
        // only change when the drums are re-read, so the picture still
        // jumps in the authentic 2.6s rhythm.
        this.paintFrame(this.ctx, 'afterglow');

        // Violet excitation flash: for ~0.4s after a regeneration, overpaint
        // the frame bright in the P14 fluorescence color, fading as the
        // orange takes over (C702 p.41: "purple fluorescence of short
        // persistence ... then an orange phosphorescence")
        const flashAge = now - this.lastComputerRefresh;
        if (flashAge < this.flashDurationMs) {
            const fade = 1 - flashAge / this.flashDurationMs;
            this.ctx.globalAlpha = this.masterIntensity * fade;
            this.paintFrame(this.ctx, 'flash', fade);
        }
        this.ctx.globalAlpha = 1;

        // Operator-facing affordances stay steady (these are OUR UI, not
        // phosphor): sector grid, tactical vectors, city threat rings, selection/hover rings
        if (this.show_sector_grid) {
            this.drawSectorGrid();
        }
        this.drawTacticalVectors(now);
        this.drawSelectionRings();

        this.ctx.restore();

        this.animationId = requestAnimationFrame(() => this.render());
    }

    stampPointsToPersistence() {
        // Past positions live in the phosphor: a small point per track (and
        // airborne interceptor) per regeneration, decaying over ~2-3 cycles
        const ctx = this.persistenceCtx;

        // RD plots first: the anonymous digitized returns (C702 p.5 - the RD
        // drum held 12x more messages than the track drum). Dimmer than
        // track symbology; only plots newer than the last stamp are painted.
        if (Array.isArray(window.__SAGE_RADAR_PLOTS__)) {
            if (this.lastPlotStampT === undefined) this.lastPlotStampT = -1;
            let maxT = this.lastPlotStampT;
            ctx.fillStyle = 'rgba(255, 180, 100, 0.34)';
            window.__SAGE_RADAR_PLOTS__.forEach(p => {
                if (p.t <= this.lastPlotStampT) return;
                if (p.t > maxT) maxT = p.t;
                ctx.fillRect(p.x * this.width - 1, p.y * this.height - 1, 2, 2);
            });
            this.lastPlotStampT = maxT;
        }

        ctx.fillStyle = 'rgba(255, 180, 100, 0.55)';
        (this.tracks || []).forEach(track => {
            const degradation = this.trackDegradation.get(track.id);
            if (degradation && !degradation.visible) return;
            const jx = degradation ? degradation.jx : 0;
            const jy = degradation ? degradation.jy : 0;
            ctx.beginPath();
            ctx.arc((track.x + jx) * this.width, (track.y + jy) * this.height, 2, 0, Math.PI * 2);
            ctx.fill();
        });
        (this.interceptors || []).forEach(i => {
            if (i.status === 'READY' || i.status === 'REFUELING') return;
            ctx.beginPath();
            ctx.arc(i.x * this.width, i.y * this.height, 1.5, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    paintFrame(target, mode, fade = 1.0) {
        // Paint one full display frame (geography, stations, tracks with
        // their formats and vectors, interceptors) to the given context in
        // the given phosphor mode. Used twice per regeneration: once into
        // the afterglow layer, then per-frame as the fading violet flash.
        const savedCtx = this.ctx;
        this.ctx = target;
        this.paintMode = mode;
        this.flashFade = fade;
        try {
            this.drawGeoOverlays();
            if (this.networkStations && Array.isArray(this.networkStations) && this.networkStations.length > 0) {
                this.drawNetworkStations();
            }
            this.drawTracksBright();
            this.drawInterceptors();
        } finally {
            this.ctx = savedCtx;
            this.paintMode = 'afterglow';
            this.flashFade = 1.0;
        }
    }

    paintColor(alpha = 1.0) {
        // P14 phosphor colors (C702 pp.40-41): violet-white at the moment of
        // excitation, orange for the persisting phosphorescence.
        if (this.paintMode === 'flash') {
            return `rgba(226, 204, 250, ${alpha})`;
        }
        return `rgba(255, 180, 100, ${alpha * 0.82})`;
    }

    drawSelectionRings() {
        // Light-gun designation ring on the selected track, and a small
        // reticle where the gun is being held awaiting the next repaint
        if (Array.isArray(this.tracks)) {
            this.tracks.forEach(track => {
                if (!(track.selected || track.id === window.__SAGE_SELECTED_TRACK__)) return;
                const x = track.x * this.width;
                const y = track.y * this.height;
                const pulse = 0.5 + 0.35 * Math.sin(Date.now() / 250);
                this.ctx.strokeStyle = `rgba(255, 220, 150, ${pulse})`;
                this.ctx.lineWidth = 1.5;
                this.ctx.beginPath();
                this.ctx.arc(x, y, 14, 0, Math.PI * 2);
                this.ctx.stroke();
            });
        }
        if (this.pendingLightGun) {
            const x = this.pendingLightGun.x * this.width;
            const y = this.pendingLightGun.y * this.height;
            this.ctx.strokeStyle = 'rgba(255, 220, 150, 0.8)';
            this.ctx.lineWidth = 1;
            this.ctx.beginPath();
            this.ctx.arc(x, y, 10, 0, Math.PI * 2);
            this.ctx.moveTo(x - 14, y); this.ctx.lineTo(x - 6, y);
            this.ctx.moveTo(x + 6, y); this.ctx.lineTo(x + 14, y);
            this.ctx.moveTo(x, y - 14); this.ctx.lineTo(x, y - 6);
            this.ctx.moveTo(x, y + 6); this.ctx.lineTo(x, y + 14);
            this.ctx.stroke();
        }
    }
    
    /**
     * Apply sector zoom transformation to canvas context
     * 
     * IMPLEMENTATION:
     * When expansion_level > 1, we zoom into the selected sector by:
     * 1. Calculating sector boundaries (7x7 grid)
     * 2. Translating canvas to move selected sector to origin
     * 3. Scaling by expansion_level (2x, 4x, 8x)
     * 4. Translating back so zoomed sector fills display
     * 
     * This makes tracks in selected sector appear larger while keeping
     * normalized coordinates (0-1) unchanged in code.
     */
    applySectorZoom() {
        const sectorWidth = this.width / 7;
        const sectorHeight = this.height / 7;
        
        // Calculate sector boundaries in canvas coordinates
        const sectorX = this.selected_sector_col * sectorWidth;
        const sectorY = this.selected_sector_row * sectorHeight;
        
        // Calculate zoom origin (center of selected sector)
        const centerX = sectorX + sectorWidth / 2;
        const centerY = sectorY + sectorHeight / 2;
        
        // Apply transformation:
        // 1. Translate so sector center is at canvas center
        // 2. Scale by expansion level
        // 3. Result: selected sector fills entire display
        
        // Move origin to center of canvas
        this.ctx.translate(this.width / 2, this.height / 2);
        
        // Scale by expansion level
        this.ctx.scale(this.expansion_level, this.expansion_level);
        
        // Move back so selected sector center is at origin
        this.ctx.translate(-centerX, -centerY);
    }
    
    /**
     * Apply sector zoom transformation to persistence canvas
     * Same logic as applySectorZoom() but for persistenceCtx
     */
    applySectorZoomToPersistence() {
        const sectorWidth = this.width / 7;
        const sectorHeight = this.height / 7;
        
        const sectorX = this.selected_sector_col * sectorWidth;
        const sectorY = this.selected_sector_row * sectorHeight;
        
        const centerX = sectorX + sectorWidth / 2;
        const centerY = sectorY + sectorHeight / 2;
        
        this.persistenceCtx.translate(this.width / 2, this.height / 2);
        this.persistenceCtx.scale(this.expansion_level, this.expansion_level);
        this.persistenceCtx.translate(-centerX, -centerY);
    }
    
    /**
     * Draw 7x7 sector grid overlay (IBM DSP authentic feature)
     * 
     * HISTORICAL CONTEXT:
     * IBM DSP 1 documentation shows Direction Centers used 7x7 sector grid
     * with off-centering push-buttons for 8x expansion. This solved the
     * "symbology overprinting problem" when many tracks clustered together.
     * 
     * "16 incidents were related to [symbology overprinting] problem and all
     * recommendations called for the provision of X8 as a solution."
     * 
     * Grid divides display into 49 sectors (7 rows × 7 columns). Operators
     * select sector via push-buttons, then magnify to 8x for detailed view.
     */
    drawSectorGrid() {
        const sectorWidth = this.width / 7;
        const sectorHeight = this.height / 7;
        
        // Use dim P14 orange for grid lines (low visibility, non-intrusive)
        this.ctx.strokeStyle = 'rgba(255, 180, 100, 0.15)';
        this.ctx.lineWidth = 1;
        this.ctx.setLineDash([]);  // Solid lines
        
        // Draw 6 vertical lines (creates 7 columns)
        for (let i = 1; i < 7; i++) {
            this.ctx.beginPath();
            this.ctx.moveTo(i * sectorWidth, 0);
            this.ctx.lineTo(i * sectorWidth, this.height);
            this.ctx.stroke();
        }
        
        // Draw 6 horizontal lines (creates 7 rows)
        for (let i = 1; i < 7; i++) {
            this.ctx.beginPath();
            this.ctx.moveTo(0, i * sectorHeight);
            this.ctx.lineTo(this.width, i * sectorHeight);
            this.ctx.stroke();
        }
        
        // Highlight selected sector if expansion enabled
        if (this.expansion_level > 1 && this.selected_sector_row >= 0 && this.selected_sector_col >= 0) {
            const row = this.selected_sector_row;
            const col = this.selected_sector_col;
            
            // Draw bright outline around selected sector
            this.ctx.strokeStyle = 'rgba(255, 180, 100, 0.6)';
            this.ctx.lineWidth = 2;
            this.ctx.strokeRect(
                col * sectorWidth,
                row * sectorHeight,
                sectorWidth,
                sectorHeight
            );
            
            // Draw sector label (e.g., "3-D | 8X")
            const sectorLabel = `SECTOR ${row + 1}-${String.fromCharCode(65 + col)} | ${this.expansion_level}X`;
            this.ctx.font = '12px monospace';
            this.ctx.fillStyle = 'rgba(255, 180, 100, 0.9)';
            this.ctx.textAlign = 'center';
            this.ctx.fillText(
                sectorLabel,
                col * sectorWidth + sectorWidth / 2,
                row * sectorHeight + 20
            );
        }
    }
    
    // HISTORICAL NOTE: Range rings removed for authenticity
    // IBM DSP 1 Figure 9.2 shows NO range rings on SAGE SD consoles.
    // Range rings appear on PPI radar displays (rotating sweep) at radar stations.
    // SD consoles showed processed tracks from 28 radars - "range from where?" is meaningless.
    // Geographic reference provided by coastlines instead.
    /*
    drawRangeRings() {
        const rings = [50, 100, 150, 200, 250, 300, 350];
        
        // Draw DIRECTLY to main canvas (static overlay, always visible)
        this.ctx.strokeStyle = 'rgba(255, 180, 100, 0.3)';  // P14 phosphor orange (dim intensity)
        this.ctx.lineWidth = 1;  // Thin lines like real CRT
        
        rings.forEach(radius => {
            this.ctx.beginPath();
            this.ctx.arc(this.centerX, this.centerY, radius, 0, Math.PI * 2);
            this.ctx.stroke();
        });
    }
    */
    
    // (Rotating sweep removed: SD consoles were regenerated character/vector
    // displays with no antenna-synchronized sweep - see
    // docs/SCOPE_FIDELITY_AUDIT.md and C702-416L-ST pp.24/42/61.)

    
    drawWeatherOnPersistence() {
        // Paint precipitation clutter speckle into the persistence layer.
        // Each computer refresh rolls fresh speckle, which then decays like
        // any other phosphor return - authentic rain clutter behavior.
        // P14 monochrome: same orange phosphor, just dim and randomized.
        const cells = this.environment && this.environment.weather_cells;
        if (!cells || !Array.isArray(cells) || cells.length === 0) {
            return;
        }

        cells.forEach(cell => {
            const cx = cell.x * this.width;
            const cy = cell.y * this.height;
            const radiusPx = cell.radius * this.width;
            const intensity = cell.intensity || 0.5;

            // Speckle density scales with cell area and intensity
            const areaPx = Math.PI * radiusPx * radiusPx;
            const dotScale = cell.kind === 'storm' ? 0.0030 : 0.0018;
            const dots = Math.min(500, Math.floor(areaPx * dotScale * intensity));

            for (let i = 0; i < dots; i++) {
                // Uniform random point inside the circle
                const r = radiusPx * Math.sqrt(Math.random());
                const theta = Math.random() * Math.PI * 2;
                const x = cx + r * Math.cos(theta);
                const y = cy + r * Math.sin(theta);

                // Dimmer toward the cell edge, random per-dot brightness
                const edgeFade = 1.0 - (r / radiusPx);
                const alpha = (0.06 + Math.random() * 0.20) * intensity * (0.4 + 0.6 * edgeFade);
                this.persistenceCtx.fillStyle = `rgba(255, 180, 100, ${alpha.toFixed(3)})`;
                const size = Math.random() < 0.15 ? 2 : 1;
                this.persistenceCtx.fillRect(x, y, size, size);
            }
        });
    }

    drawJammingOnPersistence() {
        // Paint ECM bearing strobes into the persistence layer.
        // Barrage noise saturates the receiver on the jammer's bearing:
        // azimuth is known, range is denied, so the scope shows radial
        // strobes from center toward the jammer. P14 monochrome.
        const jammers = this.environment && this.environment.jammers;
        if (!jammers || !Array.isArray(jammers) || jammers.length === 0) {
            return;
        }

        const cx = this.width / 2;
        const cy = this.height / 2;
        const scopeRadius = Math.min(this.width, this.height) / 2;

        jammers.forEach(jammer => {
            const jx = jammer.x * this.width;
            const jy = jammer.y * this.height;
            const strength = jammer.strength || 0.5;

            const bearing = Math.atan2(jy - cy, jx - cx);
            const dist = Math.sqrt((jx - cx) * (jx - cx) + (jy - cy) * (jy - cy));
            const radiusPx = jammer.radius * this.width;

            // Wedge width: wider when the jammer is close or powerful;
            // a jammer overhead (dist < radius) floods a wide arc
            let halfAngle = dist > radiusPx
                ? Math.asin(Math.min(1.0, radiusPx / dist)) * 0.8
                : 1.2;
            halfAngle = Math.max(0.12, Math.min(1.2, halfAngle));

            // Radial noise strobes across the wedge
            const strobes = 7 + Math.floor(strength * 10);
            for (let i = 0; i < strobes; i++) {
                const angle = bearing + (Math.random() * 2 - 1) * halfAngle;
                const alpha = (0.10 + Math.random() * 0.30) * strength;
                // Strobes run from near center out to the scope edge,
                // broken into random dashes (receiver saturation noise)
                this.persistenceCtx.strokeStyle = `rgba(255, 180, 100, ${alpha.toFixed(3)})`;
                this.persistenceCtx.lineWidth = Math.random() < 0.2 ? 2 : 1;
                this.persistenceCtx.setLineDash([
                    2 + Math.random() * 10,
                    3 + Math.random() * 14
                ]);
                this.persistenceCtx.beginPath();
                const startR = 10 + Math.random() * 30;
                this.persistenceCtx.moveTo(
                    cx + Math.cos(angle) * startR,
                    cy + Math.sin(angle) * startR
                );
                this.persistenceCtx.lineTo(
                    cx + Math.cos(angle) * scopeRadius,
                    cy + Math.sin(angle) * scopeRadius
                );
                this.persistenceCtx.stroke();
            }
            this.persistenceCtx.setLineDash([]);
        });
    }

    drawTracksBright() {
        // Paint every track message for this regeneration, in the current
        // phosphor mode (violet flash or orange afterglow stamp).
        // Uncorrelated contacts paint as bare point returns - the format
        // block only appears once the computer has a correlated track,
        // like the real TD message pipeline.
        if (!this.tracks || !Array.isArray(this.tracks)) {
            return;
        }

        const hasTabularDisplay = typeof window.TabularTrackDisplay !== 'undefined';

        this.tracks.forEach(track => {
            // Degraded returns (jamming/weather) drop out some scans entirely;
            // their phosphor afterglow lingers, like a fading real contact
            const degradation = this.trackDegradation.get(track.id);
            if (degradation && !degradation.visible) {
                return;
            }
            const jitterX = degradation ? degradation.jx : 0;
            const jitterY = degradation ? degradation.jy : 0;

            const x = (track.x + jitterX) * this.width;
            const y = (track.y + jitterY) * this.height;
            const phosphorColor = this.paintColor(1.0);

            const correlated = track.correlation_state === 'correlated'
                || track.track_type === 'hostile' || track.track_type === 'friendly';

            if (correlated && hasTabularDisplay
                && track.feature_a && track.feature_c && track.feature_d) {
                const tabularTrack = {
                    features: {
                        A: track.feature_a,
                        B: track.feature_b,
                        C: track.feature_c,
                        D: track.feature_d
                    },
                    heading: track.heading,
                    speed: track.speed,
                    positionMode: 0
                };
                try {
                    window.TabularTrackDisplay.renderTrack(
                        this.ctx, tabularTrack, x, y, phosphorColor, 1.0
                    );
                } catch (err) {
                    console.error('[CRT] Tabular display error:', err);
                    this.ctx.fillStyle = phosphorColor;
                    this.ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
                }
            } else {
                // Bare point return (RD-plot look) with a '?' for contacts
                // still awaiting identification work
                this.ctx.fillStyle = phosphorColor;
                this.ctx.beginPath();
                this.ctx.arc(x, y, 2.5, 0, Math.PI * 2);
                this.ctx.fill();
                if (!correlated) {
                    this.ctx.font = '11px "IBM Plex Mono", "Courier New", monospace';
                    this.ctx.textAlign = 'left';
                    this.ctx.textBaseline = 'middle';
                    this.ctx.fillText('?', x + 8, y - 8);
                }
            }
        });
    }
    
    drawInterceptors() {
        // Draw interceptor aircraft as blue triangles with heading indicators
        if (!this.interceptors || !Array.isArray(this.interceptors)) {
            return;
        }
        
        this.interceptors.forEach(interceptor => {
            // Only draw if not at base and not READY status
            if (interceptor.status === 'READY' || interceptor.status === 'REFUELING') {
                return;
            }
            
            // Interceptors use normalized coordinates (0-1), convert to canvas pixels
            const x = interceptor.x * this.width;
            const y = interceptor.y * this.height;
            
            // Draw intercept vector (dashed line to target) if engaging
            if (interceptor.assigned_target_id && (interceptor.status === 'AIRBORNE' || interceptor.status === 'ENGAGING')) {
                const target = this.tracks.find(t => t.id === interceptor.assigned_target_id);
                if (target) {
                    const targetX = target.x * this.width;
                    const targetY = target.y * this.height;
                    
                    this.ctx.strokeStyle = this.paintColor(0.55);  // monochrome - nothing was blue on a P14 tube
                    this.ctx.lineWidth = 1;
                    this.ctx.setLineDash([5, 5]);
                    this.ctx.beginPath();
                    this.ctx.moveTo(x, y);
                    this.ctx.lineTo(targetX, targetY);
                    this.ctx.stroke();
                    this.ctx.setLineDash([]);
                }
            }
            
            // Draw interceptor as triangle pointing in heading direction
            const heading = (interceptor.heading || 0) * Math.PI / 180;
            const size = 8;
            
            this.ctx.save();
            this.ctx.translate(x, y);
            this.ctx.rotate(heading);
            
            // P14 Monochrome: Use brightness/pattern/glow to differentiate status (NOT color)
            let alpha = 0.9;  // Default brightness (AIRBORNE)
            let lineDash = [];  // Default solid line
            let shadowBlur = 0;  // Default no glow
            
            if (interceptor.status === 'ENGAGING') {
                alpha = 1.0;  // BRIGHTEST for engaging
                shadowBlur = 15;  // Pulsing glow effect
            } else if (interceptor.status === 'RETURNING') {
                alpha = 0.5;  // DIM for returning to base
                lineDash = [3, 3];  // Dashed outline
            }
            
            const color = this.paintColor(alpha);
            
            // Draw triangle
            this.ctx.fillStyle = color;
            this.ctx.strokeStyle = color;
            this.ctx.lineWidth = 2;
            this.ctx.setLineDash(lineDash);
            if (shadowBlur > 0) {
                this.ctx.shadowBlur = shadowBlur;
                this.ctx.shadowColor = 'rgba(255, 180, 100, 1.0)';
            }
            this.ctx.beginPath();
            this.ctx.moveTo(size, 0);  // Nose pointing right (0 degrees)
            this.ctx.lineTo(-size, size);  // Bottom left
            this.ctx.lineTo(-size, -size);  // Top left
            this.ctx.closePath();
            this.ctx.fill();
            this.ctx.stroke();
            
            this.ctx.restore();
            
            // Add ID label if active
            if (interceptor.status === 'AIRBORNE' || interceptor.status === 'ENGAGING') {
                this.ctx.fillStyle = this.paintColor(0.9);
                this.ctx.font = '10px "IBM Plex Mono", "Courier New", monospace';
                this.ctx.textAlign = 'left';
                this.ctx.textBaseline = 'middle';
                this.ctx.fillText(interceptor.id, x + 12, y);
            }
        });
    }
    
    updateTrackData() {
        // Pull the latest state snapshot from the data bridge (simulates the
        // computer reading the display drum each refresh cycle)
        readSAGEDataBridge();

        // Light gun feedback: crosshair cursor while armed
        if (this.canvas) {
            this.canvas.style.cursor = window.__SAGE_LIGHTGUN_ARMED__ ? 'crosshair' : 'default';
        }

        // Console BRIGHTNESS control -> master intensity. The state stores a
        // 0..1 fraction (sliders send 0..100): normalize both.
        if (window.__SAGE_BRIGHTNESS__ !== undefined && !isNaN(window.__SAGE_BRIGHTNESS__)) {
            const b = window.__SAGE_BRIGHTNESS__;
            const frac = b > 1 ? b / 100 : b;
            this.masterIntensity = 0.5 + 0.65 * frac;
        }

        if (window.__SAGE_TRACKS__) {
            this.tracks = window.__SAGE_TRACKS__;
        }
        if (window.__SAGE_INTERCEPTORS__) {
            this.interceptors = window.__SAGE_INTERCEPTORS__;
        }
        if (window.__SAGE_ENVIRONMENT__) {
            this.environment = window.__SAGE_ENVIRONMENT__;
        }
        // Roll per-refresh degradation for jammed/obscured tracks.
        // Computed once per computer refresh (2.5s) so contacts flicker
        // scan-to-scan like real degraded returns, not at 60fps.
        this.trackDegradation = new Map();
        if (Array.isArray(this.tracks)) {
            this.tracks.forEach(track => {
                if (track.jammed) {
                    this.trackDegradation.set(track.id, {
                        visible: Math.random() > 0.45,
                        jx: (Math.random() - 0.5) * 0.014,
                        jy: (Math.random() - 0.5) * 0.014
                    });
                } else if (track.weather_obscured) {
                    this.trackDegradation.set(track.id, {
                        visible: Math.random() > 0.25,
                        jx: (Math.random() - 0.5) * 0.007,
                        jy: (Math.random() - 0.5) * 0.007
                    });
                }
            });
        }
        if (window.__SAGE_OVERLAYS__) {
            this.overlays = new Set(window.__SAGE_OVERLAYS__);
        }
        if (window.__SAGE_GEO_DATA__) {
            this.geoData = window.__SAGE_GEO_DATA__;
        }
        if (window.__SAGE_NETWORK_STATIONS__) {
            this.networkStations = window.__SAGE_NETWORK_STATIONS__;
        }
        if (window.__SAGE_SECTOR_GRID__) {
            const grid = window.__SAGE_SECTOR_GRID__;
            this.show_sector_grid = grid.show_sector_grid;
            this.expansion_level = grid.expansion_level;
            this.selected_sector_row = grid.selected_sector_row;
            this.selected_sector_col = grid.selected_sector_col;
        }
    }
    
    updateTrackHistory(timestamp) {
        /**
         * Update track history for bright/dim trail rendering
         * Called every ~500ms to capture track positions
         * Maintains last 7 positions per track for P14 phosphor history effect
         */
        if (!this.tracks || !Array.isArray(this.tracks)) {
            return;
        }
        
        // Create set of current track IDs
        const currentTrackIds = new Set(this.tracks.map(t => t.id));
        
        // Remove history for tracks that no longer exist
        for (const trackId of this.trackHistory.keys()) {
            if (!currentTrackIds.has(trackId)) {
                this.trackHistory.delete(trackId);
            }
        }
        
        // Update history for each current track
        this.tracks.forEach(track => {
            let history = this.trackHistory.get(track.id);
            if (!history) {
                history = [];
                this.trackHistory.set(track.id, history);
            }
            
            // Add current position to history
            history.push({
                x: track.x,
                y: track.y,
                timestamp: timestamp
            });
            
            // Keep only last N positions (shift oldest if exceeded)
            if (history.length > this.historyMaxLength) {
                history.shift();
            }
        });
    }
    
    updateTracks(tracks) {
        this.tracks = tracks || [];
    }
    
    updateInterceptors(interceptors) {
        this.interceptors = interceptors || [];
    }
    
    updateOverlays(overlays) {
        this.overlays = new Set(overlays || []);
    }
    
    updateGeoData(geoData) {
        this.geoData = geoData;
    }
    
    updateNetworkStations(stations) {
        this.networkStations = stations;
    }
    
    drawNetworkStations() {
        // Call renderNetworkStations method if it was added by network_stations.py
        if (typeof this.renderNetworkStations === 'function' && this.networkStations) {
            this.renderNetworkStations(this.networkStations);
        }
    }

    drawTacticalVectors(now) {
        const ctx = this.ctx;
        readSAGEDataBridge();
        const liveInterceptors = Array.isArray(window.__SAGE_INTERCEPTORS__)
            ? window.__SAGE_INTERCEPTORS__
            : (this.interceptors || []);
        const tracksById = new Map((this.tracks || []).map(t => [t.id, t]));

        // 1. Live intercept vector lines from active fighters to assigned targets
        liveInterceptors.forEach(fighter => {
            if (!fighter.assigned_target_id) return;
            if (!['SCRAMBLING', 'AIRBORNE', 'INTERCEPTING', 'ENGAGING'].includes(fighter.status)) return;
            const target = tracksById.get(fighter.assigned_target_id);
            if (!target) return;
            ctx.save();
            ctx.strokeStyle = fighter.status === 'ENGAGING' ? 'rgba(224, 68, 56, 0.85)' : 'rgba(111, 191, 115, 0.65)';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([6, 4]);
            ctx.beginPath();
            ctx.moveTo(fighter.x * this.width, fighter.y * this.height);
            ctx.lineTo(target.x * this.width, target.y * this.height);
            ctx.stroke();
            ctx.restore();
        });

        // 2. Defended city bomb-release warning rings when a hostile/unknown approaches
        const geo = this.geoData;
        if (geo && Array.isArray(geo.cities)) {
            const pulse = 0.55 + 0.45 * Math.sin(now / 260);
            geo.cities.forEach(city => {
                let minHostileDist = 1.0;
                (this.tracks || []).forEach(t => {
                    if (t.track_type === 'friendly') return;
                    const d = Math.hypot(t.x - city.x, t.y - city.y);
                    if (d < minHostileDist) minHostileDist = d;
                });
                if (minHostileDist < 0.16) {
                    ctx.save();
                    const urgent = minHostileDist < 0.09;
                    ctx.strokeStyle = urgent
                        ? `rgba(224, 68, 56, ${(0.45 + 0.45 * pulse).toFixed(2)})`
                        : `rgba(242, 169, 59, ${(0.25 + 0.3 * pulse).toFixed(2)})`;
                    ctx.lineWidth = urgent ? 2 : 1.2;
                    ctx.setLineDash([4, 4]);
                    ctx.beginPath();
                    ctx.arc(city.x * this.width, city.y * this.height, 0.045 * this.width, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.restore();
                }
            });
        }

        // 3. Hover reticle for effortless track targeting
        if (this.hoveredTrackId) {
            const ht = tracksById.get(this.hoveredTrackId);
            if (ht) {
                const hx = ht.x * this.width;
                const hy = ht.y * this.height;
                ctx.save();
                ctx.strokeStyle = 'rgba(242, 216, 160, 0.65)';
                ctx.lineWidth = 1.25;
                ctx.beginPath();
                ctx.arc(hx, hy, 18, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }
        }
    }

    drawGeoOverlays() {
        // Coastlines (if the overlay is on) and defended cities (always -
        // they are the objective the player is protecting).
        const geo = this.geoData;
        if (!geo) return;
        const ctx = this.ctx;

        if (this.overlays && this.overlays.has('coastlines') && Array.isArray(geo.coastlines)) {
            ctx.save();
            ctx.strokeStyle = this.paintColor(0.3);
            ctx.lineWidth = 1;
            geo.coastlines.forEach(line => {
                if (!Array.isArray(line.points) || line.points.length < 2) return;
                ctx.beginPath();
                line.points.forEach((p, i) => {
                    const x = p[0] * this.width;
                    const y = p[1] * this.height;
                    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                });
                ctx.stroke();
            });
            ctx.restore();
        }

        if (Array.isArray(geo.cities)) {
            ctx.save();
            geo.cities.forEach(city => {
                const x = city.x * this.width;
                const y = city.y * this.height;
                // Small hollow square: ground installation symbol
                ctx.strokeStyle = this.paintColor(0.75);
                ctx.lineWidth = 1.2;
                ctx.strokeRect(x - 4, y - 4, 8, 8);
                ctx.fillStyle = this.paintColor(0.7);
                ctx.font = '9px "IBM Plex Mono", "Courier New", monospace';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'top';
                ctx.fillText(city.label, x, y + 6);
            });
            ctx.restore();
        }
    }
}

// Expose to window
window.CRTRadarScope = CRTRadarScope;

// LIGHT GUN -> SERVER: deliver the clicked track id to the Reflex backend by
// writing it into the hidden click-bridge input with the native value setter
// and firing an input event (which React/Reflex listens to). Defined here in
// a static file because inline <script> tags in the SSR'd page never execute.
window.__reflex_track_selected = function(trackId) {
    const input = document.getElementById('sage-track-click-bridge');
    if (!input) {
        console.error('[Light Gun] click bridge input missing');
        return;
    }
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    // Nonce suffix so re-clicking the same track still fires on_change
    setter.call(input, trackId + '@' + Date.now());
    input.dispatchEvent(new Event('input', { bubbles: true }));
    console.log('[Light Gun] sent track selection to server:', trackId);
};

// Auto-initialization with canvas replacement detection
function initCRTWhenReady() {
    const canvas = document.getElementById('radar-scope-canvas');
    
    // Check if canvas exists and if it's a NEW canvas element (different from stored one)
    if (canvas) {
        const isNewCanvas = !window.crtRadarScope || window.crtRadarScope.canvas !== canvas;
        
        if (isNewCanvas) {
            console.log('[CRT] Canvas ' + (window.crtRadarScope ? 'REPLACED' : 'found') + ', (re)initializing P7 phosphor radar scope...');
            
            // Stop old instance if it exists
            const oldScope = window.crtRadarScope;
            if (oldScope && oldScope.stop) {
                oldScope.stop();
            }
            
            window.crtRadarScope = new CRTRadarScope('radar-scope-canvas');
            if (oldScope) {
                // Don't lose a held light gun or restamp the whole plot
                // backlog when React swaps the canvas out under us
                window.crtRadarScope.pendingLightGun = oldScope.pendingLightGun;
                window.crtRadarScope.lastPlotStampT = oldScope.lastPlotStampT;
            }
            
            // Set up light gun callback to communicate with Reflex
            window.crtRadarScope.onTrackClick = function(track) {
                console.log('[CRT] Track clicked, sending to Reflex:', track.id);
                
                // Trigger Reflex state update by calling the global event handler
                // This function is injected by Reflex's rx.script() on the page
                if (typeof window.__reflex_track_selected !== 'undefined' && window.__reflex_track_selected) {
                    window.__reflex_track_selected(track.id);
                } else {
                    console.warn('[CRT] Reflex track selection handler not found');
                }
            };
            
            console.log('[CRT] ✓ Radar scope initialized with P7 phosphor');
        }
        
        return true;
    }
    
    return false;
}

// Data update loop (separate from initialization)
setInterval(function() {
    // Inline <script> tags rendered by the server never execute (React
    // hydration inserts them as inert nodes). Any inline script marked with
    // SAGE-EXEC is executed here exactly once; the scripts themselves are
    // written to be idempotent (guard globals) in case the browser did run them.
    var scripts = Array.from(document.querySelectorAll('script:not([data-sage-executed])'));
    scripts.forEach(function(s) {
        var text = s.innerHTML || '';
        if (text.includes('SAGE-EXEC')) {
            s.setAttribute('data-sage-executed', '1');
            try {
                eval(text);
                console.log('[SAGE] Executed marked inline script');
            } catch(e) {
                console.error('[SAGE] Error executing marked script:', e);
            }
        }
    });

    // Refresh state snapshot from the data bridge so the 1s updater below
    // (and anything else reading window.__SAGE_*) sees live data.
    readSAGEDataBridge();

    // AUDIO FEEDBACK: play sounds for new system messages. The server is the
    // source of truth for game events; mapping its message stream to tones
    // keeps every event audible with zero extra wiring.
    if (Array.isArray(window.__SAGE_SYSTEM_MESSAGES__) && typeof window.playSound === 'function') {
        const msgs = window.__SAGE_SYSTEM_MESSAGES__;
        if (window.__SAGE_SOUND_MSG_COUNT__ === undefined) {
            // First observation: don't replay the backlog on page load
            window.__SAGE_SOUND_MSG_COUNT__ = msgs.length;
        }
        const SOUND_MAP = [
            ['DEFENSE FAILED', 'defense_failed', 'alerts'],
            ['BLUE ON BLUE', 'defense_failed', 'alerts'],
            ['SPLASH ONE', 'engagement_success', 'alerts'],
            ['WEAPON MISS', 'engagement_fail', 'effects'],
            ['HOSTILE CLASSIFIED', 'hostile_alert', 'alerts'],
            ['FRIENDLY CLASSIFIED', 'track_correlated', 'effects'],
            ['INTERCEPTOR ASSIGNED', 'intercept_assign', 'effects'],
            ['AIRBORNE', 'intercept_launch', 'effects'],
            ['IFF CHALLENGE', 'keyboard_type', 'effects'],
            ['IFF:', 'track_correlated', 'effects'],
            ['CONTACTS DETECTED', 'track_detected', 'effects'],
            ['TIME EXPIRED', 'error_tone', 'alerts'],
        ];
        for (let i = window.__SAGE_SOUND_MSG_COUNT__; i < msgs.length; i++) {
            const text = (msgs[i].message || '');
            const hit = SOUND_MAP.find(([needle]) => text.includes(needle));
            if (hit) window.playSound(hit[1], hit[2]);
        }
        window.__SAGE_SOUND_MSG_COUNT__ = msgs.length;
    }

    // NOTE: no updateTracks/updateInterceptors here - the scope reads the
    // bridge only at each 2.6s regeneration (updateTrackData), preserving the
    // drum-refresh rhythm. This interval exists for the marked-script runner
    // and the sound scanner above.
}, 1000);

// Continuous polling to detect canvas replacement by React
var pollInterval = setInterval(function() {
    initCRTWhenReady();
}, 100);

console.log('[CRT] Auto-initialization started with continuous canvas monitoring');
