import React, { useState } from 'react';
import { Check, Copy, Share2, Sparkles } from 'lucide-react';
import { PuzzleData } from '../shared/puzzleEngine';
import trophyEmblemImg from '../assets/images/refract_trophy_emblem_1796750170500.jpg';

interface VictoryBannerProps {
  puzzle: PuzzleData;
  mirrorsUsed: number;
  shotsFired: number;
  streak: number;
  shareText: string;
  onShareToThread: () => Promise<void>;
  onOptimizeMore: () => void;
}

export const VictoryBanner: React.FC<VictoryBannerProps> = ({
  puzzle,
  mirrorsUsed,
  shotsFired,
  streak,
  shareText,
  onShareToThread,
  onOptimizeMore,
}) => {
  const [copied, setCopied] = useState(false);
  const [posted, setPosted] = useState(false);
  const [posting, setPosting] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const isUnderPar = mirrorsUsed < puzzle.optimalPar;
  const isPar = mirrorsUsed === puzzle.optimalPar;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const handlePost = async () => {
    if (posted || posting) return;
    setPosting(true);
    try {
      await onShareToThread();
      setPosted(true);
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="glass-surface prism-card prism-card-emerald p-5">
      <div className="flex items-start gap-4">
        <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0 bg-[#080C12] border border-white/[0.12] flex items-center justify-center shadow-md">
          {!imgFailed ? (
            <img
              src={trophyEmblemImg}
              alt="Refract optical prism achievement badge"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <Sparkles className="w-7 h-7 text-amber-400" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mb-1">
            <span className="font-semibold text-[#10B981]">
              {isUnderPar ? 'Under Par' : isPar ? 'Matched Par' : 'Circuit Complete'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-slate-200">
              {mirrorsUsed}/{puzzle.optimalPar} Mirrors
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">
              {shotsFired} {shotsFired === 1 ? 'Shot' : 'Shots'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{streak}d Streak</span>
          </div>

          <h3 className="text-lg font-bold text-white">
            {isPar || isUnderPar
              ? `Optimal refraction on #${puzzle.puzzleNumber}.`
              : `All crystals ignited. Can you trim ${mirrorsUsed - puzzle.optimalPar} more?`}
          </h3>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={handlePost}
          disabled={posted || posting}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF4500] to-[#F97316] hover:brightness-110 disabled:from-[#1E293B] disabled:to-[#1E293B] disabled:text-slate-300 text-white text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-[0_6px_18px_rgba(255,69,0,0.28)]"
        >
          {posted ? <Check className="w-3.5 h-3.5 text-[#10B981]" /> : <Share2 className="w-3.5 h-3.5" />}
          {posted ? 'Shared to Thread' : posting ? 'Posting...' : 'Post to Thread'}
        </button>

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-slate-100 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-[#10B981]" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Copied Grid' : 'Copy Reddit Grid'}
        </button>

        {!isPar && !isUnderPar && (
          <button
            type="button"
            onClick={onOptimizeMore}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-transparent hover:bg-white/[0.06] border border-white/[0.1] text-slate-300 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Try for Par {puzzle.optimalPar}
          </button>
        )}
      </div>
    </div>
  );
};
