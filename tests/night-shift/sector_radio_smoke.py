"""Follow the duty crew and US pilot through a visual identification at 64×.

Drive the unsaved preview using the live clock. Inspect Web Audio scheduling,
decoded PCM and natural completion via passive listeners.
"""

import re
import sys
from urllib.parse import urljoin

from playwright.sync_api import expect, sync_playwright

from station_controls import reacquire


PROBE = """
window.spoken = [];
const source = AudioBufferSourceNode.prototype;
const start = source.start, stop = source.stop;
const observed = new WeakMap();
source.start = function(...args) {
  const result = start.apply(this,args);
  const [at, offset, duration] = args;
  if (!this.buffer || !Number.isFinite(duration) || duration < 0.4) return result;
  const buf = this.buffer, pcm = buf.getChannelData(0);
  const begin = Math.round(offset*buf.sampleRate);
  const end = Math.min(pcm.length, Math.round((offset+duration)*buf.sampleRate));
  let sum = 0;
  for (let i=begin; i<end; ++i) sum += pcm[i]*pcm[i];
  const record = {at, offset, duration, length:buf.duration,
    rms:Math.sqrt(sum/Math.max(1,end-begin)), state:this.context.state};
  window.spoken.push(record);
  observed.set(this,record);
  this.addEventListener('ended', () => {record.elapsed = this.context.currentTime - at});
  return result;
};
source.stop = function(...args) {
  const record = observed.get(this);
  if (record) record.stop = (args[0] || this.context.currentTime) - record.at;
  return stop.apply(this,args);
};
"""


def pilots_by_time(page):
    """Choose the pilot with more time using only the two visible clocks."""
    times = {}
    for pilot in ("TOM", "JACK"):
        display = page.locator(f'#network [data-value="{pilot}"] strong')
        digits = display.inner_text().strip()
        assert re.fullmatch(r"\d+:\d\d", digits), (pilot, digits)
        minutes, seconds = map(int, digits.split(":"))
        times[pilot] = 60 * minutes + seconds
    return sorted(times, key=times.get, reverse=True)


def run_to(page, decision):
    """Advance the animation loop in the two campaign tests with a virtual clock."""
    control = page.locator(f'#copy [data-act="air"][data-value="{decision}"]')
    for _ in range(96):
        if control.is_visible():
            break
        page.clock.fast_forward(480)
    expect(control).to_be_enabled()


def listen(page, key, cue, during=None):
    first, last, speaker, words = cue
    headset = page.locator("#headset")
    expect(headset.locator("span")).to_have_text(f"“{words}”", timeout=20000)
    expect(headset.locator("b")).to_contain_text(speaker)
    if speaker in ("Tom", "Jack"):
        expect(headset.locator("b")).to_contain_text("Pilot")
    expect(page.locator("#headset.talking")).to_be_visible(timeout=5000)
    if during:
        during()
    expect(headset.locator("span")).to_have_text(f"“{words}”")
    page.wait_for_function(
        "start=>spoken.some(c=>Math.abs(c.offset-start)<0.0001 && 'elapsed' in c)",
        arg=first,
        timeout=round((last - first + 5) * 1000),
    )
    played = page.evaluate(
        "start=>spoken.filter(c=>Math.abs(c.offset-start)<0.0001)", first
    )
    assert len(played) == 1, (key, played)
    row = played[0]
    assert row["state"] == "running" and row["rms"] > 0.005, (key, row)
    assert row["length"] >= last - 0.04, (key, row)
    assert abs(row["duration"] - (last - first)) < 0.0001, (key, row)
    assert row.get("stop", last - first) >= row["duration"] - 0.03, (key, row)
    assert row["elapsed"] >= row["duration"] - 0.04, (key, row)
    print(
        f"{key} matched '{words}', ran {row['elapsed']:.3f}s of {row['duration']:.3f}s, "
        f"PCM rms {row['rms']:.4f}",
        flush=True,
    )


def main():
    root = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8763/"
    url = urljoin(root.rstrip("/") + "/", "center/live.html?opening&59")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        page = browser.new_page(viewport={"width": 1440, "height": 900})
        page.add_init_script(PROBE)
        page.set_default_timeout(6000)
        page.set_default_navigation_timeout(30000)
        responses, errors = [], []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.on("response", lambda r: responses.append((r.url, r.status)))
        page.goto(url)
        page.locator("#dd").wait_for(timeout=30000)
        cast = page.evaluate(
            """async () => {
                const {recording,clips} = await import('./sector-radio.js');
                return {recording:new URL(recording,location.href).href, clips};
            }"""
        )

        def hit(action, value=None):
            key = f'button[data-act="{action}"]'
            if value is not None:
                key += f'[data-value="{value}"]'
            page.locator(key + ":visible").first.click()

        # Reconstruct the course before any pilot or director talks.
        assert page.evaluate("spoken") == []
        reacquire(page, hit)
        clips = cast["clips"]
        assert {cue[2] for cue in clips.values()} == {"Jean", "Al", "Tom", "Jack"}
        at = page.locator("#now").inner_text()
        listen(page, "idCheck", clips["idCheck"])
        expect(page.locator("#now")).to_have_text(at)
        lead, _ = pilots_by_time(page)
        hit("air", "plans")
        listen(page, "watchPair", clips["watchPair"])
        hit("air", "visual")
        hit("air", lead)
        hit("air", "assign")
        hit("flightRate")
        # Ask for the markings while the first sighting is still on the
        # radio. Even at 64× the next report should let the pilot finish.
        visual = "visual" + lead.title()
        bear = "bear" + lead.title()
        listen(page, visual, clips[visual], lambda: hit("air", "closer"))
        listen(page, bear, clips[bear], lambda: hit("switch", "cat-grid"))
        expect(page.locator('#copy [data-value="guard"]')).to_be_enabled()
        expect(page.locator('#copy [data-value="routine"]')).to_be_enabled()
        hit("air", "guard")
        replay = page.locator('[data-act="retryFlight"]')
        expect(replay).to_be_visible(timeout=35000)
        first_report = page.locator("#copy h1").inner_text()
        hit("retryFlight")
        if "COL" in page.locator("#dd").inner_text():
            reacquire(page, hit)
        expect(page.locator('#copy [data-value="plans"]')).to_be_enabled()
        expect(page.locator("#now")).to_have_text(at)
        assert pilots_by_time(page)[0] == lead

        # Replay identical conditions on radar alone. None of the pilots'
        # observations should leak into this chain of decisions.
        before = page.evaluate("spoken.length")
        hit("air", "neighbor")
        hit("air", "radar")
        hit("flightRate")
        expect(page.locator('#copy [data-value="routine"]')).to_be_enabled(
            timeout=20000
        )
        hit("air", "routine")
        expect(replay).to_be_visible(timeout=35000)
        assert page.locator("#copy h1").inner_text() != first_report
        pilot_starts = {cue[0] for cue in clips.values() if cue[2] in ("Tom", "Jack")}
        for row in page.evaluate("n => spoken.slice(n)", before):
            assert row["offset"] not in pilot_starts, row
        assert page.evaluate("localStorage.getItem('sage.picture.v2')") is None
        loaded = [status for path, status in responses if path == cast["recording"]]
        assert loaded == [200], (cast["recording"], loaded)
        assert not any("/audio/air.mp3" in path for path, _ in responses)
        assert not errors, errors
        print(cast["recording"], "fetched once, status 200. No script errors.")
        browser.close()


if __name__ == "__main__":
    main()
