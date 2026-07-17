"""Probe the classify -> assign -> launch chain, checking every button candidate."""
from playwright.sync_api import sync_playwright


def safe(*args):
    print(*(str(a).encode("ascii", "replace").decode() for a in args))


STATE = """() => {
    const b = document.getElementById('sage-data-bridge');
    const tracks = JSON.parse(b.dataset.tracks || '[]');
    const ints = JSON.parse(b.dataset.interceptors || '[]');
    return {
        sel: b.dataset.selectedTrack,
        t0: tracks.length ? {id: tracks[0].id, type: tracks[0].track_type, wf: tracks[0].workflow_step} : null,
        ints: ints.map(i => [i.id, i.status]),
    };
}"""

BUTTONS = """() => [...document.querySelectorAll('button')]
    .filter(b => b.innerText.includes('LAUNCH INTERCEPT'))
    .map(b => ({text: b.innerText.trim().slice(0, 40), visible: b.offsetParent !== null,
                panel: (b.closest('[class]')?.parentElement?.innerText || '').slice(0, 60)}))"""

with sync_playwright() as pw:
    br = pw.chromium.launch(headless=True)
    page = br.new_page()
    page.goto("http://localhost:3000", wait_until="networkidle")
    page.wait_for_timeout(4000)

    page.evaluate("() => [...document.querySelectorAll('button')].find(b => b.innerText.includes('ARM LIGHT GUN'))?.click()")
    page.wait_for_timeout(1200)
    page.evaluate("() => window.__reflex_track_selected('TGT-1001')")
    page.wait_for_timeout(1500)
    safe("after select:", page.evaluate(STATE))

    page.locator("#classify-hostile-btn").click(timeout=5000)
    page.wait_for_timeout(1500)
    safe("after classify:", page.evaluate(STATE))
    safe("launch buttons:", page.evaluate(BUTTONS))

    # Click the FIRST VISIBLE launch button, like the harness does
    page.get_by_role("button", name="LAUNCH INTERCEPT").first.click(timeout=5000)
    page.wait_for_timeout(2000)
    safe("after launch:", page.evaluate(STATE))

    # Speed up and watch the engagement play out
    page.evaluate("() => [...document.querySelectorAll('button')].find(b => (b.getAttribute('aria-label')||'').includes('five times'))?.click()")
    for i in range(12):
        page.wait_for_timeout(5000)
        st = page.evaluate(STATE)
        msgs = page.evaluate("() => JSON.parse(document.getElementById('sage-data-bridge').dataset.messages||'[]').slice(-2).map(m => m.message)")
        safe(f"t+{(i+1)*5}s:", st["ints"], "|", msgs)
        if any("SPLASH" in m or "DEFENSE FAILED" in m for m in msgs):
            break
    br.close()
