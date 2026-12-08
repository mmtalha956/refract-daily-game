import express from 'express';
import { createServer, context, getServerPort, reddit, redis } from '@devvit/web/server';
import {
  getDailyPuzzle,
  getRecentDateStrings,
  getTodayDateStr,
  MirrorType,
  PuzzleData,
  simulateBeam,
  solvePuzzle,
} from '../shared/puzzleEngine';

const app = express();
app.use(express.json());

function getFlairForStreak(streak: number): string {
  if (streak >= 14) return 'Grandmaster Prism';
  if (streak >= 7) return 'Master Tactician';
  if (streak >= 3) return 'Optics Specialist';
  return 'Spark Initiate';
}

async function getCustomPuzzlesList(): Promise<PuzzleData[]> {
  const raw = await redis.get('refract:custom_puzzles');
  if (!raw) return [];
  try {
    return JSON.parse(raw) as PuzzleData[];
  } catch {
    return [];
  }
}

async function resolvePuzzle(dateStr?: string, customId?: string): Promise<PuzzleData> {
  if (customId) {
    const customs = await getCustomPuzzlesList();
    const found = customs.find((p) => p.id === customId);
    if (found) return found;
  }
  const targetDate =
    dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? dateStr : getTodayDateStr();
  return getDailyPuzzle(targetDate);
}

app.get('/api/init', async (req, res) => {
  try {
    const requestedDate = typeof req.query.date === 'string' ? req.query.date : undefined;
    const customId = typeof req.query.customId === 'string' ? req.query.customId : undefined;

    const puzzle = await resolvePuzzle(requestedDate, customId);
    const username = (await reddit.getCurrentUsername()) ?? 'redditor';

    const statsKey = `refract:stats:${puzzle.id}`;
    const histKey = `refract:hist:${puzzle.id}`;
    const heatKey = `refract:heat:${puzzle.id}`;
    const lbKey = `refract:lb:${puzzle.id}`;
    const cmtKey = `refract:comments:${puzzle.id}`;

    const [totalStr, parStr, histHash, heatHash, topLb, rawComments, customPuzzles] =
      await Promise.all([
        redis.hGet(statsKey, 'totalSolves'),
        redis.hGet(statsKey, 'parSolves'),
        redis.hGetAll(histKey),
        redis.hGetAll(heatKey),
        redis.zRange(lbKey, 0, 14, { by: 'rank' }),
        redis.get(cmtKey),
        getCustomPuzzlesList(),
      ]);

    const moveHistogram: Record<string, number> = {};
    for (const [k, v] of Object.entries(histHash || {})) {
      moveHistogram[k] = Number(v) || 0;
    }

    const mirrorHeatmap: Record<string, number> = {};
    for (const [k, v] of Object.entries(heatHash || {})) {
      mirrorHeatmap[k] = Number(v) || 0;
    }

    const leaderboard = (topLb || []).map((item) => {
      try {
        return JSON.parse(item.member);
      } catch {
        return {
          username: item.member,
          flair: 'Spark Initiate',
          mirrors: item.score,
          shots: 1,
          streak: 1,
        };
      }
    });

    const comments = rawComments ? JSON.parse(rawComments) : [];

    const archiveDates = getRecentDateStrings(7).map((d) => {
      const p = getDailyPuzzle(d);
      return {
        dateStr: d,
        puzzleNumber: p.puzzleNumber,
        title: p.title,
        optimalPar: p.optimalPar,
        difficulty: p.difficulty,
        hasPortals: Boolean(p.portals),
        totalSolves: d === puzzle.dateStr ? Number(totalStr || 0) : 0,
      };
    });

    res.json({
      puzzle,
      username: `u/${username}`,
      stats: {
        totalSolves: Number(totalStr || 0),
        parSolves: Number(parStr || 0),
        moveHistogram,
        mirrorHeatmap,
        leaderboard,
        comments,
      },
      archiveDates,
      customPuzzles: customPuzzles.slice(0, 12),
      subreddit: context.subredditName ? `r/${context.subredditName}` : 'r/GamesOnReddit',
    });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.post('/api/submit', async (req, res) => {
  try {
    const { puzzleId, dateStr, mirrors, shotsFired } = req.body as {
      puzzleId: string;
      dateStr?: string;
      mirrors: Record<string, MirrorType>;
      shotsFired: number;
    };

    const customId = puzzleId.startsWith('custom-') ? puzzleId : undefined;
    const puzzle = await resolvePuzzle(dateStr || puzzleId.replace('daily-', ''), customId);

    const sim = simulateBeam(puzzle, mirrors);
    if (!sim.allTargetsHit) {
      res.status(400).json({ error: 'Solution does not ignite all crystals.' });
      return;
    }

    const username = (await reddit.getCurrentUsername()) ?? 'redditor';
    const userKey = `refract:solved:${puzzle.id}:${username}`;
    const firstSolve = await redis.set(userKey, '1', { nx: true });

    const streakKey = `refract:streak:${username}`;
    const currentStreak = Number((await redis.get(streakKey)) || '0');
    const nextStreak = firstSolve ? currentStreak + 1 : Math.max(1, currentStreak);
    if (firstSolve) {
      await redis.set(streakKey, String(nextStreak));
    }

    const statsKey = `refract:stats:${puzzle.id}`;
    await redis.hIncrBy(statsKey, 'totalSolves', 1);
    if (sim.mirrorCount <= puzzle.optimalPar) {
      await redis.hIncrBy(statsKey, 'parSolves', 1);
    }

    const bucketKey =
      sim.mirrorCount >= puzzle.optimalPar + 3
        ? `${puzzle.optimalPar + 3}+`
        : String(sim.mirrorCount);
    await redis.hIncrBy(`refract:hist:${puzzle.id}`, bucketKey, 1);

    for (const k of Object.keys(mirrors)) {
      await redis.hIncrBy(`refract:heat:${puzzle.id}`, k, 1);
    }

    const score = sim.mirrorCount * 1000 + Math.min(999, shotsFired || 1);
    const entry = {
      username: `u/${username}`,
      flair: getFlairForStreak(nextStreak),
      mirrors: sim.mirrorCount,
      shots: Math.max(1, shotsFired || 1),
      streak: nextStreak,
      solvedAt: new Date().toISOString(),
    };
    await redis.zAdd(`refract:lb:${puzzle.id}`, {
      member: JSON.stringify(entry),
      score,
    });

    res.json({ verified: true, optimalPar: puzzle.optimalPar, mirrorsUsed: sim.mirrorCount });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.post('/api/comment', async (req, res) => {
  try {
    const { puzzleId, body, shareGrid } = req.body as {
      puzzleId: string;
      body: string;
      shareGrid?: string;
    };
    const username = (await reddit.getCurrentUsername()) ?? 'redditor';
    const fullComment = shareGrid ? `${body}\n\n${shareGrid}` : body;

    if (context.postId) {
      await reddit.submitComment({
        id: context.postId,
        text: fullComment,
      });
    }

    const cmtKey = `refract:comments:${puzzleId}`;
    const existingRaw = await redis.get(cmtKey);
    const comments = existingRaw ? JSON.parse(existingRaw) : [];
    const newComment = {
      id: `cmt-${Date.now()}`,
      username: `u/${username}`,
      flair: 'Spark Initiate',
      body,
      shareGrid,
      createdAt: new Date().toISOString(),
      upvotes: 1,
    };
    comments.unshift(newComment);
    await redis.set(cmtKey, JSON.stringify(comments.slice(0, 40)));

    res.json({ comment: newComment, comments: comments.slice(0, 40) });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.post('/api/comment/upvote', async (req, res) => {
  try {
    const { puzzleId, commentId } = req.body as { puzzleId: string; commentId: string };
    const cmtKey = `refract:comments:${puzzleId}`;
    const existingRaw = await redis.get(cmtKey);
    if (!existingRaw) {
      res.status(404).json({ error: 'Comments not found.' });
      return;
    }
    const comments = JSON.parse(existingRaw) as Array<{ id: string; upvotes: number }>;
    const found = comments.find((c) => c.id === commentId);
    if (!found) {
      res.status(404).json({ error: 'Comment not found.' });
      return;
    }
    found.upvotes += 1;
    await redis.set(cmtKey, JSON.stringify(comments));
    res.json({ upvotes: found.upvotes });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.post('/api/puzzle/custom', async (req, res) => {
  try {
    const { title, cells, emitter, targets, portals } = req.body as {
      title: string;
      cells: PuzzleData['cells'];
      emitter: PuzzleData['emitter'];
      targets: PuzzleData['targets'];
      portals?: PuzzleData['portals'];
    };

    const username = (await reddit.getCurrentUsername()) ?? 'redditor';
    const existing = await getCustomPuzzlesList();

    const candidate: PuzzleData = {
      id: `custom-${Date.now().toString(36)}`,
      puzzleNumber: 100 + existing.length + 1,
      dateStr: getTodayDateStr(),
      title: (title || 'Community Forge').trim().slice(0, 36),
      size: cells.length,
      cells,
      emitter,
      targets,
      portals,
      optimalPar: 4,
      difficulty: 'Tactical',
      author: `u/${username}`,
    };

    const solved = solvePuzzle(candidate, 5);
    if (!solved.solvable || solved.optimalPar < 1) {
      res.status(400).json({ error: 'Board cannot be solved within 5 mirrors.' });
      return;
    }

    candidate.optimalPar = solved.optimalPar;
    candidate.difficulty =
      solved.optimalPar <= 3 ? 'Standard' : solved.optimalPar === 4 ? 'Tactical' : 'Master';

    const updated = [candidate, ...existing].slice(0, 24);
    await redis.set('refract:custom_puzzles', JSON.stringify(updated));
    res.json({ puzzle: candidate });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.post('/internal/menu/post-create', async (_req, res) => {
  try {
    const today = getTodayDateStr();
    const puzzle = getDailyPuzzle(today);
    const subredditName = context.subredditName || (await reddit.getCurrentSubredditName());

    const post = await reddit.submitCustomPost({
      subredditName,
      title: `REFRACT #${puzzle.puzzleNumber}: ${puzzle.title} (Par ${puzzle.optimalPar})`,
      splash: {
        appDisplayName: 'REFRACT',
        heading: `Daily #${puzzle.puzzleNumber} · ${puzzle.title}`,
        description: `Route the pulse through all ${puzzle.targets.length} crystals in ${puzzle.optimalPar} mirrors.`,
        buttonLabel: 'Play Today’s Board',
      },
    });

    res.json({
      navigateTo: `https://reddit.com/r/${subredditName}/comments/${post.id}`,
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: String(err) });
  }
});

app.post('/internal/scheduler/daily-post', async (_req, res) => {
  try {
    const today = getTodayDateStr();
    const puzzle = getDailyPuzzle(today);
    const subredditName = context.subredditName || (await reddit.getCurrentSubredditName());

    await reddit.submitCustomPost({
      subredditName,
      title: `REFRACT #${puzzle.puzzleNumber}: ${puzzle.title} (Par ${puzzle.optimalPar})`,
      splash: {
        appDisplayName: 'REFRACT',
        heading: `Daily #${puzzle.puzzleNumber} · ${puzzle.title}`,
        description: `Route the pulse through all ${puzzle.targets.length} crystals in ${puzzle.optimalPar} mirrors.`,
        buttonLabel: 'Play Today’s Board',
      },
    });

    res.json({ status: 'ok' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: String(err) });
  }
});

const server = createServer(app);
server.listen(getServerPort());
