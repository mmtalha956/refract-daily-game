export type Direction = 'N' | 'E' | 'S' | 'W';
export type CellType = 'EMPTY' | 'EMITTER' | 'TARGET' | 'WALL' | 'PORTAL_A' | 'PORTAL_B';
export type MirrorType = 'FWD' | 'BWD'; // FWD = '/', BWD = '\'

export interface Coord {
  r: number;
  c: number;
}

export interface PuzzleData {
  id: string;
  puzzleNumber: number;
  dateStr: string;
  title: string;
  size: number;
  cells: CellType[][];
  emitter: {
    r: number;
    c: number;
    dir: Direction;
  };
  targets: Coord[];
  portals?: {
    a: Coord;
    b: Coord;
  };
  optimalPar: number;
  difficulty: 'Standard' | 'Tactical' | 'Master';
  author?: string;
}

export interface BeamStep {
  r: number;
  c: number;
  enterDir: Direction;
  exitDir: Direction;
  action: 'EMIT' | 'PASS' | 'BOUNCE_FWD' | 'BOUNCE_BWD' | 'TARGET' | 'PORTAL' | 'WALL' | 'EXIT' | 'LOOP';
}

export interface BeamSegmentPoint {
  x: number; // grid coordinate + 0.5 for center, or edge 0..size
  y: number;
  r: number;
  c: number;
  kind: 'EMIT' | 'CELL' | 'BOUNCE' | 'TARGET' | 'PORTAL_IN' | 'PORTAL_OUT' | 'WALL' | 'EDGE';
}

export interface SimulationResult {
  segments: BeamSegmentPoint[][];
  steps: BeamStep[];
  visitedCells: Set<string>;
  hitTargets: Coord[];
  allTargetsHit: boolean;
  mirrorCount: number;
  bounces: number;
  loopDetected: boolean;
}

export const GRID_SIZE = 6;
const EPOCH_UTC_MS = Date.UTC(2026, 9, 27); // Oct 27, 2026 -> Dec 8, 2026 = #42

const PUZZLE_TITLES = [
  'Prism Corridor',
  'Signal Crossfire',
  'Emerald Lattice',
  'Anodized Echo',
  'Ricochet Relay',
  'Twin Aperture',
  'Obsidian Turn',
  'Amber Tangent',
  'Refraction Vault',
  'Kinetic Horizon',
  'Mirror Matrix',
  'Phase Shift',
  'Crystal Conduit',
  'Vector Gate',
  'Specular Fold',
  'Photon Pivot',
  'Zero Latency',
  'Solaris Sweep',
  'Apex Angle',
  'Subreddit Spark',
];

export function cellKey(r: number, c: number): string {
  return `${r},${c}`;
}

export function getDelta(dir: Direction): { dr: number; dc: number } {
  switch (dir) {
    case 'N':
      return { dr: -1, dc: 0 };
    case 'E':
      return { dr: 0, dc: 1 };
    case 'S':
      return { dr: 1, dc: 0 };
    case 'W':
      return { dr: 0, dc: -1 };
  }
}

export function reflectDirection(dir: Direction, mirror: MirrorType): Direction {
  if (mirror === 'FWD') {
    // '/' mirror
    switch (dir) {
      case 'E':
        return 'N';
      case 'W':
        return 'S';
      case 'N':
        return 'E';
      case 'S':
        return 'W';
    }
  } else {
    // '\' mirror
    switch (dir) {
      case 'E':
        return 'S';
      case 'W':
        return 'N';
      case 'N':
        return 'W';
      case 'S':
        return 'E';
    }
  }
}

export function getTodayDateStr(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getPuzzleNumberForDate(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utc = Date.UTC(y, m - 1, d);
  const diffDays = Math.round((utc - EPOCH_UTC_MS) / 86400000);
  return Math.max(1, diffDays);
}

export function getRecentDateStrings(count = 7): string[] {
  const now = new Date();
  const dates: string[] = [];
  for (let i = 0; i < count; i++) {
    const dt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const d = String(dt.getUTCDate()).padStart(2, '0');
    dates.push(`${y}-${m}-${d}`);
  }
  return dates;
}

export function formatReadableDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function simulateBeam(
  puzzle: PuzzleData,
  mirrors: Record<string, MirrorType>
): SimulationResult {
  const size = puzzle.size;
  const segments: BeamSegmentPoint[][] = [];
  let currentSeg: BeamSegmentPoint[] = [];
  const steps: BeamStep[] = [];
  const visitedCells = new Set<string>();
  const visitedDir = new Set<string>();
  const hitTargetKeys = new Set<string>();
  const hitTargets: Coord[] = [];

  let { r, c, dir } = puzzle.emitter;
  let bounces = 0;
  let loopDetected = false;

  currentSeg.push({
    x: c + 0.5,
    y: r + 0.5,
    r,
    c,
    kind: 'EMIT',
  });
  steps.push({
    r,
    c,
    enterDir: dir,
    exitDir: dir,
    action: 'EMIT',
  });
  visitedCells.add(cellKey(r, c));

  const maxIterations = size * size * 4 + 8;
  for (let iter = 0; iter < maxIterations; iter++) {
    const { dr, dc } = getDelta(dir);
    const nr = r + dr;
    const nc = c + dc;

    if (nr < 0 || nr >= size || nc < 0 || nc >= size) {
      // Exits board at cell boundary
      currentSeg.push({
        x: c + 0.5 + dc * 0.5,
        y: r + 0.5 + dr * 0.5,
        r,
        c,
        kind: 'EDGE',
      });
      steps.push({
        r,
        c,
        enterDir: dir,
        exitDir: dir,
        action: 'EXIT',
      });
      break;
    }

    const stateKey = `${nr},${nc},${dir}`;
    if (visitedDir.has(stateKey)) {
      currentSeg.push({
        x: nc + 0.5,
        y: nr + 0.5,
        r: nr,
        c: nc,
        kind: 'WALL',
      });
      steps.push({
        r: nr,
        c: nc,
        enterDir: dir,
        exitDir: dir,
        action: 'LOOP',
      });
      loopDetected = true;
      break;
    }
    visitedDir.add(stateKey);
    visitedCells.add(cellKey(nr, nc));

    r = nr;
    c = nc;
    const cell = puzzle.cells[r][c];

    if (cell === 'WALL' || cell === 'EMITTER') {
      currentSeg.push({
        x: c + 0.5 - dc * 0.25,
        y: r + 0.5 - dr * 0.25,
        r,
        c,
        kind: 'WALL',
      });
      steps.push({
        r,
        c,
        enterDir: dir,
        exitDir: dir,
        action: 'WALL',
      });
      break;
    }

    if (cell === 'TARGET') {
      const k = cellKey(r, c);
      if (!hitTargetKeys.has(k)) {
        hitTargetKeys.add(k);
        hitTargets.push({ r, c });
      }
      currentSeg.push({
        x: c + 0.5,
        y: r + 0.5,
        r,
        c,
        kind: 'TARGET',
      });
      steps.push({
        r,
        c,
        enterDir: dir,
        exitDir: dir,
        action: 'TARGET',
      });
      continue;
    }

    if ((cell === 'PORTAL_A' || cell === 'PORTAL_B') && puzzle.portals) {
      currentSeg.push({
        x: c + 0.5,
        y: r + 0.5,
        r,
        c,
        kind: 'PORTAL_IN',
      });
      steps.push({
        r,
        c,
        enterDir: dir,
        exitDir: dir,
        action: 'PORTAL',
      });
      segments.push(currentSeg);

      const dest = cell === 'PORTAL_A' ? puzzle.portals.b : puzzle.portals.a;
      r = dest.r;
      c = dest.c;
      visitedCells.add(cellKey(r, c));

      currentSeg = [
        {
          x: c + 0.5,
          y: r + 0.5,
          r,
          c,
          kind: 'PORTAL_OUT',
        },
      ];
      continue;
    }

    // EMPTY cell — check player mirror
    const mirror = mirrors[cellKey(r, c)];
    if (mirror) {
      const nextDir = reflectDirection(dir, mirror);
      bounces += 1;
      currentSeg.push({
        x: c + 0.5,
        y: r + 0.5,
        r,
        c,
        kind: 'BOUNCE',
      });
      steps.push({
        r,
        c,
        enterDir: dir,
        exitDir: nextDir,
        action: mirror === 'FWD' ? 'BOUNCE_FWD' : 'BOUNCE_BWD',
      });
      dir = nextDir;
    } else {
      currentSeg.push({
        x: c + 0.5,
        y: r + 0.5,
        r,
        c,
        kind: 'CELL',
      });
      steps.push({
        r,
        c,
        enterDir: dir,
        exitDir: dir,
        action: 'PASS',
      });
    }
  }

  if (currentSeg.length > 0) {
    segments.push(currentSeg);
  }

  return {
    segments,
    steps,
    visitedCells,
    hitTargets,
    allTargetsHit: hitTargetKeys.size === puzzle.targets.length && puzzle.targets.length > 0,
    mirrorCount: Object.keys(mirrors).length,
    bounces,
    loopDetected,
  };
}

function canonicalMirrorKey(mirrors: Record<string, MirrorType>): string {
  const keys = Object.keys(mirrors).sort();
  return keys.map((k) => `${k}:${mirrors[k]}`).join('|');
}

export function solvePuzzle(
  puzzle: PuzzleData,
  maxMirrors = 5
): { solvable: boolean; optimalPar: number; solution: Record<string, MirrorType> | null } {
  const initialSim = simulateBeam(puzzle, {});
  if (initialSim.allTargetsHit) {
    return { solvable: true, optimalPar: 0, solution: {} };
  }

  interface QueueNode {
    mirrors: Record<string, MirrorType>;
    count: number;
  }

  const queue: QueueNode[] = [{ mirrors: {}, count: 0 }];
  const visitedStates = new Set<string>(['']);
  let head = 0;
  const MAX_EXPLORED = 12000;

  while (head < queue.length && visitedStates.size < MAX_EXPLORED) {
    const node = queue[head++];
    if (node.count >= maxMirrors) continue;

    const sim = simulateBeam(puzzle, node.mirrors);
    // Find unique empty cells along current beam path that do not have mirrors yet
    const candidateKeys: string[] = [];
    const seenCandidates = new Set<string>();
    for (const step of sim.steps) {
      if (step.action !== 'PASS') continue;
      const k = cellKey(step.r, step.c);
      if (puzzle.cells[step.r][step.c] === 'EMPTY' && !node.mirrors[k] && !seenCandidates.has(k)) {
        seenCandidates.add(k);
        candidateKeys.push(k);
      }
    }

    for (const k of candidateKeys) {
      for (const mType of ['FWD', 'BWD'] as MirrorType[]) {
        const nextMirrors = { ...node.mirrors, [k]: mType };
        const stateSig = canonicalMirrorKey(nextMirrors);
        if (visitedStates.has(stateSig)) continue;
        visitedStates.add(stateSig);

        const nextSim = simulateBeam(puzzle, nextMirrors);
        if (nextSim.allTargetsHit) {
          return {
            solvable: true,
            optimalPar: node.count + 1,
            solution: nextMirrors,
          };
        }

        if (node.count + 1 < maxMirrors) {
          queue.push({ mirrors: nextMirrors, count: node.count + 1 });
        }
      }
    }
  }

  return { solvable: false, optimalPar: -1, solution: null };
}

function getCuratedFallbackPuzzle(dateStr: string, puzzleNumber: number): PuzzleData {
  const size = GRID_SIZE;
  const cells: CellType[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => 'EMPTY' as CellType)
  );
  // Hand-crafted crisp Par 4 puzzle
  cells[2][0] = 'EMITTER';
  cells[0][3] = 'TARGET';
  cells[3][5] = 'TARGET';
  cells[5][1] = 'TARGET';
  cells[2][4] = 'WALL';
  cells[1][1] = 'WALL';
  cells[4][3] = 'WALL';
  cells[0][1] = 'WALL';

  const targets: Coord[] = [
    { r: 0, c: 3 },
    { r: 3, c: 5 },
    { r: 5, c: 1 },
  ];

  const puzzle: PuzzleData = {
    id: `daily-${dateStr}`,
    puzzleNumber,
    dateStr,
    title: PUZZLE_TITLES[puzzleNumber % PUZZLE_TITLES.length],
    size,
    cells,
    emitter: { r: 2, c: 0, dir: 'E' },
    targets,
    optimalPar: 4,
    difficulty: 'Tactical',
  };

  const solved = solvePuzzle(puzzle, 5);
  if (solved.solvable && solved.optimalPar > 0) {
    puzzle.optimalPar = solved.optimalPar;
  }
  return puzzle;
}

export function getDailyPuzzle(dateStr: string = getTodayDateStr()): PuzzleData {
  const puzzleNumber = getPuzzleNumberForDate(dateStr);
  const seed = hashSeed(`REFRACT_V1_${dateStr}`);
  const rng = createRng(seed);
  const size = GRID_SIZE;

  const usePortals = puzzleNumber % 3 === 1 && puzzleNumber !== 42; // Keep #42 classic pure optics, #40/#43 etc use Portals!

  for (let attempt = 0; attempt < 90; attempt++) {
    const cells: CellType[][] = Array.from({ length: size }, () =>
      Array.from({ length: size }, () => 'EMPTY' as CellType)
    );

    // Pick emitter on perimeter facing inward
    const edge = Math.floor(rng() * 4);
    let er = 0;
    let ec = 0;
    let edir: Direction = 'E';
    const pos = 1 + Math.floor(rng() * (size - 2));
    if (edge === 0) {
      er = 0;
      ec = pos;
      edir = 'S';
    } else if (edge === 1) {
      er = pos;
      ec = size - 1;
      edir = 'W';
    } else if (edge === 2) {
      er = size - 1;
      ec = pos;
      edir = 'N';
    } else {
      er = pos;
      ec = 0;
      edir = 'E';
    }
    cells[er][ec] = 'EMITTER';

    // Constructive random path with 4-5 bounces
    let cr = er;
    let cc = ec;
    let cdir = edir;
    const pathCells = new Set<string>([cellKey(er, ec)]);
    const pivotCells = new Set<string>();
    const pathOrder: Coord[] = [];
    const targetBounces = 4 + (rng() > 0.45 ? 1 : 0);
    let validWalk = true;

    for (let b = 0; b <= targetBounces; b++) {
      const { dr, dc } = getDelta(cdir);
      // Max steps available in current direction
      let maxSteps = 0;
      let tr = cr + dr;
      let tc = cc + dc;
      while (tr >= 0 && tr < size && tc >= 0 && tc < size && !pivotCells.has(cellKey(tr, tc))) {
        maxSteps++;
        tr += dr;
        tc += dc;
      }

      if (maxSteps < 2) {
        validWalk = false;
        break;
      }

      const stepLen = b === targetBounces
        ? Math.min(maxSteps, 2 + Math.floor(rng() * 3))
        : 1 + Math.floor(rng() * Math.min(maxSteps, size - 2));

      for (let s = 1; s <= stepLen; s++) {
        cr += dr;
        cc += dc;
        pathCells.add(cellKey(cr, cc));
        pathOrder.push({ r: cr, c: cc });
      }

      if (b < targetBounces) {
        // Choose perpendicular turn that stays inside grid (at least 1 cell room)
        const perpDirs: Direction[] =
          cdir === 'N' || cdir === 'S' ? ['E', 'W'] : ['N', 'S'];
        const chosenDir = rng() > 0.5 ? perpDirs[0] : perpDirs[1];
        const fallbackDir = chosenDir === perpDirs[0] ? perpDirs[1] : perpDirs[0];

        const checkRoom = (d: Direction) => {
          const dt = getDelta(d);
          const nr = cr + dt.dr;
          const nc = cc + dt.dc;
          return nr >= 0 && nr < size && nc >= 0 && nc < size && !pivotCells.has(cellKey(nr, nc));
        };

        if (checkRoom(chosenDir)) {
          cdir = chosenDir;
        } else if (checkRoom(fallbackDir)) {
          cdir = fallbackDir;
        } else {
          validWalk = false;
          break;
        }
        pivotCells.add(cellKey(cr, cc));
      }
    }

    if (!validWalk || pathOrder.length < 7) continue;

    // Place 3 or 4 targets on non-pivot path cells spread out along the route
    const nonPivotPath = pathOrder.filter(
      (p) => !pivotCells.has(cellKey(p.r, p.c)) && !(p.r === er && p.c === ec)
    );
    const uniqueNonPivot: Coord[] = [];
    const seenNP = new Set<string>();
    for (const p of nonPivotPath) {
      const k = cellKey(p.r, p.c);
      if (!seenNP.has(k)) {
        seenNP.add(k);
        uniqueNonPivot.push(p);
      }
    }

    if (uniqueNonPivot.length < 3) continue;

    const desiredTargets = targetBounces >= 5 ? 4 : 3;
    const targets: Coord[] = [];
    for (let ti = 0; ti < desiredTargets; ti++) {
      const idx = Math.min(
        uniqueNonPivot.length - 1,
        Math.floor(((ti + 1) * uniqueNonPivot.length) / (desiredTargets + 0.4))
      );
      const tCoord = uniqueNonPivot[idx];
      if (!targets.some((t) => t.r === tCoord.r && t.c === tCoord.c)) {
        targets.push(tCoord);
        cells[tCoord.r][tCoord.c] = 'TARGET';
      }
    }

    if (targets.length < 3) continue;

    // Optionally add 1 quantum portal pair off the direct path to create cool shortcuts
    let portals: { a: Coord; b: Coord } | undefined;
    const emptyOffPath: Coord[] = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (cells[r][c] === 'EMPTY' && !pathCells.has(cellKey(r, c))) {
          emptyOffPath.push({ r, c });
        }
      }
    }

    // Shuffle emptyOffPath deterministically
    for (let i = emptyOffPath.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [emptyOffPath[i], emptyOffPath[j]] = [emptyOffPath[j], emptyOffPath[i]];
    }

    if (usePortals && emptyOffPath.length >= 6) {
      const pa = emptyOffPath.pop()!;
      const pb = emptyOffPath.pop()!;
      cells[pa.r][pa.c] = 'PORTAL_A';
      cells[pb.r][pb.c] = 'PORTAL_B';
      portals = { a: pa, b: pb };
    }

    // Place 4 to 7 obsidian blockers on remaining off-path cells
    const wallCount = Math.min(emptyOffPath.length, 4 + Math.floor(rng() * 4));
    for (let w = 0; w < wallCount; w++) {
      const wc = emptyOffPath[w];
      cells[wc.r][wc.c] = 'WALL';
    }

    const candidate: PuzzleData = {
      id: `daily-${dateStr}`,
      puzzleNumber,
      dateStr,
      title: PUZZLE_TITLES[puzzleNumber % PUZZLE_TITLES.length],
      size,
      cells,
      emitter: { r: er, c: ec, dir: edir },
      targets,
      portals,
      optimalPar: targetBounces,
      difficulty: 'Standard',
    };

    const solved = solvePuzzle(candidate, 5);
    if (solved.solvable && solved.optimalPar >= 3 && solved.optimalPar <= 5) {
      candidate.optimalPar = solved.optimalPar;
      candidate.difficulty =
        solved.optimalPar <= 3
          ? 'Standard'
          : solved.optimalPar === 4
          ? 'Tactical'
          : 'Master';
      return candidate;
    }
  }

  return getCuratedFallbackPuzzle(dateStr, puzzleNumber);
}

export function generateRedditShareText(params: {
  puzzle: PuzzleData;
  mirrors: Record<string, MirrorType>;
  sim: SimulationResult;
  shotsFired: number;
  streak: number;
}): string {
  const { puzzle, mirrors, sim, shotsFired, streak } = params;
  const parDiff = sim.mirrorCount - puzzle.optimalPar;
  const parBadge =
    parDiff < 0
      ? `${sim.mirrorCount}/${puzzle.optimalPar} Mirrors (UNDER PAR!)`
      : parDiff === 0
      ? `${sim.mirrorCount}/${puzzle.optimalPar} Mirrors (PAR!)`
      : `${sim.mirrorCount}/${puzzle.optimalPar} Mirrors`;

  const rows: string[] = [];
  for (let r = 0; r < puzzle.size; r++) {
    let line = '';
    for (let c = 0; c < puzzle.size; c++) {
      const k = cellKey(r, c);
      const cell = puzzle.cells[r][c];
      if (cell === 'EMITTER') {
        line += '▶️';
      } else if (cell === 'TARGET') {
        line += '🟩';
      } else if (cell === 'WALL') {
        line += '⬛';
      } else if (cell === 'PORTAL_A' || cell === 'PORTAL_B') {
        line += '🟪';
      } else if (mirrors[k]) {
        // Spoiler-free mirror marker (does not reveal / vs \)
        line += '⬜';
      } else if (sim.visitedCells.has(k)) {
        line += '🟧';
      } else {
        line += '▫️';
      }
    }
    rows.push(line);
  }

  const shotText = shotsFired === 1 ? '1st Shot' : `${shotsFired} Shots`;
  const streakText = streak > 0 ? ` · Streak ${streak}d` : '';

  return [
    `**REFRACT #${puzzle.puzzleNumber}** · ${puzzle.title} · **${parBadge}** · ${shotText}${streakText}`,
    '',
    ...rows,
    '',
    `^(Played in r/GamesOnReddit · Can you beat Par ${puzzle.optimalPar}?)`,
  ].join('\n');
}
