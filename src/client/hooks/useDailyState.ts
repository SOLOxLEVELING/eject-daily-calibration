import { useCallback, useEffect, useState } from 'react';
import { showToast } from '@devvit/web/client';
import type {
  DailyCompleteRequest,
  DailyShareRequest,
  DailyShareResponse,
  DailyStateResponse,
} from '../../shared/api';
import {
  getPuzzleNumberFromDateKey,
  getUtcDateKey,
} from '../../shared/dailyGenerator';

function createFallbackState(): DailyStateResponse {
  const dateKey = getUtcDateKey();
  return {
    type: 'daily-state',
    dateKey,
    puzzleNumber: getPuzzleNumberFromDateKey(dateKey),
    username: 'OP-01',
    completedToday: false,
    streak: 0,
    bestTimeSeconds: null,
    bestMoves: null,
    communityEscapes: 0,
  };
}

export function useDailyState() {
  const [dailyState, setDailyState] = useState<DailyStateResponse>(
    createFallbackState
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch('/api/daily/state');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as DailyStateResponse;
        if (active && data.type === 'daily-state') {
          setDailyState(data);
        }
      } catch {
        // Graceful fallback when running standalone Vite dev without Devvit server
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const recordCompletion = useCallback(async (req: DailyCompleteRequest) => {
    try {
      const res = await fetch('/api/daily/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as DailyStateResponse;
      if (data.type === 'daily-state') {
        setDailyState(data);
      }
    } catch {
      // Offline / local fallback: increment locally for UI continuity
      setDailyState((prev) => ({
        ...prev,
        completedToday: true,
        streak: Math.max(1, prev.streak || 1),
        communityEscapes: Math.max(1, prev.communityEscapes || 1),
        bestTimeSeconds:
          prev.bestTimeSeconds === null
            ? req.timeSeconds
            : Math.min(prev.bestTimeSeconds, req.timeSeconds),
      }));
    }
  }, []);

  const shareToRedditThread = useCallback(
    async (req: DailyShareRequest): Promise<DailyShareResponse | null> => {
      try {
        const res = await fetch('/api/daily/share', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(req),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as DailyShareResponse;
        try {
          showToast(data.message);
        } catch {
          // Ignore outside Devvit runtime
        }
        return data;
      } catch {
        return null;
      }
    },
    []
  );

  return {
    dailyState,
    loading,
    recordCompletion,
    shareToRedditThread,
  } as const;
}
