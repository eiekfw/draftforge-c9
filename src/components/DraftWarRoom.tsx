import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  FastForward,
  Flame,
  GitBranch,
  Lock,
  RotateCcw,
  Search,
  Sparkles,
  Undo2,
  Wand2,
} from 'lucide-react';
import type {
  Champion,
  CompositionMetrics,
  DraftAction,
  FearlessMode,
  GameDraftState,
  Role,
  SeriesBranch,
  SeriesFormat,
  Side,
  TeamMacroProfile,
} from '../types/esports';
import { CHAMPIONS, CHAMPION_MAP, ROLES, getChampionSplashUrl } from '../data/champions';
import {
  TOURNAMENT_DRAFT_ORDER,
  assignRolesToPicks,
  computeGame5TargetBans,
  computeRoleDepletion,
  evaluateComposition,
  getFearlessLockouts,
  getNextTurnSpec,
  isChampionAvailableForTurn,
} from '../engine/fearlessEngine';
import {
  computeDraftRecommendations,
  fetchGeminiCoachBrief,
} from '../engine/recommendationEngine';
import { ChampionAvatar } from './ChampionAvatar';
import { ROLE_LABELS, RoleIcon } from './RoleIcon';
import { DraftMatchupCurve } from './DraftMatchupCurve';
import { BranchDiffPanel } from './BranchDiffPanel';

export type SeriesPresetId = 'G3_LIVE' | 'G4_EXTREME_PINCH' | 'G5_PINCH' | 'FRESH_BO5';

interface DraftWarRoomProps {
  games: GameDraftState[];
  activeGameNumber: number;
  seriesFormat: SeriesFormat;
  fearlessMode: FearlessMode;
  activePreset: SeriesPresetId | 'CUSTOM';
  teamsById: Map<string, TeamMacroProfile>;
  branches: SeriesBranch[];
  onSelectGame: (gameNumber: number) => void;
  onChangeFormat: (fmt: SeriesFormat) => void;
  onChangeMode: (mode: FearlessMode) => void;
  onApplyPreset: (preset: SeriesPresetId) => void;
  onSwapSides: () => void;
  onDraftChampion: (championId: string) => void;
  onAutoFinishGame: () => void;
  onReassignRole: (side: Side, championId: string, newRole: Role) => void;
  onUndoLast: () => void;
  onResetGame: () => void;
  onSetWinner: (winner: Side | null) => void;
  onSaveBranch: (name: string) => void;
  onLoadBranch: (branch: SeriesBranch) => void;
  onDeleteBranch: (branchId: string) => void;
}

export function DraftWarRoom({
  games,
  activeGameNumber,
  seriesFormat,
  fearlessMode,
  activePreset,
  teamsById,
  branches,
  onSelectGame,
  onChangeFormat,
  onChangeMode,
  onApplyPreset,
  onSwapSides,
  onDraftChampion,
  onAutoFinishGame,
  onReassignRole,
  onUndoLast,
  onResetGame,
  onSetWinner,
  onSaveBranch,
  onLoadBranch,
  onDeleteBranch,
}: DraftWarRoomProps) {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<Role | 'ALL'>('ALL');
  const [hideLocked, setHideLocked] = useState(false);
  const [hoveredChampId, setHoveredChampId] = useState<string | null>(null);
  const [bottomTab, setBottomTab] = useState<'COPILOT' | 'BRANCHES'>('COPILOT');
  const [branchLabel, setBranchLabel] = useState('');

  // Optional live Gemini API coach panel
  const [showGeminiConfig, setShowGeminiConfig] = useState(false);
  const [simulatingPinch, setSimulatingPinch] = useState(false);
  const [geminiKey, setGeminiKey] = useState('');
  const [geminiLoading, setGeminiLoading] = useState(false);
  const [geminiBrief, setGeminiBrief] = useState<string | null>(null);
  const [geminiError, setGeminiError] = useState<string | null>(null);

  // Keyboard Ctrl+Z / Cmd+Z shortcut for fast draft undo
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        onUndoLast();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onUndoLast]);

  const visibleGames = useMemo(
    () => games.slice(0, seriesFormat === 'BO3' ? 3 : 5),
    [games, seriesFormat]
  );

  const activeGame =
    games.find((g) => g.gameNumber === activeGameNumber) ?? games[0];
  const blueTeam =
    teamsById.get(activeGame.blueTeamId) ?? Array.from(teamsById.values())[0];
  const redTeam =
    teamsById.get(activeGame.redTeamId) ?? Array.from(teamsById.values())[1];

  const nextTurn = getNextTurnSpec(activeGame.actions);

  const lockouts = useMemo(
    () => getFearlessLockouts(games, activeGameNumber, fearlessMode),
    [games, activeGameNumber, fearlessMode]
  );
  const lockoutMap = useMemo(
    () => new Map(lockouts.map((l) => [l.championId, l])),
    [lockouts]
  );

  const roleDepletion = useMemo(
    () => computeRoleDepletion(games, activeGameNumber, fearlessMode),
    [games, activeGameNumber, fearlessMode]
  );

  const opponentForPinch =
    blueTeam.id === 'c9' ? redTeam : blueTeam;

  const pinchTargetBans = useMemo(
    () =>
      activeGameNumber >= 4
        ? computeGame5TargetBans(games, activeGameNumber, fearlessMode, opponentForPinch.roster)
        : [],
    [games, activeGameNumber, fearlessMode, opponentForPinch]
  );

  const handleSimulateG1ToG5 = () => {
    if (simulatingPinch) return;
    setSimulatingPinch(true);
    onApplyPreset('G5_PINCH');
    onSelectGame(1);
    const steps = [2, 3, 4, 5];
    steps.forEach((gn, idx) => {
      window.setTimeout(() => {
        onSelectGame(gn);
        if (gn === 5) setSimulatingPinch(false);
      }, (idx + 1) * 650);
    });
  };

  const blueBans = useMemo(
    () => activeGame.actions.filter((a) => a.side === 'BLUE' && a.type === 'BAN'),
    [activeGame.actions]
  );
  const redBans = useMemo(
    () => activeGame.actions.filter((a) => a.side === 'RED' && a.type === 'BAN'),
    [activeGame.actions]
  );
  const bluePicks = useMemo(
    () => activeGame.actions.filter((a) => a.side === 'BLUE' && a.type === 'PICK'),
    [activeGame.actions]
  );
  const redPicks = useMemo(
    () => activeGame.actions.filter((a) => a.side === 'RED' && a.type === 'PICK'),
    [activeGame.actions]
  );

  const blueRoles = useMemo(() => assignRolesToPicks(bluePicks), [bluePicks]);
  const redRoles = useMemo(() => assignRolesToPicks(redPicks), [redPicks]);

  const blueMetrics = useMemo(() => evaluateComposition(bluePicks), [bluePicks]);
  const redMetrics = useMemo(() => evaluateComposition(redPicks), [redPicks]);

  const recommendations = useMemo(
    () =>
      computeDraftRecommendations(
        games,
        activeGameNumber,
        fearlessMode,
        blueTeam,
        redTeam,
        4
      ),
    [games, activeGameNumber, fearlessMode, blueTeam, redTeam]
  );

  const currentUsedSet = useMemo(
    () => new Set(activeGame.actions.map((a) => a.championId)),
    [activeGame.actions]
  );

  const filteredChampions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CHAMPIONS.filter((c) => {
      if (roleFilter !== 'ALL' && !c.roles.includes(roleFilter)) return false;
      if (
        q &&
        !c.name.toLowerCase().includes(q) &&
        !c.tags.some((t) => t.toLowerCase().includes(q))
      ) {
        return false;
      }
      if (hideLocked) {
        if (currentUsedSet.has(c.id)) return false;
        if (fearlessMode === 'HARD_FEARLESS' && lockoutMap.has(c.id)) return false;
      }
      return true;
    }).sort((a, b) => b.presence - a.presence);
  }, [search, roleFilter, hideLocked, currentUsedSet, fearlessMode, lockoutMap]);

  const hoveredChamp = hoveredChampId ? CHAMPION_MAP.get(hoveredChampId) ?? null : null;
  const hoveredEnemyMatches = useMemo(() => {
    if (!hoveredChamp || !nextTurn) return { counters: [] as string[], synergies: [] as string[] };
    const enemyPicks = nextTurn.side === 'BLUE' ? redPicks : bluePicks;
    const allyPicks = nextTurn.side === 'BLUE' ? bluePicks : redPicks;
    const enemySet = new Set(enemyPicks.map((p) => p.championId));
    const allySet = new Set(allyPicks.map((p) => p.championId));
    return {
      counters: hoveredChamp.counters
        .filter((id) => enemySet.has(id))
        .map((id) => CHAMPION_MAP.get(id)?.name ?? id),
      synergies: hoveredChamp.synergies
        .filter((id) => allySet.has(id))
        .map((id) => CHAMPION_MAP.get(id)?.name ?? id),
    };
  }, [hoveredChamp, nextTurn, bluePicks, redPicks]);

  const seriesScore = useMemo(() => {
    const teamA = games[0]?.blueTeamId ?? 'c9';
    const teamB = games[0]?.redTeamId ?? 'fly';
    let scoreA = 0;
    let scoreB = 0;
    for (const g of visibleGames) {
      if (!g.winner) continue;
      const winTeamId = g.winner === 'BLUE' ? g.blueTeamId : g.redTeamId;
      if (winTeamId === teamA) scoreA += 1;
      else if (winTeamId === teamB) scoreB += 1;
    }
    return {
      teamATag: teamsById.get(teamA)?.tag ?? 'C9',
      teamBTag: teamsById.get(teamB)?.tag ?? 'FLY',
      scoreA,
      scoreB,
    };
  }, [games, visibleGames, teamsById]);

  const handleAutoStep = () => {
    if (!nextTurn || recommendations.length === 0) return;
    onDraftChampion(recommendations[0].championId);
  };

  const handleSaveBranchSubmit = () => {
    const label =
      branchLabel.trim() ||
      `G${activeGameNumber} · ${nextTurn ? nextTurn.label : 'Complete'} (${blueTeam.tag} Blue)`;
    onSaveBranch(label);
    setBranchLabel('');
    setBottomTab('BRANCHES');
  };

  const handleRunGemini = async () => {
    if (!geminiKey.trim()) {
      setGeminiError('Enter a Gemini API key to request live LLM reasoning.');
      return;
    }
    setGeminiLoading(true);
    setGeminiError(null);
    try {
      const prompt = [
        `Series: ${blueTeam.name} (Blue) vs ${redTeam.name} (Red), Game ${activeGameNumber} (${fearlessMode}).`,
        `Fearless Locked Vault (${lockouts.length}): ${lockouts
          .map((l) => CHAMPION_MAP.get(l.championId)?.name ?? l.championId)
          .join(', ')}.`,
        `Blue Picks: ${bluePicks.map((p) => CHAMPION_MAP.get(p.championId)?.name).join(', ') || 'None'}.`,
        `Red Picks: ${redPicks.map((p) => CHAMPION_MAP.get(p.championId)?.name).join(', ') || 'None'}.`,
        `Current Turn: ${nextTurn ? `${nextTurn.label} (${nextTurn.side} ${nextTurn.type})` : 'Draft Complete'}.`,
        `Top algorithmic candidates: ${recommendations.map((r) => `${r.headline} (${r.score})`).join('; ')}.`,
      ].join('\n');
      const result = await fetchGeminiCoachBrief(geminiKey, prompt);
      setGeminiBrief(result);
    } catch (err) {
      setGeminiError(err instanceof Error ? err.message : 'Gemini request failed');
    } finally {
      setGeminiLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Worlds / Hextech Series Scoreboard & Instant Scenario Preset Ribbon */}
      <section className="hex-panel flex flex-wrap items-center justify-between gap-3 rounded-[3px] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-3">
          {/* Broadcast Series Crest Scoreboard */}
          <div className="flex items-center gap-2.5 rounded-[2px] border border-[#785A28]/70 bg-[#010A13] px-3.5 py-1.5">
            <span className="font-display text-xs font-bold tracking-wider text-[#0AC8B9]">
              {seriesScore.teamATag}
            </span>
            <span className="border-x border-[#463714] px-2.5 font-mono text-sm font-bold text-[#F0E6D2] tabular-nums">
              {seriesScore.scoreA} – {seriesScore.scoreB}
            </span>
            <span className="font-display text-xs font-bold tracking-wider text-[#D13639]">
              {seriesScore.teamBTag}
            </span>
          </div>

          {/* Series Map Stepper */}
          <div className="flex items-center gap-1" role="tablist" aria-label="Series Games">
            {visibleGames.map((g) => {
              const isSelected = g.gameNumber === activeGameNumber;
              const isComplete = g.actions.length === TOURNAMENT_DRAFT_ORDER.length;
              return (
                <button
                  key={g.gameNumber}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => onSelectGame(g.gameNumber)}
                  className={`flex items-center gap-1.5 rounded-[2px] px-2.5 py-1.5 font-mono text-xs font-semibold transition-colors ${
                    isSelected
                      ? 'hex-btn-gold'
                      : 'border border-[#463714] bg-[#091428] text-[#A09B8C] hover:border-[#C8AA6E]/70 hover:text-[#F0E6D2]'
                  }`}
                >
                  <span>G{g.gameNumber}</span>
                  {g.winner ? (
                    <span
                      className={`h-1.5 w-1.5 rotate-45 ${
                        g.winner === 'BLUE' ? 'bg-[#0AC8B9]' : 'bg-[#D13639]'
                      }`}
                    />
                  ) : isComplete ? (
                    <span className="h-1.5 w-1.5 rotate-45 bg-[#C8AA6E]" />
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* Quick Scenario Presets (Instant Judge Demo Switcher!) */}
          <div className="flex flex-wrap items-center gap-1 border-l border-[#463714] pl-3">
            <span className="mr-1 text-[11px] text-[#A09B8C]">Scenario:</span>
            <button
              type="button"
              onClick={() => onApplyPreset('G3_LIVE')}
              className={`rounded-[2px] px-2 py-1 font-mono text-[11px] font-medium transition-colors ${
                activePreset === 'G3_LIVE'
                  ? 'border border-[#C8AA6E] bg-[#C89B3C]/20 text-[#F0E6D2]'
                  : 'border border-[#463714] bg-[#010A13] text-[#A09B8C] hover:text-[#F0E6D2]'
              }`}
            >
              G3 Live (20)
            </button>
            <button
              type="button"
              onClick={() => onApplyPreset('G4_EXTREME_PINCH')}
              className={`inline-flex items-center gap-1 rounded-[2px] px-2 py-1 font-mono text-[11px] font-semibold transition-colors ${
                activePreset === 'G4_EXTREME_PINCH'
                  ? 'border border-[#D13639] bg-[#D13639]/25 text-[#F0E6D2]'
                  : 'border border-[#785A28]/80 bg-[#1B100A] text-[#E8B956] hover:border-[#E8B956]'
              }`}
              title="Load Game 4 stress test with 30 meta champions already sealed in the Fearless Vault"
            >
              <Flame className="h-3 w-3 text-[#E85B5E]" />
              G4 Pinch (30)
            </button>
            <button
              type="button"
              onClick={handleSimulateG1ToG5}
              className={`inline-flex items-center gap-1 rounded-[2px] px-2 py-1 font-mono text-[11px] font-bold transition-colors ${
                activePreset === 'G5_PINCH' || simulatingPinch
                  ? 'border border-[#0AC8B9] bg-[#0AC8B9]/22 text-[#F0E6D2]'
                  : 'border border-[#0AC8B9]/65 bg-[#061A24] text-[#0AC8B9] hover:bg-[#0AC8B9]/18'
              }`}
              title="Animate Game 1 -> Game 5 Fearless pool exhaustion (0 -> 40 sealed champions) and surface top 3 Game 5 target bans"
            >
              <FastForward className="h-3 w-3" />
              {simulatingPinch ? `Simulating G${activeGameNumber}...` : 'Sim G1→G5 Pinch (40)'}
            </button>
            <button
              type="button"
              onClick={() => onApplyPreset('FRESH_BO5')}
              className={`rounded-[2px] px-2 py-1 font-mono text-[11px] font-medium transition-colors ${
                activePreset === 'FRESH_BO5'
                  ? 'border border-[#C8AA6E] bg-[#C89B3C]/20 text-[#F0E6D2]'
                  : 'border border-[#463714] bg-[#010A13] text-[#A09B8C] hover:text-[#F0E6D2]'
              }`}
            >
              Fresh BO5
            </button>
          </div>
        </div>

        {/* Series Rules & Side Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-[2px] border border-[#463714] bg-[#010A13] p-0.5 text-xs">
            {(['BO3', 'BO5'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => onChangeFormat(fmt)}
                className={`rounded-[2px] px-2 py-1 font-mono transition-colors ${
                  seriesFormat === fmt
                    ? 'bg-[#463714]/70 text-[#F0E6D2] font-semibold'
                    : 'text-[#A09B8C] hover:text-[#F0E6D2]'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>

          <select
            aria-label="Fearless Draft Mode"
            value={fearlessMode}
            onChange={(e) => onChangeMode(e.target.value as FearlessMode)}
            className="rounded-[2px] border border-[#785A28]/80 bg-[#010A13] px-2.5 py-1.5 text-xs font-medium text-[#C8AA6E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8AA6E]"
          >
            <option value="HARD_FEARLESS">Hard Fearless (Global)</option>
            <option value="SOFT_FEARLESS">Soft Fearless (Team)</option>
            <option value="STANDARD">Standard Draft</option>
          </select>

          <button
            type="button"
            onClick={onSwapSides}
            className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#785A28]/70 bg-[#091428] px-2.5 py-1.5 text-xs font-medium text-[#F0E6D2] transition-colors hover:border-[#C8AA6E] hover:bg-[#12223B]"
            title="Swap Blue and Red side assignment for this game"
          >
            <ArrowLeftRight className="h-3.5 w-3.5 text-[#C8AA6E]" />
            Swap
          </button>
        </div>
      </section>

      {/* Main 3-Column LoL Hextech Broadcast Draft Stage */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-[330px_minmax(0,1fr)_330px]">
        {/* LEFT COLUMN — BLUE SIDE */}
        <SideDraftPanel
          side="BLUE"
          team={blueTeam}
          bans={blueBans}
          picks={bluePicks}
          roleMap={blueRoles}
          metrics={blueMetrics}
          nextTurn={nextTurn}
          isWinner={activeGame.winner === 'BLUE'}
          onMarkWinner={() =>
            onSetWinner(activeGame.winner === 'BLUE' ? null : 'BLUE')
          }
          onReassignRole={(cid, newRole) => onReassignRole('BLUE', cid, newRole)}
        />

        {/* CENTER COLUMN — CHAMPION SELECT STAGE */}
        <div className="hex-panel flex flex-col rounded-[3px]">
          {/* Active Turn Header */}
          <div
            aria-live="polite"
            className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3 ${
              !nextTurn
                ? 'border-[#C8AA6E]/50 bg-[#C89B3C]/12'
                : nextTurn.side === 'BLUE'
                ? 'border-[#0AC8B9]/40 bg-gradient-to-r from-[#0AC8B9]/14 via-[#091428] to-transparent'
                : 'border-[#D13639]/45 bg-gradient-to-l from-[#D13639]/16 via-[#091428] to-transparent'
            }`}
          >
            <div>
              <div className="flex items-center gap-2 font-mono text-xs">
                <span className="font-semibold text-[#A09B8C] tabular-nums">
                  Turn {Math.min(activeGame.actions.length + 1, 20)} / 20
                </span>
                <span className="text-[#785A28]">◆</span>
                <span className="text-[#C8AA6E] tabular-nums">
                  {lockouts.length} Vault Sealed
                </span>
              </div>
              <h2 className="mt-0.5 font-display text-base font-bold text-[#F0E6D2]">
                {nextTurn ? (
                  <>
                    <span
                      className={
                        nextTurn.side === 'BLUE' ? 'text-[#0AC8B9]' : 'text-[#E85B5E]'
                      }
                    >
                      {nextTurn.side === 'BLUE' ? blueTeam.name : redTeam.name}
                    </span>{' '}
                    · {nextTurn.label}
                  </>
                ) : (
                  <span className="text-[#E8B956]">
                    Game {activeGameNumber} Champion Select Locked
                  </span>
                )}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {nextTurn && recommendations.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={handleAutoStep}
                    className="hex-btn-gold inline-flex items-center gap-1.5 rounded-[2px] px-2.5 py-1.5 font-display text-xs font-bold tracking-wide transition-colors"
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    Lock Top AI
                  </button>
                  <button
                    type="button"
                    onClick={onAutoFinishGame}
                    className="inline-flex items-center gap-1 rounded-[2px] border border-[#0AC8B9]/55 bg-[#0AC8B9]/12 px-2.5 py-1.5 text-xs font-semibold text-[#0AC8B9] transition-colors hover:bg-[#0AC8B9]/22"
                    title="Auto-complete remaining draft turns using AI Co-Pilot"
                  >
                    <FastForward className="h-3.5 w-3.5" />
                    Auto-Finish
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={onUndoLast}
                disabled={activeGame.actions.length === 0}
                className="inline-flex items-center gap-1 rounded-[2px] border border-[#785A28]/70 bg-[#091428] px-2 py-1.5 text-xs font-medium text-[#F0E6D2] transition-colors hover:border-[#C8AA6E] disabled:opacity-35"
                title="Undo last draft turn (Ctrl+Z)"
              >
                <Undo2 className="h-3.5 w-3.5 text-[#C8AA6E]" />
                Undo
              </button>
              <button
                type="button"
                onClick={onResetGame}
                disabled={activeGame.actions.length === 0}
                className="inline-flex items-center gap-1 rounded-[2px] border border-[#463714] bg-[#091428] px-2 py-1.5 text-xs font-medium text-[#A09B8C] transition-colors hover:border-[#C8AA6E]/60 hover:text-[#F0E6D2] disabled:opacity-35"
                title="Clear all picks and bans in this game"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Clear
              </button>
            </div>
          </div>

          {/* Search & Role Crest Filters */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#463714]/80 bg-[#050E1A] px-3 py-2">
            <div className="relative min-w-[170px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#785A28]" />
              <input
                type="text"
                name="championSearch"
                autoComplete="off"
                spellCheck={false}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search champion or trait (Engage, Flex)…"
                aria-label="Search champion pool"
                className="w-full rounded-[2px] border border-[#463714] bg-[#010A13] py-1.5 pl-8 pr-3 text-xs text-[#F0E6D2] placeholder-[#6C6A61] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8AA6E]"
              />
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setRoleFilter('ALL')}
                className={`rounded-[2px] px-2 py-1 text-xs font-semibold transition-colors ${
                  roleFilter === 'ALL'
                    ? 'border border-[#C8AA6E] bg-[#C89B3C]/20 text-[#F0E6D2]'
                    : 'border border-transparent bg-[#091428] text-[#A09B8C] hover:text-[#F0E6D2]'
                }`}
              >
                All
              </button>
              {ROLES.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoleFilter(r)}
                  title={ROLE_LABELS[r]}
                  aria-label={`Filter by ${ROLE_LABELS[r]}`}
                  className={`flex h-7 w-7 items-center justify-center rounded-[2px] transition-colors ${
                    roleFilter === r
                      ? 'border border-[#C8AA6E] bg-[#C89B3C]/20 text-[#C8AA6E]'
                      : 'border border-transparent bg-[#091428] text-[#A09B8C] hover:text-[#C8AA6E]'
                  }`}
                >
                  <RoleIcon role={r} className="h-3.5 w-3.5" />
                </button>
              ))}
            </div>

            <label className="flex cursor-pointer items-center gap-1.5 text-xs text-[#A09B8C] select-none">
              <input
                type="checkbox"
                checked={hideLocked}
                onChange={(e) => setHideLocked(e.target.checked)}
                className="h-3.5 w-3.5 rounded-[2px] border-[#785A28] bg-[#010A13] accent-[#C89B3C]"
              />
              Hide Sealed
            </label>
          </div>

          {/* Live Hover Tactical Preview Strip (prevents blind misclicks!) */}
          <div className="flex min-h-[34px] items-center justify-between gap-2 border-b border-[#463714]/60 bg-[#020B16] px-3 py-1.5 text-[11px]">
            {hoveredChamp ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display font-bold text-[#F0E6D2]">
                  {hoveredChamp.name}
                </span>
                <span className="font-mono text-[#C8AA6E]">
                  {hoveredChamp.roles.join('/')} · {hoveredChamp.damageType} · {hoveredChamp.proWinRate}% WR
                </span>
                {hoveredEnemyMatches.counters.length > 0 && (
                  <span className="rounded-[2px] bg-[#0AC8B9]/15 px-1.5 py-0.5 font-mono text-[10px] text-[#0AC8B9]">
                    Counters: {hoveredEnemyMatches.counters.join(', ')}
                  </span>
                )}
                {hoveredEnemyMatches.synergies.length > 0 && (
                  <span className="rounded-[2px] bg-[#C89B3C]/20 px-1.5 py-0.5 font-mono text-[10px] text-[#E8B956]">
                    Synergy: {hoveredEnemyMatches.synergies.join(', ')}
                  </span>
                )}
                <span className="text-[#A09B8C]">{hoveredChamp.tags.join(' · ')}</span>
              </div>
            ) : (
              <span className="text-[#6C6A61]">
                Hover any champion to inspect live matchup counters &amp; synergies · Click role badge on any picked banner to flex lanes · Press Ctrl+Z to undo
              </span>
            )}
          </div>

          {/* Champion Selection Grid */}
          <div className="grid max-h-[435px] grid-cols-4 gap-1.5 overflow-y-auto p-3 sm:grid-cols-6 md:grid-cols-7">
            {filteredChampions.map((champ) => {
              const check = nextTurn
                ? isChampionAvailableForTurn(
                    champ.id,
                    games,
                    activeGameNumber,
                    fearlessMode,
                    nextTurn.side,
                    nextTurn.type
                  )
                : { available: false, reason: 'Draft complete' };

              const lockoutInfo = lockoutMap.get(champ.id);
              const existingInGame = activeGame.actions.find(
                (a) => a.championId === champ.id
              );
              const isBannedHere = existingInGame?.type === 'BAN';
              const isPickedHere = existingInGame?.type === 'PICK';

              return (
                <button
                  key={champ.id}
                  type="button"
                  disabled={!check.available}
                  onMouseEnter={() => setHoveredChampId(champ.id)}
                  onFocus={() => setHoveredChampId(champ.id)}
                  onMouseLeave={() => setHoveredChampId(null)}
                  onClick={() => onDraftChampion(champ.id)}
                  title={
                    check.available
                      ? `${champ.name} · ${champ.roles.join('/')} · ${champ.presence}% Presence`
                      : `${champ.name} — ${check.reason}`
                  }
                  className={`group relative flex flex-col items-center rounded-[2px] border p-1.5 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8AA6E] ${
                    check.available
                      ? 'border-[#463714]/90 bg-[#091428]/90 hover:border-[#C8AA6E] hover:bg-[#142540] cursor-pointer'
                      : lockoutInfo && !existingInGame
                      ? 'border-[#785A28]/45 bg-[#120E08]/90 cursor-not-allowed'
                      : 'border-[#1E2530] bg-[#040B14] cursor-not-allowed'
                  }`}
                >
                  <ChampionAvatar
                    champion={champ}
                    size="md"
                    dimmed={!check.available}
                    banned={isBannedHere}
                    lockedGame={
                      !existingInGame && lockoutInfo ? lockoutInfo.gameNumber : undefined
                    }
                  />
                  <span
                    className={`mt-1 w-full truncate text-[11px] font-medium ${
                      check.available
                        ? 'text-[#F0E6D2] group-hover:text-white'
                        : 'text-[#6C6A61]'
                    }`}
                  >
                    {champ.name}
                  </span>
                  <div className="mt-0.5 flex items-center gap-1 font-mono text-[9px] text-[#A09B8C] tabular-nums">
                    {isPickedHere ? (
                      <span className="text-[#0AC8B9]">LOCKED</span>
                    ) : isBannedHere ? (
                      <span className="text-[#D13639]">BANNED</span>
                    ) : (
                      <>
                        <span
                          className={
                            champ.tier === 'S'
                              ? 'text-[#E8B956] font-bold'
                              : 'text-[#A09B8C]'
                          }
                        >
                          {champ.tier}
                        </span>
                        <span>·</span>
                        <span>{champ.presence}%</span>
                      </>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Branch Snapshot Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#463714]/80 bg-[#040B14] px-3 py-2">
            <div className="flex flex-1 items-center gap-2">
              <GitBranch className="h-3.5 w-3.5 shrink-0 text-[#C8AA6E]" />
              <input
                type="text"
                name="branchSnapshotName"
                autoComplete="off"
                value={branchLabel}
                onChange={(e) => setBranchLabel(e.target.value)}
                placeholder="Snapshot what-if draft branch name (optional)…"
                aria-label="Draft branch snapshot name"
                className="w-full max-w-xs rounded-[2px] border border-[#463714] bg-[#010A13] px-2 py-1 text-xs text-[#F0E6D2] placeholder-[#6C6A61] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8AA6E]"
              />
            </div>
            <button
              type="button"
              onClick={handleSaveBranchSubmit}
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#C8AA6E]/60 bg-[#C89B3C]/15 px-2.5 py-1 text-xs font-semibold text-[#C8AA6E] transition-colors hover:bg-[#C89B3C]/25 hover:text-[#F0E6D2]"
            >
              Save What-If Branch
            </button>
          </div>
        </div>

        {/* RIGHT COLUMN — RED SIDE */}
        <SideDraftPanel
          side="RED"
          team={redTeam}
          bans={redBans}
          picks={redPicks}
          roleMap={redRoles}
          metrics={redMetrics}
          nextTurn={nextTurn}
          isWinner={activeGame.winner === 'RED'}
          onMarkWinner={() =>
            onSetWinner(activeGame.winner === 'RED' ? null : 'RED')
          }
          onReassignRole={(cid, newRole) => onReassignRole('RED', cid, newRole)}
        />
      </section>

      {/* LIVE HEAD-TO-HEAD POWER SPIKE CURVE & WIN-CONDITION STRIP */}
      <DraftMatchupCurve
        blueTag={blueTeam.tag}
        redTag={redTeam.tag}
        blueMetrics={blueMetrics}
        redMetrics={redMetrics}
        blueCount={bluePicks.length}
        redCount={redPicks.length}
      />

      {/* BOTTOM TACTICAL SPLIT: FEARLESS VAULT + AI CO-PILOT / SIDE-BY-SIDE BRANCH DIFF */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Fearless Lockout Vault & Role Depletion */}
        <div className="hex-panel rounded-[3px] p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-[#C8AA6E]" />
              <h3 className="font-display text-sm font-bold text-[#F0E6D2]">
                Fearless Lockout Vault · Game {activeGameNumber}
              </h3>
            </div>
            <span
              className={`rounded-[2px] border px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                lockouts.length >= 30
                  ? 'border-[#D13639] bg-[#D13639]/20 text-[#E85B5E]'
                  : 'border-[#C8AA6E]/55 bg-[#C89B3C]/15 text-[#E8B956]'
              }`}
            >
              {lockouts.length} Champions Sealed
            </span>
          </div>

          {/* Role Pool Depletion Strip */}
          <div className="mt-3 grid grid-cols-5 gap-2">
            {roleDepletion.map((rd) => (
              <div
                key={rd.role}
                className={`rounded-[2px] border px-2 py-1.5 ${
                  rd.severity === 'CRITICAL'
                    ? 'border-[#D13639]/80 bg-[#D13639]/15'
                    : rd.severity === 'PRESSURED'
                    ? 'border-[#C89B3C]/65 bg-[#C89B3C]/12'
                    : 'border-[#463714]/80 bg-[#010A13]'
                }`}
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="flex items-center gap-1 font-medium text-[#F0E6D2]">
                    <RoleIcon role={rd.role} className="h-3 w-3 text-[#C8AA6E]" />
                    {rd.role}
                  </span>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      rd.severity === 'CRITICAL' ? 'text-[#E85B5E]' : 'text-[#E8B956]'
                    }`}
                  >
                    -{rd.lockedCount}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-[#A09B8C] tabular-nums">
                  <span>
                    S: {rd.sTierLocked}/{rd.sTierTotal}
                  </span>
                  {rd.severity === 'CRITICAL' && (
                    <span className="text-[9px] font-bold text-[#E85B5E]">CRIT</span>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Game 4-5 Opponent Target-Ban Pinch Alert */}
          {pinchTargetBans.length > 0 && (
            <div className="mt-3 rounded-[2px] border border-[#D13639]/70 bg-[#D13639]/12 px-3 py-2 space-y-1.5">
              <div className="flex items-center justify-between font-mono text-[10px] font-bold text-[#E85B5E]">
                <span>GAME {activeGameNumber} FEARLESS PINCH — TOP 3 TARGET BANS vs {opponentForPinch.tag}</span>
                <span>{lockouts.length} SEALED</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {pinchTargetBans.map((tb) => (
                  <span
                    key={tb.championId}
                    className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#E85B5E]/60 bg-[#091428] px-2 py-0.5 font-mono text-[11px] text-[#F0E6D2]"
                  >
                    <span className="font-bold text-[#E85B5E]">BAN {tb.championName}</span>
                    <span className="text-[#A09B8C]">
                      ({tb.playerHandle} · {tb.role} · {tb.winRate}% WR)
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Vault Champion Chips grouped by Game */}
          {lockouts.length === 0 ? (
            <div className="mt-3 rounded-[2px] border border-dashed border-[#463714] bg-[#010A13] px-3 py-5 text-center text-xs text-[#A09B8C]">
              {fearlessMode === 'STANDARD'
                ? 'Standard Draft active — cross-game Fearless lockouts are disabled.'
                : 'No prior games sealed yet. Try the “G4 Pinch (30 Sealed)” preset above or complete Game 1.'}
            </div>
          ) : (
            <div className="mt-3 space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
              {Array.from(new Set(lockouts.map((l) => l.gameNumber)))
                .sort((a, b) => a - b)
                .map((gn) => {
                  const entries = lockouts.filter((l) => l.gameNumber === gn);
                  return (
                    <div key={gn} className="hex-recessed rounded-[2px] p-2.5">
                      <div className="mb-2 flex items-center justify-between text-xs">
                        <span className="font-mono font-semibold text-[#C8AA6E]">
                          Game {gn} Sealed Champions ({entries.length})
                        </span>
                        <span className="text-[11px] text-[#6C6A61]">
                          Locked out in Game {activeGameNumber}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {entries.map((entry) => {
                          const c = CHAMPION_MAP.get(entry.championId);
                          if (!c) return null;
                          return (
                            <div
                              key={`${gn}-${entry.championId}-${entry.pickedByTeamId}`}
                              className="flex items-center gap-1.5 rounded-[2px] border border-[#463714]/80 bg-[#091428] pr-2"
                            >
                              <ChampionAvatar champion={c} size="xs" dimmed />
                              <span className="text-[11px] font-medium text-[#A09B8C] line-through decoration-[#C89B3C]/80">
                                {c.name}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>

        {/* Tactical Co-Pilot & Side-by-Side Branch Diff */}
        <div className="hex-panel rounded-[3px] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setBottomTab('COPILOT')}
                className={`inline-flex items-center gap-1.5 rounded-[2px] px-2.5 py-1 text-xs font-semibold transition-colors ${
                  bottomTab === 'COPILOT'
                    ? 'border border-[#C8AA6E] bg-[#C89B3C]/20 text-[#F0E6D2]'
                    : 'border border-transparent bg-[#091428] text-[#A09B8C] hover:text-[#F0E6D2]'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-[#C8AA6E]" />
                Tactical Co-Pilot
              </button>
              <button
                type="button"
                onClick={() => setBottomTab('BRANCHES')}
                className={`inline-flex items-center gap-1.5 rounded-[2px] px-2.5 py-1 text-xs font-semibold transition-colors ${
                  bottomTab === 'BRANCHES'
                    ? 'border border-[#C8AA6E] bg-[#C89B3C]/20 text-[#F0E6D2]'
                    : 'border border-transparent bg-[#091428] text-[#A09B8C] hover:text-[#F0E6D2]'
                }`}
              >
                <GitBranch className="h-3.5 w-3.5 text-[#C8AA6E]" />
                Branch Diff ({branches.length})
              </button>
            </div>

            {bottomTab === 'COPILOT' && (
              <button
                type="button"
                onClick={() => setShowGeminiConfig((v) => !v)}
                className="text-xs font-medium text-[#A09B8C] underline decoration-[#785A28] underline-offset-4 hover:text-[#C8AA6E]"
              >
                {showGeminiConfig ? 'Hide Gemini AI Key' : 'Optional: Live Gemini Coach'}
              </button>
            )}
          </div>

          <div className="mt-3">
            {bottomTab === 'COPILOT' ? (
              <div className="space-y-2.5">
                {showGeminiConfig && (
                  <div className="rounded-[2px] border border-[#C8AA6E]/50 bg-[#010A13] p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#F0E6D2]">
                        Optional Live Gemini 2.0 Coach Synthesis
                      </span>
                      <span className="text-[11px] text-[#6C6A61]">
                        Key stays client-side only
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="password"
                        name="geminiApiKey"
                        autoComplete="off"
                        spellCheck={false}
                        value={geminiKey}
                        onChange={(e) => setGeminiKey(e.target.value)}
                        placeholder="Paste Gemini API key (optional)…"
                        aria-label="Optional Gemini API key"
                        className="flex-1 rounded-[2px] border border-[#463714] bg-[#091428] px-2.5 py-1.5 text-xs text-[#F0E6D2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8AA6E]"
                      />
                      <button
                        type="button"
                        onClick={handleRunGemini}
                        disabled={geminiLoading}
                        className="hex-btn-gold rounded-[2px] px-3 py-1.5 text-xs font-bold disabled:opacity-50"
                      >
                        {geminiLoading ? 'Analyzing…' : 'Generate Brief'}
                      </button>
                    </div>
                    {geminiError && (
                      <p className="text-xs text-[#E85B5E]">{geminiError}</p>
                    )}
                    {geminiBrief && (
                      <div className="whitespace-pre-wrap rounded-[2px] border border-[#463714] bg-[#091428] p-2.5 text-xs leading-relaxed text-[#F0E6D2]">
                        {geminiBrief}
                      </div>
                    )}
                  </div>
                )}

                {recommendations.length === 0 ? (
                  <div className="hex-recessed rounded-[2px] p-4 text-xs text-[#A09B8C]">
                    Game {activeGameNumber} draft is complete. Mark the map winner on either side panel or advance to Game {Math.min(5, activeGameNumber + 1)} to continue the Fearless BO5.
                  </div>
                ) : (
                  recommendations.map((rec) => {
                    const champ = CHAMPION_MAP.get(rec.championId);
                    if (!champ) return null;
                    return (
                      <div
                        key={rec.championId}
                        className="hex-recessed flex items-start justify-between gap-3 rounded-[2px] p-2.5 transition-colors hover:border-[#C8AA6E]/65"
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <ChampionAvatar champion={champ} size="sm" />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-display text-xs font-bold text-[#F0E6D2]">
                                {rec.headline}
                              </span>
                              <span className="rounded-[2px] border border-[#0AC8B9]/40 bg-[#0AC8B9]/12 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0AC8B9] tabular-nums">
                                {rec.score}/100
                              </span>
                              <span className="rounded-[2px] border border-[#463714] bg-[#091428] px-1.5 py-0.5 text-[10px] text-[#A09B8C]">
                                {rec.tag.replace('_', ' ')}
                              </span>
                            </div>
                            <ul className="mt-1 space-y-0.5 text-[11px] text-[#A09B8C]">
                              {rec.reasons.map((r, i) => (
                                <li key={i} className="leading-snug">
                                  • {r}
                                </li>
                              ))}
                            </ul>
                            <div className="mt-1 font-mono text-[10px] text-[#C8AA6E]">
                              {rec.fearlessImpact}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDraftChampion(rec.championId)}
                          className="shrink-0 rounded-[2px] border border-[#C8AA6E]/70 bg-[#C89B3C]/18 px-2.5 py-1.5 font-display text-[11px] font-bold text-[#F0E6D2] transition-colors hover:bg-[#C89B3C] hover:text-[#010A13]"
                        >
                          Lock
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            ) : (
              <BranchDiffPanel
                branches={branches}
                onLoadBranch={onLoadBranch}
                onDeleteBranch={onDeleteBranch}
              />
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

interface SideDraftPanelProps {
  side: Side;
  team: TeamMacroProfile;
  bans: DraftAction[];
  picks: DraftAction[];
  roleMap: Map<string, Role>;
  metrics: CompositionMetrics;
  nextTurn: ReturnType<typeof getNextTurnSpec>;
  isWinner: boolean;
  onMarkWinner: () => void;
  onReassignRole: (championId: string, newRole: Role) => void;
}

function SideDraftPanel({
  side,
  team,
  bans,
  picks,
  roleMap,
  metrics,
  nextTurn,
  isWinner,
  onMarkWinner,
  onReassignRole,
}: SideDraftPanelProps) {
  const isBlue = side === 'BLUE';
  const accentText = isBlue ? 'text-[#0AC8B9]' : 'text-[#E85B5E]';
  const topEdge = isBlue
    ? 'border-t-2 border-t-[#0AC8B9]'
    : 'border-t-2 border-t-[#D13639]';
  const activeRing = isBlue
    ? 'border-[#0AC8B9] bg-[#0AC8B9]/12 shadow-[inset_0_0_16px_rgba(10,200,185,0.2)]'
    : 'border-[#D13639] bg-[#D13639]/14 shadow-[inset_0_0_16px_rgba(209,54,57,0.22)]';

  return (
    <div className={`hex-panel flex flex-col rounded-[3px] overflow-hidden ${topEdge}`}>
      {/* Side Header */}
      <div className="flex items-center justify-between border-b border-[#463714]/80 bg-[#050E1A] px-3.5 py-2.5">
        <div>
          <div className={`font-mono text-[10px] font-semibold tracking-wider uppercase ${accentText}`}>
            {isBlue ? 'Blue Side · First Pick' : 'Red Side · Counter Pick'}
          </div>
          <div className="font-display text-sm font-bold text-[#F0E6D2]">
            {team.name}{' '}
            <span className="font-mono text-xs font-normal text-[#A09B8C]">
              ({team.tag})
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onMarkWinner}
          className={`rounded-[2px] border px-2 py-1 font-mono text-[11px] font-semibold transition-colors ${
            isWinner
              ? 'border-[#C8AA6E] bg-[#C89B3C]/25 text-[#F0E6D2]'
              : 'border-[#463714] bg-[#091428] text-[#A09B8C] hover:border-[#C8AA6E]/70 hover:text-[#F0E6D2]'
          }`}
        >
          {isWinner ? 'Victory' : 'Mark Win'}
        </button>
      </div>

      {/* Ban Strip (5 slots) */}
      <div className="border-b border-[#463714]/80 bg-[#020A14] px-3 py-2">
        <div className="mb-1.5 flex items-center justify-between text-[11px] text-[#A09B8C]">
          <span className="font-display text-[11px] tracking-wide text-[#C8AA6E]">
            Bans
          </span>
          <span className="font-mono tabular-nums">{bans.length}/5</span>
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {[0, 1, 2, 3, 4].map((slot) => {
            const action = bans[slot];
            const champ = action ? CHAMPION_MAP.get(action.championId) : undefined;
            const isCurrentSlot =
              nextTurn?.side === side &&
              nextTurn.type === 'BAN' &&
              nextTurn.slotIndex === slot;
            return (
              <div
                key={slot}
                className={`flex aspect-square items-center justify-center rounded-[2px] border ${
                  isCurrentSlot ? activeRing : 'border-[#463714]/70 bg-[#091428]'
                }`}
              >
                {champ ? (
                  <ChampionAvatar
                    champion={champ}
                    size="sm"
                    banned
                    className="h-full w-full border-0"
                  />
                ) : (
                  <span className="font-mono text-[10px] text-[#6C6A61]">
                    {isBlue ? `B${slot + 1}` : `R${slot + 1}`}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 5 Cinematic Worlds-Style Splash Art Pick Banners (with Click-to-Flex Role Swap!) */}
      <div className="flex-1 space-y-2 p-3">
        {[0, 1, 2, 3, 4].map((slot) => {
          const action = picks[slot];
          const champ = action ? CHAMPION_MAP.get(action.championId) : undefined;
          const assignedRole = action ? roleMap.get(action.championId) : undefined;
          const player = assignedRole
            ? team.roster.find((r) => r.role === assignedRole)
            : undefined;
          const isCurrentSlot =
            nextTurn?.side === side &&
            nextTurn.type === 'PICK' &&
            nextTurn.slotIndex === slot;

          return (
            <SplashPickSlot
              key={slot}
              slot={slot}
              side={side}
              champion={champ}
              assignedRole={assignedRole}
              playerHandle={player?.handle}
              isCurrentSlot={isCurrentSlot}
              activeRing={activeRing}
              onCycleRole={(newRole) => {
                if (champ) onReassignRole(champ.id, newRole);
              }}
            />
          );
        })}
      </div>

      {/* Live Composition Telemetry */}
      <div className="border-t border-[#463714]/80 bg-[#040B14] p-3 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-display font-bold text-[#F0E6D2]">
            {metrics.archetype}
          </span>
          <span className="font-mono text-[11px] font-semibold text-[#C8AA6E] tabular-nums">
            Synergy {metrics.synergyScore}
          </span>
        </div>

        {/* AD / AP / Tank Damage Split Bar */}
        <div>
          <div className="mb-1 flex justify-between font-mono text-[10px] text-[#A09B8C] tabular-nums">
            <span>AD {metrics.physicalPct}%</span>
            <span>AP {metrics.magicPct}%</span>
            <span>Tank {metrics.utilityTankPct}%</span>
          </div>
          <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[#131F30]">
            <div
              className="bg-[#E8B956] transition-[width] duration-300"
              style={{ width: `${metrics.physicalPct}%` }}
            />
            <div
              className="bg-[#0AC8B9] transition-[width] duration-300"
              style={{ width: `${metrics.magicPct}%` }}
            />
            <div
              className="bg-[#8A8577] transition-[width] duration-300"
              style={{ width: `${metrics.utilityTankPct}%` }}
            />
          </div>
        </div>

        {/* Power Spike Timeline */}
        <div className="grid grid-cols-3 gap-1.5 pt-0.5">
          {(
            [
              ['0–15m', metrics.earlyPower],
              ['15–28m', metrics.midPower],
              ['28m+', metrics.latePower],
            ] as const
          ).map(([windowLabel, val]) => (
            <div
              key={windowLabel}
              className="rounded-[2px] border border-[#463714]/70 bg-[#091428] px-2 py-1 text-center"
            >
              <div className="font-mono text-[10px] text-[#A09B8C]">
                {windowLabel}
              </div>
              <div className="font-mono text-xs font-bold text-[#F0E6D2] tabular-nums">
                {val}
              </div>
            </div>
          ))}
        </div>

        {/* Composition Warnings */}
        {metrics.warnings.length > 0 && (
          <div className="space-y-1">
            {metrics.warnings.map((w, idx) => (
              <div
                key={idx}
                className="flex items-start gap-1.5 rounded-[2px] border border-[#C89B3C]/50 bg-[#C89B3C]/12 px-2 py-1.5 text-[11px] leading-snug text-[#E8B956]"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{w}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface SplashPickSlotProps {
  slot: number;
  side: Side;
  champion?: Champion;
  assignedRole?: Role;
  playerHandle?: string;
  isCurrentSlot: boolean;
  activeRing: string;
  onCycleRole: (nextRole: Role) => void;
}

function SplashPickSlot({
  slot,
  side,
  champion,
  assignedRole,
  playerHandle,
  isCurrentSlot,
  activeRing,
  onCycleRole,
}: SplashPickSlotProps) {
  const [splashFailed, setSplashFailed] = useState(false);
  const isBlue = side === 'BLUE';
  const sideBar = isBlue ? 'border-l-2 border-l-[#0AC8B9]' : 'border-r-2 border-r-[#D13639]';

  if (!champion) {
    return (
      <div
        className={`flex h-[62px] items-center justify-between gap-2.5 rounded-[2px] border px-3 transition-colors ${
          isCurrentSlot ? activeRing : 'border-[#463714]/50 bg-[#040B14]'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[2px] border border-dashed border-[#785A28]/70 font-mono text-[11px] text-[#785A28]">
            {isBlue ? `B${slot + 1}` : `R${slot + 1}`}
          </div>
          <div>
            <div className="font-display text-xs font-semibold text-[#A09B8C]">
              {isCurrentSlot ? 'Locking Champion…' : 'Open Slot'}
            </div>
            <div className="font-mono text-[10px] text-[#6C6A61]">
              {isBlue ? `Blue Pick ${slot + 1}` : `Red Pick ${slot + 1}`}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const handleRoleCycle = () => {
    const idx = assignedRole ? ROLES.indexOf(assignedRole) : -1;
    const nextRole = ROLES[(idx + 1) % ROLES.length];
    onCycleRole(nextRole);
  };

  return (
    <div
      className={`relative h-[62px] overflow-hidden rounded-[2px] border border-[#785A28]/80 bg-[#091428] ${sideBar}`}
    >
      {/* Dramatic Riot Data Dragon Champion Splash Art Backdrop */}
      {!splashFailed && (
        <img
          src={getChampionSplashUrl(champion.ddragonKey)}
          alt=""
          aria-hidden="true"
          width={320}
          height={180}
          decoding="async"
          onError={() => setSplashFailed(true)}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[center_22%] opacity-65 transition-opacity duration-300"
        />
      )}

      {/* Broadcast Scrim for guaranteed 7:1+ Ivory text contrast */}
      <div
        className={`pointer-events-none absolute inset-0 ${
          isBlue
            ? 'bg-gradient-to-r from-[#010A13]/95 via-[#091428]/70 to-[#091428]/25'
            : 'bg-gradient-to-l from-[#010A13]/95 via-[#091428]/70 to-[#091428]/25'
        }`}
      />

      <div
        className={`relative z-10 flex h-full items-center justify-between gap-2 px-3 ${
          isBlue ? 'flex-row' : 'flex-row-reverse text-right'
        }`}
      >
        <div className="min-w-0">
          <div className="truncate font-display text-sm font-bold tracking-wide text-[#F0E6D2] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            {champion.name}
          </div>
          <div
            className={`mt-0.5 flex items-center gap-1.5 text-[11px] text-[#C8AA6E] ${
              isBlue ? 'justify-start' : 'justify-end'
            }`}
          >
            {assignedRole && (
              <button
                type="button"
                onClick={handleRoleCycle}
                title="Click to reassign Flex Pick lane role (auto-swaps with teammate)"
                className="inline-flex items-center gap-1 rounded-[2px] border border-[#785A28]/80 bg-[#010A13]/85 px-1.5 py-[1px] font-mono text-[10px] font-semibold text-[#F0E6D2] transition-colors hover:border-[#C8AA6E] hover:bg-[#463714]/60"
              >
                <RoleIcon role={assignedRole} className="h-3 w-3 text-[#C8AA6E]" />
                {assignedRole}
              </button>
            )}
            {playerHandle && (
              <span className="truncate font-medium text-[#F0E6D2]/90">
                {playerHandle}
              </span>
            )}
          </div>
        </div>

        <span className="shrink-0 rounded-[2px] border border-[#785A28]/80 bg-[#010A13]/85 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#C8AA6E]">
          {champion.damageType}
        </span>
      </div>
    </div>
  );
}
