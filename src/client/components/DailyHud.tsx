import type { DailyGameState } from '../../shared/dailyEngine';

type DailyHudProps = {
  state: DailyGameState;
  elapsedSeconds: number;
  streak: number;
  practiceMode: boolean;
  onOpenSettings: () => void;
};

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function DailyHud({
  state,
  elapsedSeconds,
  streak,
  practiceMode,
  onOpenSettings,
}: DailyHudProps) {
  const { puzzle, stage } = state;

  let objective = 'Activate the West node, then follow the cable east.';
  if (stage === 'routed') {
    objective =
      puzzle.barrierKind === 'watcher'
        ? 'Carrier routed. Lower brightness to slip past the Watcher.'
        : puzzle.barrierKind === 'soundgate'
          ? 'Carrier routed. Mute audio to pass the silent crossing.'
          : 'Carrier routed. Switch Window Mode to Borderless.';
  } else if (stage === 'powered') {
    objective = 'Circuit powered. Step onto the open Exit.';
  }

  return (
    <header className="hud-bar daily-hud-bar" aria-label="Daily calibration status">
      <div className="hud-identity">
        <span className="hud-badge">EJECT</span>
        <h1 className="hud-chamber">
          <span className="hud-progress">
            {practiceMode
              ? `PRACTICE #${puzzle.puzzleNumber}`
              : `DAILY #${puzzle.puzzleNumber}`}
          </span>
          {puzzle.title}
        </h1>
      </div>
      <p className="hud-objective" role="status">
        {objective}
      </p>
      <div className="hud-right-group">
        <span className="hud-timer" aria-label="Elapsed time and streak">
          {formatDuration(elapsedSeconds)}
          {streak > 0 ? ` · S${streak}` : ''}
        </span>
        <button
          type="button"
          className="console-btn settings-shortcut"
          onClick={onOpenSettings}
          aria-haspopup="dialog"
          aria-controls="settings-overlay"
          aria-keyshortcuts="Escape"
          data-testid="settings-open-btn"
        >
          Settings <kbd>Esc</kbd>
        </button>
      </div>
    </header>
  );
}
