import { describe, expect, it } from 'vitest';
import {
  canMoveDaily,
  createInitialDailyRunState,
  createInitialDailyState,
  dailyGameReducer,
  isDailyExitOpen,
  type DailyGameState,
} from './dailyEngine';
import {
  generateDailyRun,
  getUtcDateKey,
  type DailyCoordinates,
  type DailyDirection,
  type DailyMachineKind,
  type DailyPuzzleBlueprint,
} from './dailyGenerator';

function findPath(
  state: DailyGameState,
  isTarget: (pos: DailyCoordinates) => boolean
): DailyDirection[] | null {
  const start = state.position;
  if (isTarget(start)) return [];
  const queue: { pos: DailyCoordinates; path: DailyDirection[] }[] = [
    { pos: start, path: [] },
  ];
  const seen = new Set([`${start.x},${start.y}`]);
  const dirs: readonly { dir: DailyDirection; dx: number; dy: number }[] = [
    { dir: 'up', dx: 0, dy: -1 },
    { dir: 'down', dx: 0, dy: 1 },
    { dir: 'left', dx: -1, dy: 0 },
    { dir: 'right', dx: 1, dy: 0 },
  ];
  for (let i = 0; i < queue.length; i++) {
    const item = queue[i];
    if (!item) continue;
    for (const d of dirs) {
      const next = { x: item.pos.x + d.dx, y: item.pos.y + d.dy };
      const key = `${next.x},${next.y}`;
      if (seen.has(key)) continue;
      if (!canMoveDaily(state.puzzle, next, state.stage, state.settings)) {
        continue;
      }
      const nextPath = [...item.path, d.dir];
      if (isTarget(next)) return nextPath;
      seen.add(key);
      queue.push({ pos: next, path: nextPath });
    }
  }
  return null;
}

function tuneForMechanic(
  state: DailyGameState,
  mechanic: DailyMachineKind
): DailyGameState {
  const { thresholds } = state.puzzle;
  if (mechanic === 'optical') {
    return dailyGameReducer(state, {
      type: 'SET_BRIGHTNESS',
      value: thresholds.brightnessThreshold,
    });
  }
  if (mechanic === 'audio') {
    let next = dailyGameReducer(state, { type: 'SET_MUTED', value: false });
    const mid = Math.floor((thresholds.audioMin + thresholds.audioMax) / 2);
    next = dailyGameReducer(next, { type: 'SET_VOLUME', value: mid });
    return next;
  }
  return dailyGameReducer(state, {
    type: 'SET_INTERACT_KEY',
    value: thresholds.requiredKey,
  });
}

function openBarrier(state: DailyGameState): DailyGameState {
  const { barrierKind, thresholds } = state.puzzle;
  if (barrierKind === 'frame') {
    return dailyGameReducer(state, {
      type: 'SET_WINDOW_MODE',
      value: 'borderless',
    });
  }
  if (barrierKind === 'watcher') {
    return dailyGameReducer(state, {
      type: 'SET_BRIGHTNESS',
      value: thresholds.brightnessThreshold - 10,
    });
  }
  return dailyGameReducer(state, { type: 'SET_MUTED', value: true });
}

function solveCurrentSector(initial: DailyGameState): DailyGameState {
  let state = initial;
  const puzzle = state.puzzle;

  const pathToA = findPath(
    state,
    (p) =>
      Math.abs(p.x - puzzle.nodeAPosition.x) +
        Math.abs(p.y - puzzle.nodeAPosition.y) ===
      1
  );
  expect(
    pathToA,
    `${puzzle.dateKey}#${puzzle.sectorIndex + 1} path to nodeA`
  ).not.toBeNull();
  for (const dir of pathToA ?? []) {
    state = dailyGameReducer(state, { type: 'MOVE', direction: dir });
  }

  state = tuneForMechanic(state, puzzle.nodeAMechanic);
  state = dailyGameReducer(state, { type: 'INTERACT' });
  expect(state.stage).toBe('routed');

  state = openBarrier(state);
  const pathToB = findPath(
    state,
    (p) =>
      Math.abs(p.x - puzzle.nodeBPosition.x) +
        Math.abs(p.y - puzzle.nodeBPosition.y) ===
      1
  );
  expect(
    pathToB,
    `${puzzle.dateKey}#${puzzle.sectorIndex + 1} path to nodeB`
  ).not.toBeNull();
  for (const dir of pathToB ?? []) {
    state = dailyGameReducer(state, { type: 'MOVE', direction: dir });
  }

  state = tuneForMechanic(state, puzzle.nodeBMechanic);
  state = dailyGameReducer(state, { type: 'INTERACT' });
  expect(state.stage).toBe('powered');

  if (puzzle.isFinale) {
    state = tuneForMechanic(state, 'optical');
    state = tuneForMechanic(state, 'audio');
    state = tuneForMechanic(state, 'controls');
    expect(isDailyExitOpen(puzzle, state.stage, state.settings)).toBe(true);
  }

  const pathToExit = findPath(
    state,
    (p) => p.x === puzzle.exitPosition.x && p.y === puzzle.exitPosition.y
  );
  expect(
    pathToExit,
    `${puzzle.dateKey}#${puzzle.sectorIndex + 1} path to exit`
  ).not.toBeNull();
  for (const dir of pathToExit ?? []) {
    state = dailyGameReducer(state, { type: 'MOVE', direction: dir });
  }
  return state;
}

function solveDailyPuzzle(puzzle: DailyPuzzleBlueprint): DailyGameState {
  return solveCurrentSector(createInitialDailyState(puzzle));
}

describe('Deterministic Daily Calibration Generator', () => {
  it('generates identical 3-sector runs for the same UTC date key and distinct runs across dates', () => {
    const a1 = generateDailyRun('2026-12-06');
    const a2 = generateDailyRun('2026-12-06');
    const b = generateDailyRun('2026-12-07');
    expect(a1).toEqual(a2);
    expect(a1[0].puzzleNumber).toBe(26);
    expect(b[0].puzzleNumber).toBe(27);
    expect(a1[0].seed).not.toBe(b[0].seed);
    expect(a1[2].isFinale).toBe(true);
    expect(a1[2].barrierKind).toBe('frame');
    expect(a1[0].barrierKind).not.toBe(a1[1].barrierKind);
  });

  it('solves 90 consecutive 3-sector daily runs cleanly with zero softlocks and live Finale Gate enforcement', () => {
    const startMs = Date.UTC(2026, 10, 11); // 2026-11-11 (#1)
    const seenArchetypes = new Set<string>();

    for (let offset = 0; offset < 90; offset++) {
      const dateKey = getUtcDateKey(new Date(startMs + offset * 86_400_000));
      const run = generateDailyRun(dateKey);

      for (const puzzle of run) {
        expect(puzzle.nodeAMechanic).not.toBe(puzzle.nodeBMechanic);
        expect(puzzle.nodeAPosition.x).toBeLessThan(puzzle.barrierX);
        expect(puzzle.nodeBPosition.x).toBeGreaterThan(puzzle.barrierX);
        seenArchetypes.add(
          `${puzzle.nodeAMechanic}:${puzzle.barrierKind}:${puzzle.nodeBMechanic}`
        );

        const singleState = solveDailyPuzzle(puzzle);
        expect(singleState.phase).toBe('won');

        // Softlock check on every traversable tile
        const openState = openBarrier(createInitialDailyState(puzzle));
        puzzle.tiles.forEach((row, y) => {
          row.forEach((tile, x) => {
            if (
              tile !== 'floor' &&
              tile !== 'frame' &&
              tile !== 'watcher' &&
              tile !== 'soundgate'
            ) {
              return;
            }
            let probe: DailyGameState = {
              ...openState,
              position: { x, y },
            };
            for (const action of [
              { type: 'SET_BRIGHTNESS', value: 100 },
              { type: 'SET_BRIGHTNESS', value: 10 },
              { type: 'SET_MUTED', value: false },
              { type: 'SET_MUTED', value: true },
              { type: 'SET_WINDOW_MODE', value: 'framed' },
              { type: 'SET_WINDOW_MODE', value: 'borderless' },
            ] as const) {
              probe = dailyGameReducer(probe, action);
              expect(
                canMoveDaily(puzzle, probe.position, probe.stage, probe.settings),
                `softlock at ${dateKey}#${puzzle.sectorIndex + 1} (${x},${y}) after ${action.type}`
              ).toBe(true);
            }
          });
        });
      }

      // Full continuous 3-sector run (carrying settings between sectors)
      let runState = createInitialDailyRunState(run);
      runState = solveCurrentSector(runState);
      expect(runState.sectorIndex).toBe(1);
      expect(runState.phase).toBe('playing');

      runState = solveCurrentSector(runState);
      expect(runState.sectorIndex).toBe(2);
      expect(runState.phase).toBe('playing');

      // Finale Sector 3: verify Finale Gate refuses exit if muted even when powered
      const mutedFinale = dailyGameReducer(runState, {
        type: 'SET_MUTED',
        value: true,
      });
      expect(
        isDailyExitOpen(
          mutedFinale.puzzle,
          'powered',
          mutedFinale.settings
        )
      ).toBe(false);

      runState = solveCurrentSector(runState);
      expect(runState.phase).toBe('won');
      expect(runState.moves).toBeGreaterThan(10);
    }

    expect(seenArchetypes.size).toBeGreaterThanOrEqual(6);
  });
});
