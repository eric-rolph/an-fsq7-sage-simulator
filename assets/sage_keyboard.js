// AN/FSQ-7 SAGE Keyboard Controller — reliable static listener loaded in <head>
(function () {
    if (window.__SAGE_KEYBOARD_INITIALIZED__) return;
    window.__SAGE_KEYBOARD_INITIALIZED__ = true;

    function isEditable(el) {
        if (!el) return false;
        const tag = el.tagName;
        return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    }

    function clickId(id) {
        const el = document.getElementById(id);
        if (el && !el.disabled) {
            el.click();
            return true;
        }
        return false;
    }

    document.addEventListener('keydown', function (e) {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (isEditable(e.target)) return;

        const key = e.key;
        const lower = key.toLowerCase();

        // Pre-mission briefing: Enter or Space starts mission
        const beginBtn = document.getElementById('begin-mission-btn');
        if (beginBtn && beginBtn.offsetParent !== null) {
            if (key === 'Enter' || key === ' ') {
                e.preventDefault();
                beginBtn.click();
                return;
            }
        }

        if (key === '?' || (key === '/' && e.shiftKey)) {
            e.preventDefault();
            clickId('keyboard-help-trigger-btn');
            return;
        }

        if (key === 'Escape') {
            e.preventDefault();
            if (!clickId('keyboard-help-close-button')) {
                clickId('dismiss-panels-trigger-btn');
            }
            return;
        }

        if (e.shiftKey) {
            if (lower === 'i') {
                e.preventDefault();
                clickId('system-inspector-trigger-btn');
            }
            return;
        }

        switch (lower) {
            case 'd':
                e.preventDefault();
                clickId('arm-lightgun-btn');
                break;
            case 'p':
            case ' ':
                e.preventDefault();
                clickId('sim-pause-btn');
                break;
            case 'i':
                e.preventDefault();
                if (clickId('classify-iff-btn') && window.playSound) {
                    window.playSound('iff_chirp', 'effects');
                }
                break;
            case 'e':
                e.preventDefault();
                clickId('classify-height-btn');
                break;
            case 'c':
                e.preventDefault();
                clickId('classify-crosstell-btn');
                break;
            case 'h':
                e.preventDefault();
                if (clickId('classify-hostile-btn') && window.playSound) {
                    window.playSound('hostile_alert', 'alerts');
                }
                break;
            case 'f':
                e.preventDefault();
                if (clickId('classify-friendly-btn') && window.playSound) {
                    window.playSound('friendly_ok', 'effects');
                }
                break;
            case 'u':
                e.preventDefault();
                clickId('classify-unknown-btn');
                break;
            case 'a':
                e.preventDefault();
                if (clickId('launch-intercept-btn') && window.playSound) {
                    window.playSound('intercept_launch', 'effects');
                }
                break;
            case '1':
                e.preventDefault();
                clickId('speed-btn-05');
                break;
            case '2':
                e.preventDefault();
                clickId('speed-btn-1');
                break;
            case '3':
                e.preventDefault();
                clickId('speed-btn-2');
                break;
            case '4':
                e.preventDefault();
                clickId('speed-btn-4');
                break;
            default:
                break;
        }
    });
})();
