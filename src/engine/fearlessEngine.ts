import type {
  ActionType,
  Champion,
  CompositionMetrics,
  CompArchetype,
  DraftAction,
  DraftTurnSpec,
  FearlessMode,
  GameDraftState,
  Role,
  SeriesBranch,
  Side,
} from '../types/esports';
import { CHAMPION_MAP, ROLES } from '../data/champions';

/**
 * Official League of Legends Tournament Draft Turn Order (20 steps)
 * Phase 1 Bans: B1, R1, B2, R2, B3, R3 (0..5)
 * Phase 1 Picks: B1, R1, R2, B2, B3, R3 (6..11)
 * Phase 2 Bans: R4, B4, R5, B5 (12..15)
 * Phase 2 Picks: R4, B4, B5, R5 (16..19)
 */
export const TOURNAMENT_DRAFT_ORDER: DraftTurnSpec[] = [
  { stepIndex: 0, side: 'BLUE', type: 'BAN', phase: 'BAN_1', slotIndex: 0, label: 'Blue Ban 1' },
  { stepIndex: 1, side: 'RED', type: 'BAN', phase: 'BAN_1', slotIndex: 0, label: 'Red Ban 1' },
  { stepIndex: 2, side: 'BLUE', type: 'BAN', phase: 'BAN_1', slotIndex: 1, label: 'Blue Ban 2' },
  { stepIndex: 3, side: 'RED', type: 'BAN', phase: 'BAN_1', slotIndex: 1, label: 'Red Ban 2' },
  { stepIndex: 4, side: 'BLUE', type: 'BAN', phase: 'BAN_1', slotIndex: 2, label: 'Blue Ban 3' },
  { stepIndex: 5, side: 'RED', type: 'BAN', phase: 'BAN_1', slotIndex: 2, label: 'Red Ban 3' },

  { stepIndex: 6, side: 'BLUE', type: 'PICK', phase: 'PICK_1', slotIndex: 0, label: 'B1 First Pick' },
  { stepIndex: 7, side: 'RED', type: 'PICK', phase: 'PICK_1', slotIndex: 0, label: 'R1 Pick' },
  { stepIndex: 8, side: 'RED', type: 'PICK', phase: 'PICK_1', slotIndex: 1, label: 'R2 Pick' },
  { stepIndex: 9, side: 'BLUE', type: 'PICK', phase: 'PICK_1', slotIndex: 1, label: 'B2 Pick' },
  { stepIndex: 10, side: 'BLUE', type: 'PICK', phase: 'PICK_1', slotIndex: 2, label: 'B3 Pick' },
  { stepIndex: 11, side: 'RED', type: 'PICK', phase: 'PICK_1', slotIndex: 2, label: 'R3 Pick' },

  { stepIndex: 12, side: 'RED', type: 'BAN', phase: 'BAN_2', slotIndex: 3, label: 'Red Ban 4' },
  { stepIndex: 13, side: 'BLUE', type: 'BAN', phase: 'BAN_2', slotIndex: 3, label: 'Blue Ban 4' },
  { stepIndex: 14, side: 'RED', type: 'BAN', phase: 'BAN_2', slotIndex: 4, label: 'Red Ban 5' },
  { stepIndex: 15, side: 'BLUE', type: 'BAN', phase: 'BAN_2', slotIndex: 4, label: 'Blue Ban 5' },

  { stepIndex: 16, side: 'RED', type: 'PICK', phase: 'PICK_2', slotIndex: 3, label: 'R4 Pick' },
  { stepIndex: 17, side: 'BLUE', type: 'PICK', phase: 'PICK_2', slotIndex: 3, label: 'B4 Pick' },
  { stepIndex: 18, side: 'BLUE', type: 'PICK', phase: 'PICK_2', slotIndex: 4, label: 'B5 Last Pick' },
  { stepIndex: 19, side: 'RED', type: 'PICK', phase: 'PICK_2', slotIndex: 4, label: 'R5 Counter Pick' },
];

export interface FearlessLockoutEntry {
  championId: string;
  gameNumber: number;
  pickedByTeamId: string;
  side: Side;
}

/**
 * Returns champions locked out for `activeGameNumber` based on earlier games in the series.
 * - HARD_FEARLESS: Any champion PICKED by either team in Games 1..(N-1) is locked for BOTH teams.
 * - SOFT_FEARLESS: A champion picked by Team X in Games 1..(N-1) is locked only for Team X.
 * - STANDARD: No cross-game lockouts.
 */
export function getFearlessLockouts(
  games: GameDraftState[],
  activeGameNumber: number,
  mode: FearlessMode
): FearlessLockoutEntry[] {
  if (mode === 'STANDARD') return [];

  const lockouts: FearlessLockoutEntry[] = [];
  const seenKey = new Set<string>();

  for (const game of games) {
    if (game.gameNumber >= activeGameNumber) continue;
    for (const action of game.actions) {
      if (action.type !== 'PICK') continue;
      const pickedByTeamId = action.side === 'BLUE' ? game.blueTeamId : game.redTeamId;
      const key =
        mode === 'HARD_FEARLESS'
          ? action.championId
          : `${action.championId}:${pickedByTeamId}`;
      if (seenKey.has(key)) continue;
      seenKey.add(key);
      lockouts.push({
        championId: action.championId,
        gameNumber: game.gameNumber,
        pickedByTeamId,
        side: action.side,
      });
    }
  }

  return lockouts;
}

export function isChampionAvailableForTurn(
  championId: string,
  games: GameDraftState[],
  activeGameNumber: number,
  mode: FearlessMode,
  activeSide: Side,
  activeActionType: ActionType
): { available: boolean; reason?: string; lockedInGame?: number } {
  const currentGame = games.find((g) => g.gameNumber === activeGameNumber);
  if (!currentGame) return { available: false, reason: 'Invalid game' };

  // Already banned or picked in current game
  const existing = currentGame.actions.find((a) => a.championId === championId);
  if (existing) {
    return {
      available: false,
      reason: existing.type === 'BAN' ? 'Banned this game' : 'Picked this game',
    };
  }

  // Cross-game Fearless check
  const lockouts = getFearlessLockouts(games, activeGameNumber, mode);
  if (mode === 'HARD_FEARLESS') {
    const found = lockouts.find((l) => l.championId === championId);
    if (found) {
      return {
        available: false,
        reason: `Fearless Locked (G${found.gameNumber})`,
        lockedInGame: found.gameNumber,
      };
    }
  } else if (mode === 'SOFT_FEARLESS') {
    const actingTeamId =
      activeSide === 'BLUE' ? currentGame.blueTeamId : currentGame.redTeamId;
    // In soft fearless, you cannot pick a champ your own team already played (you can still ban opponent's open champ)
    if (activeActionType === 'PICK') {
      const found = lockouts.find(
        (l) => l.championId === championId && l.pickedByTeamId === actingTeamId
      );
      if (found) {
        return {
          available: false,
          reason: `Team Played in G${found.gameNumber}`,
          lockedInGame: found.gameNumber,
        };
      }
    }
  }

  return { available: true };
}

export function getNextTurnSpec(actions: DraftAction[]): DraftTurnSpec | null {
  if (actions.length >= TOURNAMENT_DRAFT_ORDER.length) return null;
  return TOURNAMENT_DRAFT_ORDER[actions.length];
}

/**
 * Infers best-fit lane role assignments for up to 5 picked champions on a side
 * using greedy unique-role matching prioritizing single-role champions first.
 */
export function assignRolesToPicks(picks: DraftAction[]): Map<string, Role> {
  const result = new Map<string, Role>();
  const usedRoles = new Set<Role>();

  // Respect manual role assignments first
  for (const p of picks) {
    if (p.assignedRole && !usedRoles.has(p.assignedRole)) {
      result.set(p.championId, p.assignedRole);
      usedRoles.add(p.assignedRole);
    }
  }

  // Sort unassigned by fewest possible roles first
  const unassigned = picks
    .filter((p) => !result.has(p.championId))
    .map((p) => ({ action: p, champ: CHAMPION_MAP.get(p.championId) }))
    .filter((x): x is { action: DraftAction; champ: Champion } => Boolean(x.champ))
    .sort((a, b) => a.champ.roles.length - b.champ.roles.length);

  for (const { action, champ } of unassigned) {
    const openRole = champ.roles.find((r) => !usedRoles.has(r));
    if (openRole) {
      result.set(action.championId, openRole);
      usedRoles.add(openRole);
    } else {
      const fallback = ROLES.find((r) => !usedRoles.has(r)) ?? champ.roles[0];
      result.set(action.championId, fallback);
      usedRoles.add(fallback);
    }
  }

  return result;
}

export function getOpenRolesForSide(picks: DraftAction[]): Role[] {
  const assigned = assignRolesToPicks(picks);
  const taken = new Set(assigned.values());
  return ROLES.filter((r) => !taken.has(r));
}

export function evaluateComposition(picks: DraftAction[]): CompositionMetrics {
  const champs = picks
    .map((p) => CHAMPION_MAP.get(p.championId))
    .filter((c): c is Champion => Boolean(c));

  if (champs.length === 0) {
    return {
      physicalPct: 0,
      magicPct: 0,
      utilityTankPct: 0,
      engage: 0,
      peel: 0,
      poke: 0,
      waveclear: 0,
      earlyPower: 0,
      midPower: 0,
      latePower: 0,
      archetype: 'Front-to-Back',
      warnings: [],
      synergyScore: 0,
    };
  }

  let adWeight = 0;
  let apWeight = 0;
  let tankWeight = 0;

  let engageSum = 0;
  let peelSum = 0;
  let pokeSum = 0;
  let waveSum = 0;
  let earlySum = 0;
  let midSum = 0;
  let lateSum = 0;

  for (const c of champs) {
    if (c.damageType === 'AD') adWeight += 1;
    else if (c.damageType === 'AP') apWeight += 1;
    else if (c.damageType === 'HYBRID') {
      adWeight += 0.55;
      apWeight += 0.45;
    } else {
      tankWeight += 1;
    }
    engageSum += c.engage;
    peelSum += c.peel;
    pokeSum += c.poke;
    waveSum += c.waveclear;
    earlySum += c.earlyPower;
    midSum += c.midPower;
    lateSum += c.latePower;
  }

  const total = champs.length;
  const physicalPct = Math.round((adWeight / total) * 100);
  const magicPct = Math.round((apWeight / total) * 100);
  const utilityTankPct = Math.max(0, 100 - physicalPct - magicPct);

  const scale = (sum: number) => Math.min(100, Math.round((sum / (total * 10)) * 100));

  const engage = scale(engageSum);
  const peel = scale(peelSum);
  const poke = scale(pokeSum);
  const waveclear = scale(waveSum);
  const earlyPower = scale(earlySum);
  const midPower = scale(midSum);
  const latePower = scale(lateSum);

  // Pairwise synergy count
  let pairSynergyHits = 0;
  const pickIds = new Set(champs.map((c) => c.id));
  for (const c of champs) {
    for (const syn of c.synergies) {
      if (pickIds.has(syn)) pairSynergyHits += 1;
    }
  }
  const synergyScore = Math.min(99, Math.round(56 + pairSynergyHits * 8 + (engage >= 65 ? 6 : 0)));

  let archetype: CompArchetype = 'Front-to-Back';
  if (poke >= 66) archetype = 'Poke / Siege';
  else if (engage >= 74 && earlyPower >= 70) archetype = 'Hard Engage';
  else if (peel >= 70 && latePower >= 76) archetype = 'Protect Hypercarry';
  else if (engage >= 68 && peel < 55) archetype = 'Dive / Pick';
  else if (earlyPower >= 76 && waveclear >= 72) archetype = 'Split-Push 1-3-1';

  const warnings: string[] = [];
  if (total >= 3 && magicPct < 15) {
    warnings.push('Heavy AD skew — vulnerable to enemy Frozen Heart / Plated Steelcaps stacking');
  }
  if (total >= 3 && physicalPct < 15) {
    warnings.push('Heavy AP skew — enemy Force of Nature / Kaenic Rookern gains high value');
  }
  if (total >= 4 && engage < 48) {
    warnings.push('Low primary engage — relies on enemy mistakes to start Dragon/Baron fights');
  }
  if (total >= 4 && waveclear < 52) {
    warnings.push('Weak mid-lane waveclear — susceptible to Baron siege and lane swaps');
  }

  return {
    physicalPct,
    magicPct,
    utilityTankPct,
    engage,
    peel,
    poke,
    waveclear,
    earlyPower,
    midPower,
    latePower,
    archetype,
    warnings,
    synergyScore,
  };
}

export interface RoleDepletionStatus {
  role: Role;
  totalPool: number;
  lockedCount: number;
  sTierTotal: number;
  sTierLocked: number;
  severity: 'STABLE' | 'PRESSURED' | 'CRITICAL';
}

export function computeRoleDepletion(
  games: GameDraftState[],
  activeGameNumber: number,
  mode: FearlessMode
): RoleDepletionStatus[] {
  const lockouts = getFearlessLockouts(games, activeGameNumber, mode);
  const lockedIds = new Set(lockouts.map((l) => l.championId));

  return ROLES.map((role) => {
    const roleChamps = Array.from(CHAMPION_MAP.values()).filter((c) => c.roles.includes(role));
    const lockedCount = roleChamps.filter((c) => lockedIds.has(c.id)).length;
    const sTierChamps = roleChamps.filter((c) => c.tier === 'S');
    const sTierLocked = sTierChamps.filter((c) => lockedIds.has(c.id)).length;

    let severity: RoleDepletionStatus['severity'] = 'STABLE';
    if (sTierTotalRatio(sTierLocked, sTierChamps.length) >= 0.7 || lockedCount >= 6) {
      severity = 'CRITICAL';
    } else if (sTierTotalRatio(sTierLocked, sTierChamps.length) >= 0.4 || lockedCount >= 3) {
      severity = 'PRESSURED';
    }

    return {
      role,
      totalPool: roleChamps.length,
      lockedCount,
      sTierTotal: sTierChamps.length,
      sTierLocked,
      severity,
    };
  });
}

function sTierTotalRatio(locked: number, total: number): number {
  if (total === 0) return 0;
  return locked / total;
}

/**
 * Seeded realistic BO5 series preset: Cloud9 vs FlyQuest reaching Game 3
 * with Games 1 & 2 already completed so coaches/judges immediately experience
 * live Fearless Lockout pressure (20 champions locked in the Vault!) on page load.
 */
export function createSeededBo5Series(
  blueTeamId = 'c9',
  redTeamId = 'fly'
): GameDraftState[] {
  const g1Actions: DraftAction[] = [
    { stepIndex: 0, side: 'BLUE', type: 'BAN', championId: 'zyra' },
    { stepIndex: 1, side: 'RED', type: 'BAN', championId: 'kalista' },
    { stepIndex: 2, side: 'BLUE', type: 'BAN', championId: 'ivern' },
    { stepIndex: 3, side: 'RED', type: 'BAN', championId: 'aurora' },
    { stepIndex: 4, side: 'BLUE', type: 'BAN', championId: 'bard' },
    { stepIndex: 5, side: 'RED', type: 'BAN', championId: 'rumble' },
    { stepIndex: 6, side: 'BLUE', type: 'PICK', championId: 'skarner', assignedRole: 'JGL' },
    { stepIndex: 7, side: 'RED', type: 'PICK', championId: 'orianna', assignedRole: 'MID' },
    { stepIndex: 8, side: 'RED', type: 'PICK', championId: 'varus', assignedRole: 'BOT' },
    { stepIndex: 9, side: 'BLUE', type: 'PICK', championId: 'azir', assignedRole: 'MID' },
    { stepIndex: 10, side: 'BLUE', type: 'PICK', championId: 'rell', assignedRole: 'SUP' },
    { stepIndex: 11, side: 'RED', type: 'PICK', championId: 'sejuani', assignedRole: 'JGL' },
    { stepIndex: 12, side: 'RED', type: 'BAN', championId: 'kaisa' },
    { stepIndex: 13, side: 'BLUE', type: 'BAN', championId: 'renata' },
    { stepIndex: 14, side: 'RED', type: 'BAN', championId: 'ambessa' },
    { stepIndex: 15, side: 'BLUE', type: 'BAN', championId: 'ornn' },
    { stepIndex: 16, side: 'RED', type: 'PICK', championId: 'renekton', assignedRole: 'TOP' },
    { stepIndex: 17, side: 'BLUE', type: 'PICK', championId: 'ezreal', assignedRole: 'BOT' },
    { stepIndex: 18, side: 'BLUE', type: 'PICK', championId: 'ksante', assignedRole: 'TOP' },
    { stepIndex: 19, side: 'RED', type: 'PICK', championId: 'braum', assignedRole: 'SUP' },
  ];

  const g2Actions: DraftAction[] = [
    { stepIndex: 0, side: 'BLUE', type: 'BAN', championId: 'ambessa' },
    { stepIndex: 1, side: 'RED', type: 'BAN', championId: 'zyra' },
    { stepIndex: 2, side: 'BLUE', type: 'BAN', championId: 'vi' },
    { stepIndex: 3, side: 'RED', type: 'BAN', championId: 'kalista' },
    { stepIndex: 4, side: 'BLUE', type: 'BAN', championId: 'aurora' },
    { stepIndex: 5, side: 'RED', type: 'BAN', championId: 'corki' },
    { stepIndex: 6, side: 'BLUE', type: 'PICK', championId: 'rumble', assignedRole: 'TOP' },
    { stepIndex: 7, side: 'RED', type: 'PICK', championId: 'wukong', assignedRole: 'JGL' },
    { stepIndex: 8, side: 'RED', type: 'PICK', championId: 'ahri', assignedRole: 'MID' },
    { stepIndex: 9, side: 'BLUE', type: 'PICK', championId: 'hwei', assignedRole: 'MID' },
    { stepIndex: 10, side: 'BLUE', type: 'PICK', championId: 'maokai', assignedRole: 'JGL' },
    { stepIndex: 11, side: 'RED', type: 'PICK', championId: 'kaisa', assignedRole: 'BOT' },
    { stepIndex: 12, side: 'RED', type: 'BAN', championId: 'bard' },
    { stepIndex: 13, side: 'BLUE', type: 'BAN', championId: 'rakan' },
    { stepIndex: 14, side: 'RED', type: 'BAN', championId: 'jinx' },
    { stepIndex: 15, side: 'BLUE', type: 'BAN', championId: 'nautilus' },
    { stepIndex: 16, side: 'RED', type: 'PICK', championId: 'gnar', assignedRole: 'TOP' },
    { stepIndex: 17, side: 'BLUE', type: 'PICK', championId: 'ashe', assignedRole: 'BOT' },
    { stepIndex: 18, side: 'BLUE', type: 'PICK', championId: 'renata', assignedRole: 'SUP' },
    { stepIndex: 19, side: 'RED', type: 'PICK', championId: 'alistar', assignedRole: 'SUP' },
  ];

  // Game 3 live in progress right after Phase 1 Bans + B1/R1/R2 so coach can immediately draft B2/B3!
  const g3Actions: DraftAction[] = [
    { stepIndex: 0, side: 'BLUE', type: 'BAN', championId: 'zyra' },
    { stepIndex: 1, side: 'RED', type: 'BAN', championId: 'kalista' },
    { stepIndex: 2, side: 'BLUE', type: 'BAN', championId: 'ivern' },
    { stepIndex: 3, side: 'RED', type: 'BAN', championId: 'aurora' },
    { stepIndex: 4, side: 'BLUE', type: 'BAN', championId: 'bard' },
    { stepIndex: 5, side: 'RED', type: 'BAN', championId: 'poppy' },
    { stepIndex: 6, side: 'BLUE', type: 'PICK', championId: 'vi', assignedRole: 'JGL' },
    { stepIndex: 7, side: 'RED', type: 'PICK', championId: 'corki', assignedRole: 'MID' },
    { stepIndex: 8, side: 'RED', type: 'PICK', championId: 'nautilus', assignedRole: 'SUP' },
  ];

  return [
    { gameNumber: 1, blueTeamId, redTeamId, actions: g1Actions, winner: 'BLUE' },
    { gameNumber: 2, blueTeamId: redTeamId, redTeamId: blueTeamId, actions: g2Actions, winner: 'BLUE' },
    { gameNumber: 3, blueTeamId, redTeamId, actions: g3Actions, winner: null },
    { gameNumber: 4, blueTeamId: redTeamId, redTeamId: blueTeamId, actions: [], winner: null },
    { gameNumber: 5, blueTeamId, redTeamId, actions: [], winner: null },
  ];
}

/**
 * Extreme BO5 Game 4 Fearless Stress-Test Scenario:
 * 30 meta champions sealed across Games 1–3, triggering CRITICAL role depletion alerts
 * and exposing opponent Mid/Bot pool cliffs right at Turn 1 of Game 4!
 */
export function createGame4ExtremePinchSeries(
  blueTeamId = 'c9',
  redTeamId = 'fly'
): GameDraftState[] {
  const base = createSeededBo5Series(blueTeamId, redTeamId);
  const g3FullActions: DraftAction[] = [
    ...base[2].actions,
    { stepIndex: 9, side: 'BLUE', type: 'PICK', championId: 'ambessa', assignedRole: 'TOP' },
    { stepIndex: 10, side: 'BLUE', type: 'PICK', championId: 'yone', assignedRole: 'MID' },
    { stepIndex: 11, side: 'RED', type: 'PICK', championId: 'jinx', assignedRole: 'BOT' },
    { stepIndex: 12, side: 'RED', type: 'BAN', championId: 'rakan' },
    { stepIndex: 13, side: 'BLUE', type: 'BAN', championId: 'ornn' },
    { stepIndex: 14, side: 'RED', type: 'BAN', championId: 'xayah' },
    { stepIndex: 15, side: 'BLUE', type: 'BAN', championId: 'viego' },
    { stepIndex: 16, side: 'RED', type: 'PICK', championId: 'xinzhao', assignedRole: 'JGL' },
    { stepIndex: 17, side: 'BLUE', type: 'PICK', championId: 'jhin', assignedRole: 'BOT' },
    { stepIndex: 18, side: 'BLUE', type: 'PICK', championId: 'leona', assignedRole: 'SUP' },
    { stepIndex: 19, side: 'RED', type: 'PICK', championId: 'jax', assignedRole: 'TOP' },
  ];

  // Game 4 starts with FLY Blue vs C9 Red — 30 champions already sealed in Vault!
  const g4OpeningActions: DraftAction[] = [
    { stepIndex: 0, side: 'BLUE', type: 'BAN', championId: 'aurora' },
    { stepIndex: 1, side: 'RED', type: 'BAN', championId: 'zyra' },
    { stepIndex: 2, side: 'BLUE', type: 'BAN', championId: 'kalista' },
    { stepIndex: 3, side: 'RED', type: 'BAN', championId: 'taliyah' },
  ];

  return [
    base[0],
    base[1],
    { ...base[2], actions: g3FullActions, winner: 'BLUE' }, // C9 leads 2–1 heading into G4
    { gameNumber: 4, blueTeamId: redTeamId, redTeamId: blueTeamId, actions: g4OpeningActions, winner: null },
    { gameNumber: 5, blueTeamId, redTeamId, actions: [], winner: null },
  ];
}

/**
 * Maximum BO5 Game 5 Silver Scrapes Fearless Stress-Test:
 * 40 unique champions sealed across Games 1–4, pushing multiple roles into CRITICAL
 * pool exhaustion and exposing top 3 opponent comfort target-bans for Game 5!
 */
export function createGame5PinchSeries(
  blueTeamId = 'c9',
  redTeamId = 'fly'
): GameDraftState[] {
  const g4Base = createGame4ExtremePinchSeries(blueTeamId, redTeamId);
  const g4FullActions: DraftAction[] = [
    ...g4Base[3].actions,
    { stepIndex: 4, side: 'BLUE', type: 'BAN', championId: 'poppy' },
    { stepIndex: 5, side: 'RED', type: 'BAN', championId: 'bard' },
    { stepIndex: 6, side: 'BLUE', type: 'PICK', championId: 'ornn', assignedRole: 'TOP' },
    { stepIndex: 7, side: 'RED', type: 'PICK', championId: 'viego', assignedRole: 'JGL' },
    { stepIndex: 8, side: 'RED', type: 'PICK', championId: 'sylas', assignedRole: 'MID' },
    { stepIndex: 9, side: 'BLUE', type: 'PICK', championId: 'jarvaniv', assignedRole: 'JGL' },
    { stepIndex: 10, side: 'BLUE', type: 'PICK', championId: 'syndra', assignedRole: 'MID' },
    { stepIndex: 11, side: 'RED', type: 'PICK', championId: 'caitlyn', assignedRole: 'BOT' },
    { stepIndex: 12, side: 'RED', type: 'BAN', championId: 'lulu' },
    { stepIndex: 13, side: 'BLUE', type: 'BAN', championId: 'jayce' },
    { stepIndex: 14, side: 'RED', type: 'BAN', championId: 'zeri' },
    { stepIndex: 15, side: 'BLUE', type: 'BAN', championId: 'camille' },
    { stepIndex: 16, side: 'RED', type: 'PICK', championId: 'aatrox', assignedRole: 'TOP' },
    { stepIndex: 17, side: 'BLUE', type: 'PICK', championId: 'xayah', assignedRole: 'BOT' },
    { stepIndex: 18, side: 'BLUE', type: 'PICK', championId: 'rakan', assignedRole: 'SUP' },
    { stepIndex: 19, side: 'RED', type: 'PICK', championId: 'thresh', assignedRole: 'SUP' },
  ];

  return [
    g4Base[0],
    g4Base[1],
    g4Base[2],
    { ...g4Base[3], actions: g4FullActions, winner: 'BLUE' }, // Tied 2-2 heading into Silver Scrapes G5!
    { gameNumber: 5, blueTeamId, redTeamId, actions: [], winner: null },
  ];
}

export interface PinchTargetBan {
  championId: string;
  championName: string;
  playerHandle: string;
  role: Role;
  winRate: number;
  comfort: string;
}

/**
 * Identifies the top 3 remaining un-sealed opponent comfort picks under active Fearless lockouts,
 * giving coaches an instant Game 4–5 target-ban pinch plan.
 */
export function computeGame5TargetBans(
  games: GameDraftState[],
  activeGameNumber: number,
  mode: FearlessMode,
  opponentRoster: { handle: string; role: Role; pool: { championId: string; winRate: number; games: number; comfort: string }[] }[]
): PinchTargetBan[] {
  const lockedSet = new Set(
    getFearlessLockouts(games, activeGameNumber, mode).map((l) => l.championId)
  );
  const candidates: (PinchTargetBan & { score: number })[] = [];

  for (const player of opponentRoster) {
    const remaining = player.pool.filter((p) => !lockedSet.has(p.championId));
    const lockedCount = player.pool.length - remaining.length;
    for (const entry of remaining) {
      const champ = CHAMPION_MAP.get(entry.championId);
      if (!champ) continue;
      const comfortBonus = entry.comfort === 'SIGNATURE' ? 28 : entry.comfort === 'COMFORT' ? 16 : 8;
      // Higher score when player's pool is already pinched down to their last 1-2 comfort picks!
      const pinchUrgency = lockedCount * 14;
      candidates.push({
        championId: entry.championId,
        championName: champ.name,
        playerHandle: player.handle,
        role: player.role,
        winRate: entry.winRate,
        comfort: entry.comfort,
        score: entry.winRate + comfortBonus + pinchUrgency + entry.games * 2,
      });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const seen = new Set<string>();
  const top: PinchTargetBan[] = [];
  for (const c of candidates) {
    if (seen.has(c.championId)) continue;
    seen.add(c.championId);
    top.push({
      championId: c.championId,
      championName: c.championName,
      playerHandle: c.playerHandle,
      role: c.role,
      winRate: c.winRate,
      comfort: c.comfort,
    });
    if (top.length >= 3) break;
  }
  return top;
}

export function createFreshBo5Series(
  blueTeamId = 'c9',
  redTeamId = 'fly'
): GameDraftState[] {
  return [1, 2, 3, 4, 5].map((gn) => ({
    gameNumber: gn,
    blueTeamId: gn % 2 === 1 ? blueTeamId : redTeamId,
    redTeamId: gn % 2 === 1 ? redTeamId : blueTeamId,
    actions: [],
    winner: null,
  }));
}

/**
 * Reassigns a picked champion's lane role cleanly (for Flex Picks like Aurora, Corki, Poppy).
 * If another champion on the same side currently occupies `targetRole`, their roles swap.
 */
export function reassignPickRole(
  actions: DraftAction[],
  side: Side,
  championId: string,
  targetRole: Role
): DraftAction[] {
  const sidePicks = actions.filter((a) => a.type === 'PICK' && a.side === side);
  const currentMap = assignRolesToPicks(sidePicks);
  const oldRole = currentMap.get(championId);

  // Find if another champion on this side already holds targetRole
  let occupantId: string | undefined;
  for (const [cid, role] of currentMap.entries()) {
    if (role === targetRole && cid !== championId) {
      occupantId = cid;
      break;
    }
  }

  return actions.map((a) => {
    if (a.type !== 'PICK' || a.side !== side) return a;
    if (a.championId === championId) {
      return { ...a, assignedRole: targetRole };
    }
    if (occupantId && a.championId === occupantId && oldRole) {
      return { ...a, assignedRole: oldRole };
    }
    return a;
  });
}

export interface BranchDiffSummary {
  branchA: SeriesBranch;
  branchB: SeriesBranch;
  blueOnlyInA: string[];
  blueOnlyInB: string[];
  blueShared: string[];
  redOnlyInA: string[];
  redOnlyInB: string[];
  blueEvalA: CompositionMetrics;
  blueEvalB: CompositionMetrics;
  redEvalA: CompositionMetrics;
  redEvalB: CompositionMetrics;
  blueSynergyDelta: number; // B - A
  blueEarlyDelta: number;
  blueMidDelta: number;
  blueLateDelta: number;
}

export function compareBranches(
  branchA: SeriesBranch,
  branchB: SeriesBranch
): BranchDiffSummary {
  const bPicksA = branchA.actions.filter((a) => a.type === 'PICK' && a.side === 'BLUE');
  const bPicksB = branchB.actions.filter((a) => a.type === 'PICK' && a.side === 'BLUE');
  const rPicksA = branchA.actions.filter((a) => a.type === 'PICK' && a.side === 'RED');
  const rPicksB = branchB.actions.filter((a) => a.type === 'PICK' && a.side === 'RED');

  const setBA = new Set(bPicksA.map((p) => p.championId));
  const setBB = new Set(bPicksB.map((p) => p.championId));
  const setRA = new Set(rPicksA.map((p) => p.championId));
  const setRB = new Set(rPicksB.map((p) => p.championId));

  const blueEvalA = evaluateComposition(bPicksA);
  const blueEvalB = evaluateComposition(bPicksB);
  const redEvalA = evaluateComposition(rPicksA);
  const redEvalB = evaluateComposition(rPicksB);

  return {
    branchA,
    branchB,
    blueOnlyInA: [...setBA].filter((id) => !setBB.has(id)),
    blueOnlyInB: [...setBB].filter((id) => !setBA.has(id)),
    blueShared: [...setBA].filter((id) => setBB.has(id)),
    redOnlyInA: [...setRA].filter((id) => !setRB.has(id)),
    redOnlyInB: [...setRB].filter((id) => !setRA.has(id)),
    blueEvalA,
    blueEvalB,
    redEvalA,
    redEvalB,
    blueSynergyDelta: blueEvalB.synergyScore - blueEvalA.synergyScore,
    blueEarlyDelta: blueEvalB.earlyPower - blueEvalA.earlyPower,
    blueMidDelta: blueEvalB.midPower - blueEvalA.midPower,
    blueLateDelta: blueEvalB.latePower - blueEvalA.latePower,
  };
}

export function createSeededBranches(): SeriesBranch[] {
  const g3Base = createSeededBo5Series('c9', 'fly')[2].actions;
  const branchA: SeriesBranch = {
    id: 'seed-branch-dive',
    name: 'Branch A · Dive Tempo (Ambessa + Yone)',
    description: 'Aggressive 15–28m Herald dive core punishing Corki mid',
    createdAt: '2026-12-07T12:00:00Z',
    gameNumber: 3,
    actions: [
      ...g3Base,
      { stepIndex: 9, side: 'BLUE', type: 'PICK', championId: 'ambessa', assignedRole: 'TOP' },
      { stepIndex: 10, side: 'BLUE', type: 'PICK', championId: 'yone', assignedRole: 'MID' },
      { stepIndex: 11, side: 'RED', type: 'PICK', championId: 'jinx', assignedRole: 'BOT' },
      { stepIndex: 12, side: 'RED', type: 'BAN', championId: 'rakan' },
      { stepIndex: 13, side: 'BLUE', type: 'BAN', championId: 'ornn' },
      { stepIndex: 14, side: 'RED', type: 'BAN', championId: 'xayah' },
      { stepIndex: 15, side: 'BLUE', type: 'BAN', championId: 'viego' },
      { stepIndex: 16, side: 'RED', type: 'PICK', championId: 'xinzhao', assignedRole: 'JGL' },
      { stepIndex: 17, side: 'BLUE', type: 'PICK', championId: 'jhin', assignedRole: 'BOT' },
      { stepIndex: 18, side: 'BLUE', type: 'PICK', championId: 'leona', assignedRole: 'SUP' },
      { stepIndex: 19, side: 'RED', type: 'PICK', championId: 'jax', assignedRole: 'TOP' },
    ],
  };

  const branchB: SeriesBranch = {
    id: 'seed-branch-scale',
    name: 'Branch B · Front-to-Back (Ornn + Taliyah + Jinx)',
    description: 'Anti-dash zone control scaling into 28m+ teamfights',
    createdAt: '2026-12-07T12:05:00Z',
    gameNumber: 3,
    actions: [
      ...g3Base,
      { stepIndex: 9, side: 'BLUE', type: 'PICK', championId: 'taliyah', assignedRole: 'MID' },
      { stepIndex: 10, side: 'BLUE', type: 'PICK', championId: 'jinx', assignedRole: 'BOT' },
      { stepIndex: 11, side: 'RED', type: 'PICK', championId: 'missfortune', assignedRole: 'BOT' },
      { stepIndex: 12, side: 'RED', type: 'BAN', championId: 'tahmkench' },
      { stepIndex: 13, side: 'BLUE', type: 'BAN', championId: 'ambessa' },
      { stepIndex: 14, side: 'RED', type: 'BAN', championId: 'lulu' },
      { stepIndex: 15, side: 'BLUE', type: 'BAN', championId: 'jayce' },
      { stepIndex: 16, side: 'RED', type: 'PICK', championId: 'jarvaniv', assignedRole: 'JGL' },
      { stepIndex: 17, side: 'BLUE', type: 'PICK', championId: 'ornn', assignedRole: 'TOP' },
      { stepIndex: 18, side: 'BLUE', type: 'PICK', championId: 'thresh', assignedRole: 'SUP' },
      { stepIndex: 19, side: 'RED', type: 'PICK', championId: 'aatrox', assignedRole: 'TOP' },
    ],
  };

  return [branchA, branchB];
}
