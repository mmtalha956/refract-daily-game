import React from 'react';
import { Calendar, CheckCircle2, Sparkles, ArrowRight } from 'lucide-react';
import { formatReadableDate, PuzzleData } from '../shared/puzzleEngine';

export interface ArchiveSummary {
  dateStr: string;
  puzzleNumber: number;
  title: string;
  optimalPar: number;
  difficulty: 'Standard' | 'Tactical' | 'Master';
  hasPortals: boolean;
  totalSolves: number;
}

export interface LocalSolveRecord {
  mirrorsUsed: number;
  shotsFired: number;
  optimalPar: number;
}

interface ArchiveViewProps {
  archiveDates: ArchiveSummary[];
  customPuzzles: PuzzleData[];
  solvedRecords: Record<string, LocalSolveRecord>;
  activePuzzleId: string;
  onSelectDaily: (dateStr: string) => void;
  onSelectCustom: (puzzleId: string) => void;
}

export const ArchiveView: React.FC<ArchiveViewProps> = ({
  archiveDates,
  customPuzzles,
  solvedRecords,
  activePuzzleId,
  onSelectDaily,
  onSelectCustom,
}) => {
  return (
    <div className="max-w-4xl mx-auto flex flex-col gap-10">
      <section>
        <div className="mb-5">
          <h1 className="text-2xl font-bold text-white tracking-tight">Daily Archive</h1>
          <p className="text-sm text-slate-400 mt-1">
            Replay the last 7 daily boards. Every puzzle uses deterministic UTC seeding and an exact verified Par.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {archiveDates.map((item, idx) => {
            const id = `daily-${item.dateStr}`;
            const record = solvedRecords[id];
            const isCurrent = activePuzzleId === id;

            return (
              <button
                key={item.dateStr}
                type="button"
                onClick={() => onSelectDaily(item.dateStr)}
                className={`text-left p-4 transition-all cursor-pointer flex flex-col justify-between gap-4 hover:-translate-y-0.5 ${
                  isCurrent
                    ? 'glass-surface prism-card'
                    : 'glass-surface prism-card-subtle hover:brightness-110'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                    <span className="font-mono">
                      #{item.puzzleNumber} · {idx === 0 ? 'Today' : formatReadableDate(item.dateStr)}
                    </span>
                    {record && <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />}
                  </div>
                  <h2 className="text-base font-semibold text-white">{item.title}</h2>
                  <p className="text-xs text-slate-400 mt-1">
                    {item.difficulty} · Par {item.optimalPar}
                    {item.hasPortals ? ' · Portals' : ''}
                  </p>
                </div>

                <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between text-xs">
                  <span className="font-mono text-slate-300">
                    {record
                      ? `Best: ${record.mirrorsUsed}/${item.optimalPar} mirrors`
                      : `${item.totalSolves} solves`}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#FF6B35] font-semibold">
                    Play <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <div className="mb-5">
          <h2 className="text-xl font-bold text-white tracking-tight">Community Challenges</h2>
          <p className="text-sm text-slate-400 mt-1">
            Player-built boards verified for solvability in the Puzzle Forge.
          </p>
        </div>

        {customPuzzles.length === 0 ? (
          <div className="glass-surface prism-card-subtle p-6 text-sm text-slate-400 flex items-center gap-3">
            <Calendar className="w-4 h-4 text-slate-500 shrink-0" />
            No community challenges published yet. Open Puzzle Forge to publish the first board.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {customPuzzles.map((cp) => {
              const record = solvedRecords[cp.id];
              return (
                <button
                  key={cp.id}
                  type="button"
                  onClick={() => onSelectCustom(cp.id)}
                  className="text-left p-4 glass-surface prism-card-subtle hover:brightness-110 hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                      <span>{cp.author || 'u/redditor'}</span>
                      {record ? (
                        <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      )}
                    </div>
                    <h3 className="text-base font-semibold text-white">{cp.title}</h3>
                    <p className="text-xs text-slate-400 mt-1">
                      {cp.difficulty} · Par {cp.optimalPar} · {cp.targets.length} crystals
                    </p>
                  </div>
                  <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between text-xs">
                    <span className="font-mono text-slate-300">
                      {record ? `Solved (${record.mirrorsUsed} mirrors)` : 'Community Board'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#FF6B35] font-semibold">
                      Play <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
