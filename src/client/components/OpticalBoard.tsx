import React, { useState } from 'react';
import {
  BeamSegmentPoint,
  cellKey,
  Direction,
  MirrorType,
  PuzzleData,
  SimulationResult,
} from '../shared/puzzleEngine';
import { ParticleBurstHandle, ParticleCanvas } from './ParticleCanvas';

export type PlacementMode = 'CYCLE' | 'FWD' | 'BWD';

interface OpticalBoardProps {
  puzzle: PuzzleData;
  mirrors: Record<string, MirrorType>;
  simulation: SimulationResult | null;
  previewSimulation: SimulationResult | null;
  revealedStepCount: number;
  isAnimating: boolean;
  showHeatmap: boolean;
  showAimGuide: boolean;
  placementMode: PlacementMode;
  mirrorHeatmap?: Record<string, number>;
  locked?: boolean;
  particleRef?: React.RefObject<ParticleBurstHandle | null>;
  onToggleCell: (r: number, c: number) => void;
  onClearCell: (r: number, c: number) => void;
}

const COL_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];

function getEmitterRotation(dir: Direction): number {
  switch (dir) {
    case 'E':
      return 0;
    case 'S':
      return 90;
    case 'W':
      return 180;
    case 'N':
      return 270;
  }
}

function buildPartialSegments(
  segments: BeamSegmentPoint[][],
  maxPoints: number
): BeamSegmentPoint[][] {
  if (maxPoints <= 0) return [];
  const result: BeamSegmentPoint[][] = [];
  let remaining = maxPoints;

  for (const seg of segments) {
    if (remaining <= 0) break;
    if (seg.length <= remaining) {
      result.push(seg);
      remaining -= seg.length;
    } else {
      result.push(seg.slice(0, remaining));
      remaining = 0;
    }
  }
  return result;
}

export const OpticalBoard: React.FC<OpticalBoardProps> = ({
  puzzle,
  mirrors,
  simulation,
  previewSimulation,
  revealedStepCount,
  isAnimating,
  showHeatmap,
  showAimGuide,
  placementMode,
  mirrorHeatmap = {},
  locked = false,
  particleRef,
  onToggleCell,
  onClearCell,
}) => {
  const [spotlight, setSpotlight] = useState<{ x: number; y: number } | null>(null);
  const size = puzzle.size;
  const maxHeat = Math.max(1, ...Object.values(mirrorHeatmap));
  const totalHeatSolves = Math.max(1, Object.values(mirrorHeatmap).reduce((a, b) => Math.max(a, b), 0));

  const visibleSegments = simulation
    ? isAnimating
      ? buildPartialSegments(simulation.segments, revealedStepCount)
      : simulation.segments
    : [];

  const guideSegments = !simulation && showAimGuide && previewSimulation
    ? previewSimulation.segments
    : [];

  let activeTip: BeamSegmentPoint | null = null;
  if (isAnimating && visibleSegments.length > 0) {
    const lastSeg = visibleSegments[visibleSegments.length - 1];
    if (lastSeg.length > 0) {
      activeTip = lastSeg[lastSeg.length - 1];
    }
  }

  const litTargetSet = new Set<string>();
  if (simulation) {
    if (!isAnimating) {
      simulation.hitTargets.forEach((t) => litTargetSet.add(cellKey(t.r, t.c)));
    } else {
      let seen = 0;
      for (const seg of simulation.segments) {
        for (const pt of seg) {
          seen++;
          if (seen > revealedStepCount) break;
          if (pt.kind === 'TARGET') {
            litTargetSet.add(cellKey(pt.r, pt.c));
          }
        }
      }
    }
  }

  const hoverMirrorIsBwd = placementMode === 'BWD';

  return (
    <div className="relative w-full max-w-[500px] mx-auto select-none">
      {/* Frosted Glass Chassis with Flowing Multi-Color Prism Border + Cursor Specular Sheen */}
      <div
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          setSpotlight({
            x: ((e.clientX - rect.left) / rect.width) * 100,
            y: ((e.clientY - rect.top) / rect.height) * 100,
          });
        }}
        onMouseLeave={() => setSpotlight(null)}
        className="glass-surface prism-card p-3 sm:p-4 overflow-hidden"
      >
        {/* Subtle cursor-reactive frosted glass light reflection */}
        {spotlight && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 transition-opacity duration-200"
            style={{
              background: `radial-gradient(280px circle at ${spotlight.x}% ${spotlight.y}%, rgba(255, 255, 255, 0.08), transparent 70%)`,
            }}
          />
        )}

        {/* Top Coordinate Ticks (A - F) */}
        <div className="relative z-10 grid grid-cols-[16px_1fr] gap-1.5 mb-1">
          <div />
          <div
            className="grid gap-1.5 px-2"
            style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: size }).map((_, idx) => (
              <span key={idx} className="text-[10px] font-mono text-slate-400 text-center">
                {COL_LABELS[idx]}
              </span>
            ))}
          </div>
        </div>

        <div className="relative z-10 grid grid-cols-[16px_1fr] gap-1.5 items-stretch">
          {/* Left Coordinate Ticks (1 - 6) */}
          <div
            className="grid gap-1.5 py-2"
            style={{ gridTemplateRows: `repeat(${size}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: size }).map((_, idx) => (
              <span
                key={idx}
                className="text-[10px] font-mono text-slate-400 flex items-center justify-center"
              >
                {idx + 1}
              </span>
            ))}
          </div>

          {/* Inner Recessed Optical Well */}
          <div className="relative aspect-square w-full rounded-xl bg-[#05080E]/95 p-2 border border-white/[0.09] shadow-inner">
            <div
              className="grid gap-1.5 w-full h-full relative z-10"
              style={{
                gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
              }}
            >
              {puzzle.cells.map((row, r) =>
                row.map((cell, c) => {
                  const k = cellKey(r, c);
                  const mirror = mirrors[k];
                  const isLitTarget = litTargetSet.has(k);
                  const isGuideLit =
                    !simulation &&
                    showAimGuide &&
                    previewSimulation?.hitTargets.some((t) => t.r === r && t.c === c);
                  const heatVal = mirrorHeatmap[k] || 0;
                  const heatRatio = showHeatmap && cell === 'EMPTY' ? heatVal / maxHeat : 0;
                  const heatPct = Math.round((heatVal / totalHeatSolves) * 100);
                  const isInteractive = cell === 'EMPTY' && !locked;

                  return (
                    <button
                      key={k}
                      type="button"
                      disabled={!isInteractive}
                      onClick={() => isInteractive && onToggleCell(r, c)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        if (isInteractive && mirror) onClearCell(r, c);
                      }}
                      title={
                        showHeatmap && heatRatio > 0.15
                          ? `${COL_LABELS[c]}${r + 1} · ${heatPct}% community mirror activity`
                          : `${COL_LABELS[c]}${r + 1}`
                      }
                      aria-label={
                        cell === 'EMITTER'
                          ? `Emitter at ${COL_LABELS[c]}${r + 1}`
                          : cell === 'TARGET'
                            ? `Crystal target at ${COL_LABELS[c]}${r + 1}${isLitTarget ? ', lit' : ''}`
                            : cell === 'WALL'
                              ? `Obsidian blocker at ${COL_LABELS[c]}${r + 1}`
                              : cell === 'PORTAL_A' || cell === 'PORTAL_B'
                                ? `Quantum portal at ${COL_LABELS[c]}${r + 1}`
                                : `Grid cell ${COL_LABELS[c]}${r + 1}${mirror ? `, ${mirror === 'FWD' ? 'forward slash mirror' : 'backslash mirror'}` : ', empty'}`
                      }
                      className={[
                        'group relative rounded-lg flex items-center justify-center transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4500]',
                        cell === 'WALL'
                          ? 'bg-[#0B0F17] border border-white/[0.04] shadow-inner cursor-default'
                          : cell === 'EMITTER'
                            ? 'bg-gradient-to-br from-[#2D1917] to-[#161B26] border border-[#FF4500]/70 shadow-[0_0_22px_rgba(255,69,0,0.32)] cursor-default overflow-hidden'
                            : cell === 'TARGET'
                              ? isLitTarget
                                ? 'bg-gradient-to-br from-[#104235] to-[#0B231E] border border-[#10B981]/90 shadow-[0_0_28px_rgba(16,185,129,0.5)] cursor-default animate-crystal-ignite'
                                : isGuideLit
                                  ? 'bg-gradient-to-br from-[#13322A] to-[#101B24] border border-[#10B981]/55 shadow-[0_0_16px_rgba(16,185,129,0.22)] cursor-default'
                                  : 'bg-gradient-to-br from-[#132129] to-[#0E161F] border border-[#10B981]/25 cursor-default'
                              : cell === 'PORTAL_A' || cell === 'PORTAL_B'
                                ? 'bg-gradient-to-br from-[#241B44] to-[#131626] border border-violet-400/60 shadow-[0_0_20px_rgba(139,92,246,0.3)] cursor-default'
                                : mirror
                                  ? 'bg-gradient-to-br from-[#263348] to-[#17202D] border border-white/35 hover:border-white/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_4px_12px_rgba(0,0,0,0.3)] cursor-pointer hover:-translate-y-0.5 active:scale-[0.93]'
                                  : 'bg-white/[0.035] border border-white/[0.075] hover:bg-white/[0.09] hover:border-white/[0.26] cursor-pointer hover:-translate-y-0.5 active:scale-[0.93]',
                      ].join(' ')}
                    >
                      {/* Community Echo Heatmap Overlay */}
                      {heatRatio > 0.12 && (
                        <div
                          className="absolute inset-1 rounded-md pointer-events-none transition-opacity"
                          style={{
                            backgroundColor: `rgba(245, 158, 11, ${Math.min(0.42, heatRatio * 0.42)})`,
                            border: `1px solid rgba(245, 158, 11, ${Math.min(0.75, heatRatio * 0.7)})`,
                          }}
                        />
                      )}

                      {/* Center dot & hover mirror preview */}
                      {cell === 'EMPTY' && !mirror && (
                        <>
                          <span className="w-1 h-1 rounded-full bg-slate-500/45 group-hover:opacity-0 transition-opacity pointer-events-none" />
                          {isInteractive && (
                            <svg
                              viewBox="0 0 40 40"
                              className="absolute inset-0 w-full h-full p-2 opacity-0 group-hover:opacity-40 transition-opacity pointer-events-none"
                            >
                              {hoverMirrorIsBwd ? (
                                <line
                                  x1="10"
                                  y1="10"
                                  x2="30"
                                  y2="30"
                                  stroke="#F8FAFC"
                                  strokeWidth="3.2"
                                  strokeLinecap="round"
                                />
                              ) : (
                                <line
                                  x1="10"
                                  y1="30"
                                  x2="30"
                                  y2="10"
                                  stroke="#F8FAFC"
                                  strokeWidth="3.2"
                                  strokeLinecap="round"
                                />
                              )}
                            </svg>
                          )}
                        </>
                      )}

                      {/* Living Emitter with pulsing outer ring */}
                      {cell === 'EMITTER' && (
                        <>
                          <span
                            aria-hidden="true"
                            className="animate-emitter-ring absolute w-7 h-7 rounded-full border border-[#FF4500]/60 pointer-events-none"
                          />
                          <div
                            className="relative flex items-center justify-center w-8 h-8"
                            style={{ transform: `rotate(${getEmitterRotation(puzzle.emitter.dir)}deg)` }}
                          >
                            <svg viewBox="0 0 32 32" className="w-7 h-7">
                              <circle cx="15" cy="16" r="9.5" fill="#121822" stroke="#FF4500" strokeWidth="2" />
                              <polygon points="15,9.5 28,16 15,22.5" fill="#FF5722" />
                              <circle cx="14" cy="16" r="3" fill="#FFF4ED" />
                            </svg>
                          </div>
                        </>
                      )}

                      {/* Target Crystal */}
                      {cell === 'TARGET' && (
                        <svg viewBox="0 0 36 36" className="w-7 h-7 sm:w-8 sm:h-8 pointer-events-none">
                          <polygon
                            points="18,4 30,18 18,32 6,18"
                            fill={isLitTarget ? '#10B981' : '#132620'}
                            stroke={isLitTarget ? '#A7F3D0' : isGuideLit ? '#34D399' : '#10B981'}
                            strokeWidth="2"
                          />
                          <polygon
                            points="18,10 24,18 18,26 12,18"
                            fill={isLitTarget ? '#ECFDF5' : '#0B1B16'}
                            opacity={isLitTarget ? 0.95 : 0.78}
                          />
                        </svg>
                      )}

                      {/* Obsidian Wall Blocker */}
                      {cell === 'WALL' && (
                        <svg viewBox="0 0 32 32" className="w-6 h-6 opacity-55 pointer-events-none">
                          <rect x="5" y="5" width="22" height="22" rx="4" fill="#17202E" stroke="#334155" strokeWidth="1.5" />
                          <line x1="10" y1="10" x2="22" y2="22" stroke="#475569" strokeWidth="1.5" strokeLinecap="round" />
                          <line x1="22" y1="10" x2="10" y2="22" stroke="#475569" strokeWidth="1.5" strokeLinecap="round" />
                        </svg>
                      )}

                      {/* Counter-Rotating Quantum Portal */}
                      {(cell === 'PORTAL_A' || cell === 'PORTAL_B') && (
                        <svg viewBox="0 0 36 36" className="w-7 h-7 pointer-events-none">
                          <g className="origin-center animate-spin-slow">
                            <circle
                              cx="18"
                              cy="18"
                              r="11.5"
                              fill="none"
                              stroke="#C4B5FD"
                              strokeWidth="2"
                              strokeDasharray="4 2.5"
                            />
                          </g>
                          <circle cx="18" cy="18" r="6" fill="#7C3AED" opacity="0.9" />
                          <circle cx="18" cy="18" r="2.3" fill="#F5F3FF" />
                        </svg>
                      )}

                      {/* Specular Glass Mirror (/ or \) */}
                      {mirror && (
                        <svg viewBox="0 0 40 40" className="w-full h-full p-1.5 pointer-events-none">
                          {mirror === 'FWD' ? (
                            <g>
                              <line
                                x1="8"
                                y1="32"
                                x2="32"
                                y2="8"
                                stroke="#090D14"
                                strokeWidth="7.5"
                                strokeLinecap="round"
                              />
                              <line
                                x1="8"
                                y1="32"
                                x2="32"
                                y2="8"
                                stroke="#F8FAFC"
                                strokeWidth="4.2"
                                strokeLinecap="round"
                              />
                              <line
                                x1="10"
                                y1="30"
                                x2="30"
                                y2="10"
                                stroke="#FF7A45"
                                strokeWidth="1.5"
                                strokeLinecap="round"
                                opacity="0.9"
                              />
                            </g>
                          ) : (
                            <g>
                              <line
                                x1="8"
                                y1="8"
                                x2="32"
                                y2="32"
                                stroke="#090D14"
                                strokeWidth="7.5"
                                strokeLinecap="round"
                              />
                              <line
                                x1="8"
                                y1="8"
                                x2="32"
                                y2="32"
                                stroke="#F8FAFC"
                                strokeWidth="4.2"
                                strokeLinecap="round"
                              />
                              <line
                                x1="10"
                                y1="10"
                                x2="30"
                                y2="30"
                                stroke="#FF7A45"
                                strokeWidth="1.5"
                                strokeLinecap="round"
                                opacity="0.9"
                              />
                            </g>
                          )}
                        </svg>
                      )}
                    </button>
                  );
                })
              )}
            </div>

            {/* Animated Marching Aim Guide Overlay */}
            {guideSegments.length > 0 && (
              <svg
                viewBox={`0 0 ${size} ${size}`}
                className="absolute inset-2 w-[calc(100%-1rem)] h-[calc(100%-1rem)] pointer-events-none z-20"
                preserveAspectRatio="none"
              >
                {guideSegments.map((seg, idx) => {
                  if (seg.length < 2) return null;
                  const pts = seg.map((p) => `${p.x},${p.y}`).join(' ');
                  return (
                    <polyline
                      key={idx}
                      points={pts}
                      fill="none"
                      stroke="#FF7847"
                      strokeWidth={0.048}
                      strokeDasharray="0.11 0.11"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity={0.56}
                      className="animate-beam-march"
                    />
                  );
                })}
              </svg>
            )}

            {/* Blazing Kinetic Laser Beam + Photon Head Overlay */}
            {visibleSegments.length > 0 && (
              <svg
                viewBox={`0 0 ${size} ${size}`}
                className="absolute inset-2 w-[calc(100%-1rem)] h-[calc(100%-1rem)] pointer-events-none z-20"
                preserveAspectRatio="none"
              >
                <defs>
                  <filter id="beam-glow" x="-30%" y="-30%" width="160%" height="160%">
                    <feGaussianBlur stdDeviation="0.12" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                {visibleSegments.map((seg, idx) => {
                  if (seg.length < 2) return null;
                  const pts = seg.map((p) => `${p.x},${p.y}`).join(' ');
                  const active = isAnimating || simulation?.allTargetsHit;
                  return (
                    <g key={idx}>
                      <polyline
                        points={pts}
                        fill="none"
                        stroke="#FF4500"
                        strokeWidth={active ? 0.16 : 0.08}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        opacity={active ? 0.58 : 0.3}
                        filter="url(#beam-glow)"
                      />
                      <polyline
                        points={pts}
                        fill="none"
                        stroke={simulation?.allTargetsHit && !isAnimating ? '#FFE7D9' : '#FF723F'}
                        strokeWidth={active ? 0.074 : 0.042}
                        strokeDasharray={active ? undefined : '0.14 0.12'}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        opacity={active ? 1 : 0.78}
                      />
                      {seg
                        .filter((p) => p.kind === 'BOUNCE' || p.kind === 'TARGET')
                        .map((p, pIdx) => (
                          <circle
                            key={pIdx}
                            cx={p.x}
                            cy={p.y}
                            r={p.kind === 'TARGET' ? 0.145 : 0.095}
                            fill={p.kind === 'TARGET' ? '#10B981' : '#FFF1EA'}
                            opacity={active ? 0.96 : 0.65}
                          />
                        ))}
                    </g>
                  );
                })}

                {activeTip && (
                  <g>
                    <circle cx={activeTip.x} cy={activeTip.y} r={0.23} fill="#FF4500" opacity={0.48} />
                    <circle cx={activeTip.x} cy={activeTip.y} r={0.11} fill="#FFFFFF" />
                  </g>
                )}
              </svg>
            )}

            <ParticleCanvas ref={particleRef} />
          </div>
        </div>
      </div>
    </div>
  );
};
