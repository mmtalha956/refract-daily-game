import React, { useState } from 'react';
import { ArrowBigDown, ArrowBigUp, MessageSquare, Play, Share } from 'lucide-react';
import { formatReadableDate, PuzzleData } from '../shared/puzzleEngine';
import postSplashImg from '../assets/images/refract_post_splash_1796750169226.jpg';

interface RedditPostPreviewProps {
  puzzle: PuzzleData;
  totalSolves: number;
  commentCount: number;
  onLaunchPost: () => void;
}

export const RedditPostPreview: React.FC<RedditPostPreviewProps> = ({
  puzzle,
  totalSolves,
  commentCount,
  onLaunchPost,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="max-w-2xl mx-auto flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Reddit Interactive Post Preview</h1>
        <p className="text-sm text-slate-400 mt-1">
          Preview how REFRACT renders inside the r/GamesOnReddit feed before a player taps to expand the WebView.
        </p>
      </div>

      {/* Simulated Reddit Feed Post Container */}
      <article className="glass-surface prism-card overflow-hidden">
        <div className="px-5 pt-4 pb-3 flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-gradient-to-br from-[#FF4500] to-[#F97316] text-white font-bold flex items-center justify-center text-[11px]">
              r/
            </span>
            <span className="font-semibold text-slate-100">r/GamesOnReddit</span>
            <span aria-hidden="true">·</span>
            <span>Posted by u/refract_bot</span>
            <span aria-hidden="true">·</span>
            <span>{formatReadableDate(puzzle.dateStr)}</span>
          </div>
          <span className="font-mono text-slate-400">Daily App</span>
        </div>

        <div className="px-5 pb-3">
          <h2 className="text-lg font-bold text-white">
            REFRACT #{puzzle.puzzleNumber}: {puzzle.title} — Can you beat Par {puzzle.optimalPar}?
          </h2>
        </div>

        <div className="relative mx-5 rounded-xl overflow-hidden border border-white/[0.12] bg-[#080C12] aspect-video">
          {!imgFailed ? (
            <img
              src={postSplashImg}
              alt="REFRACT optical puzzle interactive post splash"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#131B24] via-[#0E131A] to-[#1A1312] flex items-center justify-center">
              <span className="font-display text-2xl font-bold tracking-tight text-slate-200">REFRACT</span>
            </div>
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent flex flex-col justify-end p-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-mono text-slate-300 mb-1">
                  Puzzle #{puzzle.puzzleNumber} · {puzzle.difficulty} · Par {puzzle.optimalPar} · {totalSolves} Solves
                </p>
                <p className="text-base sm:text-lg font-semibold text-white">
                  Route the signal pulse through all {puzzle.targets.length} crystals.
                </p>
              </div>
              <button
                type="button"
                onClick={onLaunchPost}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#FF4500] to-[#F97316] hover:brightness-110 text-white text-sm font-semibold shadow-[0_10px_28px_rgba(255,69,0,0.4)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                Play Interactive Post
              </button>
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 flex items-center gap-4 text-xs text-slate-400">
          <div className="inline-flex items-center gap-1.5 font-mono text-slate-200">
            <ArrowBigUp className="w-4 h-4 text-[#FF4500]" />
            <span>{1420 + totalSolves}</span>
            <ArrowBigDown className="w-4 h-4 text-slate-500" />
          </div>
          <button
            type="button"
            onClick={onLaunchPost}
            className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
          >
            <MessageSquare className="w-4 h-4" />
            <span>{commentCount} Comments</span>
          </button>
          <span className="inline-flex items-center gap-1.5">
            <Share className="w-3.5 h-3.5" />
            <span>Share</span>
          </span>
        </div>
      </article>
    </div>
  );
};
