import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Database,
  Download,
  Map as MapIcon,
  Swords,
} from 'lucide-react';
import type {
  DraftAction,
  FearlessMode,
  GameDraftState,
  ParsedGridPayload,
  PlaybookNote,
  Role,
  SeriesBranch,
  SeriesFormat,
  Side,
} from './types/esports';
import { DEFAULT_PLAYBOOK_NOTES, TEAM_PROFILES } from './data/teams';
import {
  TOURNAMENT_DRAFT_ORDER,
  createFreshBo5Series,
  createGame4ExtremePinchSeries,
  createGame5PinchSeries,
  createSeededBo5Series,
  createSeededBranches,
  getNextTurnSpec,
  isChampionAvailableForTurn,
  reassignPickRole,
} from './engine/fearlessEngine';
import { computeDraftRecommendations } from './engine/recommendationEngine';
import { buildCoachingDossierMarkdown } from './engine/dossierExporter';
import { DraftWarRoom, type SeriesPresetId } from './components/DraftWarRoom';
import { MacroScoutingView } from './components/MacroScoutingView';
import { GridDataHubView } from './components/GridDataHubView';
import { CoachingPlaybookView } from './components/CoachingPlaybookView';

type ActiveTab = 'DRAFT' | 'SCOUTING' | 'GRID' | 'PLAYBOOK';

const STORAGE_KEY_PLAYBOOK = 'draftforge_c9_playbook_v1';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get('tab')?.toUpperCase();
    if (t === 'SCOUTING' || t === 'GRID' || t === 'PLAYBOOK') return t;
    return 'DRAFT';
  });
  const [opponentId, setOpponentId] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    const opp = params.get('opp')?.toLowerCase();
    if (opp && TEAM_PROFILES.some((t) => t.id === opp && t.id !== 'c9')) return opp;
    return 'fly';
  });
  const [seriesFormat, setSeriesFormat] = useState<SeriesFormat>('BO5');
  const [fearlessMode, setFearlessMode] = useState<FearlessMode>('HARD_FEARLESS');
  const [activePreset, setActivePreset] = useState<SeriesPresetId | 'CUSTOM'>('G3_LIVE');
  const [activeGameNumber, setActiveGameNumber] = useState<number>(3);
  const [games, setGames] = useState<GameDraftState[]>(() =>
    createSeededBo5Series('c9', 'fly')
  );
  const [branches, setBranches] = useState<SeriesBranch[]>(() =>
    createSeededBranches()
  );
  const [playbookNotes, setPlaybookNotes] = useState<PlaybookNote[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_PLAYBOOK);
      if (saved) {
        const parsed = JSON.parse(saved) as PlaybookNote[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Fallback to defaults
    }
    return DEFAULT_PLAYBOOK_NOTES;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_PLAYBOOK, JSON.stringify(playbookNotes));
    } catch {
      // Ignore storage quota errors
    }
  }, [playbookNotes]);

  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('tab', activeTab.toLowerCase());
    url.searchParams.set('opp', opponentId);
    window.history.replaceState({}, '', url.toString());
  }, [activeTab, opponentId]);

  const teamsById = useMemo(
    () => new Map(TEAM_PROFILES.map((t) => [t.id, t])),
    []
  );

  const primaryTeam = teamsById.get('c9') ?? TEAM_PROFILES[0];
  const opponentTeam = teamsById.get(opponentId) ?? TEAM_PROFILES[1];

  const handleSelectOpponent = (newOppId: string) => {
    setOpponentId(newOppId);
    setGames((prev) =>
      prev.map((g) => ({
        ...g,
        blueTeamId: g.blueTeamId === 'c9' ? 'c9' : newOppId,
        redTeamId: g.redTeamId === 'c9' ? 'c9' : newOppId,
      }))
    );
  };

  const handleChangeFormat = (fmt: SeriesFormat) => {
    setSeriesFormat(fmt);
    if (fmt === 'BO3' && activeGameNumber > 3) {
      setActiveGameNumber(3);
    }
  };

  const handleApplyPreset = (preset: SeriesPresetId) => {
    setActivePreset(preset);
    if (preset === 'G3_LIVE') {
      setGames(createSeededBo5Series('c9', opponentId));
      setActiveGameNumber(3);
      setFearlessMode('HARD_FEARLESS');
      setSeriesFormat('BO5');
    } else if (preset === 'G4_EXTREME_PINCH') {
      setGames(createGame4ExtremePinchSeries('c9', opponentId));
      setActiveGameNumber(4);
      setFearlessMode('HARD_FEARLESS');
      setSeriesFormat('BO5');
    } else if (preset === 'G5_PINCH') {
      setGames(createGame5PinchSeries('c9', opponentId));
      setActiveGameNumber(5);
      setFearlessMode('HARD_FEARLESS');
      setSeriesFormat('BO5');
    } else {
      setGames(createFreshBo5Series('c9', opponentId));
      setActiveGameNumber(1);
    }
  };

  const handleAutoFinishGame = () => {
    setActivePreset('CUSTOM');
    setGames((prev) => {
      let working = prev.map((g) => ({ ...g, actions: [...g.actions] }));
      const targetIdx = working.findIndex((g) => g.gameNumber === activeGameNumber);
      if (targetIdx === -1) return prev;

      const blue = teamsById.get(working[targetIdx].blueTeamId) ?? primaryTeam;
      const red = teamsById.get(working[targetIdx].redTeamId) ?? opponentTeam;

      while (working[targetIdx].actions.length < TOURNAMENT_DRAFT_ORDER.length) {
        const nextTurn = getNextTurnSpec(working[targetIdx].actions);
        if (!nextTurn) break;
        const recs = computeDraftRecommendations(
          working,
          activeGameNumber,
          fearlessMode,
          blue,
          red,
          1
        );
        if (recs.length === 0) break;
        working[targetIdx].actions.push({
          stepIndex: nextTurn.stepIndex,
          side: nextTurn.side,
          type: nextTurn.type,
          championId: recs[0].championId,
        });
      }
      return working;
    });
  };

  const handleReassignRole = (side: Side, championId: string, newRole: Role) => {
    setGames((prev) =>
      prev.map((g) =>
        g.gameNumber === activeGameNumber
          ? { ...g, actions: reassignPickRole(g.actions, side, championId, newRole) }
          : g
      )
    );
  };

  const handleSwapSides = () => {
    setGames((prev) =>
      prev.map((g) =>
        g.gameNumber === activeGameNumber
          ? {
              ...g,
              blueTeamId: g.redTeamId,
              redTeamId: g.blueTeamId,
              winner:
                g.winner === 'BLUE' ? 'RED' : g.winner === 'RED' ? 'BLUE' : null,
            }
          : g
      )
    );
  };

  const handleDraftChampion = (championId: string) => {
    setActivePreset('CUSTOM');
    setGames((prev) => {
      const target = prev.find((g) => g.gameNumber === activeGameNumber);
      if (!target) return prev;
      const nextTurn = getNextTurnSpec(target.actions);
      if (!nextTurn) return prev;

      const check = isChampionAvailableForTurn(
        championId,
        prev,
        activeGameNumber,
        fearlessMode,
        nextTurn.side,
        nextTurn.type
      );
      if (!check.available) return prev;

      const nextAction: DraftAction = {
        stepIndex: nextTurn.stepIndex,
        side: nextTurn.side,
        type: nextTurn.type,
        championId,
      };

      return prev.map((g) =>
        g.gameNumber === activeGameNumber
          ? { ...g, actions: [...g.actions, nextAction] }
          : g
      );
    });
  };

  const handleUndoLast = () => {
    setGames((prev) =>
      prev.map((g) =>
        g.gameNumber === activeGameNumber
          ? { ...g, actions: g.actions.slice(0, -1) }
          : g
      )
    );
  };

  const handleResetGame = () => {
    setGames((prev) =>
      prev.map((g) =>
        g.gameNumber === activeGameNumber ? { ...g, actions: [], winner: null } : g
      )
    );
  };

  const handleSetWinner = (winner: Side | null) => {
    setGames((prev) =>
      prev.map((g) =>
        g.gameNumber === activeGameNumber ? { ...g, winner } : g
      )
    );
  };

  const handleSaveBranch = (name: string) => {
    const active = games.find((g) => g.gameNumber === activeGameNumber);
    if (!active) return;
    const branch: SeriesBranch = {
      id: `br-${Date.now()}`,
      name,
      description: `Snapshot at turn ${active.actions.length}/20`,
      createdAt: new Date().toISOString(),
      gameNumber: activeGameNumber,
      actions: [...active.actions],
    };
    setBranches((prev) => [branch, ...prev]);
  };

  const handleLoadBranch = (branch: SeriesBranch) => {
    setActiveGameNumber(branch.gameNumber);
    setGames((prev) =>
      prev.map((g) =>
        g.gameNumber === branch.gameNumber
          ? { ...g, actions: [...branch.actions] }
          : g
      )
    );
  };

  const handleDeleteBranch = (branchId: string) => {
    setBranches((prev) => prev.filter((b) => b.id !== branchId));
  };

  const handleImportGridToWarRoom = (payload: ParsedGridPayload) => {
    const importedGames: GameDraftState[] = [1, 2, 3, 4, 5].map((gn) => {
      const bans = payload.extractedBans.filter((b) => b.gameNumber === gn);
      const picks = payload.extractedPicks.filter((p) => p.gameNumber === gn);

      const actions: DraftAction[] = [];
      let bBanIdx = 0;
      let rBanIdx = 0;
      let bPickIdx = 0;
      let rPickIdx = 0;

      const blueBans = bans.filter((b) => b.side === 'BLUE');
      const redBans = bans.filter((b) => b.side === 'RED');
      const bluePicks = picks.filter((p) => p.side === 'BLUE');
      const redPicks = picks.filter((p) => p.side === 'RED');

      for (const spec of TOURNAMENT_DRAFT_ORDER) {
        let champId: string | undefined;
        if (spec.type === 'BAN' && spec.side === 'BLUE') {
          champId = blueBans[bBanIdx++]?.champion;
        } else if (spec.type === 'BAN' && spec.side === 'RED') {
          champId = redBans[rBanIdx++]?.champion;
        } else if (spec.type === 'PICK' && spec.side === 'BLUE') {
          champId = bluePicks[bPickIdx++]?.champion;
        } else {
          champId = redPicks[rPickIdx++]?.champion;
        }
        if (champId) {
          actions.push({
            stepIndex: spec.stepIndex,
            side: spec.side,
            type: spec.type,
            championId: champId,
          });
        }
      }

      const matchedSummary = payload.rawMatches.find((m) =>
        m.id.endsWith(`-G${gn}`)
      );

      return {
        gameNumber: gn,
        blueTeamId: gn % 2 === 1 ? 'c9' : opponentId,
        redTeamId: gn % 2 === 1 ? opponentId : 'c9',
        actions,
        winner: matchedSummary
          ? matchedSummary.result === 'WIN'
            ? 'BLUE'
            : 'RED'
          : null,
      };
    });

    setGames(importedGames);
    const nextOpenGame = Math.min(5, Math.max(1, payload.gamesCount + 1));
    setActiveGameNumber(nextOpenGame);
    setActiveTab('DRAFT');
  };

  const dossierMarkdown = useMemo(
    () =>
      buildCoachingDossierMarkdown({
        blueTeam: primaryTeam,
        redTeam: opponentTeam,
        games,
        activeGameNumber,
        mode: fearlessMode,
        playbookNotes,
      }),
    [primaryTeam, opponentTeam, games, activeGameNumber, fearlessMode, playbookNotes]
  );

  const handleExportDossier = () => {
    const blob = new Blob([dossierMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DraftForge-C9-vs-${opponentTeam.tag}-G${activeGameNumber}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddPlaybookNote = (note: Omit<PlaybookNote, 'id'>) => {
    setPlaybookNotes((prev) => [{ ...note, id: `pb-${Date.now()}` }, ...prev]);
  };

  const handleDeletePlaybookNote = (id: string) => {
    setPlaybookNotes((prev) => prev.filter((n) => n.id !== id));
  };

  const navItems: { id: ActiveTab; label: string; icon: typeof Swords }[] = [
    { id: 'DRAFT', label: 'Fearless Draft', icon: Swords },
    { id: 'SCOUTING', label: 'Macro Scouting', icon: MapIcon },
    { id: 'GRID', label: 'GRID Data Hub', icon: Database },
    { id: 'PLAYBOOK', label: 'Coaching Playbook', icon: BookOpen },
  ];

  return (
    <div className="min-h-screen text-[#F0E6D2] flex flex-col">
      <a
        href="#main-workspace"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[2px] focus:bg-[#C8AA6E] focus:px-3 focus:py-2 focus:text-xs focus:font-bold focus:text-[#010A13]"
      >
        Skip to main workspace
      </a>

      {/* Hextech Runeterra Top Broadcast Header */}
      <header className="sticky top-0 z-30 border-b border-[#785A28]/70 bg-[#010A13]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          {/* Hextech Crest Brand Identity */}
          <div className="flex items-center gap-3">
            <div className="hex-chamfer flex h-9 w-9 items-center justify-center border border-[#C8AA6E] bg-gradient-to-b from-[#162944] to-[#091428] font-display text-xs font-extrabold tracking-wider text-[#C8AA6E] shadow-[inset_0_0_10px_rgba(200,170,110,0.2)]">
              C9
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-sm font-bold tracking-wider text-[#F0E6D2]">
                  DraftForge C9
                </h1>
                <span className="rounded-[2px] border border-[#785A28]/70 bg-[#091428] px-1.5 py-0.5 font-mono text-[10px] text-[#C8AA6E]">
                  Patch 15.2
                </span>
              </div>
              <p className="text-[11px] text-[#A09B8C]">
                Runeterra Hextech Fearless Draft &amp; Macro War Room
              </p>
            </div>
          </div>

          {/* Primary Workspace Tabs */}
          <nav className="flex flex-wrap items-center gap-1" aria-label="Main workspace">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-[2px] px-3 py-1.5 font-display text-xs font-bold tracking-wide transition-colors ${
                    isActive
                      ? 'border border-[#C8AA6E] bg-gradient-to-b from-[#C89B3C]/22 to-[#785A28]/15 text-[#F0E6D2] shadow-[inset_0_-2px_0_#C8AA6E]'
                      : 'border border-transparent text-[#A09B8C] hover:bg-[#091428] hover:text-[#F0E6D2]'
                  }`}
                >
                  <Icon
                    className={`h-3.5 w-3.5 ${
                      isActive ? 'text-[#C8AA6E]' : 'text-[#785A28]'
                    }`}
                  />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Right Opponent & Export Controls */}
          <div className="flex items-center gap-2">
            <label htmlFor="global-opponent" className="sr-only">
              Select Opponent
            </label>
            <select
              id="global-opponent"
              value={opponentId}
              onChange={(e) => handleSelectOpponent(e.target.value)}
              className="rounded-[2px] border border-[#785A28]/80 bg-[#091428] px-2.5 py-1.5 text-xs font-medium text-[#F0E6D2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8AA6E]"
            >
              {TEAM_PROFILES.filter((t) => t.id !== 'c9').map((t) => (
                <option key={t.id} value={t.id}>
                  vs {t.name} ({t.tag})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleExportDossier}
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#C8AA6E]/70 bg-[#091428] px-2.5 py-1.5 text-xs font-semibold text-[#C8AA6E] transition-colors hover:bg-[#C89B3C]/20 hover:text-[#F0E6D2]"
              title="Download full Markdown scouting & Fearless Draft brief"
            >
              <Download className="h-3.5 w-3.5" />
              Brief
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main id="main-workspace" className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-4">
        {activeTab === 'DRAFT' && (
          <DraftWarRoom
            games={games}
            activeGameNumber={activeGameNumber}
            seriesFormat={seriesFormat}
            fearlessMode={fearlessMode}
            activePreset={activePreset}
            teamsById={teamsById}
            branches={branches}
            onSelectGame={setActiveGameNumber}
            onChangeFormat={handleChangeFormat}
            onChangeMode={setFearlessMode}
            onApplyPreset={handleApplyPreset}
            onSwapSides={handleSwapSides}
            onDraftChampion={handleDraftChampion}
            onAutoFinishGame={handleAutoFinishGame}
            onReassignRole={handleReassignRole}
            onUndoLast={handleUndoLast}
            onResetGame={handleResetGame}
            onSetWinner={handleSetWinner}
            onSaveBranch={handleSaveBranch}
            onLoadBranch={handleLoadBranch}
            onDeleteBranch={handleDeleteBranch}
          />
        )}

        {activeTab === 'SCOUTING' && (
          <MacroScoutingView
            primaryTeam={primaryTeam}
            opponentTeam={opponentTeam}
            allTeams={TEAM_PROFILES}
            onSelectOpponent={handleSelectOpponent}
            games={games}
            activeGameNumber={activeGameNumber}
            fearlessMode={fearlessMode}
          />
        )}

        {activeTab === 'GRID' && (
          <GridDataHubView
            onImportSeriesToWarRoom={handleImportGridToWarRoom}
            onExportDossier={handleExportDossier}
          />
        )}

        {activeTab === 'PLAYBOOK' && (
          <CoachingPlaybookView
            notes={playbookNotes}
            onAddNote={handleAddPlaybookNote}
            onDeleteNote={handleDeletePlaybookNote}
            onExportDossier={handleExportDossier}
            dossierMarkdown={dossierMarkdown}
          />
        )}
      </main>

      {/* Hextech Engraved Footer */}
      <footer className="border-t border-[#463714]/70 bg-[#010A13]/95 px-4 py-2.5">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 text-[11px] text-[#6C6A61]">
          <span>
            DraftForge C9 · Cloud9 × JetBrains Sky&apos;s The Limit Hackathon 2026 (Category 2: League of Legends)
          </span>
          <span className="font-mono text-[#785A28]">
            Curated Patch 15.2 Sample · Upload Live GRID JSON/JSONL · MIT Licensed
          </span>
        </div>
      </footer>
    </div>
  );
}
