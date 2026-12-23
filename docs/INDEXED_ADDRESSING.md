# Indexed Addressing Implementation (technical specification)

## Overview

The AN/FSQ-7 SAGE computer uses **indexed addressing** as a fundamental addressing mode. This is **not optional** — it's essential for almost all real SAGE programs, especially the list processing and loop examples in technical specification

## The Critical Formula

```
effective_address = base_address + I
```

Where:
- `base_address`: The address field from the instruction (16 bits)
- `I`: The Index Register (a CPU register)
- `effective_address`: The actual memory address accessed

## Why It Matters

Without indexed addressing, you cannot:
- **Loop through arrays** (technical specification examples)
- **Process lists** (core SAGE data structures)
- **Implement subroutines with local variables**
- **Access data structures** (tables, matrices)

**Half of SAGE's instruction flow depends on this feature.**

## Instruction Format

```
┌─────────┬──────────┬─────────────────┐
│ OPCODE  │ INDEX_BIT│    ADDRESS      │
│ 8 bits  │  1 bit   │    16 bits      │
└─────────┴──────────┴─────────────────┘
   31-24      17           15-0

INDEX_BIT = 0: Direct addressing (use ADDRESS as-is)
INDEX_BIT = 1: Indexed addressing (use ADDRESS + I)
```

### Example Instructions

```assembly
; Direct addressing - loads from fixed address 100
LDA  100        ; A ← memory[100]

; Indexed addressing - loads from 100 + I
LDA  100(I)     ; A ← memory[100 + I]
                ; If I=5, loads from memory[105]
```

## The Index Register (I)

The **Index Register** is a general-purpose register used for:

1. **Array indexing**: Access element `array[I]`
2. **Loop counters**: Decrement I and loop while I > 0
3. **Return addresses**: Store return point in subroutine calls

### Common Usage Patterns

```assembly
; Pattern 1: Loop through array (backward)
        LDA  TEN        ; I ← 10 (loop 10 times)
LOOP:   LDA  ARRAY(I)   ; Access array[I]
        ; ... process element ...
        TIX  LOOP       ; I ← I-1; if I>0 goto LOOP

; Pattern 2: Copy array
        LDA  COUNT
LOOP:   LDA  SRC(I)     ; Load source[I]
        STO  DST(I)     ; Store to dest[I]
        TIX  LOOP

; Pattern 3: Search array
        LDA  SIZE
LOOP:   LDA  ARRAY(I)
        SUB  TARGET
        TNZ  NEXT       ; If not match, continue
        ; Found it! I contains the index
        HLT
NEXT:   TIX  LOOP
```

## technical specification Example Programs

### 1. Array Sum (Indexed Load)

```python
# Sum array[0..9] = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50]
# Expected result: 275

program = [
    LDA  ZERO           # A ← 0
    STO  SUM            # sum ← 0
    LDA  TEN            # I ← 10
LOOP:
    LDA  SUM            # A ← sum
    ADD  ARRAY(I)       # A ← A + array[I]  <-- INDEXED!
    STO  SUM            # sum ← A
    TIX  LOOP           # I--; loop if I>0
    HLT
]
```

**Key Point**: The `ADD ARRAY(I)` instruction computes `effective_addr = ARRAY + I`, allowing the loop to access different array elements each iteration.

### 2. Array Search (Indexed Compare)

```python
# Search for value 25 in array
# Expected result: Index 4 (0-based)

program = [
    LDA  SEARCH         # A ← search_value
    STO  TEMP
LOOP:
    LDA  ARRAY(I)       # A ← array[I]  <-- INDEXED!
    SUB  TEMP           # A ← array[I] - search_value
    TNZ  NEXT           # If not zero, not found yet
    ; Found it!
    LDA  I_REG          # A ← I (current index)
    STO  RESULT
    HLT
NEXT:
    TIX  LOOP
    HLT                 # Not found
]
```

### 3. Array Copy (Indexed Load and Store)

```python
# Copy src[0..4] to dst[0..4]

program = [
    LDA  FIVE           # I ← 5
LOOP:
    LDA  SRC(I)         # A ← src[I]     <-- INDEXED LOAD
    STO  DST(I)         # dst[I] ← A     <-- INDEXED STORE
    TIX  LOOP
    HLT
]
```

**Key Point**: Both load and store can use indexed addressing, enabling efficient array operations.

### 4. Matrix Initialization (Nested Loops)

```python
# Initialize 3x3 matrix to [1, 2, 3, 4, 5, 6, 7, 8, 9]

program = [
    LDA  ONE            # value ← 1
    STO  VALUE
    LDA  NINE           # I ← 9
LOOP:
    LDA  VALUE          # A ← value
    STO  MATRIX(I)      # matrix[I] ← value  <-- INDEXED!
    ADD  ONE            # value++
    STO  VALUE
    TIX  LOOP
    HLT
]
```

## Implementation Details

### CPU Core (cpu_core.py)

```python
class CPUCore:
    def __init__(self):
        self.accumulator = 0       # A register
        self.index_reg = 0         # I register - CRITICAL!
        self.program_counter = 0   # P register
        self.memory = [0] * 65536  # 64K words
    
    def compute_effective_address(self, instruction: int) -> int:
        """
        Core indexed addressing implementation.
        """
        base_addr = instruction & 0xFFFF           # Extract address
        use_index = (instruction & 0x00020000) != 0  # Check index bit
        
        if use_index:
            return (base_addr + self.index_reg) & 0xFFFF
        else:
            return base_addr
```

### Instruction Encoding

```python
# Create indexed instruction
instruction = CPUCore.encode_instruction(
    opcode=CPUCore.OP_LDA,  # Load accumulator
    address=100,             # Base address
    indexed=True             # Enable indexed addressing
)

# Result: 0x01020064
#   01 = LDA opcode
#   02 = INDEX_BIT set
#   0064 = address 100 (hex)
```

## TIX Instruction (Transfer on Index)

The **TIX** (Transfer on Index) instruction is the primary loop control:

```
TIX  addr

Behavior:
    I ← I - 1
    if I > 0:
        P ← addr    (jump back to loop start)
    else:
        continue    (fall through, loop ends)
```

### Usage Example

```assembly
    LDA  TEN        ; I ← 10 (loop counter)
LOOP:
    ; ... loop body using I for indexing ...
    TIX  LOOP       ; Decrement and loop
    ; Loop executed 10 times with I = 10, 9, 8, ..., 1
```

## Testing Indexed Addressing

Run the CPU's own check and the four example programs from the repository root:

```bash
uv run python -m an_fsq7_simulator.cpu_core
uv run python -m an_fsq7_simulator.sage_programs
```

Both print the expected answer beside the actual one. **At the moment they don't match.** The CPU check prints 15 instead of 275, because its program never puts the array length in the index register. The array programs count the index from the array's length down to 1, so with their current base addresses they miss the first entry. Array Sum prints 270 instead of 275.

The second command prints check marks. If a Windows terminal stops with a `UnicodeEncodeError`, set `PYTHONIOENCODING=utf-8` first.

The browser games turn the skipped entry into a puzzle. See the [Computer desk](DIRECTION_CENTER.md#computer-desk).

## Web UI Integration

The simulator's **CPU Trace** drawer isn't connected to this CPU yet, so programs run only from the command line. The planned panel shows:

- **A (Accumulator)**: Main computation register
- **I (Index Register)**: Loop counter and array index
- **P (Program Counter)**: Current instruction address
- **Program controls**: Load, Step, Run and Reset

In a loop over ten entries, I starts at 10 and reads array[10], then array[9], and so on down to array[1]. The loop ends when I reaches 0.

## Future Enhancements

### Drum Timing (Chapters 7.2-7.3)

Currently using **cycle-free instant memory access**. Future version can add:

- **Drum rotation**: 12,000 RPM (200 rotations/second)
- **Sector timing**: Wait for correct sector to rotate under read head
- **Latency**: Average 2.5ms per access (half rotation)
- **Scheduling**: Optimize instruction placement to minimize wait time

### Multiple Index Registers

The real AN/FSQ-7 had more complex indexing. Could add:
- **Base registers**: Multiple base address registers
- **Index arithmetic**: Add/subtract from index without loading accumulator
- **Indirect addressing**: Use memory word as address pointer

## Summary

- Index Register (I) in the CPU core
- `effective_addr = base + I` computation
- INDEX_BIT in the instruction format
- TIX loop control instruction
- Single-step execution with a trace
- Still to do: correct the example programs' results and connect the CPU to the page

## References

- **technical specification**: Indexed Addressing (defines the I register and effective address formula)
- **technical specification**: Example Programs (assumes indexed addressing exists)
- **technical specification-7.3**: Drum timing (future enhancement for realistic latency)
