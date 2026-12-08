import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Crosshair,
  Eye,
  Flame,
  Gauge,
  RotateCcw,
  Undo2,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  cellKey,
  formatReadableDate,
  generateRedditShareText,
  getDailyPuzzle,
  getTodayDateStr,
  MirrorType,
  PuzzleData,
  simulateBeam,
  SimulationResult,
} from './shared/puzzleEngine';
import { OpticalBoard, PlacementMode } from './components/OpticalBoard';
import { ParticleBurstHandle } from './components/ParticleCanvas';
import { PuzzleStats, SubredditPanel } from './components/SubredditPanel';
import { VictoryBanner } from './components/VictoryBanner';
import { ArchiveSummary, ArchiveView, LocalSolveRecord } from './components/ArchiveView';
import { ForgeView } from './components/ForgeView';
import { RedditPostPreview } from './components/RedditPostPreview';
import { RulesModal } from './components/RulesModal';
import { TactileToggle } from './components/TactileToggle';
import { soundFx } from './utils/soundFx';

type NavTab = 'daily' | 'archive' | 'forge' | 'reddit';

interface InitResponse {
  puzzle: PuzzleData;
  stats: PuzzleStats;
  archiveDates: ArchiveSummary[];
  customPuzzles: PuzzleData[];
  subreddit: string;
}

const SOLVED_KEY = 'refract_solved_v1';
const STREAK_KEY = 'refract_streak_v1';
const USER_KEY = 'refract_username_v1';
const GUIDE_KEY = 'refract_aim_guide_v1';
const TURBO_KEY = 'refract_turbo_v1';
const COL_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];

function loadSolvedRecords(): Record<string, LocalSolveRecord> {
  try {
    const raw = window.localStorage.getItem(SOLVED_KEY);
    return raw ? (JSON.parse(raw) as Record<string, LocalSolveRecord>) : {};
  } catch {
    return {};
  }
}

function loadStreakData(): { count: number; lastDate: string } {
  try {
    const raw = window.localStorage.getItem(STREAK_KEY);
    return raw ? JSON.parse(raw) : { count: 1, lastDate: '' };
  } catch {
    return { count: 1, lastDate: '' };
  }
}

function getUtcCountdown(): string {
  const now = new Date();
  const nextMidnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0
  );
  const diffSec = Math.max(0, Math.floor((nextMidnight - now.getTime()) / 1000));
  const h = String(Math.floor(diffSec / 3600)).padStart(2, '0');
  const m = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
  const s = String(diffSec % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('daily');
  const [rulesOpen, setRulesOpen] = useState(false);

  const [puzzle, setPuzzle] = useState<PuzzleData>(() => getDailyPuzzle(getTodayDateStr()));
  const [stats, setStats] = useState<PuzzleStats>({
    totalSolves: 46,
    parSolves: 14,
    moveHistogram: { '4': 14, '5': 19, '6': 9, '7+': 4 },
    mirrorHeatmap: {},
    leaderboard: [],
    comments: [],
  });
  const [archiveDates, setArchiveDates] = useState<ArchiveSummary[]>([]);
  const [customPuzzles, setCustomPuzzles] = useState<PuzzleData[]>([]);
  const [loadingBoard, setLoadingBoard] = useState(true);
  const [utcCountdown, setUtcCountdown] = useState<string>(() => getUtcCountdown());

  const [username, setUsername] = useState<string>(() => {
    if (typeof window === 'undefined') return 'u/redditor';
    return window.localStorage.getItem(USER_KEY) || 'u/redditor';
  });
  const [editingUser, setEditingUser] = useState(false);
  const [userDraft, setUserDraft] = useState(username);

  const [mirrors, setMirrors] = useState<Record<string, MirrorType>>({});
  const [history, setHistory] = useState<Record<string, MirrorType>[]>([]);
  const [shotsFired, setShotsFired] = useState(0);
  const [simulation, setSimulation] = useState<SimulationResult | null>(null);
  const [isAnimating, setIsAnimating] = useState(false);
  const [revealedStepCount, setRevealedStepCount] = useState(0);
  const [shotFeedback, setShotFeedback] = useState<string | null>(null);

  const [placementMode, setPlacementMode] = useState<PlacementMode>('CYCLE');
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [showAimGuide, setShowAimGuide] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.localStorage.getItem(GUIDE_KEY) !== 'false';
  });
  const [turboMode, setTurboMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(TURBO_KEY) === 'true';
  });
  const [muted, setMuted] = useState(() => soundFx.isMuted());

  const [solvedRecords, setSolvedRecords] = useState<Record<string, LocalSolveRecord>>(() =>
    typeof window !== 'undefined' ? loadSolvedRecords() : {}
  );
  const [streakState, setStreakState] = useState<{ count: number; lastDate: string }>(() =>
    typeof window !== 'undefined' ? loadStreakData() : { count: 1, lastDate: '' }
  );
  const [justSolved, setJustSolved] = useState(false);
  const [optimizing, setOptimizing] = useState(false);

  const animTimerRef = useRef<number | null>(null);
  const particleRef = useRef<ParticleBurstHandle | null>(null);

  useEffect(() => {
    const t = window.setInterval(() => {
      setUtcCountdown(getUtcCountdown());
    }, 1000);
    return () => window.clearInterval(t);
  }, []);

  const stopAnimation = useCallback(() => {
    if (animTimerRef.current !== null) {
      window.clearInterval(animTimerRef.current);
      animTimerRef.current = null;
    }
    setIsAnimating(false);
  }, []);

  const fetchBoard = useCallback(
    async (opts?: { dateStr?: string; customId?: string }) => {
      stopAnimation();
      setLoadingBoard(true);
      setJustSolved(false);
      setOptimizing(false);
      setShowHeatmap(false);
      setShotFeedback(null);

      try {
        const params = new URLSearchParams();
        if (opts?.customId) params.set('customId', opts.customId);
        else if (opts?.dateStr) params.set('date', opts.dateStr);

        const res = await fetch(`/api/init?${params.toString()}`);
        if (!res.ok) throw new Error('Failed to load board');
        const data = (await res.json()) as InitResponse;
        setPuzzle(data.puzzle);
        setStats(data.stats);
        setArchiveDates(data.archiveDates);
        setCustomPuzzles(data.customPuzzles);

        const savedRaw = window.localStorage.getItem(`refract_board_${data.puzzle.id}`);
        const restored = savedRaw ? (JSON.parse(savedRaw) as Record<string, MirrorType>) : {};
        setMirrors(restored);
        setHistory([]);
        setShotsFired(0);

        if (Object.keys(restored).length > 0 && loadSolvedRecords()[data.puzzle.id]) {
          const sim = simulateBeam(data.puzzle, restored);
          setSimulation(sim);
          setRevealedStepCount(sim.steps.length + 10);
          setJustSolved(sim.allTargetsHit);
        } else {
          setSimulation(null);
          setRevealedStepCount(0);
        }
      } catch {
        const fallback = getDailyPuzzle(opts?.dateStr || getTodayDateStr());
        setPuzzle(fallback);
        setMirrors({});
        setSimulation(null);
      } finally {
        setLoadingBoard(false);
      }
    },
    [stopAnimation]
  );

  useEffect(() => {
    fetchBoard();
    return () => stopAnimation();
  }, [fetchBoard, stopAnimation]);

  const previewSimulation = useMemo(() => {
    if (!showAimGuide || loadingBoard) return null;
    return simulateBeam(puzzle, mirrors);
  }, [loadingBoard, mirrors, puzzle, showAimGuide]);

  const persistMirrors = useCallback(
    (next: Record<string, MirrorType>) => {
      window.localStorage.setItem(`refract_board_${puzzle.id}`, JSON.stringify(next));
    },
    [puzzle.id]
  );

  const handleToggleCell = useCallback(
    (r: number, c: number) => {
      if (isAnimating) return;
      const k = cellKey(r, c);
      setHistory((prev) => [...prev.slice(-24), mirrors]);
      const current = mirrors[k];
      const next = { ...mirrors };

      if (placementMode === 'FWD') {
        if (current === 'FWD') {
          delete next[k];
          soundFx.playMirrorRemove();
        } else {
          next[k] = 'FWD';
          current ? soundFx.playMirrorRotate() : soundFx.playMirrorPlace();
        }
      } else if (placementMode === 'BWD') {
        if (current === 'BWD') {
          delete next[k];
          soundFx.playMirrorRemove();
        } else {
          next[k] = 'BWD';
          current ? soundFx.playMirrorRotate() : soundFx.playMirrorPlace();
        }
      } else {
        if (!current) {
          next[k] = 'FWD';
          soundFx.playMirrorPlace();
        } else if (current === 'FWD') {
          next[k] = 'BWD';
          soundFx.playMirrorRotate();
        } else {
          delete next[k];
          soundFx.playMirrorRemove();
        }
      }

      setMirrors(next);
      persistMirrors(next);
      setJustSolved(false);
      setShotFeedback(null);
      setSimulation(null);
    },
    [isAnimating, mirrors, persistMirrors, placementMode]
  );

  const handleClearCell = useCallback(
    (r: number, c: number) => {
      if (isAnimating) return;
      const k = cellKey(r, c);
      if (!mirrors[k]) return;
      setHistory((prev) => [...prev.slice(-24), mirrors]);
      const next = { ...mirrors };
      delete next[k];
      soundFx.playMirrorRemove();
      setMirrors(next);
      persistMirrors(next);
      setJustSolved(false);
      setShotFeedback(null);
      setSimulation(null);
    },
    [isAnimating, mirrors, persistMirrors]
  );

  const handleUndo = useCallback(() => {
    if (isAnimating || history.length === 0) return;
    const prevBoard = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setMirrors(prevBoard);
    persistMirrors(prevBoard);
    soundFx.playMirrorRemove();
    setSimulation(null);
    setShotFeedback(null);
    setJustSolved(false);
  }, [history, isAnimating, persistMirrors]);

  const handleReset = useCallback(() => {
    if (isAnimating) return;
    if (Object.keys(mirrors).length > 0) {
      setHistory((prev) => [...prev.slice(-24), mirrors]);
    }
    setMirrors({});
    persistMirrors({});
    setSimulation(null);
    setShotFeedback(null);
    setJustSolved(false);
    soundFx.playMirrorRemove();
  }, [isAnimating, mirrors, persistMirrors]);

  const submitVictoryToServer = useCallback(
    async (sim: SimulationResult, totalShots: number) => {
      const today = getTodayDateStr();
      let nextStreak = streakState.count;
      if (puzzle.dateStr === today && streakState.lastDate !== today) {
        nextStreak = streakState.lastDate ? streakState.count + 1 : 1;
        const updatedStreak = { count: nextStreak, lastDate: today };
        setStreakState(updatedStreak);
        window.localStorage.setItem(STREAK_KEY, JSON.stringify(updatedStreak));
      }

      const prevRecord = solvedRecords[puzzle.id];
      const nextRecord: LocalSolveRecord =
        prevRecord && prevRecord.mirrorsUsed <= sim.mirrorCount
          ? prevRecord
          : {
              mirrorsUsed: sim.mirrorCount,
              shotsFired: totalShots,
              optimalPar: puzzle.optimalPar,
            };

      const nextSolvedMap = { ...solvedRecords, [puzzle.id]: nextRecord };
      setSolvedRecords(nextSolvedMap);
      window.localStorage.setItem(SOLVED_KEY, JSON.stringify(nextSolvedMap));

      try {
        const res = await fetch('/api/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            puzzleId: puzzle.id,
            dateStr: puzzle.dateStr,
            username,
            mirrors,
            shotsFired: totalShots,
            streak: nextStreak,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.stats) setStats(data.stats);
        }
      } catch {
        // Offline resilience
      }
    },
    [mirrors, puzzle.dateStr, puzzle.id, puzzle.optimalPar, solvedRecords, streakState, username]
  );

  const buildMissReason = (sim: SimulationResult): string => {
    const last = sim.steps[sim.steps.length - 1];
    const lit = `${sim.hitTargets.length} of ${puzzle.targets.length} crystals lit`;
    if (!last) return lit;
    const coord = `${COL_LABELS[last.c]}${last.r + 1}`;
    if (last.action === 'LOOP') return `${lit} · Closed loop detected at ${coord}`;
    if (last.action === 'WALL') return `${lit} · Beam blocked at ${coord}`;
    if (last.action === 'EXIT') return `${lit} · Beam exited edge past ${coord}`;
    return lit;
  };

  const handleFire = useCallback(() => {
    if (isAnimating) return;
    const nextShots = shotsFired + 1;
    setShotsFired(nextShots);

    const sim = simulateBeam(puzzle, mirrors);
    setSimulation(sim);
    setIsAnimating(true);
    setRevealedStepCount(1);
    setJustSolved(false);
    setOptimizing(false);
    setShotFeedback(null);
    soundFx.playFire();

    const flatPoints = sim.segments.flat();
    let idx = 1;
    let bounceCounter = 0;
    let crystalCounter = 0;

    const stepDelay = turboMode ? 22 : 48;

    animTimerRef.current = window.setInterval(() => {
      idx += 1;
      setRevealedStepCount(idx);

      const pt = flatPoints[idx - 1];
      if (pt) {
        const nx = pt.x / puzzle.size;
        const ny = pt.y / puzzle.size;
        if (pt.kind === 'BOUNCE') {
          soundFx.playBounce(bounceCounter++);
          particleRef.current?.burst(nx, ny, '#FFE4D6', 10, false);
        } else if (pt.kind === 'TARGET') {
          soundFx.playCrystalHit(crystalCounter++);
          particleRef.current?.burst(nx, ny, '#10B981', 18, true);
        } else if (pt.kind === 'PORTAL_IN') {
          soundFx.playPortalWarp();
          particleRef.current?.burst(nx, ny, '#A78BFA', 14, true);
        } else if (pt.kind === 'WALL') {
          soundFx.playWallStop();
          particleRef.current?.burst(nx, ny, '#FF5722', 9, false);
        }
      }

      if (idx >= flatPoints.length) {
        stopAnimation();
        if (sim.allTargetsHit) {
          soundFx.playVictory(sim.mirrorCount <= puzzle.optimalPar);
          particleRef.current?.celebrate();
          setJustSolved(true);
          submitVictoryToServer(sim, nextShots);
        } else {
          setShotFeedback(buildMissReason(sim));
        }
      }
    }, stepDelay);
  }, [isAnimating, mirrors, puzzle, shotsFired, stopAnimation, submitVictoryToServer, turboMode]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (activeTab !== 'daily' || rulesOpen) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleFire();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleReset();
      } else if ((e.key === 'z' || e.key === 'Z') && (e.metaKey || e.ctrlKey || !e.shiftKey)) {
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, handleFire, handleReset, handleUndo, rulesOpen]);

  const handleToggleMute = () => {
    const nextMuted = soundFx.toggleMute();
    setMuted(nextMuted);
  };

  const handleToggleAimGuide = () => {
    setShowAimGuide((prev) => {
      const next = !prev;
      window.localStorage.setItem(GUIDE_KEY, String(next));
      return next;
    });
  };

  const handleToggleTurbo = () => {
    setTurboMode((prev) => {
      const next = !prev;
      window.localStorage.setItem(TURBO_KEY, String(next));
      return next;
    });
  };

  const shareText = useMemo(() => {
    if (!simulation || !simulation.allTargetsHit) return null;
    return generateRedditShareText({
      puzzle,
      mirrors,
      sim: simulation,
      shotsFired: Math.max(1, shotsFired),
      streak: streakState.count,
    });
  }, [mirrors, puzzle, shotsFired, simulation, streakState.count]);

  const handlePostComment = async (body: string, includeGrid: boolean) => {
    const resp = await fetch('/api/comment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        puzzleId: puzzle.id,
        username,
        body,
        shareGrid: includeGrid && shareText ? shareText : undefined,
        streak: streakState.count,
      }),
    });
    if (resp.ok) {
      const data = await resp.json();
      if (data.comments) {
        setStats((prev) => ({ ...prev, comments: data.comments }));
      }
    }
  };

  const handleUpvoteComment = async (commentId: string) => {
    const resp = await fetch('/api/comment/upvote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ puzzleId: puzzle.id, commentId }),
    });
    if (resp.ok) {
      const data = await resp.json();
      setStats((prev) => ({
        ...prev,
        comments: prev.comments.map((c) =>
          c.id === commentId ? { ...c, upvotes: data.upvotes } : c
        ),
      }));
    }
  };

  const handleSaveUsername = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = userDraft.trim();
    if (!trimmed) {
      setEditingUser(false);
      return;
    }
    const normalized = trimmed.startsWith('u/') ? trimmed.slice(0, 28) : `u/${trimmed.slice(0, 26)}`;
    setUsername(normalized);
    setUserDraft(normalized);
    window.localStorage.setItem(USER_KEY, normalized);
    setEditingUser(false);
  };

  const mirrorCount = Object.keys(mirrors).length;
  const hitCount = simulation
    ? isAnimating
      ? Math.min(simulation.hitTargets.length, puzzle.targets.length)
      : simulation.hitTargets.length
    : 0;

  return (
    <div className="min-h-screen bg-[#06090E] text-slate-100 flex flex-col relative overflow-x-hidden">
      {/* Living Optical Ambient Background Fields */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="animate-float-ambient absolute -top-36 -left-32 w-[560px] h-[560px] rounded-full bg-[#FF4500]/[0.12] blur-[135px]" />
        <div className="animate-float-ambient absolute top-1/3 -right-40 w-[540px] h-[540px] rounded-full bg-[#10B981]/[0.1] blur-[145px]" />
        <div className="absolute -bottom-44 left-1/3 w-[520px] h-[520px] rounded-full bg-[#6366F1]/[0.09] blur-[145px]" />
      </div>

      {/* Strict 3-Zone Frosted Glass Top Bar */}
      <header className="border-b border-white/[0.08] bg-[#06090E]/75 backdrop-blur-2xl sticky top-0 z-30">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('daily')}
            className="font-display text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            REFRACT
          </button>

          <nav className="flex items-center gap-5 sm:gap-7 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'daily', label: 'Daily' },
                { id: 'archive', label: 'Archive' },
                { id: 'forge', label: 'Forge' },
                { id: 'reddit', label: 'Reddit View' },
              ] as { id: NavTab; label: string }[]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === item.id ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {item.label}
                {activeTab === item.id && (
                  <motion.span
                    layoutId="top-nav-underline"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute left-0 right-0 bottom-0 h-0.5 rounded-full bg-gradient-to-r from-[#FF4500] via-[#F59E0B] to-[#10B981]"
                  />
                )}
              </button>
            ))}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setRulesOpen(true)}
              className="px-4 py-2 rounded-xl bg-white/[0.07] hover:bg-white/[0.13] border border-white/[0.12] text-xs font-semibold text-white transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]"
            >
              How to Play
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-6 py-7 sm:py-9">
        {activeTab === 'daily' && (
          <div className="grid grid-cols-1 lg:grid-cols-[500px_1fr] gap-8 lg:gap-10 items-start">
            {/* Left Column: Puzzle Stage */}
            <section className="flex flex-col gap-4">
              {/* Unboxed Zero-Pill Metadata Strip */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span className="font-mono text-slate-300">Puzzle #{puzzle.puzzleNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatReadableDate(puzzle.dateStr)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{puzzle.difficulty}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-emerald-300">Par {puzzle.optimalPar}</span>
                  </div>
                  <h1 className="text-2xl font-bold text-white tracking-tight mt-1">
                    {puzzle.title}
                  </h1>
                </div>

                <div className="flex flex-col items-end gap-1 text-xs font-mono">
                  <div className="flex items-center gap-3 text-slate-300">
                    <span className="inline-flex items-center gap-1">
                      <Flame className="w-3.5 h-3.5 text-[#FF4500]" />
                      {streakState.count}d
                    </span>
                    {!editingUser ? (
                      <button
                        type="button"
                        onClick={() => {
                          setUserDraft(username);
                          setEditingUser(true);
                        }}
                        title="Change Reddit handle"
                        className="text-slate-400 hover:text-white underline-offset-4 hover:underline cursor-pointer"
                      >
                        {username}
                      </button>
                    ) : (
                      <form onSubmit={handleSaveUsername} className="flex items-center gap-1">
                        <input
                          type="text"
                          value={userDraft}
                          onChange={(e) => setUserDraft(e.target.value)}
                          onBlur={handleSaveUsername}
                          autoFocus
                          className="w-28 rounded-lg bg-[#0D121B] border border-[#FF4500]/70 px-2 py-0.5 text-xs text-white focus:outline-none"
                        />
                      </form>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-500">Next in {utcCountdown}</span>
                </div>
              </div>

              {/* Mirror Mode Segmented Switch + 1-line Objective */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-slate-400">
                  Ignite all {puzzle.targets.length} crystals in minimal mirrors.
                </p>

                <div className="relative flex items-center gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.09]">
                  {(
                    [
                      { id: 'CYCLE', label: 'Auto' },
                      { id: 'FWD', label: '/' },
                      { id: 'BWD', label: '\\' },
                    ] as { id: PlacementMode; label: string }[]
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setPlacementMode(mode.id)}
                      className={`relative z-10 px-2.5 py-1 rounded-lg text-xs font-mono font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        placementMode === mode.id ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {placementMode === mode.id && (
                        <motion.span
                          layoutId="placement-mode-pill"
                          transition={{ type: 'spring', stiffness: 480, damping: 32 }}
                          className="absolute inset-0 rounded-lg bg-white/[0.15] border border-white/[0.16] -z-10"
                        />
                      )}
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Optical Grid */}
              {loadingBoard ? (
                <div className="w-full max-w-[500px] aspect-square glass-surface prism-card flex items-center justify-center text-sm text-slate-400">
                  Calibrating optical grid...
                </div>
              ) : (
                <OpticalBoard
                  puzzle={puzzle}
                  mirrors={mirrors}
                  simulation={simulation}
                  previewSimulation={previewSimulation}
                  revealedStepCount={revealedStepCount}
                  isAnimating={isAnimating}
                  showHeatmap={showHeatmap}
                  showAimGuide={showAimGuide}
                  placementMode={placementMode}
                  mirrorHeatmap={stats.mirrorHeatmap}
                  locked={justSolved && !optimizing}
                  particleRef={particleRef}
                  onToggleCell={handleToggleCell}
                  onClearCell={handleClearCell}
                />
              )}

              {/* Live Shot Feedback Line (when a fired shot misses) */}
              {shotFeedback && !isAnimating && !justSolved && (
                <div className="text-xs font-mono text-amber-300/90 px-1">
                  {shotFeedback}
                </div>
              )}

              {/* Primary Action Bar + Glass Toggle Deck */}
              <div className="glass-surface prism-card-subtle p-4 flex flex-col gap-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <motion.button
                      type="button"
                      whileHover={{ y: -1, scale: 1.02 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={handleFire}
                      disabled={isAnimating || loadingBoard}
                      className="btn-alive inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#FF4500] via-[#FF5E1A] to-[#F59E0B] disabled:opacity-50 text-white text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Zap className="w-4 h-4 fill-current" />
                      {isAnimating ? 'Pulsing...' : 'Fire Pulse'}
                    </motion.button>

                    <motion.button
                      type="button"
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.94 }}
                      onClick={handleUndo}
                      disabled={isAnimating || history.length === 0}
                      aria-label="Undo last mirror change"
                      title="Undo (Z)"
                      className="p-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.12] disabled:opacity-35 border border-white/[0.1] text-slate-200 transition-colors cursor-pointer"
                    >
                      <Undo2 className="w-4 h-4" />
                    </motion.button>

                    <motion.button
                      type="button"
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.94 }}
                      onClick={handleReset}
                      disabled={isAnimating || mirrorCount === 0}
                      aria-label="Clear all mirrors"
                      title="Clear board (R)"
                      className="p-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.12] disabled:opacity-35 border border-white/[0.1] text-slate-200 transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </motion.button>
                  </div>

                  {/* Live Crystal Indicators + Mirror Counter */}
                  <div className="flex items-center gap-3 text-xs font-mono text-slate-300 pr-1">
                    <div className="flex items-center gap-1" aria-label={`${hitCount} of ${puzzle.targets.length} crystals lit`}>
                      {puzzle.targets.map((t, i) => {
                        const lit = simulation
                          ? simulation.hitTargets.some((ht) => ht.r === t.r && ht.c === t.c) && !isAnimating
                          : Boolean(showAimGuide && previewSimulation?.hitTargets.some((ht) => ht.r === t.r && ht.c === t.c));
                        return (
                          <span
                            key={i}
                            className={`inline-block w-2.5 h-2.5 rotate-45 rounded-[2px] border transition-all duration-200 ${
                              lit
                                ? 'bg-[#10B981] border-[#A7F3D0] shadow-[0_0_10px_rgba(16,185,129,0.65)] scale-110'
                                : 'bg-[#0C141A] border-[#10B981]/35'
                            }`}
                          />
                        );
                      })}
                    </div>
                    <span>
                      Mirrors:{' '}
                      <strong className={mirrorCount <= puzzle.optimalPar ? 'text-white' : 'text-amber-300'}>
                        {mirrorCount}
                      </strong>
                      /{puzzle.optimalPar}
                    </span>
                  </div>
                </div>

                {/* Tactile Glass Toggle Deck */}
                <div className="pt-3 border-t border-white/[0.08] flex flex-wrap items-center gap-2">
                  <TactileToggle
                    checked={showAimGuide}
                    onChange={handleToggleAimGuide}
                    label="Aim Guide"
                    accent="orange"
                    icon={<Crosshair className="w-3.5 h-3.5" />}
                  />
                  <TactileToggle
                    checked={showHeatmap}
                    onChange={() => setShowHeatmap((v) => !v)}
                    label="Echo Hint"
                    accent="amber"
                    icon={<Eye className="w-3.5 h-3.5" />}
                  />
                  <TactileToggle
                    checked={turboMode}
                    onChange={handleToggleTurbo}
                    label="Turbo"
                    accent="violet"
                    icon={<Gauge className="w-3.5 h-3.5" />}
                  />
                  <TactileToggle
                    checked={!muted}
                    onChange={handleToggleMute}
                    label={muted ? 'Muted' : 'Audio'}
                    accent="emerald"
                    icon={muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  />
                </div>
              </div>

              {/* Animated Inline Victory Banner */}
              {justSolved && shareText && !isAnimating && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                >
                  <VictoryBanner
                    puzzle={puzzle}
                    mirrorsUsed={mirrorCount}
                    shotsFired={Math.max(1, shotsFired)}
                    streak={streakState.count}
                    shareText={shareText}
                    onShareToThread={() =>
                      handlePostComment(
                        mirrorCount <= puzzle.optimalPar
                          ? `Matched Par ${puzzle.optimalPar} on REFRACT #${puzzle.puzzleNumber}!`
                          : `Solved REFRACT #${puzzle.puzzleNumber} in ${mirrorCount} mirrors.`,
                        true
                      )
                    }
                    onOptimizeMore={() => {
                      setOptimizing(true);
                      setJustSolved(false);
                    }}
                  />
                </motion.div>
              )}
            </section>

            {/* Right Column: Live Subreddit Telemetry, Leaderboard & Thread */}
            <SubredditPanel
              puzzleId={puzzle.id}
              optimalPar={puzzle.optimalPar}
              stats={stats}
              username={username}
              solvedShareGrid={shareText}
              onPostComment={handlePostComment}
              onUpvoteComment={handleUpvoteComment}
            />
          </div>
        )}

        {activeTab === 'archive' && (
          <ArchiveView
            archiveDates={archiveDates}
            customPuzzles={customPuzzles}
            solvedRecords={solvedRecords}
            activePuzzleId={puzzle.id}
            onSelectDaily={(dateStr) => {
              setActiveTab('daily');
              fetchBoard({ dateStr });
            }}
            onSelectCustom={(customId) => {
              setActiveTab('daily');
              fetchBoard({ customId });
            }}
          />
        )}

        {activeTab === 'forge' && (
          <ForgeView
            username={username}
            onPublishSuccess={(created) => {
              setCustomPuzzles((prev) => [created, ...prev]);
              setActiveTab('daily');
              fetchBoard({ customId: created.id });
            }}
          />
        )}

        {activeTab === 'reddit' && (
          <RedditPostPreview
            puzzle={puzzle}
            totalSolves={stats.totalSolves}
            commentCount={stats.comments.length}
            onLaunchPost={() => setActiveTab('daily')}
          />
        )}
      </main>

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
}
