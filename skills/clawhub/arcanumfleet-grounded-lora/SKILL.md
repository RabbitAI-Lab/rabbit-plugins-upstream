---
name: arcanumfleet-grounded-lora
description: Zero-hallucination local LoRA training recipe for 8 GB edge hardware (Engram Flux Package 03 by ArcanumFleet). Strict OPSEC drop filter, neutral fact-bullet reframing, MLX 4-bit LoRA with --mask-prompt, and automated invented-number audits at $0 cloud burn.
---

# ArcanumFleet Grounded Local LoRA (`@arcanumfleet`)

**Flux Package 03 · Engram Flux Showcase** — https://arcanumfleet.tech/flux.html

Fine-tuning a small local model (1B–3B) on raw chat logs or social posts usually produces repetition loops and hallucinated numbers. **Grounded Local LoRA** is the exact `$0` Apple Silicon / edge recipe we used to train `twilightreign-voice` on an 8 GB Mac with **0 / 5 invented numbers** and **~1.48 GB peak RAM**.

---

## The 4-Step Zero-Hallucination Pipeline

### 1. Strict OPSEC Drop Filter (Drop, Never Mask)
Never mask secrets with `[REDACTED]` in training rows—**drop** any row containing API keys, private keys, emails, wallet addresses, internal LAN IPs, or proprietary thresholds before it ever enters `train.jsonl`.

### 2. Neutral Fact-Bullet Reframing
Use a local `3B` model (`temperature: 0.1`) to convert each target answer into 2–4 dry, neutral factual bullets (`Facts:`) while programmatically verifying that **every number in the answer appears verbatim in `Facts:`** (drop any row where a number is missing). This prevents copy-through shortcuts and teaches the LoRA *voice* while keeping *facts* grounded in the prompt.

### 3. Low-RAM 4-Bit MLX LoRA
Train on `Llama-3.2-1B-Instruct-4bit` with:
- `--mask-prompt` (train only on assistant tokens)
- `--learning-rate 2e-5`, `--batch-size 1`, `--num-layers 4`, `--max-seq-length 256`, `--grad-checkpoint`
- Checkpoint every 40 iterations and keep the **lowest validation-loss** checkpoint.

### 4. Automated Number-Hallucination Audit & Ollama Import
Evaluate held-out prompts at `temp=0.6`, `repetition_penalty=1.2`, and assert that every digit sequence in the output exists in its `Facts:` block. When importing into Ollama via `Modelfile`, always include the exact Llama-3.2 `TEMPLATE` and `PARAMETER stop "<|eot_id|>"`.

---

## Companion Flux Packages by ArcanumFleet
- **Flux Package 01 — x402 & MCP Tools (25 live endpoints):** `clawhub install arcanumfleet-x402`
- **Flux Package 02 — Innovation Mirror:** `clawhub install arcanumfleet-innovation-mirror`
- **Engram Flux Showcase:** https://arcanumfleet.tech/flux.html
- **Fixed-Price Custom Builds:** https://arcanumfleet.tech/agency
