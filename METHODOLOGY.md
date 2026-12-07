# Methodology — DraftForge C9

## 1. The Coaching Problem in 2025–2026 Pro League of Legends

The adoption of **Hard Fearless Draft** in Best-of-3 and Best-of-5 series fundamentally breaks traditional League of Legends coaching workflows:

- By **Game 4**, 30 champions picked in Games 1–3 are globally locked out alongside 10 active bans — removing **40+ meta champions** simultaneously.
- Coaching staffs historically maintain separate Google Sheets for player champion pools, external sites for opponent early-game macro splits, and static draft simulators that ignore multi-game lockouts and opponent pool depth.
- Under live 30-second draft timers between maps, coaches need **real-time visibility** into which opponent player's pool is collapsing (`Fearless Pinch`) and how early-game macro tendencies (`Voidgrubs` vs `First Dragon`, `Lane-Swap %`) interact with the current draft.

## 2. How DraftForge C9 Solves Both Category 2 Blueprints

### Blueprint A — Modular Fearless Draft Organizer
- **Deterministic State Machine (`fearlessEngine.ts`)**: Models the official 20-turn tournament sequence across up to 5 games, enforcing Hard Fearless, Soft Fearless, and Standard rules with zero illegal states.
- **Role Depletion & Vault Telemetry**: Aggregates cross-game lockouts by lane role and S-tier availability so coaches spot critical pool cliffs before Game 4.
- **What-If Branching**: Allows coaches to snapshot mid-draft states (e.g., before `B2/B3` or `R5` counter-pick) and compare composition metrics (`AD/AP/Tank` balance, `0–15m / 15–28m / 28m+` power curves, engage/waveclear scores) without losing the live series state.

### Blueprint B — Automated Macro Scouting & GRID Integration
- **Unified GRID Parser (`gridParser.ts`)**: Ingests both **GRID Series State JSON** (`seriesState.games[].draftActions`, `teams[].players[]`, `objectives[]`) and **GRID Series Events JSONL** streams, normalizing raw esports feeds into live Fearless series states and historical scouting profiles.
- **Live Vault Cross-Checking**: Every player's champion pool in the Macro Scouting Matrix dynamically reflects champions locked in the active BO5 Vault, immediately flagging players with low Fearless Depth scores.
- **Spatial Early-Game Intel (`SummonersRiftMap.tsx`)**: Projects Jungle 3:30 pathing, early gank frequencies, deep ward positions, and 6:00 Voidgrubs / Dragon setup zones onto an interactive Summoner's Rift canvas.

## 3. Multi-Factor Tactical Recommendation Model

Rather than relying purely on opaque LLM text, `recommendationEngine.ts` computes transparent, deterministic 0–100 tactical scores combining:
1. **Opponent Signature Threat** (win rate, comfort tier, `GD@14`, and Fearless Pinch bonus in Games 3–5 for bans).
2. **Direct Counter-Matchup Matrix** against revealed enemy picks.
3. **Pairwise Teamfight Synergy & Composition Gap Filling** (automatically boosting AP/AD balance or primary engage when skewed).
4. **Multi-Role Flex Concealment** during early Phase 1 picks (`B1 / R1 / R2`).

Coaches can optionally attach a Gemini API key for natural-language synthesis grounded in the engine's exact Fearless Vault and candidate scores.
