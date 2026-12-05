import { CURRENTS, DIRECTIONS, startRun, step } from '../../crab-maze.mjs';

export function search(stage, initial = startRun(stage), {
  canPush = true, canWarp = true, skipWarp = '', canUseCurrent = true, noReturnTo, excludeGoalMask,
} = {}) {
  // Breadth-first over actual game moves. For the same position, rock and
  // collected shells, a later visit has the same score and fewer moves left.
  const stateKey = run => [run.at, run.rock, run.mask].join('/');
  const blockedKey = noReturnTo && stateKey(noReturnTo);
  const start = { run: initial, ways: 1 };
  const queue = [start];
  const seen = new Map([[stateKey(initial), start]]);
  let bestRun = null;
  let distance = Infinity;
  let shortestScore = -1;
  let shortestRoutes = 0;
  for (let i = 0; i < queue.length; i++) {
    const { run: here, ways } = queue[i];
    if (here.status === 'clear' && here.mask !== excludeGoalMask) {
      if (!bestRun || here.score > bestRun.score) bestRun = here;
      const steps = initial.left - here.left;
      if (steps < distance) {
        distance = steps;
        shortestScore = -1;
        shortestRoutes = 0;
      }
      if (steps === distance) {
        shortestScore = Math.max(shortestScore, here.score);
        shortestRoutes += ways;
      }
    }
    for (const direction of Object.keys(DIRECTIONS)) {
      const next = step(stage, here, direction);
      if (here === next || next.status === 'tide' || (!canPush && next.pushed) || (!canWarp && next.via >= 0)
        || (next.via >= 0 && stage.tiles[next.via] === skipWarp)
        || (!canUseCurrent && CURRENTS[stage.tiles[next.at]])) continue;
      const key = stateKey(next);
      if (key === blockedKey) continue;
      const previous = seen.get(key);
      if (previous) {
        if (previous.run.left === next.left) previous.ways += ways;
        continue;
      }
      const state = { run: next, ways };
      seen.set(key, state);
      queue.push(state);
    }
  }
  return { best: bestRun?.score ?? -1, bestRun, distance, shortestScore, shortestRoutes };
}
