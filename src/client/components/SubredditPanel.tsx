import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowBigUp, MessageSquare, Trophy, Send } from 'lucide-react';
import { TactileToggle } from './TactileToggle';

export interface LeaderboardEntry {
  username: string;
  flair: string;
  mirrors: number;
  shots: number;
  streak: number;
  solvedAt: string;
}

export interface ThreadComment {
  id: string;
  username: string;
  flair: string;
  body: string;
  shareGrid?: string;
  createdAt: string;
  upvotes: number;
}

export interface PuzzleStats {
  totalSolves: number;
  parSolves: number;
  moveHistogram: Record<string, number>;
  mirrorHeatmap: Record<string, number>;
  leaderboard: LeaderboardEntry[];
  comments: ThreadComment[];
}

interface SubredditPanelProps {
  puzzleId: string;
  optimalPar: number;
  stats: PuzzleStats;
  username: string;
  solvedShareGrid: string | null;
  onPostComment: (body: string, includeGrid: boolean) => Promise<void>;
  onUpvoteComment: (commentId: string) => Promise<void>;
}

function formatTimeAgo(iso: string): string {
  const diffMs = Math.max(0, Date.now() - new Date(iso).getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export const SubredditPanel: React.FC<SubredditPanelProps> = ({
  optimalPar,
  stats,
  username,
  solvedShareGrid,
  onPostComment,
  onUpvoteComment,
}) => {
  const [activeTab, setActiveTab] = useState<'thread' | 'leaderboard'>('thread');
  const [commentBody, setCommentBody] = useState('');
  const [includeGrid, setIncludeGrid] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [upvotedIds, setUpvotedIds] = useState<Record<string, boolean>>({});

  const histEntries = Object.entries(stats.moveHistogram).sort((a, b) => {
    const na = parseInt(a[0], 10);
    const nb = parseInt(b[0], 10);
    return na - nb;
  });
  const maxHist = Math.max(1, ...histEntries.map(([, v]) => v));
  const parRate = stats.totalSolves > 0 ? Math.round((stats.parSolves / stats.totalSolves) * 100) : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentBody.trim() && !solvedShareGrid) return;
    setSubmitting(true);
    try {
      const finalText =
        commentBody.trim() || `Solved today's REFRACT! Clean route to hit all crystals.`;
      await onPostComment(finalText, Boolean(solvedShareGrid && includeGrid));
      setCommentBody('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpvote = async (id: string) => {
    if (upvotedIds[id]) return;
    setUpvotedIds((prev) => ({ ...prev, [id]: true }));
    await onUpvoteComment(id);
  };

  return (
    <aside className="flex flex-col gap-6">
      {/* Subreddit Solve Telemetry Card */}
      <section className="glass-surface prism-card p-5">
        <div className="flex items-baseline justify-between gap-4 mb-4">
          <h2 className="text-sm font-semibold text-white">Subreddit Solve Distribution</h2>
          <span className="text-xs font-mono text-emerald-300">
            {parRate}% at Par {optimalPar}
          </span>
        </div>

        <div className="flex flex-col gap-2.5">
          {histEntries.map(([bucket, count]) => {
            const pct = Math.max(8, Math.round((count / maxHist) * 100));
            const isParBucket = parseInt(bucket, 10) <= optimalPar;
            return (
              <div key={bucket} className="flex items-center gap-3 text-xs group">
                <span className="w-14 shrink-0 font-mono text-slate-400 text-right">
                  {bucket} mir
                </span>
                <div className="flex-1 h-5 rounded-md bg-[#080C12]/90 border border-white/[0.06] overflow-hidden relative p-0.5">
                  <div
                    className={`h-full rounded-sm transition-all duration-300 group-hover:brightness-110 ${
                      isParBucket
                        ? 'bg-gradient-to-r from-[#10B981] to-[#06B6D4]'
                        : 'bg-gradient-to-r from-slate-600 to-slate-500'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="w-8 shrink-0 font-mono text-slate-200 text-right">{count}</span>
              </div>
            );
          })}
        </div>

        <div className="mt-4 pt-3 border-t border-white/[0.08] flex items-center justify-between text-xs text-slate-400">
          <span>r/GamesOnReddit · {stats.totalSolves} Total Solves</span>
          <span className="font-mono text-slate-200">Par {optimalPar}</span>
        </div>
      </section>

      {/* Reddit Thread & Leaderboard */}
      <section className="glass-surface prism-card p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative flex items-center gap-1 p-1 bg-[#080C12]/90 rounded-xl border border-white/[0.08]">
            {(
              [
                { id: 'thread', label: `Thread (${stats.comments.length})`, icon: <MessageSquare className="w-3.5 h-3.5" /> },
                { id: 'leaderboard', label: 'Leaderboard', icon: <Trophy className="w-3.5 h-3.5" /> },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative z-10 flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === tab.id ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {activeTab === tab.id && (
                  <motion.span
                    layoutId="panel-tab-indicator"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-gradient-to-r from-white/15 to-white/10 border border-white/[0.14] -z-10"
                  />
                )}
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>
          <span className="text-xs text-slate-400 truncate max-w-[140px] font-mono">{username}</span>
        </div>

        {activeTab === 'thread' ? (
          <div className="flex flex-col gap-4">
            <form onSubmit={handleSubmit} className="flex flex-col gap-3">
              <textarea
                rows={2}
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                placeholder={
                  solvedShareGrid
                    ? 'Add a spoiler-free note to share with your grid...'
                    : 'Discuss today’s board without spoiling mirror angles...'
                }
                className="w-full rounded-xl bg-[#080C12]/90 border border-white/[0.1] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#FF4500]/70 resize-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                {solvedShareGrid ? (
                  <TactileToggle
                    checked={includeGrid}
                    onChange={() => setIncludeGrid((v) => !v)}
                    label="Attach Spoiler-Free Grid"
                    accent="emerald"
                  />
                ) : (
                  <span className="text-xs text-slate-500">Solve today’s board to attach grid</span>
                )}
                <button
                  type="submit"
                  disabled={submitting || (!commentBody.trim() && !solvedShareGrid)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF4500] to-[#F97316] hover:brightness-110 disabled:opacity-40 text-white text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-[0_6px_18px_rgba(255,69,0,0.28)]"
                >
                  <Send className="w-3.5 h-3.5" />
                  {submitting ? 'Posting...' : 'Comment'}
                </button>
              </div>
            </form>

            <div className="flex flex-col divide-y divide-white/[0.07] max-h-[360px] overflow-y-auto pr-1">
              {stats.comments.map((cmt) => (
                <article key={cmt.id} className="py-3.5 first:pt-1 last:pb-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mb-1.5">
                    <span className="font-semibold text-slate-100">{cmt.username}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-300">{cmt.flair}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatTimeAgo(cmt.createdAt)}</span>
                  </div>
                  <p className="text-sm text-slate-200 leading-relaxed">{cmt.body}</p>
                  {cmt.shareGrid && (
                    <pre className="mt-2.5 p-3 rounded-xl bg-[#070A10]/95 border border-white/[0.08] text-[11px] leading-snug font-mono text-slate-300 overflow-x-auto whitespace-pre">
                      {cmt.shareGrid}
                    </pre>
                  )}
                  <div className="mt-2 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleUpvote(cmt.id)}
                      className={`inline-flex items-center gap-1 text-xs font-mono transition-colors cursor-pointer ${
                        upvotedIds[cmt.id]
                          ? 'text-[#FF4500]'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <ArrowBigUp className="w-4 h-4" />
                      {cmt.upvotes}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col divide-y divide-white/[0.07]">
            {stats.leaderboard.map((row, idx) => (
              <div key={`${row.username}-${idx}`} className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-5 text-xs font-mono text-right shrink-0 ${
                      idx === 0 ? 'text-amber-400 font-bold' : 'text-slate-500'
                    }`}
                  >
                    {idx + 1}.
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-100 truncate">{row.username}</div>
                    <div className="text-xs text-slate-400 truncate">
                      {row.flair} · {row.streak}d streak
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div
                    className={`text-xs font-mono font-semibold ${
                      row.mirrors <= optimalPar ? 'text-[#10B981]' : 'text-slate-200'
                    }`}
                  >
                    {row.mirrors} {row.mirrors === 1 ? 'mirror' : 'mirrors'}
                  </div>
                  <div className="text-[11px] font-mono text-slate-400">
                    {row.shots} {row.shots === 1 ? 'shot' : 'shots'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </aside>
  );
};
