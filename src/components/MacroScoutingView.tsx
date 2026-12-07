import { useMemo } from 'react';
import { ShieldAlert, TrendingUp } from 'lucide-react';
import type {
  FearlessMode,
  GameDraftState,
  TeamMacroProfile,
} from '../types/esports';
import { CHAMPION_MAP } from '../data/champions';
import { getFearlessLockouts } from '../engine/fearlessEngine';
import { ChampionAvatar } from './ChampionAvatar';
import { RoleIcon } from './RoleIcon';
import { SummonersRiftMap } from './SummonersRiftMap';

interface MacroScoutingViewProps {
  primaryTeam: TeamMacroProfile;
  opponentTeam: TeamMacroProfile;
  allTeams: TeamMacroProfile[];
  onSelectOpponent: (teamId: string) => void;
  games: GameDraftState[];
  activeGameNumber: number;
  fearlessMode: FearlessMode;
}

export function MacroScoutingView({
  primaryTeam,
  opponentTeam,
  allTeams,
  onSelectOpponent,
  games,
  activeGameNumber,
  fearlessMode,
}: MacroScoutingViewProps) {
  const lockedIds = useMemo(() => {
    const lockouts = getFearlessLockouts(games, activeGameNumber, fearlessMode);
    return new Map(lockouts.map((l) => [l.championId, l.gameNumber]));
  }, [games, activeGameNumber, fearlessMode]);

  const macroRows = [
    { label: 'Blue Side Win Rate', a: primaryTeam.blueWinRate, b: opponentTeam.blueWinRate, suffix: '%' },
    { label: 'Red Side Win Rate', a: primaryTeam.redWinRate, b: opponentTeam.redWinRate, suffix: '%' },
    { label: 'Voidgrubs Priority (3+)', a: primaryTeam.voidgrubsPriority, b: opponentTeam.voidgrubsPriority, suffix: '%' },
    { label: 'First Dragon Control', a: primaryTeam.firstDragonRate, b: opponentTeam.firstDragonRate, suffix: '%' },
    { label: 'First Tower Rate', a: primaryTeam.firstTowerRate, b: opponentTeam.firstTowerRate, suffix: '%' },
    { label: 'Early Lane-Swap Rate', a: primaryTeam.laneSwapRate, b: opponentTeam.laneSwapRate, suffix: '%' },
    { label: 'Baron Control Rate', a: primaryTeam.baronControlRate, b: opponentTeam.baronControlRate, suffix: '%' },
  ];

  return (
    <div className="space-y-4">
      {/* Opponent Selector Header */}
      <section className="hex-panel flex flex-wrap items-center justify-between gap-3 rounded-[3px] px-4 py-3">
        <div>
          <h2 className="font-display text-base font-bold text-[#F0E6D2]">
            Automated Macro Scouting — {primaryTeam.name} vs {opponentTeam.name}
          </h2>
          <p className="mt-0.5 text-xs text-[#A09B8C]">
            Patch {opponentTeam.patch} · {opponentTeam.sampleGames} pro games analyzed · Live-synced with Game {activeGameNumber} Fearless Vault ({lockedIds.size} sealed)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-[#A09B8C]">Scout Opponent:</span>
          {allTeams
            .filter((t) => t.id !== primaryTeam.id)
            .map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectOpponent(t.id)}
                className={`rounded-[2px] px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
                  opponentTeam.id === t.id
                    ? 'hex-btn-gold'
                    : 'border border-[#463714] bg-[#010A13] text-[#A09B8C] hover:border-[#C8AA6E] hover:text-[#F0E6D2]'
                }`}
              >
                {t.tag} · {t.region}
              </button>
            ))}
        </div>
      </section>

      {/* Top Grid: Tactical Map + Head-to-Head Macro Telemetry */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        {/* Interactive Summoner's Rift Tactical Map */}
        <div className="hex-panel rounded-[3px] p-4">
          <div className="mb-3">
            <h3 className="font-display text-sm font-bold text-[#F0E6D2]">
              Early Game Pathing &amp; Objective Heatmap (0–14m)
            </h3>
            <p className="text-xs text-[#A09B8C]">
              Compare {primaryTeam.tag} ({primaryTeam.junglePathPreference.replace(/_/g, ' ')}) against {opponentTeam.tag} ({opponentTeam.junglePathPreference.replace(/_/g, ' ')})
            </p>
          </div>

          <SummonersRiftMap
            blueTag={primaryTeam.tag}
            redTag={opponentTeam.tag}
            blueEvents={primaryTeam.mapEvents}
            redEvents={opponentTeam.mapEvents}
          />
        </div>

        {/* Head-to-Head Macro Comparison + Coaching Callout */}
        <div className="flex flex-col gap-4">
          <div className="hex-panel rounded-[3px] p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-[#F0E6D2]">
                Objective &amp; Side-Bias Matrix
              </h3>
              <div className="flex items-center gap-3 font-mono text-xs">
                <span className="text-[#0AC8B9] font-semibold">{primaryTeam.tag}</span>
                <span className="text-[#785A28]">vs</span>
                <span className="text-[#E85B5E] font-semibold">{opponentTeam.tag}</span>
              </div>
            </div>

            {/* Key GD@14 + Duration Cards */}
            <div className="mb-3 grid grid-cols-3 gap-2">
              <div className="hex-recessed rounded-[2px] p-2.5">
                <div className="text-[11px] text-[#A09B8C]">Avg GD@14</div>
                <div className="mt-1 flex items-baseline justify-between font-mono text-xs tabular-nums">
                  <span className="font-bold text-[#0AC8B9]">+{primaryTeam.gd14Avg}</span>
                  <span className="text-[#E85B5E]">+{opponentTeam.gd14Avg}</span>
                </div>
              </div>
              <div className="hex-recessed rounded-[2px] p-2.5">
                <div className="text-[11px] text-[#A09B8C]">Avg Duration</div>
                <div className="mt-1 flex items-baseline justify-between font-mono text-xs tabular-nums">
                  <span className="font-bold text-[#0AC8B9]">{primaryTeam.avgGameDurationMin}m</span>
                  <span className="text-[#E85B5E]">{opponentTeam.avgGameDurationMin}m</span>
                </div>
              </div>
              <div className="hex-recessed rounded-[2px] p-2.5">
                <div className="text-[11px] text-[#A09B8C]">Vision / Min</div>
                <div className="mt-1 flex items-baseline justify-between font-mono text-xs tabular-nums">
                  <span className="font-bold text-[#0AC8B9]">{primaryTeam.visionScorePerMin}</span>
                  <span className="text-[#E85B5E]">{opponentTeam.visionScorePerMin}</span>
                </div>
              </div>
            </div>

            {/* Diverging Comparison Bars */}
            <div className="space-y-2.5">
              {macroRows.map((row) => (
                <div key={row.label}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold text-[#0AC8B9] tabular-nums">
                      {row.a}
                      {row.suffix}
                    </span>
                    <span className="text-[#A09B8C]">{row.label}</span>
                    <span className="font-mono font-semibold text-[#E85B5E] tabular-nums">
                      {row.b}
                      {row.suffix}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div className="flex justify-end rounded-l bg-[#010A13] h-1.5 overflow-hidden border border-[#463714]/50">
                      <div
                        className="bg-[#0AC8B9] h-full"
                        style={{ width: `${Math.min(100, row.a)}%` }}
                      />
                    </div>
                    <div className="flex justify-start rounded-r bg-[#010A13] h-1.5 overflow-hidden border border-[#463714]/50">
                      <div
                        className="bg-[#D13639] h-full"
                        style={{ width: `${Math.min(100, row.b)}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Scouting Intelligence Brief */}
          <div className="hex-panel rounded-[3px] p-4 space-y-3">
            <div className="flex items-start gap-2.5">
              <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-[#0AC8B9]" />
              <div>
                <div className="font-display text-xs font-bold text-[#F0E6D2]">
                  {opponentTeam.name} Macro Identity
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-[#A09B8C]">
                  {opponentTeam.identitySummary}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 rounded-[2px] border border-[#C89B3C]/55 bg-[#C89B3C]/12 p-3">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#E8B956]" />
              <div>
                <div className="font-display text-xs font-bold text-[#E8B956]">
                  Exploitable Fearless Pinch Target
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-[#F0E6D2]">
                  {opponentTeam.weaknessCallout}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Opponent Roster Fearless Pool Resilience Matrix */}
      <section className="hex-panel rounded-[3px] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-[#F0E6D2]">
              {opponentTeam.name} Roster Pool &amp; Fearless Resilience Matrix
            </h3>
            <p className="text-xs text-[#A09B8C]">
              Champions already spent in Games 1–{Math.max(1, activeGameNumber - 1)} of your active series carry engraved gold Vault seal badges.
            </p>
          </div>
          <span className="font-mono text-xs text-[#C8AA6E]">
            Pinch Target: Lowest Resilience Score in BO5 Games 4–5
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#785A28]/60 text-[#C8AA6E]">
                <th className="py-2 pr-3 font-display font-semibold">Player</th>
                <th className="py-2 px-3 font-display font-semibold">Fearless Depth</th>
                <th className="py-2 px-3 font-display font-semibold">CS/m · FB%</th>
                <th className="py-2 pl-3 font-display font-semibold">
                  Active Champion Pool (Live Vault Cross-Check)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#463714]/50">
              {opponentTeam.roster.map((player) => {
                const lockedInPool = player.pool.filter((p) =>
                  lockedIds.has(p.championId)
                ).length;
                const isVulnerable = player.fearlessDepthScore < 82;
                return (
                  <tr key={player.id} className="hover:bg-[#12223B]/50">
                    <td className="py-3 pr-3 align-middle">
                      <div className="flex items-center gap-2">
                        <span className="flex h-7 w-7 items-center justify-center rounded-[2px] border border-[#785A28]/60 bg-[#010A13] text-[#C8AA6E]">
                          <RoleIcon role={player.role} className="h-4 w-4" />
                        </span>
                        <div>
                          <div className="font-display font-bold text-[#F0E6D2]">
                            {player.handle}
                          </div>
                          <div className="font-mono text-[10px] text-[#A09B8C]">
                            {player.role} · {lockedInPool}/{player.pool.length} sealed
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 align-middle">
                      <div className="w-32">
                        <div className="mb-1 flex items-center justify-between font-mono text-[11px] tabular-nums">
                          <span
                            className={
                              isVulnerable
                                ? 'font-bold text-[#E8B956]'
                                : 'font-semibold text-[#F0E6D2]'
                            }
                          >
                            {player.fearlessDepthScore}/100
                          </span>
                          {isVulnerable && (
                            <span className="rounded-[2px] border border-[#C89B3C]/60 bg-[#C89B3C]/20 px-1 text-[9px] text-[#E8B956]">
                              PINCH
                            </span>
                          )}
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#010A13] border border-[#463714]/60">
                          <div
                            className={
                              isVulnerable ? 'bg-[#E8B956] h-full' : 'bg-[#0AC8B9] h-full'
                            }
                            style={{ width: `${player.fearlessDepthScore}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 align-middle font-mono text-[11px] text-[#A09B8C] tabular-nums">
                      <div>{player.csPerMin} CS/m</div>
                      <div>{player.firstBloodPart}% FB</div>
                    </td>
                    <td className="py-3 pl-3 align-middle">
                      <div className="flex flex-wrap gap-2">
                        {player.pool.map((entry) => {
                          const champ = CHAMPION_MAP.get(entry.championId);
                          if (!champ) return null;
                          const lockedGame = lockedIds.get(entry.championId);
                          return (
                            <div
                              key={entry.championId}
                              className={`flex items-center gap-2 rounded-[2px] border px-2 py-1 ${
                                lockedGame
                                  ? 'border-[#C89B3C]/45 bg-[#120E08] opacity-75'
                                  : entry.comfort === 'SIGNATURE'
                                  ? 'border-[#C8AA6E]/65 bg-[#010A13]'
                                  : 'border-[#463714]/80 bg-[#010A13]'
                              }`}
                            >
                              <ChampionAvatar
                                champion={champ}
                                size="xs"
                                lockedGame={lockedGame}
                              />
                              <div>
                                <div className="flex items-center gap-1">
                                  <span
                                    className={`text-[11px] font-medium ${
                                      lockedGame
                                        ? 'text-[#A09B8C] line-through decoration-[#C89B3C]'
                                        : 'text-[#F0E6D2]'
                                    }`}
                                  >
                                    {champ.name}
                                  </span>
                                  {entry.comfort === 'SIGNATURE' && !lockedGame && (
                                    <span className="h-1.5 w-1.5 rotate-45 bg-[#C8AA6E]" />
                                  )}
                                </div>
                                <div className="font-mono text-[10px] text-[#A09B8C] tabular-nums">
                                  {entry.winRate}% · {entry.games}G ·{' '}
                                  <span
                                    className={
                                      entry.gd14 >= 0
                                        ? 'text-[#0AC8B9]'
                                        : 'text-[#E85B5E]'
                                    }
                                  >
                                    {entry.gd14 >= 0 ? '+' : ''}
                                    {entry.gd14}
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
