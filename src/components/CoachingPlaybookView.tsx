import { useState } from 'react';
import { ClipboardCheck, Copy, Download, Plus, Trash2 } from 'lucide-react';
import type { PlaybookNote } from '../types/esports';

interface CoachingPlaybookViewProps {
  notes: PlaybookNote[];
  onAddNote: (note: Omit<PlaybookNote, 'id'>) => void;
  onDeleteNote: (id: string) => void;
  onExportDossier: () => void;
  dossierMarkdown: string;
}

const PHASE_LABELS: Record<PlaybookNote['phase'], string> = {
  DRAFT_PREP: 'Draft Prep',
  LVL1_330: 'Lvl 1 – 3:30 Clear',
  GRUBS_DRAKE_600: '6:00 Grubs vs Drake',
  MID_GAME_1400: '14:00 Herald & Mid',
  FEARLESS_G4_G5: 'Fearless G4–G5 Pinch',
};

export function CoachingPlaybookView({
  notes,
  onAddNote,
  onDeleteNote,
  onExportDossier,
  dossierMarkdown,
}: CoachingPlaybookViewProps) {
  const [phaseFilter, setPhaseFilter] = useState<PlaybookNote['phase'] | 'ALL'>('ALL');
  const [title, setTitle] = useState('');
  const [phase, setPhase] = useState<PlaybookNote['phase']>('DRAFT_PREP');
  const [priority, setPriority] = useState<PlaybookNote['priority']>('HIGH');
  const [trigger, setTrigger] = useState('');
  const [action, setAction] = useState('');
  const [copied, setCopied] = useState(false);

  const visibleNotes =
    phaseFilter === 'ALL' ? notes : notes.filter((n) => n.phase === phaseFilter);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !action.trim()) return;
    onAddNote({
      title: title.trim(),
      phase,
      priority,
      trigger: trigger.trim() || 'Pre-match coach directive',
      action: action.trim(),
    });
    setTitle('');
    setTrigger('');
    setAction('');
  };

  const handleCopyBrief = async () => {
    try {
      await navigator.clipboard.writeText(dossierMarkdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  return (
    <div className="space-y-4">
      <section className="hex-panel flex flex-wrap items-center justify-between gap-3 rounded-[3px] px-4 py-3">
        <div>
          <h2 className="font-display text-base font-bold text-[#F0E6D2]">
            Pre-Match Coaching Playbook (Anti-Spreadsheet Workspace)
          </h2>
          <p className="text-xs text-[#A09B8C]">
            Structured trigger-to-action directives synced with your live Fearless Draft state and saved locally.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyBrief}
            className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#785A28] bg-[#010A13] px-3 py-1.5 text-xs font-medium text-[#F0E6D2] hover:border-[#C8AA6E]"
          >
            {copied ? (
              <>
                <ClipboardCheck className="h-3.5 w-3.5 text-[#0AC8B9]" />
                Copied Brief
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-[#C8AA6E]" />
                Copy Markdown Brief
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onExportDossier}
            className="hex-btn-gold inline-flex items-center gap-1.5 rounded-[2px] px-3 py-1.5 font-display text-xs font-bold"
          >
            <Download className="h-3.5 w-3.5" />
            Download Dossier
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.25fr_0.75fr]">
        {/* Playbook Cards */}
        <section className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setPhaseFilter('ALL')}
              className={`rounded-[2px] px-2.5 py-1 text-xs font-semibold ${
                phaseFilter === 'ALL'
                  ? 'border border-[#C8AA6E] bg-[#C89B3C]/20 text-[#F0E6D2]'
                  : 'border border-[#463714] bg-[#091428] text-[#A09B8C] hover:text-[#F0E6D2]'
              }`}
            >
              All Phases ({notes.length})
            </button>
            {(Object.keys(PHASE_LABELS) as PlaybookNote['phase'][]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPhaseFilter(p)}
                className={`rounded-[2px] px-2.5 py-1 text-xs font-semibold ${
                  phaseFilter === p
                    ? 'border border-[#C8AA6E] bg-[#C89B3C]/20 text-[#F0E6D2]'
                    : 'border border-[#463714] bg-[#091428] text-[#A09B8C] hover:text-[#F0E6D2]'
                }`}
              >
                {PHASE_LABELS[p]}
              </button>
            ))}
          </div>

          <div className="space-y-2.5">
            {visibleNotes.map((note) => (
              <article
                key={note.id}
                className="hex-panel rounded-[3px] p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-[2px] px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                          note.priority === 'CRITICAL'
                            ? 'border border-[#D13639]/55 bg-[#D13639]/18 text-[#E85B5E]'
                            : note.priority === 'HIGH'
                            ? 'border border-[#C89B3C]/55 bg-[#C89B3C]/18 text-[#E8B956]'
                            : 'border border-[#463714] bg-[#010A13] text-[#A09B8C]'
                        }`}
                      >
                        {note.priority}
                      </span>
                      <span className="font-mono text-[11px] text-[#0AC8B9]">
                        {PHASE_LABELS[note.phase]}
                      </span>
                    </div>
                    <h3 className="mt-1 font-display text-sm font-bold text-[#F0E6D2]">
                      {note.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteNote(note.id)}
                    aria-label={`Remove playbook directive ${note.title}`}
                    className="rounded-[2px] p-1 text-[#6C6A61] transition-colors hover:bg-[#010A13] hover:text-[#E85B5E]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="hex-recessed rounded-[2px] p-2.5">
                    <div className="font-mono text-[10px] text-[#A09B8C]">
                      Trigger Condition
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#F0E6D2]">
                      {note.trigger}
                    </p>
                  </div>
                  <div className="hex-recessed rounded-[2px] p-2.5">
                    <div className="font-mono text-[10px] text-[#C8AA6E]">
                      Coaching Response
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#F0E6D2]">
                      {note.action}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Add Directive Form */}
        <section className="hex-panel rounded-[3px] p-4 h-fit">
          <h3 className="font-display text-sm font-bold text-[#F0E6D2]">
            Add Series Directive
          </h3>
          <p className="mt-0.5 text-xs text-[#A09B8C]">
            Capture opponent draft tells or 0–14m jungle counters without opening a spreadsheet.
          </p>

          <form onSubmit={handleSubmit} className="mt-3 space-y-3">
            <div>
              <label
                htmlFor="pb-title"
                className="block text-xs font-medium text-[#C8AA6E]"
              >
                Directive Title
              </label>
              <input
                id="pb-title"
                name="directiveTitle"
                autoComplete="off"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Force Game 4 Red-Side Mid Pinch…"
                className="mt-1 w-full rounded-[2px] border border-[#463714] bg-[#010A13] px-2.5 py-1.5 text-xs text-[#F0E6D2] placeholder-[#6C6A61] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8AA6E]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="pb-phase"
                  className="block text-xs font-medium text-[#C8AA6E]"
                >
                  Match Phase
                </label>
                <select
                  id="pb-phase"
                  value={phase}
                  onChange={(e) => setPhase(e.target.value as PlaybookNote['phase'])}
                  className="mt-1 w-full rounded-[2px] border border-[#463714] bg-[#010A13] px-2 py-1.5 text-xs text-[#F0E6D2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8AA6E]"
                >
                  {(Object.keys(PHASE_LABELS) as PlaybookNote['phase'][]).map((p) => (
                    <option key={p} value={p}>
                      {PHASE_LABELS[p]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="pb-priority"
                  className="block text-xs font-medium text-[#C8AA6E]"
                >
                  Priority
                </label>
                <select
                  id="pb-priority"
                  value={priority}
                  onChange={(e) =>
                    setPriority(e.target.value as PlaybookNote['priority'])
                  }
                  className="mt-1 w-full rounded-[2px] border border-[#463714] bg-[#010A13] px-2 py-1.5 text-xs text-[#F0E6D2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8AA6E]"
                >
                  <option value="CRITICAL">Critical</option>
                  <option value="HIGH">High</option>
                  <option value="STANDARD">Standard</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="pb-trigger"
                className="block text-xs font-medium text-[#C8AA6E]"
              >
                When This Happens (Trigger)
              </label>
              <input
                id="pb-trigger"
                name="directiveTrigger"
                autoComplete="off"
                type="text"
                value={trigger}
                onChange={(e) => setTrigger(e.target.value)}
                placeholder="e.g. Opponent B1 locks Skarner on Blue…"
                className="mt-1 w-full rounded-[2px] border border-[#463714] bg-[#010A13] px-2.5 py-1.5 text-xs text-[#F0E6D2] placeholder-[#6C6A61] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8AA6E]"
              />
            </div>

            <div>
              <label
                htmlFor="pb-action"
                className="block text-xs font-medium text-[#C8AA6E]"
              >
                Coaching Response
              </label>
              <textarea
                id="pb-action"
                name="directiveAction"
                required
                rows={3}
                value={action}
                onChange={(e) => setAction(e.target.value)}
                placeholder="Concrete champion response, lane-swap decision, or objective trade rule…"
                className="mt-1 w-full rounded-[2px] border border-[#463714] bg-[#010A13] px-2.5 py-1.5 text-xs text-[#F0E6D2] placeholder-[#6C6A61] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8AA6E]"
              />
            </div>

            <button
              type="submit"
              className="hex-btn-gold inline-flex w-full items-center justify-center gap-1.5 rounded-[2px] px-3 py-2 font-display text-xs font-bold"
            >
              <Plus className="h-3.5 w-3.5" />
              Save Directive to Playbook
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
