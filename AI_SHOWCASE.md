# AI-Powered Workflow Story — DraftForge C9 (`Best AI-Powered Workflow Story` Bonus Submission)

> **Status Note (Pre-Submission Checklist)**: Complete the JetBrains IDE / JetBrains Air / Junie workflow steps below once your free Hackathon trial license arrives (or using JetBrains WebStorm / JetBrains Air trial), commit the generated `.idea/` and `.junie/` / `.air/` workspace metadata, and record real timestamps/screenshots from your JetBrains session before submitting to Devpost.

## 1. Engineering Goal
Build a production-grade League of Legends **Fearless Draft Organizer & Macro Scouting Platform** for Cloud9 coaches with strict TypeScript architecture, verified game-rule invariants, GRID data ingestion, and broadcast-grade dark-mode UI.

## 2. How JetBrains Tools & AI Accelerated the Build

### Phase A — Architecture & Pure-TypeScript Domain Engines
- Separated pure esports domain logic (`src/engine/`) from UI rendering (`src/components/`) so every Fearless Draft rule (`HARD_FEARLESS`, `SOFT_FEARLESS`, 20-step tournament order, GRID JSON/JSONL parsing) could be verified via fast **Vitest** unit tests.
- *(Complete in JetBrains WebStorm / Air)*: Open `draftforge-c9/` in **WebStorm** (with **JetBrains Air** / **Junie** enabled), run the integrated **Vitest Run Configuration** directly from `.idea/runConfigurations/`, and use **WebStorm TypeScript Inspections** + **Junie** to refine GRID edge-case tests and export features.

### Phase B — GRID Schema Ingestion & Edge-Case Hardening
- Built a dual-format parser supporting both **GRID Series State API JSON** and **GRID Series Events API JSONL**.
- *(Complete in JetBrains IDE)*: Use **Junie / JetBrains Air** to validate additional real GRID match downloads from the hackathon portal and add regression tests in `src/engine/__tests__/engines.test.ts`.

### Phase C — Design System & Accessibility Verification
- Applied a disciplined **Broadcast Pit-Wall** visual system (`#0B1117` slate, `#00AEEF` Cloud9 Sky Blue, `#F5A623` Fearless Amber, `Space Grotesk` + `Plus Jakarta Sans` + `JetBrains Mono`) and verified keyboard navigation, contrast, and live rendering with automated browser checks.

## 3. Evidence Checklist (For Devpost Judges)
- [ ] `.idea/` (and `.junie/` or `.air/`) committed in public GitHub repository
- [ ] Real JetBrains WebStorm / Air / Junie screenshots embedded below
- [ ] Short workflow walkthrough included in YouTube demo / Devpost bonus link
