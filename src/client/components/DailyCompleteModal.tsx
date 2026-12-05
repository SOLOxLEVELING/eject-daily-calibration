import type { DailyGameState } from '../../shared/dailyEngine';
import { formatDuration } from './DailyHud';

export type DailyCompleteStats = {
  streak: number;
  communityEscapes: number;
  bestTimeSeconds: number | null;
  alreadyCompletedToday: boolean;
  username: string;
};

type DailyCompleteModalProps = {
  state: DailyGameState;
  elapsedSeconds: number;
  practiceMode: boolean;
  stats: DailyCompleteStats;
  shareStatus: string | null;
  sharing: boolean;
  onCopyResult: () => void;
  onShareToThread: () => void;
  onReplayDaily: () => void;
  onStartPractice: () => void;
};

export function formatResultCard(
  state: DailyGameState,
  elapsedSeconds: number,
  streak: number
): string {
  const { puzzle } = state;
  const tags = [
    puzzle.nodeAMechanic.toUpperCase(),
    puzzle.barrierKind.toUpperCase(),
    puzzle.nodeBMechanic.toUpperCase(),
  ].join(' -> ');
  return `EJECT // Daily Calibration #${puzzle.puzzleNumber} (${puzzle.dateKey})\nEscaped in ${formatDuration(elapsedSeconds)} · ${state.moves} moves · ${state.tweaks} tweaks · Streak: ${Math.max(1, streak)}\nSystems: [${tags}]`;
}

export function DailyCompleteModal({
  state,
  elapsedSeconds,
  practiceMode,
  stats,
  shareStatus,
  sharing,
  onCopyResult,
  onShareToThread,
  onReplayDaily,
  onStartPractice,
}: DailyCompleteModalProps) {
  const { puzzle } = state;

  return (
    <div
      className="daily-complete-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="daily-complete-title"
    >
      <section className="daily-complete-card">
        <p className="panel-index">
          {practiceMode
            ? `PRACTICE CHAMBER // SEED ${puzzle.dateKey}`
            : `DAILY CALIBRATION #${puzzle.puzzleNumber} // ${puzzle.dateKey}`}
        </p>
        <h2 id="daily-complete-title">CONTAINMENT BYPASSED</h2>
        <p className="daily-complete-sub">
          {puzzle.title} cleared by {stats.username}.
        </p>

        <div className="daily-metrics-grid">
          <div className="daily-metric">
            <span className="metric-label">TIME</span>
            <strong className="metric-value">
              {formatDuration(elapsedSeconds)}
            </strong>
          </div>
          <div className="daily-metric">
            <span className="metric-label">MOVES</span>
            <strong className="metric-value">{state.moves}</strong>
          </div>
          <div className="daily-metric">
            <span className="metric-label">STREAK</span>
            <strong className="metric-value">
              {Math.max(1, stats.streak)}d
            </strong>
          </div>
          <div className="daily-metric">
            <span className="metric-label">ESCAPED TODAY</span>
            <strong className="metric-value">{stats.communityEscapes}</strong>
          </div>
        </div>

        <p className="daily-circuit-summary">
          Route: {puzzle.nodeAMechanic.toUpperCase()} →{' '}
          {puzzle.barrierKind.toUpperCase()} →{' '}
          {puzzle.nodeBMechanic.toUpperCase()}
          {stats.bestTimeSeconds !== null
            ? ` · Best today: ${formatDuration(stats.bestTimeSeconds)}`
            : ''}
        </p>

        {shareStatus && (
          <p className="daily-share-status" role="status">
            {shareStatus}
          </p>
        )}

        <div className="daily-complete-actions">
          {!practiceMode && (
            <>
              <button
                type="button"
                className="console-btn console-btn-primary"
                onClick={onShareToThread}
                disabled={sharing}
                data-testid="share-reddit-btn"
              >
                {sharing ? 'Posting...' : 'Post to Thread'}
              </button>
              <button
                type="button"
                className="console-btn console-btn-secondary"
                onClick={onCopyResult}
                data-testid="copy-result-btn"
              >
                Copy Result
              </button>
            </>
          )}
          <button
            type="button"
            className="console-btn"
            onClick={onStartPractice}
            data-testid="practice-next-btn"
          >
            Practice Seed
          </button>
          <button
            type="button"
            className="console-btn console-btn-ghost"
            onClick={onReplayDaily}
          >
            Replay
          </button>
        </div>
      </section>
    </div>
  );
}
