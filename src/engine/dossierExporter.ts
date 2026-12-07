import type {
  FearlessMode,
  GameDraftState,
  PlaybookNote,
  TeamMacroProfile,
} from '../types/esports';
import { CHAMPION_MAP } from '../data/champions';
import { evaluateComposition, getFearlessLockouts } from './fearlessEngine';

export function buildCoachingDossierMarkdown(params: {
  blueTeam: TeamMacroProfile;
  redTeam: TeamMacroProfile;
  games: GameDraftState[];
  activeGameNumber: number;
  mode: FearlessMode;
  playbookNotes: PlaybookNote[];
}): string {
  const { blueTeam, redTeam, games, activeGameNumber, mode, playbookNotes } = params;
  const activeGame = games.find((g) => g.gameNumber === activeGameNumber);
  const lockouts = getFearlessLockouts(games, activeGameNumber, mode);

  const bluePicks =
    activeGame?.actions.filter((a) => a.type === 'PICK' && a.side === 'BLUE') ?? [];
  const redPicks =
    activeGame?.actions.filter((a) => a.type === 'PICK' && a.side === 'RED') ?? [];

  const blueMetrics = evaluateComposition(bluePicks);
  const redMetrics = evaluateComposition(redPicks);

  const formatChamps = (ids: string[]) =>
    ids.length > 0
      ? ids.map((id) => CHAMPION_MAP.get(id)?.name ?? id).join(', ')
      : 'None';

  const lines: string[] = [
    `# DraftForge C9 — Pre-Match Scouting & Fearless Draft Brief`,
    ``,
    `- **Matchup**: ${blueTeam.name} (${blueTeam.tag}) vs ${redTeam.name} (${redTeam.tag})`,
    `- **Format**: ${mode.replace('_', ' ')} · Active Map: Game ${activeGameNumber}`,
    `- **Generated**: ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`,
    ``,
    `## 1. Macro Scouting Comparison`,
    `| Metric | ${blueTeam.tag} | ${redTeam.tag} |`,
    `| :--- | :---: | :---: |`,
    `| Blue Side Win Rate | ${blueTeam.blueWinRate}% | ${redTeam.blueWinRate}% |`,
    `| Red Side Win Rate | ${blueTeam.redWinRate}% | ${redTeam.redWinRate}% |`,
    `| Avg GD@14 | ${blueTeam.gd14Avg >= 0 ? '+' : ''}${blueTeam.gd14Avg} | ${redTeam.gd14Avg >= 0 ? '+' : ''}${redTeam.gd14Avg} |`,
    `| Voidgrubs Priority | ${blueTeam.voidgrubsPriority}% | ${redTeam.voidgrubsPriority}% |`,
    `| First Dragon Rate | ${blueTeam.firstDragonRate}% | ${redTeam.firstDragonRate}% |`,
    `| Early Lane Swap Rate | ${blueTeam.laneSwapRate}% | ${redTeam.laneSwapRate}% |`,
    ``,
    `> **Opponent Scouting Callout (${redTeam.tag})**: ${redTeam.weaknessCallout}`,
    ``,
    `## 2. Fearless Lockout Vault (${lockouts.length} Champions Unavailable in Game ${activeGameNumber})`,
    `${formatChamps(lockouts.map((l) => l.championId))}`,
    ``,
    `## 3. Game ${activeGameNumber} Draft Snapshot`,
    `- **Blue (${activeGame?.blueTeamId.toUpperCase()}) Picks**: ${formatChamps(bluePicks.map((a) => a.championId))} — *${blueMetrics.archetype}* (AD ${blueMetrics.physicalPct}% / AP ${blueMetrics.magicPct}%)`,
    `- **Red (${activeGame?.redTeamId.toUpperCase()}) Picks**: ${formatChamps(redPicks.map((a) => a.championId))} — *${redMetrics.archetype}* (AD ${redMetrics.physicalPct}% / AP ${redMetrics.magicPct}%)`,
    ``,
    `## 4. Coaching Playbook Triggers`,
    ...playbookNotes.map(
      (n) =>
        `- **[${n.priority} · ${n.phase}] ${n.title}**\n  - *Trigger*: ${n.trigger}\n  - *Action*: ${n.action}`
    ),
  ];

  return lines.join('\n');
}
