import type { CompositionMetrics } from '../types/esports';

interface DraftMatchupCurveProps {
  blueTag: string;
  redTag: string;
  blueMetrics: CompositionMetrics;
  redMetrics: CompositionMetrics;
  blueCount: number;
  redCount: number;
}

/**
 * Real-time Head-to-Head SVG Power Curve & Win Condition Analyzer.
 * Plots Early (0–15m), Mid (15–28m), and Late (28m+) teamfight curves
 * plus Engage vs Peel differential so coaches never have to dart eyes left/right.
 */
export function DraftMatchupCurve({
  blueTag,
  redTag,
  blueMetrics,
  redMetrics,
  blueCount,
  redCount,
}: DraftMatchupCurveProps) {
  const hasData = blueCount > 0 || redCount > 0;

  // Map 0..100 score onto SVG y-axis (bottom=64, top=10)
  const yOf = (val: number) => Math.round(64 - (Math.min(100, Math.max(0, val)) / 100) * 52);

  const xs = [18, 120, 222];
  const bluePts = [
    `${xs[0]},${yOf(blueMetrics.earlyPower)}`,
    `${xs[1]},${yOf(blueMetrics.midPower)}`,
    `${xs[2]},${yOf(blueMetrics.latePower)}`,
  ];
  const redPts = [
    `${xs[0]},${yOf(redMetrics.earlyPower)}`,
    `${xs[1]},${yOf(redMetrics.midPower)}`,
    `${xs[2]},${yOf(redMetrics.latePower)}`,
  ];

  // Determine strongest win-condition window
  const deltas = [
    { window: '0–15m Early Skirmish', delta: blueMetrics.earlyPower - redMetrics.earlyPower },
    { window: '15–28m Mid Objectives', delta: blueMetrics.midPower - redMetrics.midPower },
    { window: '28m+ Late Teamfights', delta: blueMetrics.latePower - redMetrics.latePower },
  ];

  const strongestBlue = [...deltas].sort((a, b) => b.delta - a.delta)[0];
  const strongestRed = [...deltas].sort((a, b) => a.delta - b.delta)[0];

  const calloutText = !hasData
    ? 'Lock champions to project Blue vs Red power spike curves.'
    : strongestBlue.delta >= 4
    ? `${blueTag} holds +${strongestBlue.delta} power edge in ${strongestBlue.window}; ${redTag} peaks best in ${strongestRed.window}.`
    : strongestRed.delta <= -4
    ? `${redTag} holds +${Math.abs(strongestRed.delta)} power edge in ${strongestRed.window}; ${blueTag} must force tempo in ${strongestBlue.window}.`
    : `Even power curve across phases — execution around Voidgrubs (6:00) & Dragon 2 decides tempo.`;

  const clashBars = [
    { label: 'Engage', a: blueMetrics.engage, b: redMetrics.engage },
    { label: 'Peel', a: blueMetrics.peel, b: redMetrics.peel },
    { label: 'Waveclear', a: blueMetrics.waveclear, b: redMetrics.waveclear },
  ];

  return (
    <div className="hex-panel rounded-[3px] p-3.5">
      <div className="grid grid-cols-1 items-center gap-4 lg:grid-cols-[260px_1fr_240px]">
        {/* Dual-Line Power Spike SVG Chart */}
        <div className="hex-recessed rounded-[2px] px-3 py-2">
          <div className="mb-1 flex items-center justify-between text-[11px]">
            <span className="font-display font-bold text-[#C8AA6E]">
              Power Spike Curve
            </span>
            <div className="flex items-center gap-2 font-mono text-[10px]">
              <span className="text-[#0AC8B9] font-semibold">{blueTag}</span>
              <span className="text-[#6C6A61]">vs</span>
              <span className="text-[#E85B5E] font-semibold">{redTag}</span>
            </div>
          </div>
          <svg
            viewBox="0 0 240 80"
            className="h-[78px] w-full"
            role="img"
            aria-label="Blue versus Red composition power curve across early, mid, and late game"
          >
            {/* Horizontal grid lines */}
            {[20, 42, 64].map((y) => (
              <line
                key={y}
                x1="12"
                y1={y}
                x2="228"
                y2={y}
                stroke="#463714"
                strokeWidth="0.7"
                strokeDasharray="2 2"
                opacity="0.65"
              />
            ))}

            {/* Curves */}
            {blueCount > 0 && (
              <>
                <polyline
                  fill="none"
                  stroke="#0AC8B9"
                  strokeWidth="2.2"
                  points={bluePts.join(' ')}
                />
                {bluePts.map((pt, idx) => {
                  const [cx, cy] = pt.split(',').map(Number);
                  return (
                    <circle
                      key={`b-${idx}`}
                      cx={cx}
                      cy={cy}
                      r="3.2"
                      fill="#0AC8B9"
                      stroke="#010A13"
                      strokeWidth="1"
                    />
                  );
                })}
              </>
            )}

            {redCount > 0 && (
              <>
                <polyline
                  fill="none"
                  stroke="#D13639"
                  strokeWidth="2.2"
                  points={redPts.join(' ')}
                />
                {redPts.map((pt, idx) => {
                  const [cx, cy] = pt.split(',').map(Number);
                  return (
                    <circle
                      key={`r-${idx}`}
                      cx={cx}
                      cy={cy}
                      r="3.2"
                      fill="#D13639"
                      stroke="#010A13"
                      strokeWidth="1"
                    />
                  );
                })}
              </>
            )}

            {/* X-axis window labels */}
            <text x="18" y="77" textAnchor="middle" fontSize="8.5" fill="#A09B8C" fontFamily="JetBrains Mono">
              0–15m
            </text>
            <text x="120" y="77" textAnchor="middle" fontSize="8.5" fill="#A09B8C" fontFamily="JetBrains Mono">
              15–28m
            </text>
            <text x="222" y="77" textAnchor="middle" fontSize="8.5" fill="#A09B8C" fontFamily="JetBrains Mono">
              28m+
            </text>
          </svg>
        </div>

        {/* Win Condition Callout */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-xs font-bold tracking-wide text-[#F0E6D2]">
              Live Matchup Win-Condition Read
            </span>
            <span className="rounded-[2px] border border-[#0AC8B9]/40 bg-[#0AC8B9]/10 px-1.5 py-0.5 font-mono text-[10px] text-[#0AC8B9]">
              {blueTag}: {blueMetrics.archetype}
            </span>
            <span className="rounded-[2px] border border-[#D13639]/45 bg-[#D13639]/12 px-1.5 py-0.5 font-mono text-[10px] text-[#E85B5E]">
              {redTag}: {redMetrics.archetype}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-[#F0E6D2]/90">
            {calloutText}
          </p>
          <div className="flex flex-wrap gap-3 font-mono text-[11px] text-[#A09B8C] tabular-nums">
            <span>
              Early Δ:{' '}
              <strong
                className={
                  blueMetrics.earlyPower >= redMetrics.earlyPower
                    ? 'text-[#0AC8B9]'
                    : 'text-[#E85B5E]'
                }
              >
                {blueMetrics.earlyPower - redMetrics.earlyPower >= 0 ? '+' : ''}
                {blueMetrics.earlyPower - redMetrics.earlyPower}
              </strong>
            </span>
            <span>
              Mid Δ:{' '}
              <strong
                className={
                  blueMetrics.midPower >= redMetrics.midPower
                    ? 'text-[#0AC8B9]'
                    : 'text-[#E85B5E]'
                }
              >
                {blueMetrics.midPower - redMetrics.midPower >= 0 ? '+' : ''}
                {blueMetrics.midPower - redMetrics.midPower}
              </strong>
            </span>
            <span>
              Late Δ:{' '}
              <strong
                className={
                  blueMetrics.latePower >= redMetrics.latePower
                    ? 'text-[#0AC8B9]'
                    : 'text-[#E85B5E]'
                }
              >
                {blueMetrics.latePower - redMetrics.latePower >= 0 ? '+' : ''}
                {blueMetrics.latePower - redMetrics.latePower}
              </strong>
            </span>
          </div>
        </div>

        {/* Head-to-Head Clash Vectors */}
        <div className="space-y-2">
          {clashBars.map((bar) => (
            <div key={bar.label}>
              <div className="mb-0.5 flex items-center justify-between text-[11px]">
                <span className="font-mono font-semibold text-[#0AC8B9] tabular-nums">
                  {bar.a}
                </span>
                <span className="text-[#A09B8C]">{bar.label}</span>
                <span className="font-mono font-semibold text-[#E85B5E] tabular-nums">
                  {bar.b}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1">
                <div className="flex h-1.5 justify-end overflow-hidden rounded-l bg-[#010A13] border border-[#463714]/50">
                  <div
                    className="h-full bg-[#0AC8B9] transition-[width] duration-300"
                    style={{ width: `${bar.a}%` }}
                  />
                </div>
                <div className="flex h-1.5 justify-start overflow-hidden rounded-r bg-[#010A13] border border-[#463714]/50">
                  <div
                    className="h-full bg-[#D13639] transition-[width] duration-300"
                    style={{ width: `${bar.b}%` }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
