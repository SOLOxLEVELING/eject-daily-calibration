import type { DailyGameState } from '../../shared/dailyEngine';
import { formatDuration } from '../../shared/dailyFormat';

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
  onOpenCampaign: () => void;
};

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
  onOpenCampaign,
}: DailyCompleteModalProps) {
  const { puzzle, sectors } = state;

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
            ? `PRACTICE RUN // SEED ${puzzle.dateKey}`
            : `DAILY CALIBRATION #${puzzle.puzzleNumber} // ${puzzle.dateKey}`}
        </p>
        <h2 id="daily-complete-title">CONTAINMENT BYPASSED</h2>
        <p className="daily-complete-sub">
          All {sectors.length} sectors cleared by {stats.username}.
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
          Systems cleared: Brightness · Audio · Keybind · Watcher · Silence ·
          Frame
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
            Practice Run
          </button>
          <button
            type="button"
            className="console-btn"
            onClick={onOpenCampaign}
            data-testid="complete-story-btn"
          >
            Original Story (6)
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
