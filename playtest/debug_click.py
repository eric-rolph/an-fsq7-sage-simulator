"""Focused probe: does ARM reach the server? Does the click-bridge input fire?"""
from playwright.sync_api import sync_playwright

BRIDGE = """() => {
    const b = document.getElementById('sage-data-bridge');
    if (!b) return { error: 'NO BRIDGE ELEMENT' };
    let msgs = [];
    try { msgs = JSON.parse(b.dataset.messages || '[]').slice(-3); } catch (e) { msgs = ['parse err']; }
    return { armed: b.dataset.lightgunArmed, sel: b.dataset.selectedTrack, msgs };
}"""

with sync_playwright() as pw:
    b = pw.chromium.launch(headless=True)
    page = b.new_page()
    def safe_print(*args):
        print(*(str(a).encode("ascii", "replace").decode() for a in args))

    page.on("console", lambda m: safe_print("CONSOLE:", m.text[:160]) if any(
        k in m.text for k in ("Light Gun", "Keyboard", "ARM", "bridge")) else None)
    page.goto("http://localhost:3000", wait_until="networkidle")
    page.wait_for_timeout(4000)

    print("0 initial:", page.evaluate(BRIDGE))

    # Click the ARM button directly (via DOM, immune to locator quirks)
    clicked = page.evaluate("""
        () => {
            const btn = [...document.querySelectorAll('button')]
                .find(b => b.innerText.includes('ARM LIGHT GUN'));
            if (!btn) return 'NO ARM BUTTON';
            btn.click();
            return 'clicked: ' + btn.innerText.trim();
        }
    """)
    print("ARM click:", clicked)
    page.wait_for_timeout(1500)
    print("1 after ARM click:", page.evaluate(BRIDGE))

    # Fire the click bridge directly
    page.evaluate("() => window.__reflex_track_selected('TGT-1001')")
    page.wait_for_timeout(2000)
    print("2 after dispatch:", page.evaluate(BRIDGE))

    # Correlation states + classification panel visibility
    print("3 states:", page.evaluate("""
        () => {
            const b = document.getElementById('sage-data-bridge');
            const tracks = JSON.parse(b.dataset.tracks || '[]');
            return {
                correlation: tracks.map(t => [t.id, t.correlation_state]),
                classifyInBody: document.body.innerText.includes('CLASSIFY TRACK'),
            };
        }
    """))
    b.close()
