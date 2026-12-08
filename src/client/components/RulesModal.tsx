import React from 'react';
import { X } from 'lucide-react';

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md glass-surface prism-card p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 id="rules-title" className="text-lg font-bold text-white">
            How to Play REFRACT
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rules"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4 text-sm text-slate-300 leading-relaxed">
          <p>
            Ignite every <span className="text-[#10B981] font-medium">Emerald Crystal</span> in a single pulse using as few mirrors as possible.
          </p>

          <div className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between py-2 border-b border-white/[0.08]">
              <span className="font-medium text-slate-100">Tap / Click an empty tile</span>
              <span className="font-mono text-xs text-slate-300">/ → \ → Clear</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-white/[0.08]">
              <span className="font-medium text-slate-100">Right-click a mirror</span>
              <span className="font-mono text-xs text-slate-300">Remove instantly</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-white/[0.08]">
              <span className="font-medium text-slate-100">Aim Guide toggle</span>
              <span className="text-xs text-slate-400">Live dotted preview line</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-white/[0.08]">
              <span className="font-medium text-slate-100">Crystals & Portals</span>
              <span className="text-xs text-slate-400">Beam passes straight / warps</span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="font-medium text-slate-100">Spacebar / R</span>
              <span className="font-mono text-xs text-slate-300">Fire Pulse / Clear</span>
            </div>
          </div>

          <p className="text-xs text-slate-400 pt-1">
            Every daily board has a mathematically verified optimal Par. Solve with Par or fewer mirrors to build your subreddit streak.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full py-2.5 rounded-xl bg-gradient-to-r from-[#FF4500] to-[#F97316] hover:brightness-110 text-white text-sm font-semibold transition-all cursor-pointer shadow-[0_8px_22px_rgba(255,69,0,0.3)]"
        >
          Back to Board
        </button>
      </div>
    </div>
  );
};
