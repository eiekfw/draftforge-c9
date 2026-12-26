import { useEffect, useState } from 'react';
import { GitCompareArrows, RotateCcw, Trash2 } from 'lucide-react';
import type { SeriesBranch } from '../types/esports';
import { CHAMPION_MAP } from '../data/champions';
import { compareBranches } from '../engine/fearlessEngine';
import { ChampionAvatar } from './ChampionAvatar';

interface BranchDiffPanelProps {
  branches: SeriesBranch[];
  onLoadBranch: (branch: SeriesBranch) => void;
  onDeleteBranch: (branchId: string) => void;
}

export function BranchDiffPanel({
  branches,
  onLoadBranch,
  onDeleteBranch,
}: BranchDiffPanelProps) {
  const [branchAId, setBranchAId] = useState<string>(branches[0]?.id ?? '');
  const [branchBId, setBranchBId] = useState<string>(
    branches[1]?.id ?? branches[0]?.id ?? ''
  );

  useEffect(() => {
    if (branches.length === 0) return;
    if (!branches.some((b) => b.id === branchAId)) {
      setBranchAId(branches[0].id);
    }
    if (!branches.some((b) => b.id === branchBId)) {
      setBranchBId(branches[1]?.id ?? branches[0].id);
    }
  }, [branches, branchAId, branchBId]);

  if (branches.length === 0) {
    return (
      <div className="rounded-[2px] border border-dashed border-[#463714] bg-[#010A13] p-5 text-center text-xs text-[#A09B8C]">
        No what-if draft branches saved yet. Click “Save What-If Branch” below the champion grid to snapshot and compare alternative Blue/Red responses.
      </div>
    );
  }

  const branchA = branches.find((b) => b.id === branchAId) ?? branches[0];
  const branchB =
    branches.find((b) => b.id === branchBId) ?? branches[1] ?? branches[0];
  const canCompare = branches.length >= 2 && branchA.id !== branchB.id;
  const diff = canCompare ? compareBranches(branchA, branchB) : null;

  const formatDelta = (n: number) => `${n >= 0 ? '+' : ''}${n}`;

  return (
    <div className="space-y-3">
      {/* Side-by-Side Diff Comparator */}
      {diff && (
        <div className="rounded-[2px] border border-[#C8AA6E]/55 bg-[#010A13] p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-display text-xs font-bold text-[#C8AA6E]">
              <GitCompareArrows className="h-3.5 w-3.5" />
              Side-by-Side What-If Branch Diff
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <select
                aria-label="Select Branch A to compare"
                value={branchA.id}
                onChange={(e) => setBranchAId(e.target.value)}
                className="max-w-[165px] truncate rounded-[2px] border border-[#0AC8B9]/60 bg-[#091428] px-2 py-1 text-[11px] text-[#F0E6D2]"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    A: {b.name}
                  </option>
                ))}
              </select>
              <span className="font-mono text-[#785A28]">vs</span>
              <select
                aria-label="Select Branch B to compare"
                value={branchB.id}
                onChange={(e) => setBranchBId(e.target.value)}
                className="max-w-[165px] truncate rounded-[2px] border border-[#E8B956]/70 bg-[#091428] px-2 py-1 text-[11px] text-[#F0E6D2]"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    B: {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Two-Column Comp Comparison */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {/* Branch A Card */}
            <div className="rounded-[2px] border border-[#0AC8B9]/40 bg-[#091428] p-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[11px] font-bold text-[#0AC8B9]">
                  A · {diff.branchA.name}
                </span>
                <button
                  type="button"
                  onClick={() => onLoadBranch(diff.branchA)}
                  className="shrink-0 rounded-[2px] border border-[#785A28] px-1.5 py-0.5 text-[10px] text-[#C8AA6E] hover:border-[#C8AA6E] hover:text-[#F0E6D2]"
                >
                  Load A
                </button>
              </div>
              <div className="font-mono text-[10px] text-[#A09B8C] tabular-nums">
                {diff.blueEvalA.archetype} · Syn {diff.blueEvalA.synergyScore} · AD{' '}
                {diff.blueEvalA.physicalPct}% / AP {diff.blueEvalA.magicPct}%
              </div>
              <div className="flex flex-wrap gap-1 pt-0.5">
                {diff.blueOnlyInA.length > 0 ? (
                  diff.blueOnlyInA.map((cid) => {
                    const c = CHAMPION_MAP.get(cid);
                    if (!c) return null;
                    return (
                      <span
                        key={cid}
                        className="inline-flex items-center gap-1 rounded-[2px] border border-[#0AC8B9]/45 bg-[#010A13] pr-1.5 text-[10px] text-[#F0E6D2]"
                      >
                        <ChampionAvatar champion={c} size="xs" />
                        {c.name}
                      </span>
                    );
                  })
                ) : (
                  <span className="text-[10px] text-[#6C6A61]">Identical Blue picks</span>
                )}
              </div>
            </div>

            {/* Branch B Card */}
            <div className="rounded-[2px] border border-[#E8B956]/50 bg-[#091428] p-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[11px] font-bold text-[#E8B956]">
                  B · {diff.branchB.name}
                </span>
                <button
                  type="button"
                  onClick={() => onLoadBranch(diff.branchB)}
                  className="shrink-0 rounded-[2px] border border-[#785A28] px-1.5 py-0.5 text-[10px] text-[#C8AA6E] hover:border-[#C8AA6E] hover:text-[#F0E6D2]"
                >
                  Load B
                </button>
              </div>
              <div className="font-mono text-[10px] text-[#A09B8C] tabular-nums">
                {diff.blueEvalB.archetype} · Syn {diff.blueEvalB.synergyScore} · AD{' '}
                {diff.blueEvalB.physicalPct}% / AP {diff.blueEvalB.magicPct}%
              </div>
              <div className="flex flex-wrap gap-1 pt-0.5">
                {diff.blueOnlyInB.length > 0 ? (
                  diff.blueOnlyInB.map((cid) => {
                    const c = CHAMPION_MAP.get(cid);
                    if (!c) return null;
                    return (
                      <span
                        key={cid}
                        className="inline-flex items-center gap-1 rounded-[2px] border border-[#E8B956]/45 bg-[#010A13] pr-1.5 text-[10px] text-[#F0E6D2]"
                      >
                        <ChampionAvatar champion={c} size="xs" />
                        {c.name}
                      </span>
                    );
                  })
                ) : (
                  <span className="text-[10px] text-[#6C6A61]">Identical Blue picks</span>
                )}
              </div>
            </div>
          </div>

          {/* 5-Axis Win-Condition Radar Chart (Branch A Teal vs Branch B Gold) */}
          <div className="grid grid-cols-1 gap-2.5 border-t border-[#463714]/70 pt-2.5 sm:grid-cols-[170px_1fr] items-center">
            {(() => {
              const axes = [
                {
                  label: 'Early',
                  a: diff.blueEvalA.earlyPower,
                  b: diff.blueEvalB.earlyPower,
                },
                {
                  label: 'Obj',
                  a: diff.blueEvalA.midPower,
                  b: diff.blueEvalB.midPower,
                },
                {
                  label: 'Teamfight',
                  a: Math.round((diff.blueEvalA.engage + diff.blueEvalA.peel) / 2),
                  b: Math.round((diff.blueEvalB.engage + diff.blueEvalB.peel) / 2),
                },
                {
                  label: 'Scaling',
                  a: diff.blueEvalA.latePower,
                  b: diff.blueEvalB.latePower,
                },
                {
                  label: 'Synergy',
                  a: diff.blueEvalA.synergyScore,
                  b: diff.blueEvalB.synergyScore,
                },
              ];
              const cx = 80;
              const cy = 66;
              const rMax = 44;
              const pt = (idx: number, val: number) => {
                const ang = -Math.PI / 2 + (idx * 2 * Math.PI) / axes.length;
                const r = (Math.max(15, Math.min(100, val)) / 100) * rMax;
                return `${(cx + Math.cos(ang) * r).toFixed(1)},${(cy + Math.sin(ang) * r).toFixed(1)}`;
              };
              const polyA = axes.map((ax, i) => pt(i, ax.a)).join(' ');
              const polyB = axes.map((ax, i) => pt(i, ax.b)).join(' ');
              return (
                <svg
                  viewBox="0 0 160 132"
                  className="mx-auto h-[126px] w-[160px]"
                  role="img"
                  aria-label="5-axis win-condition radar comparing Branch A vs Branch B"
                >
                  {[0.35, 0.68, 1].map((frac) => (
                    <polygon
                      key={frac}
                      points={axes.map((_, i) => pt(i, frac * 100)).join(' ')}
                      fill="none"
                      stroke="#463714"
                      strokeWidth="0.8"
                    />
                  ))}
                  {axes.map((ax, i) => {
                    const ang = -Math.PI / 2 + (i * 2 * Math.PI) / axes.length;
                    const lx = cx + Math.cos(ang) * (rMax + 14);
                    const ly = cy + Math.sin(ang) * (rMax + 11) + 2.5;
                    return (
                      <g key={ax.label}>
                        <line
                          x1={cx}
                          y1={cy}
                          x2={cx + Math.cos(ang) * rMax}
                          y2={cy + Math.sin(ang) * rMax}
                          stroke="#463714"
                          strokeWidth="0.7"
                        />
                        <text
                          x={lx}
                          y={ly}
                          textAnchor="middle"
                          fontSize="7.5"
                          fontFamily="JetBrains Mono"
                          fill="#A09B8C"
                        >
                          {ax.label}
                        </text>
                      </g>
                    );
                  })}
                  <polygon
                    points={polyA}
                    fill="rgba(10, 200, 185, 0.24)"
                    stroke="#0AC8B9"
                    strokeWidth="1.6"
                  />
                  <polygon
                    points={polyB}
                    fill="rgba(232, 185, 86, 0.22)"
                    stroke="#E8B956"
                    strokeWidth="1.6"
                  />
                </svg>
              );
            })()}

            {/* Numeric Delta Strip (Branch B minus Branch A) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between font-mono text-[10px] text-[#A09B8C]">
                <span>5-AXIS WIN-CONDITION RADAR</span>
                <span>
                  <span className="text-[#0AC8B9]">■ A</span> vs{' '}
                  <span className="text-[#E8B956]">■ B</span>
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px] tabular-nums sm:grid-cols-4">
                {(
                  [
                    ['Synergy Δ', diff.blueSynergyDelta],
                    ['0–15m Δ', diff.blueEarlyDelta],
                    ['15–28m Δ', diff.blueMidDelta],
                    ['28m+ Δ', diff.blueLateDelta],
                  ] as const
                ).map(([label, delta]) => (
                  <div
                    key={label}
                    className="rounded-[2px] border border-[#463714]/60 bg-[#091428] px-2 py-1 text-center"
                  >
                    <div className="text-[#A09B8C]">{label}</div>
                    <div
                      className={`font-bold ${
                        delta > 0
                          ? 'text-[#0AC8B9]'
                          : delta < 0
                          ? 'text-[#E85B5E]'
                          : 'text-[#F0E6D2]'
                      }`}
                    >
                      {formatDelta(delta)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Saved Branch List */}
      <div className="space-y-1.5 max-h-[165px] overflow-y-auto pr-1">
        {branches.map((br) => (
          <div
            key={br.id}
            className="hex-recessed flex items-center justify-between gap-2 rounded-[2px] px-2.5 py-2"
          >
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-[#F0E6D2]">
                {br.name}
              </div>
              <div className="font-mono text-[10px] text-[#A09B8C]">
                G{br.gameNumber} · {br.actions.length}/20 turns · {br.description}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => onLoadBranch(br)}
                className="inline-flex items-center gap-1 rounded-[2px] border border-[#785A28] bg-[#091428] px-2 py-1 text-[11px] font-medium text-[#C8AA6E] hover:border-[#C8AA6E] hover:text-[#F0E6D2]"
              >
                <RotateCcw className="h-3 w-3" />
                Restore
              </button>
              <button
                type="button"
                onClick={() => onDeleteBranch(br.id)}
                aria-label={`Delete branch ${br.name}`}
                className="rounded-[2px] p-1 text-[#6C6A61] hover:text-[#E85B5E]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
