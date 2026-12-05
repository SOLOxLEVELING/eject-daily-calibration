export type DailyBindKey = 'e' | 'f' | 'k';
export type DailyWindowMode = 'framed' | 'borderless';
export type DailyDirection = 'up' | 'down' | 'left' | 'right';
export type DailyBarrierKind = 'frame' | 'watcher' | 'soundgate';
export type DailyMachineKind = 'optical' | 'audio' | 'controls';
export type DailyTileKind =
  | 'wall'
  | 'floor'
  | 'nodeA'
  | 'nodeB'
  | 'exit'
  | 'frame'
  | 'watcher'
  | 'soundgate';

export type DailyCoordinates = {
  x: number;
  y: number;
};

export type DailySettings = {
  brightness: number;
  volume: number;
  muted: boolean;
  interactKey: DailyBindKey;
  windowMode: DailyWindowMode;
};

export type DailyThresholds = {
  brightnessThreshold: number;
  audioMin: number;
  audioMax: number;
  requiredKey: Exclude<DailyBindKey, 'e'>;
};

export type DailyPuzzleBlueprint = {
  dateKey: string;
  puzzleNumber: number;
  seed: number;
  title: string;
  wallInscription: string;
  width: number;
  height: number;
  barrierX: number;
  barrierKind: DailyBarrierKind;
  crossingYs: readonly number[];
  spawn: DailyCoordinates;
  nodeAPosition: DailyCoordinates;
  nodeAMechanic: DailyMachineKind;
  nodeBPosition: DailyCoordinates;
  nodeBMechanic: DailyMachineKind;
  exitPosition: DailyCoordinates;
  thresholds: DailyThresholds;
  tiles: readonly (readonly DailyTileKind[])[];
};

const EPOCH_UTC_MS = Date.UTC(2026, 10, 10); // 2026-11-10 -> 2026-11-11 is #1

export function getUtcDateKey(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isValidUtcDateKey(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function getPuzzleNumberFromDateKey(dateKey: string): number {
  const parts = dateKey.split('-').map((part) => Number(part));
  const year = parts[0] ?? 2026;
  const month = (parts[1] ?? 11) - 1;
  const day = parts[2] ?? 11;
  const ms = Date.UTC(year, month, day);
  const diffDays = Math.floor((ms - EPOCH_UTC_MS) / 86_400_000);
  return Math.max(1, diffDays);
}

export function hashDateKey(dateKey: string): number {
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, items: readonly T[]): T {
  const index = Math.floor(rng() * items.length);
  return items[index] ?? items[0]!;
}

const ARCHETYPES: readonly {
  nodeA: DailyMachineKind;
  nodeB: DailyMachineKind;
  barrier: DailyBarrierKind;
  title: string;
  inscription: string;
}[] = [
  {
    nodeA: 'optical',
    nodeB: 'audio',
    barrier: 'watcher',
    title: 'OPTICAL CROSS-TALK',
    inscription: 'CATCH LIGHT · CROSS DARK',
  },
  {
    nodeA: 'audio',
    nodeB: 'controls',
    barrier: 'soundgate',
    title: 'SILENT AUTHORIZATION',
    inscription: 'TUNE · MUTE TO CROSS',
  },
  {
    nodeA: 'optical',
    nodeB: 'controls',
    barrier: 'frame',
    title: 'APERTURE OVERRIDE',
    inscription: 'BREAK THE FRAME',
  },
  {
    nodeA: 'controls',
    nodeB: 'audio',
    barrier: 'frame',
    title: 'BORDERLESS SIGNAL',
    inscription: 'REBIND · OPEN FRAME',
  },
  {
    nodeA: 'controls',
    nodeB: 'optical',
    barrier: 'watcher',
    title: 'SHADOW TERMINAL',
    inscription: 'KEY IN · DIM TO CROSS',
  },
  {
    nodeA: 'audio',
    nodeB: 'optical',
    barrier: 'soundgate',
    title: 'QUIET LUMINANCE',
    inscription: 'SILENCE OPENS SHUTTER',
  },
];

const BRIGHTNESS_LEVELS = [65, 70, 75, 80] as const;
const AUDIO_BANDS: readonly (readonly [number, number])[] = [
  [35, 53],
  [45, 63],
  [55, 75],
  [64, 82],
];
const KEY_CHOICES: readonly Exclude<DailyBindKey, 'e'>[] = ['f', 'k'];

function bfsReachable(
  tiles: readonly (readonly DailyTileKind[])[],
  width: number,
  height: number,
  start: DailyCoordinates,
  passable: (tile: DailyTileKind) => boolean
): Set<string> {
  const visited = new Set<string>();
  const startTile = tiles[start.y]?.[start.x];
  if (!startTile || !passable(startTile)) {
    return visited;
  }
  const queue: DailyCoordinates[] = [start];
  visited.add(`${start.x},${start.y}`);
  for (let i = 0; i < queue.length; i++) {
    const curr = queue[i];
    if (!curr) continue;
    for (const next of [
      { x: curr.x - 1, y: curr.y },
      { x: curr.x + 1, y: curr.y },
      { x: curr.x, y: curr.y - 1 },
      { x: curr.x, y: curr.y + 1 },
    ]) {
      if (
        next.x < 0 ||
        next.x >= width ||
        next.y < 0 ||
        next.y >= height
      ) {
        continue;
      }
      const key = `${next.x},${next.y}`;
      if (visited.has(key)) continue;
      const tile = tiles[next.y]?.[next.x];
      if (tile && passable(tile)) {
        visited.add(key);
        queue.push(next);
      }
    }
  }
  return visited;
}

function hasAdjacentInSet(
  pos: DailyCoordinates,
  visited: Set<string>
): boolean {
  return (
    visited.has(`${pos.x - 1},${pos.y}`) ||
    visited.has(`${pos.x + 1},${pos.y}`) ||
    visited.has(`${pos.x},${pos.y - 1}`) ||
    visited.has(`${pos.x},${pos.y + 1}`)
  );
}

function isLayoutValid(
  tiles: readonly (readonly DailyTileKind[])[],
  width: number,
  height: number,
  spawn: DailyCoordinates,
  nodeA: DailyCoordinates,
  nodeB: DailyCoordinates,
  exit: DailyCoordinates,
  barrierX: number,
  crossingYs: readonly number[]
): boolean {
  // 1. Barrier closed: West side must reach spawn, nodeA neighbor, and every crossing's West entry
  const westReach = bfsReachable(
    tiles,
    width,
    height,
    spawn,
    (tile) => tile === 'floor'
  );
  if (!hasAdjacentInSet(nodeA, westReach)) return false;
  for (const cy of crossingYs) {
    if (!westReach.has(`${barrierX - 1},${cy}`)) return false;
  }
  // Exit must NOT be reachable when barrier is closed
  if (westReach.has(`${exit.x - 1},${exit.y}`)) return false;

  // 2. Barrier open: must reach nodeB neighbor and exit approach from spawn
  const fullReach = bfsReachable(
    tiles,
    width,
    height,
    spawn,
    (tile) =>
      tile === 'floor' ||
      tile === 'frame' ||
      tile === 'watcher' ||
      tile === 'soundgate'
  );
  if (!hasAdjacentInSet(nodeB, fullReach)) return false;
  if (!fullReach.has(`${exit.x - 1},${exit.y}`)) return false;
  for (const cy of crossingYs) {
    if (!fullReach.has(`${barrierX + 1},${cy}`)) return false;
  }
  return true;
}

export function generateDailyPuzzle(
  dateKey: string = getUtcDateKey()
): DailyPuzzleBlueprint {
  const safeKey = isValidUtcDateKey(dateKey) ? dateKey : getUtcDateKey();
  const puzzleNumber = getPuzzleNumberFromDateKey(safeKey);
  const seed = hashDateKey(safeKey);
  const rng = createRng(seed);

  const width = 9;
  const height = 7;

  // Rotate archetypes cleanly while keeping deterministic variety
  const archetypeIndex = (puzzleNumber + Math.floor(rng() * 6)) % ARCHETYPES.length;
  const archetype = ARCHETYPES[archetypeIndex] ?? ARCHETYPES[0]!;

  const barrierX = pick(rng, [4, 5] as const);
  const spawnY = pick(rng, [2, 3, 4] as const);
  const exitY = pick(rng, [1, 2, 3, 4, 5] as const);

  // Choose crossing positions along barrierX
  let crossingYs: number[];
  if (archetype.barrier === 'frame') {
    crossingYs = [pick(rng, [2, 3, 4] as const)];
  } else if (archetype.barrier === 'watcher') {
    crossingYs = pick(rng, [[3], [2], [4], [1, 5]] as const).slice();
  } else {
    crossingYs = pick(rng, [[1, 3, 5], [2, 4], [3]] as const).slice();
  }

  const spawn: DailyCoordinates = { x: 1, y: spawnY };
  const exitPosition: DailyCoordinates = { x: width - 1, y: exitY };

  // Place nodeA on West side (x in [2, barrierX - 1], y in [1..5])
  const westCandidates: DailyCoordinates[] = [];
  for (let x = 2; x <= barrierX - 1; x++) {
    for (let y = 1; y <= height - 2; y++) {
      if (x === spawn.x && y === spawn.y) continue;
      // Avoid blocking a single crossing immediately in front of barrier
      if (x === barrierX - 1 && crossingYs.includes(y)) continue;
      westCandidates.push({ x, y });
    }
  }
  const nodeAPosition = pick(rng, westCandidates);

  // Place nodeB on East side (x in [barrierX + 1, width - 2], y in [1..5])
  const eastCandidates: DailyCoordinates[] = [];
  for (let x = barrierX + 1; x <= width - 2; x++) {
    for (let y = 1; y <= height - 2; y++) {
      if (x === exitPosition.x - 1 && y === exitPosition.y) continue;
      if (x === barrierX + 1 && crossingYs.includes(y)) continue;
      eastCandidates.push({ x, y });
    }
  }
  const nodeBPosition = pick(rng, eastCandidates);

  const tiles: DailyTileKind[][] = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (__, x) => {
      if (y === 0 || y === height - 1 || x === 0 || x === width - 1) {
        return x === exitPosition.x && y === exitPosition.y ? 'exit' : 'wall';
      }
      if (x === barrierX) {
        return crossingYs.includes(y) ? archetype.barrier : 'wall';
      }
      if (x === nodeAPosition.x && y === nodeAPosition.y) {
        return 'nodeA';
      }
      if (x === nodeBPosition.x && y === nodeBPosition.y) {
        return 'nodeB';
      }
      return 'floor';
    })
  );

  // Add 2–4 tactical interior walls that preserve full solvability
  const pillarCandidates: DailyCoordinates[] = [];
  for (let x = 1; x <= width - 2; x++) {
    for (let y = 1; y <= height - 2; y++) {
      if (x === barrierX) continue;
      if (x === spawn.x && y === spawn.y) continue;
      if (x === nodeAPosition.x && y === nodeAPosition.y) continue;
      if (x === nodeBPosition.x && y === nodeBPosition.y) continue;
      if (x === exitPosition.x - 1 && y === exitPosition.y) continue;
      if ((x === barrierX - 1 || x === barrierX + 1) && crossingYs.includes(y)) {
        continue;
      }
      pillarCandidates.push({ x, y });
    }
  }

  // Deterministic Fisher-Yates shuffle on pillarCandidates
  for (let i = pillarCandidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pillarCandidates[i]!;
    pillarCandidates[i] = pillarCandidates[j]!;
    pillarCandidates[j] = tmp;
  }

  let placedPillars = 0;
  const maxPillars = 3 + Math.floor(rng() * 3); // 3..5 pillars
  for (const candidate of pillarCandidates) {
    if (placedPillars >= maxPillars) break;
    const row = tiles[candidate.y];
    if (!row || row[candidate.x] !== 'floor') continue;
    row[candidate.x] = 'wall';
    if (
      isLayoutValid(
        tiles,
        width,
        height,
        spawn,
        nodeAPosition,
        nodeBPosition,
        exitPosition,
        barrierX,
        crossingYs
      )
    ) {
      placedPillars++;
    } else {
      row[candidate.x] = 'floor';
    }
  }

  const brightnessThreshold = pick(rng, BRIGHTNESS_LEVELS);
  const [audioMin, audioMax] = pick(rng, AUDIO_BANDS);
  const requiredKey = pick(rng, KEY_CHOICES);

  return {
    dateKey: safeKey,
    puzzleNumber,
    seed,
    title: archetype.title,
    wallInscription: archetype.inscription,
    width,
    height,
    barrierX,
    barrierKind: archetype.barrier,
    crossingYs,
    spawn,
    nodeAPosition,
    nodeAMechanic: archetype.nodeA,
    nodeBPosition,
    nodeBMechanic: archetype.nodeB,
    exitPosition,
    thresholds: {
      brightnessThreshold,
      audioMin,
      audioMax,
      requiredKey,
    },
    tiles,
  };
}
