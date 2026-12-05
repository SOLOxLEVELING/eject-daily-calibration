import {
  getDailyAudioStatus,
  isDailyBrightnessAligned,
  type DailyGameState,
} from '../../shared/dailyEngine';
import type { DailyBindKey, DailyWindowMode } from '../../shared/dailyGenerator';

type DailyPatchDeckProps = {
  state: DailyGameState;
  onBrightnessChange: (value: number) => void;
  onVolumeChange: (value: number) => void;
  onToggleMute: () => void;
  onInteractKeyChange: (key: DailyBindKey) => void;
  onWindowModeChange: (mode: DailyWindowMode) => void;
  onReturnToWorld: () => void;
};

export function DailyPatchDeck({
  state,
  onBrightnessChange,
  onVolumeChange,
  onToggleMute,
  onInteractKeyChange,
  onWindowModeChange,
  onReturnToWorld,
}: DailyPatchDeckProps) {
  const { puzzle, settings, feedback } = state;
  const audioStatus = getDailyAudioStatus(settings, puzzle);
  const brightOk = isDailyBrightnessAligned(settings.brightness, puzzle);
  const frameAvailable = puzzle.barrierKind === 'frame';

  return (
    <aside className="patch-deck" aria-label="Patch Deck world controls">
      <div className="patch-heading">
        <span>OP-01 / PATCH DECK</span>
        <span className="patch-stage-pill">
          {state.stage === 'unlinked'
            ? '1/2 ROUTE WEST'
            : state.stage === 'routed'
              ? '2/2 POWER EAST'
              : 'GATE OPEN'}
        </span>
        <button
          type="button"
          className="patch-return"
          data-testid="patch-return-btn"
          onClick={onReturnToWorld}
        >
          Return to room
        </button>
      </div>
      <div className="patch-instruments">
        <div className="patch-dial">
          <label htmlFor="daily-patch-brightness">
            Brightness{' '}
            <output htmlFor="daily-patch-brightness">
              {settings.brightness}%{brightOk ? ' · LIT' : ''}
            </output>
          </label>
          <input
            id="daily-patch-brightness"
            type="range"
            min={0}
            max={100}
            step={1}
            value={settings.brightness}
            className="console-slider"
            onChange={(event) => onBrightnessChange(Number(event.target.value))}
          />
        </div>
        <div className="patch-dial">
          <label htmlFor="daily-patch-volume">
            Volume <output htmlFor="daily-patch-volume">{settings.volume}%</output>
          </label>
          <input
            id="daily-patch-volume"
            type="range"
            min={0}
            max={100}
            step={1}
            value={settings.volume}
            className="console-slider"
            aria-describedby="daily-patch-audio-status"
            onChange={(event) => onVolumeChange(Number(event.target.value))}
          />
        </div>
        <button
          id="daily-patch-mute"
          type="button"
          aria-pressed={settings.muted}
          aria-label="Mute audio"
          onClick={onToggleMute}
          className="patch-mute"
        >
          Mute: {settings.muted ? 'ON' : 'OFF'}
        </button>
        {frameAvailable && (
          <button
            id="daily-patch-frame-toggle"
            type="button"
            aria-pressed={settings.windowMode === 'borderless'}
            aria-label="Toggle Window Mode"
            onClick={() =>
              onWindowModeChange(
                settings.windowMode === 'framed' ? 'borderless' : 'framed'
              )
            }
            className="patch-mute"
          >
            Frame: {settings.windowMode === 'framed' ? 'FRAMED' : 'OPEN'}
          </button>
        )}
        <details className="patch-expansion">
          <summary aria-controls="daily-patch-expanded-controls">
            Key <span>[{settings.interactKey.toUpperCase()}]</span>
          </summary>
          <div
            id="daily-patch-expanded-controls"
            className="patch-expanded-controls"
          >
            <label htmlFor="daily-patch-key">Interact binding</label>
            <select
              id="daily-patch-key"
              className="console-select"
              value={settings.interactKey}
              onChange={(event) =>
                onInteractKeyChange(event.target.value as DailyBindKey)
              }
            >
              <option value="e">E — Default channel</option>
              <option value="f">F — Auxiliary channel</option>
              <option value="k">K — Override channel</option>
            </select>
            {frameAvailable && (
              <>
                <label htmlFor="daily-patch-frame">Window Mode</label>
                <select
                  id="daily-patch-frame"
                  className="console-select"
                  value={settings.windowMode}
                  aria-describedby="daily-patch-frame-feedback"
                  onChange={(event) =>
                    onWindowModeChange(event.target.value as DailyWindowMode)
                  }
                >
                  <option value="framed">Framed</option>
                  <option value="borderless">Borderless</option>
                </select>
                <p id="daily-patch-frame-feedback" role="status">
                  {feedback}
                </p>
              </>
            )}
          </div>
        </details>
      </div>
      <p id="daily-patch-audio-status" className="patch-signal" role="status">
        <span>Signal: {audioStatus} </span>
        <span
          className="patch-tuning-meter resonance-meter-track"
          aria-hidden="true"
        >
          <span
            className="resonance-stable-band"
            style={{
              left: `${puzzle.thresholds.audioMin}%`,
              width: `${puzzle.thresholds.audioMax - puzzle.thresholds.audioMin}%`,
            }}
          />
          <span
            className="resonance-level-needle"
            style={{ left: `${settings.volume}%` }}
          />
        </span>
        <span>
          · {settings.muted ? 'silent' : 'listening'} · band{' '}
          {puzzle.thresholds.audioMin}–{puzzle.thresholds.audioMax}%
        </span>
      </p>
    </aside>
  );
}
