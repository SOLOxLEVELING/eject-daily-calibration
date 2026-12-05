import { describe, expect, it } from 'vitest';
import { getDailyState, recordDailyCompletion, type RedisStore } from './dailyStats';

function createMemoryRedis(): RedisStore {
  const map = new Map<string, string>();
  return {
    async get(key) {
      return map.get(key);
    },
    async set(key, value) {
      map.set(key, value);
      return 'OK';
    },
    async incrBy(key, value) {
      const next = (Number.parseInt(map.get(key) ?? '0', 10) || 0) + value;
      map.set(key, String(next));
      return next;
    },
  };
}

describe('Redis daily stats and streak tracking', () => {
  it('initializes empty stats, increments community count once per day, and builds consecutive streaks', async () => {
    const store = createMemoryRedis();

    const initial = await getDailyState(store, {
      userKey: 'u_test',
      username: 'test_player',
      todayKey: '2026-12-06',
    });
    expect(initial).toMatchObject({
      dateKey: '2026-12-06',
      puzzleNumber: 26,
      completedToday: false,
      streak: 0,
      bestTimeSeconds: null,
      communityEscapes: 0,
    });

    const firstSolve = await recordDailyCompletion(store, {
      userKey: 'u_test',
      username: 'test_player',
      timeSeconds: 74,
      moves: 28,
      todayKey: '2026-12-06',
    });
    expect(firstSolve.completedToday).toBe(true);
    expect(firstSolve.streak).toBe(1);
    expect(firstSolve.communityEscapes).toBe(1);
    expect(firstSolve.bestTimeSeconds).toBe(74);

    // Replaying same day updates best time/moves without double-counting escapes or streak
    const replaySameDay = await recordDailyCompletion(store, {
      userKey: 'u_test',
      username: 'test_player',
      timeSeconds: 52,
      moves: 22,
      todayKey: '2026-12-06',
    });
    expect(replaySameDay.streak).toBe(1);
    expect(replaySameDay.communityEscapes).toBe(1);
    expect(replaySameDay.bestTimeSeconds).toBe(52);
    expect(replaySameDay.bestMoves).toBe(22);

    // Next day increments streak
    const nextDay = await recordDailyCompletion(store, {
      userKey: 'u_test',
      username: 'test_player',
      timeSeconds: 61,
      moves: 25,
      todayKey: '2026-12-07',
    });
    expect(nextDay.streak).toBe(2);
    expect(nextDay.communityEscapes).toBe(1);

    // Missing a day resets active streak
    const afterGap = await getDailyState(store, {
      userKey: 'u_test',
      username: 'test_player',
      todayKey: '2026-12-09',
    });
    expect(afterGap.streak).toBe(0);
    expect(afterGap.completedToday).toBe(false);
  });
});
