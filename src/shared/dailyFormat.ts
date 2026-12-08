import type { DailyPuzzleBlueprint } from './dailyGenerator';

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getPreviousUtcDateKey(dateKey: string): string {
  const parts = dateKey.split('-').map((p) => Number(p));
  const year = parts[0] ?? 2026;
  const month = (parts[1] ?? 11) - 1;
  const day = parts[2] ?? 11;
  const prev = new Date(Date.UTC(year, month, day - 1));
  const y = prev.getUTCFullYear();
  const m = String(prev.getUTCMonth() + 1).padStart(2, '0');
  const d = String(prev.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDailyResultCard(params: {
  puzzle: Pick<
    DailyPuzzleBlueprint,
    'puzzleNumber' | 'dateKey' | 'nodeAMechanic' | 'barrierKind' | 'nodeBMechanic'
  >;
  sectorsCount?: number;
  timeSeconds: number;
  moves: number;
  tweaks: number;
  streak: number;
}): string {
  const { puzzle, sectorsCount = 3, timeSeconds, moves, tweaks, streak } = params;
  const sectorLabel =
    sectorsCount > 1
      ? `${sectorsCount}/${sectorsCount} Sectors`
      : `${puzzle.nodeAMechanic.toUpperCase()} -> ${puzzle.barrierKind.toUpperCase()} -> ${puzzle.nodeBMechanic.toUpperCase()}`;
  return `EJECT // Daily Calibration #${puzzle.puzzleNumber} (${puzzle.dateKey})\n${sectorLabel} Cleared · ${formatDuration(timeSeconds)} · ${moves} moves · ${tweaks} tweaks · Streak: ${Math.max(1, streak)}d\nSystems: [BRIGHTNESS · AUDIO · KEYBIND · WATCHER · SILENCE · FRAME]`;
}
