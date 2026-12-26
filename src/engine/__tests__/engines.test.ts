import { describe, expect, it } from 'vitest';
import {
  TOURNAMENT_DRAFT_ORDER,
  assignRolesToPicks,
  compareBranches,
  computeGame5TargetBans,
  computeRoleDepletion,
  createGame4ExtremePinchSeries,
  createGame5PinchSeries,
  createSeededBo5Series,
  createSeededBranches,
  evaluateComposition,
  getFearlessLockouts,
  isChampionAvailableForTurn,
  reassignPickRole,
} from '../fearlessEngine';
import { computeDraftRecommendations } from '../recommendationEngine';
import {
  SAMPLE_GRID_EVENTS_JSONL,
  SAMPLE_GRID_SERIES_STATE_JSON,
  parseGridEsportsData,
} from '../gridParser';
import { TEAM_PROFILES } from '../../data/teams';

describe('Fearless Draft Engine', () => {
  it('enforces 20-step official tournament draft sequence', () => {
    expect(TOURNAMENT_DRAFT_ORDER).toHaveLength(20);
    expect(TOURNAMENT_DRAFT_ORDER[0]).toMatchObject({ side: 'BLUE', type: 'BAN' });
    expect(TOURNAMENT_DRAFT_ORDER[6]).toMatchObject({ side: 'BLUE', type: 'PICK' });
    expect(TOURNAMENT_DRAFT_ORDER[19]).toMatchObject({ side: 'RED', type: 'PICK' });
  });

  it('locks 20 unique champions in Game 3 under HARD_FEARLESS from Games 1 and 2', () => {
    const series = createSeededBo5Series('c9', 'fly');
    const lockouts = getFearlessLockouts(series, 3, 'HARD_FEARLESS');
    expect(lockouts).toHaveLength(20);

    // Skarner picked in G1 must be unavailable in G3
    const skarnerCheck = isChampionAvailableForTurn(
      'skarner',
      series,
      3,
      'HARD_FEARLESS',
      'BLUE',
      'PICK'
    );
    expect(skarnerCheck.available).toBe(false);
    expect(skarnerCheck.lockedInGame).toBe(1);

    // Standard draft unlocks Skarner in G3
    const standardCheck = isChampionAvailableForTurn(
      'skarner',
      series,
      3,
      'STANDARD',
      'BLUE',
      'PICK'
    );
    expect(standardCheck.available).toBe(true);
  });

  it('allows opponent to pick a champion under SOFT_FEARLESS while locking it for the team that played it', () => {
    const series = createSeededBo5Series('c9', 'fly');
    // In G1, C9 (Blue) picked Skarner. In G3, C9 is Blue and FLY is Red.
    const c9SoftCheck = isChampionAvailableForTurn(
      'skarner',
      series,
      3,
      'SOFT_FEARLESS',
      'BLUE',
      'PICK'
    );
    const flySoftCheck = isChampionAvailableForTurn(
      'skarner',
      series,
      3,
      'SOFT_FEARLESS',
      'RED',
      'PICK'
    );
    expect(c9SoftCheck.available).toBe(false);
    expect(flySoftCheck.available).toBe(true);
  });

  it('infers distinct lane roles and detects heavy AD composition skew', () => {
    const allAdPicks = [
      { stepIndex: 6, side: 'BLUE' as const, type: 'PICK' as const, championId: 'renekton' },
      { stepIndex: 9, side: 'BLUE' as const, type: 'PICK' as const, championId: 'vi' },
      { stepIndex: 10, side: 'BLUE' as const, type: 'PICK' as const, championId: 'corki' },
      { stepIndex: 17, side: 'BLUE' as const, type: 'PICK' as const, championId: 'varus' },
    ];
    const roles = assignRolesToPicks(allAdPicks);
    expect(roles.get('renekton')).toBe('TOP');
    expect(roles.get('vi')).toBe('JGL');
    expect(roles.get('corki')).toBe('MID');
    expect(roles.get('varus')).toBe('BOT');

    const metrics = evaluateComposition(allAdPicks);
    expect(metrics.physicalPct).toBe(100);
    expect(metrics.warnings.some((w) => w.includes('Heavy AD skew'))).toBe(true);
  });

  it('computes role pool depletion metrics across Games 1–2', () => {
    const series = createSeededBo5Series('c9', 'fly');
    const depletion = computeRoleDepletion(series, 3, 'HARD_FEARLESS');
    expect(depletion).toHaveLength(5);
    const totalLocked = depletion.reduce((acc, r) => acc + r.lockedCount, 0);
    expect(totalLocked).toBeGreaterThanOrEqual(20);
  });

  it('seeds Game 4 Extreme Pinch scenario with 30 locked champions and CRITICAL depletion', () => {
    const g4Series = createGame4ExtremePinchSeries('c9', 'fly');
    const lockouts = getFearlessLockouts(g4Series, 4, 'HARD_FEARLESS');
    expect(lockouts).toHaveLength(30);
    const depletion = computeRoleDepletion(g4Series, 4, 'HARD_FEARLESS');
    expect(depletion.some((d) => d.severity === 'CRITICAL')).toBe(true);
  });

  it('swaps teammate roles cleanly when reassigning a Flex Pick lane', () => {
    const picks = [
      { stepIndex: 6, side: 'BLUE' as const, type: 'PICK' as const, championId: 'aurora', assignedRole: 'TOP' as const },
      { stepIndex: 9, side: 'BLUE' as const, type: 'PICK' as const, championId: 'yone', assignedRole: 'MID' as const },
    ];
    const swapped = reassignPickRole(picks, 'BLUE', 'aurora', 'MID');
    const roles = assignRolesToPicks(swapped);
    expect(roles.get('aurora')).toBe('MID');
    expect(roles.get('yone')).toBe('TOP');
  });

  it('computes side-by-side What-If Branch Diff metrics and champion deltas', () => {
    const [branchA, branchB] = createSeededBranches();
    const diff = compareBranches(branchA, branchB);
    expect(diff.blueOnlyInA).toContain('ambessa');
    expect(diff.blueOnlyInB).toContain('ornn');
    expect(diff.blueEvalA.archetype).not.toBe(diff.blueEvalB.archetype);
  });
});

describe('Tactical Recommendation Engine', () => {
  it('returns ranked available recommendations excluding Fearless locked champions', () => {
    const series = createSeededBo5Series('c9', 'fly');
    const c9 = TEAM_PROFILES.find((t) => t.id === 'c9')!;
    const fly = TEAM_PROFILES.find((t) => t.id === 'fly')!;
    const recs = computeDraftRecommendations(series, 3, 'HARD_FEARLESS', c9, fly, 4);

    expect(recs).toHaveLength(4);
    expect(recs[0].score).toBeGreaterThanOrEqual(recs[1].score);
    // Ensure none of the recommendations are locked from Game 1-2
    const lockedIds = new Set(
      getFearlessLockouts(series, 3, 'HARD_FEARLESS').map((l) => l.championId)
    );
    for (const r of recs) {
      expect(lockedIds.has(r.championId)).toBe(false);
    }
  });

  it('seals 40 unique champions in Game 5 Pinch preset and recommends top 3 unsealed target bans', () => {
    const g5 = createGame5PinchSeries('c9', 'fly');
    const lockouts = getFearlessLockouts(g5, 5, 'HARD_FEARLESS');
    expect(lockouts).toHaveLength(40);
    expect(new Set(lockouts.map((l) => l.championId)).size).toBe(40);

    const fly = TEAM_PROFILES.find((t) => t.id === 'fly')!;
    const bans = computeGame5TargetBans(g5, 5, 'HARD_FEARLESS', fly.roster);
    expect(bans.length).toBeGreaterThan(0);
    expect(bans.length).toBeLessThanOrEqual(3);
    const lockedSet = new Set(lockouts.map((l) => l.championId));
    for (const b of bans) {
      expect(lockedSet.has(b.championId)).toBe(false);
    }
  });
});

describe('GRID Esports Data Parser', () => {
  it('parses official GRID Series State JSON payloads accurately', () => {
    const parsed = parseGridEsportsData(SAMPLE_GRID_SERIES_STATE_JSON);
    expect(parsed.format).toBe('GRID_SERIES_STATE');
    expect(parsed.gamesCount).toBe(2);
    expect(parsed.extractedPicks.length).toBe(20);
    expect(parsed.extractedObjectives.length).toBeGreaterThan(4);
    expect(parsed.teams).toContain('Cloud9 Kia');
    expect(parsed.teams).toContain('FlyQuest');
  });

  it('parses official GRID Series Events JSONL streams accurately', () => {
    const parsed = parseGridEsportsData(SAMPLE_GRID_EVENTS_JSONL);
    expect(parsed.format).toBe('GRID_SERIES_EVENTS');
    expect(parsed.gamesCount).toBe(1);
    expect(parsed.extractedBans).toHaveLength(2);
    expect(parsed.extractedPicks).toHaveLength(2);
    expect(parsed.extractedObjectives).toHaveLength(4);
  });
});
