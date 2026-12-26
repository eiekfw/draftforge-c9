# DraftForge C9 — Fearless Draft & Macro Scouting War Room

Built for **Cloud9 × JetBrains: Sky's The Limit Hackathon 2026** — **Category 2 (League of Legends: Macro Scouting & Draft Management System)**.

- **Live Demo:** https://eiekfw.github.io/draftforge-c9/
- **Video Demo:** https://youtu.be/_WID_vBBv0M
- **License:** MIT (`./LICENSE`)

DraftForge C9 replaces fragmented coaching spreadsheets with a unified, broadcast-grade coaching terminal combining **Hard/Soft Fearless Draft BO3/BO5 orchestration**, **interactive 0–14m Summoner's Rift macro scouting**, **official GRID Esports JSON/JSONL ingestion**, and an **offline-first Tactical Co-Pilot**.

---

## Core Capabilities

1. **Modular Fearless Draft War Room (BO3 / BO5)**
   - Authentic 20-turn League of Legends Tournament Draft order (`B1–R3` bans → `B1–R3` picks → `R4–B5` bans → `R4–B5` picks).
   - Full **Hard Fearless** (global cross-game lockout), **Soft Fearless** (team-specific lockout), and **Standard** rulesets with live side-swap support.
   - **Fearless Lockout Vault, Role Depletion & 3-Second `Sim G1→G5 Pinch (40)`**: Animates full BO5 pool exhaustion across Games 1–5 (sealing 40 unique champions), flags `PRESSURED` / `CRITICAL` role depletion, and surfaces the **Top 3 Game 5 Target Bans** against the opponent's remaining comfort pool.
   - **What-If Scenario Branching + 5-Axis Win-Condition Radar**: Snapshot and compare alternative draft trees (`Branch A` vs `Branch B`) with an interactive **5-Axis SVG Radar Chart** (`Early`, `Obj`, `Teamfight`, `Scaling`, `Synergy`), Damage Split, Power Spike Curves, and automated composition skew warnings.
   - **Tactical AI Co-Pilot**: Deterministic multi-factor recommendation engine (zero API key required) plus optional client-side **Gemini 2.0 Coach Synthesis**.

2. **Automated Macro Scouting & Opponent Tendency Dossier**
   - Interactive **Summoner's Rift Tactical SVG Heatmap** with a **`00:00 → 14:00` Macro Clock Scrubber & Play/Pause Tempo** plotting Jungle Pathing, Voidgrubs/Dragon setups, Vision Ward timings, and First Blood clusters.
   - Head-to-Head Side-Bias (`Blue` vs `Red` WR), Objective Trade Priority (`Voidgrubs` vs `First Dragon`), Lane-Swap %, and `GD@14` deltas.
   - **Roster Fearless Resilience Matrix**: Cross-references opponent champion pools directly against your live BO5 Fearless Vault to expose Game 4–5 target-ban pinch opportunities.

3. **Official GRID Esports Data Hub**
   - Native browser parser for **GRID Series State API (JSON)** and **GRID Series Events API (JSONL)**.
   - One-click sync pushes parsed pro games directly into the live Fearless Draft War Room.
   - One-click **Export Scouting Dossier (`.md`)** for pre-match staff review.

4. **Pre-Match Coaching Playbook**
   - Structured Trigger → Response directives by match phase (`Draft Prep`, `Lvl 1–3:30`, `6:00 Grubs/Drake`, `14:00 Herald`, `Fearless G4–G5`), persisted locally.

---

## Local Development & Verification

```bash
npm install
npm run dev      # Local dev server (http://localhost:5173)
npm test         # Run Vitest suite (Fearless engine, Co-Pilot, GRID parser)
npm run build    # Type-check (tsc -b) and build production bundle
```

---

## Architecture

- `src/engine/fearlessEngine.ts` — Tournament draft state machine, Hard/Soft Fearless lockout logic, role inference, composition telemetry, role depletion analyzer.
- `src/engine/recommendationEngine.ts` — Multi-factor ban/pick scoring engine + optional Gemini 2.0 API client.
- `src/engine/gridParser.ts` — Official GRID Series State JSON & Series Events JSONL ingestion normalizer.
- `src/engine/dossierExporter.ts` — Live Markdown coaching brief generator.
- `src/components/` — `DraftWarRoom`, `MacroScoutingView`, `SummonersRiftMap`, `GridDataHubView`, `CoachingPlaybookView`.

## License

Released under the [MIT License](./LICENSE).
