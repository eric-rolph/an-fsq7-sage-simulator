"""Compare the browser's complete instruction traces with the Python simulator.

From the repository root, run uv run python tests/night-shift/check_cpu.py.
"""

import json
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from an_fsq7_simulator.sage_programs import SAGEPrograms


def python_trace(copy, corrected):
    factory = SAGEPrograms.array_copy_program if copy else SAGEPrograms.array_sum_program
    cpu, metadata = factory()
    if corrected:
        # Both programs count down from N to 1. Shift the bases one cell left.
        for pc in ([1, 2] if copy else [4]):
            cpu.memory[pc] -= 1
    start = metadata["result_address"]
    end = start + metadata.get("result_length", 1)
    trace = []
    while not cpu.halted:
        pc = cpu.program_counter
        word = cpu.memory[pc]
        address = cpu.compute_effective_address(word)
        cpu.step()
        trace.append([pc, word, address, cpu.accumulator, cpu.index_reg,
                      cpu.program_counter, cpu.memory[start:end]])
        assert len(trace) <= 50
    return trace


def main():
    script = """
      import {makeBatch, runBatch} from './game/center/core.js'
      const copy = {copy:true, values:[10,20,30,40,50], source:100, destination:150, read:105, write:155}
      const runs = [runBatch(makeBatch()), runBatch(makeBatch(),109), runBatch(copy), runBatch(copy,104,154)]
      console.log(JSON.stringify(runs.map(run => run.steps.map(
        s => [s.pc,s.word,s.address,s.a,s.i,s.p,s.output]
      ))))
    """
    browser = json.loads(subprocess.check_output(
        ["node", "--input-type=module", "--eval", script], cwd=ROOT, text=True
    ))
    expected = [python_trace(copy, fixed) for copy in [False, True] for fixed in [False, True]]
    assert browser == expected, "The browser CPU diverged from the Python instruction trace"
    print(f"All {sum(map(len, expected))} instructions matched across four runs.")


if __name__ == "__main__":
    main()
