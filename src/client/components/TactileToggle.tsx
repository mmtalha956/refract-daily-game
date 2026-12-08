import React from 'react';
import { motion } from 'motion/react';

interface TactileToggleProps {
  checked: boolean;
  onChange: () => void;
  label: string;
  accent?: 'orange' | 'emerald' | 'amber' | 'violet';
  icon?: React.ReactNode;
}

export const TactileToggle: React.FC<TactileToggleProps> = ({
  checked,
  onChange,
  label,
  accent = 'orange',
  icon,
}) => {
  const activeTrackClass =
    accent === 'emerald'
      ? 'bg-gradient-to-r from-[#10B981] to-[#06B6D4] shadow-[0_0_16px_rgba(16,185,129,0.5)]'
      : accent === 'amber'
        ? 'bg-gradient-to-r from-[#F59E0B] to-[#FF6B35] shadow-[0_0_16px_rgba(245,158,11,0.5)]'
        : accent === 'violet'
          ? 'bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] shadow-[0_0_16px_rgba(139,92,246,0.5)]'
          : 'bg-gradient-to-r from-[#FF4500] to-[#F59E0B] shadow-[0_0_16px_rgba(255,69,0,0.5)]';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      className={`group relative inline-flex items-center gap-2.5 px-3 py-1.5 rounded-xl border transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
        checked
          ? 'bg-white/[0.09] border-white/[0.22] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]'
          : 'bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-slate-200 hover:bg-white/[0.06]'
      }`}
    >
      {icon && <span className={`shrink-0 transition-colors ${checked ? 'text-white' : 'text-slate-400'}`}>{icon}</span>}
      <span className="text-xs font-medium">{label}</span>
      <span
        aria-hidden="true"
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-all duration-200 ${
          checked ? activeTrackClass : 'bg-[#080C12] border border-white/[0.14]'
        }`}
      >
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 520, damping: 32 }}
          className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-sm ${
            checked ? 'ml-auto' : 'mr-auto'
          }`}
        />
      </span>
    </button>
  );
};
