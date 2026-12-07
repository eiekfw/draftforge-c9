export type Role = 'TOP' | 'JGL' | 'MID' | 'BOT' | 'SUP';

export type Side = 'BLUE' | 'RED';

export type FearlessMode = 'HARD_FEARLESS' | 'SOFT_FEARLESS' | 'STANDARD';

export type SeriesFormat = 'BO3' | 'BO5';

export type ActionType = 'BAN' | 'PICK';

export type DraftPhase = 'BAN_1' | 'PICK_1' | 'BAN_2' | 'PICK_2';

export type CompArchetype =
  | 'Hard Engage'
  | 'Front-to-Back'
  | 'Poke / Siege'
  | 'Dive / Pick'
  | 'Split-Push 1-3-1'
  | 'Protect Hypercarry';

export interface Champion {
  id: string;
  name: string;
  ddragonKey: string;
  roles: Role[];
  tier: 'S' | 'A' | 'B';
  presence: number; // Pro presence % (0-100)
  proWinRate: number; // % (0-100)
  damageType: 'AD' | 'AP' | 'HYBRID' | 'TANK';
  // Tactical vectors (0-10)
  engage: number;
  peel: number;
  poke: number;
  earlyPower: number;
  midPower: number;
  latePower: number;
  waveclear: number;
  flexValue: number; // 1 = single role, 2 = dual flex, 3 = triple flex
  tags: string[];
  counters: string[]; // champion IDs this champ is strong into
  synergies: string[]; // champion IDs this champ pairs well with
}

export interface DraftTurnSpec {
  stepIndex: number; // 0..19
  side: Side;
  type: ActionType;
  phase: DraftPhase;
  slotIndex: number; // 0..4 within bans or picks for that side
  label: string; // e.g., "B1", "R1", "B2/B3"
}

export interface DraftAction {
  stepIndex: number;
  side: Side;
  type: ActionType;
  championId: string;
  assignedRole?: Role;
}

export interface GameDraftState {
  gameNumber: number; // 1..5
  blueTeamId: string;
  redTeamId: string;
  actions: DraftAction[];
  winner: Side | null;
  branchName?: string;
}

export interface SeriesBranch {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  gameNumber: number;
  actions: DraftAction[];
}

export interface PlayerPoolEntry {
  championId: string;
  games: number;
  winRate: number;
  kda: number;
  comfort: 'SIGNATURE' | 'COMFORT' | 'POCKET' | 'SITUATIONAL';
  gd14: number; // Average Gold Diff @ 14m
}

export interface ProPlayer {
  id: string;
  handle: string;
  role: Role;
  pool: PlayerPoolEntry[];
  fearlessDepthScore: number; // 0-100 resilience across BO5 Games 4-5
  firstBloodPart: number; // %
  csPerMin: number;
}

export interface MapEventPoint {
  id: string;
  x: number; // 0-100 normalized Summoner's Rift X (Blue nexus bottom-left 8,92 -> Red nexus top-right 92,8)
  y: number; // 0-100 normalized Y
  minute: number;
  type: 'JUNGLE_GANK' | 'WARD_VISION' | 'FIRST_BLOOD' | 'OBJECTIVE_SETUP';
  side: Side;
  label: string;
  frequency: number; // % of games
}

export interface TeamMacroProfile {
  id: string;
  tag: string;
  name: string;
  region: string;
  color: string;
  patch: string;
  sampleGames: number;
  blueWinRate: number;
  redWinRate: number;
  avgGameDurationMin: number;
  gd14Avg: number;
  firstBloodRate: number;
  firstTowerRate: number;
  voidgrubsPriority: number; // % taking >= 3 grubs
  firstDragonRate: number;
  heraldControlRate: number;
  baronControlRate: number;
  earlyAggressionIndex: number; // 0-100
  visionScorePerMin: number;
  laneSwapRate: number; // % of games executing early lane swap
  junglePathPreference: 'BOT_TO_TOP' | 'TOP_TO_BOT' | 'FLEX_INVADE';
  identitySummary: string;
  weaknessCallout: string;
  roster: ProPlayer[];
  mapEvents: MapEventPoint[];
  recentMatches: HistoricalMatchSummary[];
}

export interface HistoricalMatchSummary {
  id: string;
  opponentTag: string;
  date: string;
  patch: string;
  side: Side;
  result: 'WIN' | 'LOSS';
  durationMin: number;
  gd14: number;
  grubs: number;
  dragons: number;
  bans: string[];
  picks: string[];
  source: 'SEEDED_PRO' | 'GRID_IMPORT';
}

export interface CompositionMetrics {
  physicalPct: number;
  magicPct: number;
  utilityTankPct: number;
  engage: number; // 0-100
  peel: number; // 0-100
  poke: number; // 0-100
  waveclear: number; // 0-100
  earlyPower: number; // 0-100
  midPower: number; // 0-100
  latePower: number; // 0-100
  archetype: CompArchetype;
  warnings: string[];
  synergyScore: number; // 0-100
}

export interface DraftRecommendation {
  championId: string;
  role: Role;
  score: number; // 0-100
  tag: 'COUNTER' | 'SYNERGY' | 'DENY_COMFORT' | 'META_PRIORITY' | 'FEARLESS_SAVE';
  headline: string;
  reasons: string[];
  fearlessImpact: string;
}

export interface PlaybookNote {
  id: string;
  phase: 'DRAFT_PREP' | 'LVL1_330' | 'GRUBS_DRAKE_600' | 'MID_GAME_1400' | 'FEARLESS_G4_G5';
  title: string;
  trigger: string;
  action: string;
  priority: 'CRITICAL' | 'HIGH' | 'STANDARD';
}

export interface ParsedGridPayload {
  format: 'GRID_SERIES_STATE' | 'GRID_SERIES_EVENTS';
  seriesId: string;
  tournamentName: string;
  gamesCount: number;
  teams: string[];
  extractedBans: { gameNumber: number; side: Side; champion: string }[];
  extractedPicks: { gameNumber: number; side: Side; champion: string; player?: string }[];
  extractedObjectives: {
    gameNumber: number;
    minute: number;
    type: string;
    team: string;
  }[];
  warnings: string[];
  rawMatches: HistoricalMatchSummary[];
}
