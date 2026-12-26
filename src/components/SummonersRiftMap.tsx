import { useEffect, useState } from 'react';
import { Clock, Pause, Play } from 'lucide-react';
import type { MapEventPoint } from '../types/esports';

interface SummonersRiftMapProps {
  blueTag: string;
  redTag: string;
  blueEvents: MapEventPoint[];
  redEvents: MapEventPoint[];
}

type LayerFilter = 'ALL' | 'JUNGLE_GANK' | 'OBJECTIVE_SETUP' | 'WARD_VISION' | 'FIRST_BLOOD';

export function SummonersRiftMap({
  blueTag,
  redTag,
  blueEvents,
  redEvents,
}: SummonersRiftMapProps) {
  const [layer, setLayer] = useState<LayerFilter>('ALL');
  const [clockMin, setClockMin] = useState<number>(14);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [selectedEvent, setSelectedEvent] = useState<MapEventPoint | null>(
    blueEvents[0] ?? redEvents[0] ?? null
  );

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setClockMin((prev) => (prev >= 14 ? 2 : Number((prev + 0.5).toFixed(1))));
    }, 320);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const combined = [
    ...blueEvents.map((e) => ({ ...e, teamTag: blueTag, dotColor: '#0AC8B9' })),
    ...redEvents.map((e) => ({ ...e, teamTag: redTag, dotColor: '#D13639' })),
  ].filter((e) => (layer === 'ALL' ? true : e.type === layer) && e.minute <= clockMin + 0.25);

  const phaseLabel =
    clockMin < 4.5
      ? '03:30 RIVER / SCUTTLE PATHING'
      : clockMin < 8.5
      ? '06:00 VOIDGRUBS vs FIRST DRAGON'
      : '14:00 RIFT HERALD & PLATE TEMPO';

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['ALL', 'All Layers'],
              ['OBJECTIVE_SETUP', 'Objectives'],
              ['JUNGLE_GANK', '3:30 Path / Ganks'],
              ['WARD_VISION', 'Vision Wards'],
              ['FIRST_BLOOD', 'Skirmishes'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setLayer(key)}
              className={`rounded-[2px] px-2.5 py-1 text-xs font-medium transition-colors ${
                layer === key
                  ? 'border border-[#C8AA6E] bg-[#C89B3C]/20 text-[#F0E6D2]'
                  : 'border border-[#463714] bg-[#010A13] text-[#A09B8C] hover:border-[#785A28] hover:text-[#F0E6D2]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 text-xs text-[#A09B8C]">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rotate-45 bg-[#0AC8B9]" />
            {blueTag}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rotate-45 bg-[#D13639]" />
            {redTag}
          </span>
        </div>
      </div>

      {/* Interactive 0:00 -> 14:00 Macro Timeline Scrubber */}
      <div className="hex-recessed rounded-[2px] px-3 py-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (!isPlaying && clockMin >= 14) setClockMin(2);
                setIsPlaying((v) => !v);
              }}
              className="hex-btn-gold inline-flex items-center gap-1.5 rounded-[2px] px-2.5 py-1 font-mono text-[11px] font-bold"
            >
              {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              {isPlaying ? 'Pause 0–14m' : 'Play 0–14m Tempo'}
            </button>
            <div className="flex items-center gap-1.5 font-mono text-xs text-[#F0E6D2] tabular-nums">
              <Clock className="h-3.5 w-3.5 text-[#C8AA6E]" />
              <span className="font-bold text-[#E8B956]">
                {String(Math.floor(clockMin)).padStart(2, '0')}:
                {clockMin % 1 >= 0.5 ? '30' : '00'}
              </span>
              <span className="text-[10px] text-[#A09B8C]">({combined.length} events)</span>
            </div>
          </div>
          <span className="font-mono text-[10px] font-semibold text-[#0AC8B9]">
            {phaseLabel}
          </span>
        </div>
        <input
          type="range"
          aria-label="Macro timeline minute scrubber"
          min={2}
          max={14}
          step={0.5}
          value={clockMin}
          onChange={(e) => {
            setIsPlaying(false);
            setClockMin(Number(e.target.value));
          }}
          className="h-1.5 w-full cursor-pointer accent-[#C8AA6E]"
        />
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_240px]">
        {/* Runeterra Hextech Cartography SVG Summoner's Rift */}
        <div className="relative aspect-square w-full max-w-[440px] mx-auto overflow-hidden rounded-[2px] border border-[#785A28]/80 bg-[#040C16] shadow-[inset_0_0_30px_rgba(0,0,0,0.7)]">
          <svg
            viewBox="0 0 100 100"
            className="h-full w-full"
            role="img"
            aria-label="Summoner's Rift early macro tactical heatmap"
          >
            {/* Runeterra Forest / Stone Backdrop */}
            <rect x="0" y="0" width="100" height="100" fill="#050F1A" />

            {/* Subtle Engraved Brass Cartography Grid */}
            {[20, 40, 60, 80].map((v) => (
              <g key={v} opacity="0.18">
                <line x1={v} y1="0" x2={v} y2="100" stroke="#785A28" strokeWidth="0.3" />
                <line x1="0" y1={v} x2="100" y2={v} stroke="#785A28" strokeWidth="0.3" />
              </g>
            ))}

            {/* River Diagonal (Arcane Teal Water) */}
            <path
              d="M 18 14 Q 36 32, 50 50 Q 64 68, 82 86"
              fill="none"
              stroke="#0A2B36"
              strokeWidth="7.5"
              strokeLinecap="round"
            />
            <path
              d="M 18 14 Q 36 32, 50 50 Q 64 68, 82 86"
              fill="none"
              stroke="#0AC8B9"
              strokeWidth="0.9"
              strokeDasharray="1.8 1.8"
              opacity="0.45"
            />

            {/* Top / Bot / Mid Lanes (Stone Roadways) */}
            <path
              d="M 10 82 L 10 14 Q 10 10, 14 10 L 82 10"
              fill="none"
              stroke="#1E2733"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            <path
              d="M 18 90 L 86 90 Q 90 90, 90 86 L 90 18"
              fill="none"
              stroke="#1E2733"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            <path
              d="M 16 84 L 84 16"
              fill="none"
              stroke="#242E3B"
              strokeWidth="4.0"
              strokeLinecap="round"
            />

            {/* Blue (Arcane) & Red (Noxus) Nexus Citadels */}
            <polygon points="0,78 22,100 0,100" fill="#0AC8B9" opacity="0.16" />
            <circle cx="9" cy="91" r="4.2" fill="#0AC8B9" stroke="#C8AA6E" strokeWidth="0.7" opacity="0.9" />
            <text x="15" y="96" fontSize="3.0" fill="#0AC8B9" fontFamily="JetBrains Mono">
              BLUE
            </text>

            <polygon points="100,22 78,0 100,0" fill="#D13639" opacity="0.18" />
            <circle cx="91" cy="9" r="4.2" fill="#D13639" stroke="#C8AA6E" strokeWidth="0.7" opacity="0.9" />
            <text x="72" y="7" fontSize="3.0" fill="#E85B5E" fontFamily="JetBrains Mono">
              RED
            </text>

            {/* Objective Pits: Voidgrubs/Baron & Dragon (Burnished Gold Rings) */}
            <circle cx="33" cy="29" r="5" fill="#0D1929" stroke="#C8AA6E" strokeWidth="0.7" strokeDasharray="1.4 1" />
            <text x="33" y="21.5" textAnchor="middle" fontSize="2.5" fill="#C8AA6E" fontFamily="JetBrains Mono">
              GRUBS / BARON
            </text>

            <circle cx="67" cy="71" r="5" fill="#0D1929" stroke="#C8AA6E" strokeWidth="0.7" strokeDasharray="1.4 1" />
            <text x="67" y="81.5" textAnchor="middle" fontSize="2.5" fill="#C8AA6E" fontFamily="JetBrains Mono">
              DRAGON PIT
            </text>

            {/* Jungle Pathing Vectors */}
            <path
              d="M 28 74 Q 24 52, 26 24"
              fill="none"
              stroke="#0AC8B9"
              strokeWidth="0.8"
              strokeDasharray="1.8 1.2"
              opacity="0.55"
            />
            <path
              d="M 72 26 Q 76 50, 74 76"
              fill="none"
              stroke="#D13639"
              strokeWidth="0.8"
              strokeDasharray="1.8 1.2"
              opacity="0.55"
            />

            {/* Plotted Tactical Event Hotspots */}
            {combined.map((pt) => {
              const isSelected = selectedEvent?.id === pt.id;
              const radius = 2.1 + (pt.frequency / 100) * 2.1;
              return (
                <g
                  key={pt.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`${pt.teamTag} at ${pt.minute} minutes: ${pt.label} (${pt.frequency}% frequency)`}
                  onClick={() => setSelectedEvent(pt)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedEvent(pt);
                    }
                  }}
                  className="cursor-pointer focus-visible:outline-none"
                >
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={radius + 2.8}
                    fill={pt.dotColor}
                    opacity={isSelected ? 0.36 : 0.14}
                  />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={radius}
                    fill={pt.dotColor}
                    stroke={isSelected ? '#F0E6D2' : '#010A13'}
                    strokeWidth={isSelected ? 0.9 : 0.5}
                  />
                  <text
                    x={pt.x}
                    y={pt.y + 0.9}
                    textAnchor="middle"
                    fontSize="2.2"
                    fontWeight="700"
                    fill="#010A13"
                    fontFamily="JetBrains Mono"
                  >
                    {Math.round(pt.minute)}m
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Event Inspector Side Panel */}
        <div className="flex flex-col gap-2">
          <div className="hex-recessed rounded-[2px] p-3">
            <div className="font-display text-xs font-bold text-[#C8AA6E]">
              Selected Tactical Node
            </div>
            {selectedEvent ? (
              <div className="mt-2 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-[#E8B956]">
                    {selectedEvent.minute.toFixed(1)} min mark
                  </span>
                  <span className="rounded-[2px] border border-[#463714] bg-[#091428] px-1.5 py-0.5 font-mono text-[11px] text-[#F0E6D2] tabular-nums">
                    {selectedEvent.frequency}% freq
                  </span>
                </div>
                <p className="text-sm font-semibold text-[#F0E6D2] leading-snug">
                  {selectedEvent.label}
                </p>
                <div className="text-xs text-[#A09B8C]">
                  Layer:{' '}
                  <span className="text-[#F0E6D2]">
                    {selectedEvent.type.replace('_', ' ')}
                  </span>
                </div>
              </div>
            ) : (
              <p className="mt-2 text-xs text-[#6C6A61]">
                Click any hotspot on the Rift map.
              </p>
            )}
          </div>

          <div className="flex-1 space-y-1.5 overflow-y-auto max-h-[290px] pr-1">
            {combined.map((ev) => {
              const active = selectedEvent?.id === ev.id;
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => setSelectedEvent(ev)}
                  className={`w-full rounded-[2px] border px-2.5 py-2 text-left transition-colors ${
                    active
                      ? 'border-[#C8AA6E] bg-[#12223B]'
                      : 'border-[#463714]/70 bg-[#010A13] hover:border-[#785A28]'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span
                      className="font-mono font-semibold"
                      style={{ color: ev.dotColor }}
                    >
                      {ev.teamTag} · {ev.minute.toFixed(1)}m
                    </span>
                    <span className="font-mono text-[#A09B8C] tabular-nums">
                      {ev.frequency}%
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-xs text-[#F0E6D2]">
                    {ev.label}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
