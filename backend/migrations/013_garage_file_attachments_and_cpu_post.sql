-- 1. Extend garage_media to support arbitrary downloadable file attachments (.circ, .zip, .pdf, etc.)
ALTER TABLE garage_media
    DROP CONSTRAINT IF EXISTS garage_media_media_type_check;

ALTER TABLE garage_media
    ADD CONSTRAINT garage_media_media_type_check
    CHECK (media_type IN ('image', 'video', 'file'));

ALTER TABLE garage_media
    ADD COLUMN IF NOT EXISTS filename TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS size_bytes BIGINT NOT NULL DEFAULT 0;

-- 2. Seed the 32-bit Pipelined CPU (Logisim 2.7.1) Garage post
INSERT INTO garage_posts (
    slug,
    title,
    summary,
    content_markdown,
    language,
    tags,
    is_published,
    is_pinned,
    published_at
)
VALUES (
    '32-bit-pipelined-cpu-logisim',
    '32-bit Pipelined CPU with Hazard Detection & Data Forwarding (Logisim)',
    'A complete 32-bit RISC-style CPU built from scratch in Logisim 2.7.1 featuring a custom ALU, 32-bit Register File (R0 = 0), Instruction Decoder, Memory, Hazard Detection, and Data Forwarding.',
    $md$# Overview

A full **32-bit CPU** designed and simulated from logic gates up in **Logisim 2.7.1**. The project includes both a baseline processor (`CPU`) and a pipelined hazard-aware variant (`CPU with Hazard`) with hardware **Data Forwarding** and **Hazard Detection**.

> [!TIP]
> Want to explore or simulate the circuit yourself? Download the Logisim project file below and open it directly in **Logisim 2.7.1**.
>
> **[Download AliNekoeeRad560Final.circ](/downloads/AliNekoeeRad560Final.circ)**

---

## Architecture

```mermaid
flowchart LR
    IF["Instruction Memory"] --> ID["Instruction Decoder"]
    ID --> RF["Register File (R0 = 0)"]
    RF --> FU["Function Unit (ALU + Shifter)"]
    FU --> MEM["Data Memory"]
    MEM --> RF
    HZ["Hazard Detection"] -.-> ID
    DF["Data Forwarding"] -.-> FU
```

## Subcircuits Included

| Subcircuit | Role |
| :--- | :--- |
| `CPU` & `CPU with Hazard` | Top-level processor datapath and hazard-aware pipeline integration |
| `Instruction decoder` | Decodes 32-bit instructions into control signals and register addresses |
| `Register file with R0 = 0` | 32-bit register bank with hardwired zero register `R0` |
| `ALU` (`Arthmetic_CIRC`, `Logic_CIRC`) | 32-bit arithmetic and bitwise logic operations |
| `Shifter` & `Function Unit` | Barrel/logical shifting and combined execution unit |
| `Zero Detect` & `Constant Unit` | Branch/zero flag evaluation and immediate/constant generation |
| `Memory` | Instruction and data storage interface |
| `Hazard` & `Data Forwarding` | Pipeline stall control and EX/MEM forwarding paths |

---

## How to Run

1. Install **Logisim 2.7.1**.
2. Download **[AliNekoeeRad560Final.circ](/downloads/AliNekoeeRad560Final.circ)**.
3. Open the file in Logisim (`File → Open`) — the main `CPU` circuit loads automatically, and you can switch to `CPU with Hazard` or inspect any subcircuit from the left explorer panel.
4. Enable simulation (`Simulate → Simulation Enabled`) and tick the clock (`Ctrl+T` or `Simulate → Ticks Enabled`).$md$,
    'en',
    '["Computer Architecture", "Logisim", "CPU", "Digital Logic", "Hardware"]'::jsonb,
    TRUE,
    FALSE,
    NOW()
)
ON CONFLICT (slug) DO NOTHING;
