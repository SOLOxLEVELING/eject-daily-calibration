import {
  getDailyFinaleChecks,
  isDailyExitOpen,
  type DailyGameState,
} from '../../shared/dailyEngine';
import { formatDuration } from '../../shared/dailyFormat';

type DailyHudProps = {
  state: DailyGameState;
  elapsedSeconds: number;
  streak: number;
  practiceMode: boolean;
  onOpenSettings: () => void;
  onOpenCampaign: () => void;
};

export function DailyHud({
  state,
  elapsedSeconds,
  streak,
  practiceMode,
  onOpenSettings,
  onOpenCampaign,
}: DailyHudProps) {
  const { puzzle, stage, settings, sectorIndex, sectors } = state;
  const totalSectors = sectors.length;
  const exitOpen = isDailyExitOpen(puzzle, stage, settings);
  const finaleChecks = getDailyFinaleChecks(settings, puzzle);

  let objective = 'Activate the West node, then follow the cable east.';
  if (stage === 'routed') {
    objective =
      puzzle.barrierKind === 'watcher'
        ? 'Carrier routed. Lower brightness to slip past the Watcher.'
        : puzzle.barrierKind === 'soundgate'
          ? 'Carrier routed. Mute audio to pass the silent crossing.'
          : 'Carrier routed. Switch Window Mode to Borderless.';
  } else if (stage === 'powered') {
    if (puzzle.isFinale && !exitOpen) {
      objective = `Align live at Exit: OPT ${finaleChecks.optical ? '✓' : '·'} AUD ${finaleChecks.audio ? '✓' : '·'} KEY ${finaleChecks.controls ? '✓' : '·'}`;
    } else {
      objective =
        sectorIndex < totalSectors - 1
          ? `Circuit powered. Step onto Exit for Sector 0${sectorIndex + 2}.`
          : 'Finale Gate OPEN. Step onto the Exit to escape.';
    }
  }

  return (
    <header
      className="hud-bar daily-hud-bar"
      aria-label="Daily calibration status"
    >
      <div className="hud-identity">
        <span className="hud-badge">EJECT</span>
        <h1 className="hud-chamber">
          <span className="hud-progress">
            {practiceMode
              ? `PRACTICE #${puzzle.puzzleNumber} · ${sectorIndex + 1}/${totalSectors}`
              : `DAILY #${puzzle.puzzleNumber} · ${sectorIndex + 1}/${totalSectors}`}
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
          className="console-btn hud-story-btn"
          onClick={onOpenCampaign}
          title="Play the original 6-chamber Story Mode"
          data-testid="hud-story-btn"
        >
          Story
        </button>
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
