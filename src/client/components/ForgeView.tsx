import React, { useState } from 'react';
import { Check, Eraser, RotateCw, Upload } from 'lucide-react';
import { CellType, Coord, Direction, GRID_SIZE, PuzzleData, solvePuzzle } from '../shared/puzzleEngine';

type ForgeTool = 'EMITTER' | 'TARGET' | 'WALL' | 'PORTAL' | 'ERASE';

interface ForgeViewProps {
  username: string;
  onPublishSuccess: (puzzle: PuzzleData) => void;
}

const NEXT_DIR: Record<Direction, Direction> = {
  E: 'S',
  S: 'W',
  W: 'N',
  N: 'E',
};

export const ForgeView: React.FC<ForgeViewProps> = ({ username, onPublishSuccess }) => {
  const [title, setTitle] = useState('Subreddit Gauntlet');
  const [tool, setTool] = useState<ForgeTool>('TARGET');
  const [emitterDir, setEmitterDir] = useState<Direction>('E');
  const [cells, setCells] = useState<CellType[][]>(() => {
    const grid: CellType[][] = Array.from({ length: GRID_SIZE }, () =>
      Array.from({ length: GRID_SIZE }, () => 'EMPTY' as CellType)
    );
    grid[2][0] = 'EMITTER';
    grid[0][4] = 'TARGET';
    grid[4][4] = 'TARGET';
    grid[5][1] = 'TARGET';
    grid[2][3] = 'WALL';
    grid[3][1] = 'WALL';
    return grid;
  });
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  const extractBoardMeta = (grid: CellType[][]) => {
    let emitter: { r: number; c: number; dir: Direction } | null = null;
    const targets: Coord[] = [];
    let portalA: Coord | null = null;
    let portalB: Coord | null = null;

    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const cell = grid[r][c];
        if (cell === 'EMITTER') emitter = { r, c, dir: emitterDir };
        if (cell === 'TARGET') targets.push({ r, c });
        if (cell === 'PORTAL_A') portalA = { r, c };
        if (cell === 'PORTAL_B') portalB = { r, c };
      }
    }
    return {
      emitter,
      targets,
      portals: portalA && portalB ? { a: portalA, b: portalB } : undefined,
    };
  };

  const handleCellClick = (r: number, c: number) => {
    setStatusMsg(null);
    setErrorMsg(null);
    setCells((prev) => {
      const next = prev.map((row) => [...row]);
      if (tool === 'ERASE') {
        next[r][c] = 'EMPTY';
        return next;
      }
      if (tool === 'EMITTER') {
        if (next[r][c] === 'EMITTER') {
          setEmitterDir((d) => NEXT_DIR[d]);
          return next;
        }
        for (let rr = 0; rr < GRID_SIZE; rr++) {
          for (let cc = 0; cc < GRID_SIZE; cc++) {
            if (next[rr][cc] === 'EMITTER') next[rr][cc] = 'EMPTY';
          }
        }
        next[r][c] = 'EMITTER';
        return next;
      }
      if (tool === 'PORTAL') {
        if (next[r][c] === 'PORTAL_A' || next[r][c] === 'PORTAL_B') {
          next[r][c] = 'EMPTY';
          return next;
        }
        let hasA = false;
        let hasB = false;
        for (let rr = 0; rr < GRID_SIZE; rr++) {
          for (let cc = 0; cc < GRID_SIZE; cc++) {
            if (next[rr][cc] === 'PORTAL_A') hasA = true;
            if (next[rr][cc] === 'PORTAL_B') hasB = true;
          }
        }
        if (!hasA) {
          next[r][c] = 'PORTAL_A';
        } else if (!hasB) {
          next[r][c] = 'PORTAL_B';
        } else {
          setErrorMsg('Maximum 2 paired portals per board. Erase one first.');
        }
        return next;
      }
      if (tool === 'TARGET') {
        next[r][c] = next[r][c] === 'TARGET' ? 'EMPTY' : 'TARGET';
        return next;
      }
      if (tool === 'WALL') {
        next[r][c] = next[r][c] === 'WALL' ? 'EMPTY' : 'WALL';
        return next;
      }
      return next;
    });
  };

  const handleVerifyLocal = () => {
    setErrorMsg(null);
    setStatusMsg(null);
    const meta = extractBoardMeta(cells);
    if (!meta.emitter) {
      setErrorMsg('Place an Emitter on the board first.');
      return;
    }
    if (meta.targets.length < 2) {
      setErrorMsg('Place at least 2 Target Crystals.');
      return;
    }
    const candidate: PuzzleData = {
      id: 'preview',
      puzzleNumber: 999,
      dateStr: 'custom',
      title,
      size: GRID_SIZE,
      cells,
      emitter: meta.emitter,
      targets: meta.targets,
      portals: meta.portals,
      optimalPar: 4,
      difficulty: 'Tactical',
    };
    const res = solvePuzzle(candidate, 5);
    if (!res.solvable) {
      setErrorMsg('No solution found within 5 mirrors. Try adjusting walls or targets.');
    } else if (res.optimalPar === 0) {
      setErrorMsg('Beam already hits all crystals with 0 mirrors. Add a wall or offset a target.');
    } else {
      setStatusMsg(`Verified solvable! Optimal Par is ${res.optimalPar} mirrors.`);
    }
  };

  const handlePublish = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    const meta = extractBoardMeta(cells);
    if (!meta.emitter || meta.targets.length < 2) {
      setErrorMsg('Include 1 Emitter and at least 2 Target Crystals before publishing.');
      return;
    }
    setPublishing(true);
    try {
      const resp = await fetch('/api/puzzle/custom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          author: username,
          cells,
          emitter: meta.emitter,
          targets: meta.targets,
          portals: meta.portals,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setErrorMsg(data.error || 'Failed to publish board.');
        return;
      }
      onPublishSuccess(data.puzzle as PuzzleData);
    } catch {
      setErrorMsg('Network error while publishing puzzle.');
    } finally {
      setPublishing(false);
    }
  };

  const tools: { id: ForgeTool; label: string }[] = [
    { id: 'EMITTER', label: 'Emitter' },
    { id: 'TARGET', label: 'Crystal' },
    { id: 'WALL', label: 'Wall' },
    { id: 'PORTAL', label: 'Portal Pair' },
    { id: 'ERASE', label: 'Erase' },
  ];

  const emitterRot = emitterDir === 'E' ? 0 : emitterDir === 'S' ? 90 : emitterDir === 'W' ? 180 : 270;

  return (
    <div className="max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-[460px_1fr] gap-8 items-start">
      {/* Frosted Glass Forge Board */}
      <div className="glass-surface prism-card p-4">
        <div className="aspect-square w-full rounded-xl bg-[#070A10]/90 p-2 border border-white/[0.08]">
          <div className="grid grid-cols-6 grid-rows-6 gap-1.5 w-full h-full">
            {cells.map((row, r) =>
              row.map((cell, c) => (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => handleCellClick(r, c)}
                  className="rounded-lg bg-white/[0.04] border border-white/[0.08] hover:border-white/[0.25] flex items-center justify-center cursor-pointer transition-colors"
                >
                  {cell === 'EMITTER' && (
                    <div style={{ transform: `rotate(${emitterRot}deg)` }}>
                      <svg viewBox="0 0 32 32" className="w-7 h-7">
                        <circle cx="15" cy="16" r="9" fill="#111822" stroke="#FF4500" strokeWidth="2" />
                        <polygon points="15,10 27,16 15,22" fill="#FF4500" />
                      </svg>
                    </div>
                  )}
                  {cell === 'TARGET' && (
                    <svg viewBox="0 0 36 36" className="w-7 h-7">
                      <polygon points="18,4 30,18 18,32 6,18" fill="#132620" stroke="#10B981" strokeWidth="2" />
                    </svg>
                  )}
                  {cell === 'WALL' && (
                    <svg viewBox="0 0 32 32" className="w-6 h-6 opacity-60">
                      <rect x="6" y="6" width="20" height="20" rx="3" fill="#1E293B" stroke="#475569" strokeWidth="1.5" />
                    </svg>
                  )}
                  {(cell === 'PORTAL_A' || cell === 'PORTAL_B') && (
                    <svg viewBox="0 0 36 36" className="w-7 h-7">
                      <circle cx="18" cy="18" r="10" fill="none" stroke="#A78BFA" strokeWidth="2" strokeDasharray="4 2" />
                      <circle cx="18" cy="18" r="4" fill="#8B5CF6" />
                    </svg>
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="glass-surface prism-card p-6 flex flex-col gap-5">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Community Puzzle Forge</h1>
          <p className="text-sm text-slate-400 mt-1">
            Craft a 6×6 challenge board, verify its exact optimal Par with the solver, and publish it for the subreddit to beat.
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="forge-title" className="text-xs font-medium text-slate-300">
            Puzzle Title
          </label>
          <input
            id="forge-title"
            type="text"
            maxLength={36}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded-xl bg-[#080C12]/90 border border-white/[0.1] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#FF4500]/70"
          />
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-300">Placement Tool</span>
            <button
              type="button"
              onClick={() => setEmitterDir((d) => NEXT_DIR[d])}
              className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              Rotate Emitter ({emitterDir})
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {tools.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTool(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  tool === t.id
                    ? 'bg-gradient-to-r from-[#FF4500] to-[#F97316] text-white shadow-[0_6px_16px_rgba(255,69,0,0.28)]'
                    : 'bg-white/[0.04] border border-white/[0.1] text-slate-300 hover:text-white hover:bg-white/[0.08]'
                }`}
              >
                {t.id === 'ERASE' && <Eraser className="w-3.5 h-3.5" />}
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {statusMsg && (
          <div className="rounded-xl bg-[#0F2A22]/90 border border-[#10B981]/50 px-3.5 py-2.5 text-xs text-[#A7F3D0]">
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div className="rounded-xl bg-[#2A1418]/90 border border-rose-500/45 px-3.5 py-2.5 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleVerifyLocal}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-slate-100 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5 text-[#10B981]" />
            Verify Solver Par
          </button>

          <button
            type="button"
            onClick={handlePublish}
            disabled={publishing}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#FF4500] to-[#F97316] hover:brightness-110 disabled:opacity-50 text-white text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-[0_6px_18px_rgba(255,69,0,0.28)]"
          >
            <Upload className="w-3.5 h-3.5" />
            {publishing ? 'Publishing...' : 'Publish to Subreddit'}
          </button>
        </div>
      </div>
    </div>
  );
};
