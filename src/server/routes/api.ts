import { Hono } from 'hono';
import { context, redis, reddit } from '@devvit/web/server';
import type {
  DailyCompleteRequest,
  DailyShareRequest,
  DailyShareResponse,
} from '../../shared/api';
import { formatDailyResultCard } from '../../shared/dailyFormat';
import { generateDailyPuzzle, getUtcDateKey } from '../../shared/dailyGenerator';
import { getDailyState, recordDailyCompletion } from '../core/dailyStats';

type ErrorResponse = {
  status: 'error';
  message: string;
};

export const api = new Hono();

async function resolveCurrentUser(): Promise<{
  userKey: string;
  username: string;
}> {
  try {
    const username = await reddit.getCurrentUsername();
    if (username) {
      return { userKey: username.toLowerCase(), username };
    }
  } catch {
    // Fallback below
  }
  const fallbackId = context.userId ?? 'anonymous';
  return {
    userKey: fallbackId,
    username: context.username ?? 'OP-01',
  };
}

api.get('/daily/state', async (c) => {
  try {
    const { userKey, username } = await resolveCurrentUser();
    const state = await getDailyState(redis, {
      userKey,
      username,
      todayKey: getUtcDateKey(),
    });
    return c.json(state);
  } catch (error) {
    console.error('Daily state error:', error);
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message:
          error instanceof Error ? error.message : 'Failed to load daily state',
      },
      500
    );
  }
});

api.post('/daily/complete', async (c) => {
  try {
    const body = await c.req.json<Partial<DailyCompleteRequest>>();
    const { userKey, username } = await resolveCurrentUser();
    const todayKey = getUtcDateKey();

    const updated = await recordDailyCompletion(redis, {
      userKey,
      username,
      timeSeconds: typeof body.timeSeconds === 'number' ? body.timeSeconds : 60,
      moves: typeof body.moves === 'number' ? body.moves : 20,
      todayKey,
    });
    return c.json(updated);
  } catch (error) {
    console.error('Daily complete error:', error);
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message:
          error instanceof Error
            ? error.message
            : 'Failed to record completion',
      },
      500
    );
  }
});

api.post('/daily/share', async (c) => {
  try {
    const body = await c.req.json<Partial<DailyShareRequest>>();
    const { userKey, username } = await resolveCurrentUser();
    const todayKey = getUtcDateKey();
    const puzzle = generateDailyPuzzle(todayKey);
    const state = await getDailyState(redis, {
      userKey,
      username,
      todayKey,
    });

    const timeSeconds =
      typeof body.timeSeconds === 'number'
        ? Math.max(1, Math.round(body.timeSeconds))
        : (state.bestTimeSeconds ?? 60);
    const moves =
      typeof body.moves === 'number'
        ? Math.max(1, Math.round(body.moves))
        : (state.bestMoves ?? 20);
    const tweaks =
      typeof body.tweaks === 'number' ? Math.max(0, Math.round(body.tweaks)) : 0;

    const cardText = formatDailyResultCard({
      puzzle,
      timeSeconds,
      moves,
      tweaks,
      streak: Math.max(1, state.streak),
    });

    const postId = context.postId;
    if (!postId) {
      return c.json<DailyShareResponse>({
        type: 'daily-share',
        posted: false,
        alreadyShared: false,
        cardText,
        message: 'Copied result card (no Reddit post context).',
      });
    }

    const sharedKey = `eject:shared:${postId}:${todayKey}:${userKey}`;
    const alreadyShared = Boolean(await redis.get(sharedKey));
    if (alreadyShared) {
      return c.json<DailyShareResponse>({
        type: 'daily-share',
        posted: false,
        alreadyShared: true,
        cardText,
        message: 'Already posted today’s calibration card to this thread.',
      });
    }

    const threadKey = `eject:post:${postId}:resultsThreadId`;
    let threadId = await redis.get(threadKey);
    if (!threadId) {
      const rootComment = await reddit.submitComment({
        id: postId,
        text: `**EJECT // Daily Calibration Results**\n\nReply via the in-game *Post to Thread* button to share your spoiler-free escape log.`,
        runAs: 'APP',
      });
      try {
        await rootComment.distinguish(true);
      } catch {
        // Non-moderator installs may not allow distinguish
      }
      threadId = rootComment.id;
      await redis.set(threadKey, threadId);
    }

    const commentText = `**u/${username}**\n\n\`\`\`\n${cardText}\n\`\`\``;
    await reddit.submitComment({
      id: threadId as `t1_${string}`,
      text: commentText,
      runAs: 'APP',
    });
    await redis.set(sharedKey, '1');

    return c.json<DailyShareResponse>({
      type: 'daily-share',
      posted: true,
      alreadyShared: false,
      cardText,
      message: 'Calibration result posted to the results thread.',
    });
  } catch (error) {
    console.error('Daily share error:', error);
    const todayKey = getUtcDateKey();
    const puzzle = generateDailyPuzzle(todayKey);
    const cardText = formatDailyResultCard({
      puzzle,
      timeSeconds: 60,
      moves: 20,
      tweaks: 0,
      streak: 1,
    });
    return c.json<DailyShareResponse>({
      type: 'daily-share',
      posted: false,
      alreadyShared: false,
      cardText,
      message: 'Could not post comment automatically; card ready to copy.',
    });
  }
});
