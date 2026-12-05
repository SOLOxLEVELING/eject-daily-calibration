import type { DailyStateResponse } from '../../shared/api';
import { getPreviousUtcDateKey } from '../../shared/dailyFormat';
import {
  getPuzzleNumberFromDateKey,
  getUtcDateKey,
} from '../../shared/dailyGenerator';

export type RedisStore = {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string): Promise<unknown>;
  incrBy(key: string, value: number): Promise<number>;
};

type UserStatsRecord = {
  streak: number;
  lastCompletedDate: string | null;
  bestTimes: Record<string, number>;
  bestMoves: Record<string, number>;
};

const EMPTY_RECORD: UserStatsRecord = {
  streak: 0,
  lastCompletedDate: null,
  bestTimes: {},
  bestMoves: {},
};

function userStatsKey(userKey: string): string {
  return `eject:user:${userKey}:stats`;
}

function communityEscapesKey(dateKey: string): string {
  return `eject:daily:${dateKey}:escapes`;
}

function parseUserStats(raw: string | undefined): UserStatsRecord {
  if (!raw) return { ...EMPTY_RECORD, bestTimes: {}, bestMoves: {} };
  try {
    const parsed = JSON.parse(raw) as Partial<UserStatsRecord>;
    return {
      streak: typeof parsed.streak === 'number' ? Math.max(0, parsed.streak) : 0,
      lastCompletedDate:
        typeof parsed.lastCompletedDate === 'string'
          ? parsed.lastCompletedDate
          : null,
      bestTimes:
        parsed.bestTimes && typeof parsed.bestTimes === 'object'
          ? parsed.bestTimes
          : {},
      bestMoves:
        parsed.bestMoves && typeof parsed.bestMoves === 'object'
          ? parsed.bestMoves
          : {},
    };
  } catch {
    return { ...EMPTY_RECORD, bestTimes: {}, bestMoves: {} };
  }
}

function computeActiveStreak(
  record: UserStatsRecord,
  todayKey: string
): number {
  if (!record.lastCompletedDate) return 0;
  const yesterdayKey = getPreviousUtcDateKey(todayKey);
  if (
    record.lastCompletedDate === todayKey ||
    record.lastCompletedDate === yesterdayKey
  ) {
    return record.streak;
  }
  return 0;
}

export async function getDailyState(
  store: RedisStore,
  params: {
    userKey: string;
    username: string;
    todayKey?: string | undefined;
  }
): Promise<DailyStateResponse> {
  const dateKey = params.todayKey ?? getUtcDateKey();
  const puzzleNumber = getPuzzleNumberFromDateKey(dateKey);

  const [rawUser, rawEscapes] = await Promise.all([
    store.get(userStatsKey(params.userKey)),
    store.get(communityEscapesKey(dateKey)),
  ]);

  const record = parseUserStats(rawUser);
  const completedToday = record.lastCompletedDate === dateKey;
  const bestTimeSeconds = record.bestTimes[dateKey] ?? null;
  const bestMoves = record.bestMoves[dateKey] ?? null;
  const communityEscapes = rawEscapes
    ? Math.max(0, Number.parseInt(rawEscapes, 10) || 0)
    : 0;

  return {
    type: 'daily-state',
    dateKey,
    puzzleNumber,
    username: params.username,
    completedToday,
    streak: computeActiveStreak(record, dateKey),
    bestTimeSeconds,
    bestMoves,
    communityEscapes,
  };
}

export async function recordDailyCompletion(
  store: RedisStore,
  params: {
    userKey: string;
    username: string;
    timeSeconds: number;
    moves: number;
    todayKey?: string | undefined;
  }
): Promise<DailyStateResponse> {
  const dateKey = params.todayKey ?? getUtcDateKey();
  const puzzleNumber = getPuzzleNumberFromDateKey(dateKey);
  const safeTime = Math.max(1, Math.min(86_400, Math.round(params.timeSeconds)));
  const safeMoves = Math.max(1, Math.min(9_999, Math.round(params.moves)));

  const rawUser = await store.get(userStatsKey(params.userKey));
  const record = parseUserStats(rawUser);
  const alreadyCompleted = record.lastCompletedDate === dateKey;
  const yesterdayKey = getPreviousUtcDateKey(dateKey);

  let communityEscapes: number;
  if (!alreadyCompleted) {
    communityEscapes = await store.incrBy(communityEscapesKey(dateKey), 1);
    if (record.lastCompletedDate === yesterdayKey) {
      record.streak = Math.max(1, record.streak + 1);
    } else {
      record.streak = 1;
    }
    record.lastCompletedDate = dateKey;
  } else {
    const rawEscapes = await store.get(communityEscapesKey(dateKey));
    communityEscapes = rawEscapes
      ? Math.max(1, Number.parseInt(rawEscapes, 10) || 1)
      : 1;
  }

  const prevBestTime = record.bestTimes[dateKey];
  if (prevBestTime === undefined || safeTime < prevBestTime) {
    record.bestTimes[dateKey] = safeTime;
  }
  const prevBestMoves = record.bestMoves[dateKey];
  if (prevBestMoves === undefined || safeMoves < prevBestMoves) {
    record.bestMoves[dateKey] = safeMoves;
  }

  // Keep only last 14 days of per-day history to bound Redis payload size
  const keys = Object.keys(record.bestTimes).sort();
  while (keys.length > 14) {
    const oldest = keys.shift();
    if (oldest) {
      delete record.bestTimes[oldest];
      delete record.bestMoves[oldest];
    }
  }

  await store.set(userStatsKey(params.userKey), JSON.stringify(record));

  return {
    type: 'daily-state',
    dateKey,
    puzzleNumber,
    username: params.username,
    completedToday: true,
    streak: record.streak,
    bestTimeSeconds: record.bestTimes[dateKey] ?? safeTime,
    bestMoves: record.bestMoves[dateKey] ?? safeMoves,
    communityEscapes,
  };
}
