import { useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  FileJson,
  Play,
  Upload,
} from 'lucide-react';
import type { ParsedGridPayload } from '../types/esports';
import { CHAMPION_MAP } from '../data/champions';
import {
  SAMPLE_GRID_EVENTS_JSONL,
  SAMPLE_GRID_SERIES_STATE_JSON,
  parseGridEsportsData,
} from '../engine/gridParser';

interface GridDataHubViewProps {
  onImportSeriesToWarRoom: (payload: ParsedGridPayload) => void;
  onExportDossier: () => void;
}

export function GridDataHubView({
  onImportSeriesToWarRoom,
  onExportDossier,
}: GridDataHubViewProps) {
  const [rawText, setRawText] = useState(SAMPLE_GRID_SERIES_STATE_JSON);
  const [parsed, setParsed] = useState<ParsedGridPayload | null>(() =>
    parseGridEsportsData(SAMPLE_GRID_SERIES_STATE_JSON)
  );
  const [error, setError] = useState<string | null>(null);
  const [pushedBanner, setPushedBanner] = useState<string | null>(null);

  const handleParse = (content: string) => {
    setRawText(content);
    setPushedBanner(null);
    try {
      const result = parseGridEsportsData(content);
      setParsed(result);
      setError(null);
    } catch (err) {
      setParsed(null);
      setError(err instanceof Error ? err.message : 'Unable to parse GRID payload');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      handleParse(text);
    };
    reader.readAsText(file);
  };

  const handlePushToDraft = () => {
    if (!parsed) return;
    onImportSeriesToWarRoom(parsed);
    setPushedBanner(
      `Loaded ${parsed.gamesCount} parsed game(s) from ${parsed.seriesId} into the Fearless Draft War Room.`
    );
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <section className="hex-panel flex flex-wrap items-center justify-between gap-3 rounded-[3px] px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="hex-chamfer flex h-9 w-9 items-center justify-center border border-[#C8AA6E] bg-[#091428] text-[#C8AA6E]">
            <Database className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-[#F0E6D2]">
              GRID Esports Data Ingestion &amp; Normalization Pipeline
            </h2>
            <p className="text-xs text-[#A09B8C]">
              Supports official GRID Series State API (JSON) and Series Events API (JSONL) for League of Legends drafts and objective telemetry.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onExportDossier}
          className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#C8AA6E]/70 bg-[#091428] px-3 py-1.5 text-xs font-semibold text-[#C8AA6E] transition-colors hover:bg-[#C89B3C]/20 hover:text-[#F0E6D2]"
        >
          <Download className="h-3.5 w-3.5" />
          Export Scouting Dossier (.md)
        </button>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Left: Upload / Raw Payload Editor */}
        <section className="hex-panel flex flex-col rounded-[3px] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-[#F0E6D2]">
              1. Input GRID Payload (.json / .jsonl)
            </h3>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleParse(SAMPLE_GRID_SERIES_STATE_JSON)}
                className="rounded-[2px] border border-[#463714] bg-[#010A13] px-2.5 py-1 text-xs text-[#0AC8B9] hover:border-[#0AC8B9]"
              >
                Load Series State JSON
              </button>
              <button
                type="button"
                onClick={() => handleParse(SAMPLE_GRID_EVENTS_JSONL)}
                className="rounded-[2px] border border-[#463714] bg-[#010A13] px-2.5 py-1 text-xs text-[#E8B956] hover:border-[#C8AA6E]"
              >
                Load Events JSONL
              </button>
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-[2px] border border-[#C8AA6E]/60 bg-[#C89B3C]/15 px-2.5 py-1 text-xs font-medium text-[#F0E6D2] hover:bg-[#C89B3C]/25">
                <Upload className="h-3 w-3 text-[#C8AA6E]" />
                Upload File
                <input
                  type="file"
                  accept=".json,.jsonl,.txt"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <textarea
            value={rawText}
            onChange={(e) => handleParse(e.target.value)}
            rows={18}
            spellCheck={false}
            aria-label="GRID JSON or JSONL payload input"
            className="w-full flex-1 rounded-[2px] border border-[#463714] bg-[#010A13] p-3 font-mono text-[11px] leading-relaxed text-[#F0E6D2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8AA6E]"
          />

          {error && (
            <div className="rounded-[2px] border border-[#D13639]/60 bg-[#D13639]/12 px-3 py-2 text-xs text-[#E85B5E]">
              {error}
            </div>
          )}
        </section>

        {/* Right: Normalized Output Preview */}
        <section className="hex-panel flex flex-col rounded-[3px] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-[#F0E6D2]">
              2. Parsed Series Telemetry &amp; Draft Extraction
            </h3>
            {parsed && (
              <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#0AC8B9]/50 bg-[#0AC8B9]/12 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0AC8B9]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {parsed.format}
              </span>
            )}
          </div>

          {parsed ? (
            <>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                <div className="hex-recessed col-span-2 rounded-[2px] p-2.5">
                  <div className="text-[11px] text-[#A09B8C]">Series ID</div>
                  <div
                    title={parsed.seriesId}
                    className="mt-0.5 truncate font-mono text-xs font-semibold text-[#F0E6D2]"
                  >
                    {parsed.seriesId}
                  </div>
                </div>
                <div className="hex-recessed rounded-[2px] p-2.5">
                  <div className="text-[11px] text-[#A09B8C]">Games</div>
                  <div className="mt-0.5 font-mono text-xs font-semibold text-[#0AC8B9] tabular-nums">
                    {parsed.gamesCount}
                  </div>
                </div>
                <div className="hex-recessed rounded-[2px] p-2.5">
                  <div className="text-[11px] text-[#A09B8C]">Picks</div>
                  <div className="mt-0.5 font-mono text-xs font-semibold text-[#E8B956] tabular-nums">
                    {parsed.extractedPicks.length}
                  </div>
                </div>
                <div className="hex-recessed rounded-[2px] p-2.5">
                  <div className="text-[11px] text-[#A09B8C]">Objectives</div>
                  <div className="mt-0.5 font-mono text-xs font-semibold text-[#C8AA6E] tabular-nums">
                    {parsed.extractedObjectives.length}
                  </div>
                </div>
              </div>

              <div className="hex-recessed rounded-[2px] p-3">
                <div className="font-display text-xs font-bold text-[#F0E6D2]">
                  {parsed.tournamentName}
                </div>
                <div className="mt-1 text-xs text-[#A09B8C]">
                  Teams detected: {parsed.teams.join(' vs ') || 'None'}
                </div>
              </div>

              {/* Extracted Draft Preview */}
              <div className="hex-recessed flex-1 overflow-y-auto max-h-[250px] space-y-2 rounded-[2px] p-3">
                <div className="flex items-center gap-1.5 font-display text-xs font-bold text-[#C8AA6E]">
                  <FileJson className="h-3.5 w-3.5" />
                  Extracted Picks &amp; Objective Timeline
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {parsed.extractedPicks.map((p, idx) => {
                    const c = CHAMPION_MAP.get(p.champion);
                    return (
                      <span
                        key={`${p.gameNumber}-${p.champion}-${idx}`}
                        className={`rounded-[2px] border px-2 py-0.5 font-mono text-[11px] ${
                          p.side === 'BLUE'
                            ? 'border-[#0AC8B9]/45 bg-[#0AC8B9]/10 text-[#0AC8B9]'
                            : 'border-[#D13639]/50 bg-[#D13639]/12 text-[#E85B5E]'
                        }`}
                      >
                        G{p.gameNumber} {c?.name ?? p.champion}
                      </span>
                    );
                  })}
                </div>

                {parsed.extractedObjectives.length > 0 && (
                  <div className="mt-2 border-t border-[#463714]/60 pt-2 space-y-1">
                    {parsed.extractedObjectives.map((obj, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between font-mono text-[11px] text-[#A09B8C]"
                      >
                        <span>
                          G{obj.gameNumber} · {obj.minute}m —{' '}
                          <span className="text-[#F0E6D2]">{obj.type}</span>
                        </span>
                        <span className="text-[#C8AA6E]">{obj.team}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handlePushToDraft}
                className="hex-btn-gold inline-flex w-full items-center justify-center gap-2 rounded-[2px] px-4 py-2.5 font-display text-xs font-bold tracking-wide"
              >
                <Play className="h-4 w-4" />
                Sync Parsed GRID Series into Fearless War Room
              </button>

              {pushedBanner && (
                <div className="rounded-[2px] border border-[#0AC8B9]/50 bg-[#0AC8B9]/12 px-3 py-2 text-xs text-[#0AC8B9]">
                  {pushedBanner}
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center rounded-[2px] border border-dashed border-[#463714] bg-[#010A13] p-6 text-xs text-[#A09B8C]">
              Fix JSON/JSONL syntax on the left or load an official GRID sample payload.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
