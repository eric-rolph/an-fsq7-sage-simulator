"""Check complete radio playback through a fast change of scene at 64×.

Drive the ordinary preview. Inspect real Web Audio scheduling, decoded PCM
and natural completion via passive listeners. No clock or game state changes.
"""

import sys
from urllib.parse import urljoin

from playwright.sync_api import expect, sync_playwright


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


def listen(page, key, cue, during):
    first, last, speaker, words = cue
    headset = page.locator("#headset")
    expect(headset.locator("span")).to_have_text(f"“{words}”", timeout=20000)
    expect(headset.locator("b")).to_contain_text(speaker)
    expect(page.locator("#headset.talking")).to_be_visible(timeout=5000)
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
        responses, errors = [], []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.on("response", lambda r: responses.append((r.url, r.status)))
        page.goto(url)
        cast = page.evaluate(
            """async () => {
                const {recording,clips} = await import('./air-voice.js');
                return {recording:new URL(recording,location.href).href,
                  airCaptain:clips.airCaptain, airTurn:clips.airTurn};
            }"""
        )

        def hit(action, value=None):
            key = f'button[data-act="{action}"]'
            if value is not None:
                key += f'[data-value="{value}"]'
            page.locator(key + ":visible").first.click()

        def recall_early():
            hit("air", "JACK")
            hit("air", "home")
            hit("air", "TOM")
            hit("air", "home")

        # Open audio through a real click. At 64× the next cue becomes due
        # before Orlov has finished speaking, even with a hesitant turn.
        hit("air", "59")
        hit("flightRate")
        listen(page, "airCaptain", cast["airCaptain"], recall_early)
        listen(page, "airTurn", cast["airTurn"], lambda: hit("grid"))
        loaded = [status for path, status in responses if path == cast["recording"]]
        assert loaded == [200], (cast["recording"], loaded)
        assert not errors, errors
        print(cast["recording"], "fetched once, status 200. No script errors.")
        browser.close()


if __name__ == "__main__":
    main()
