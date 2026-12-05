import { useEffect, useRef } from 'react';
import {
  getDailyAudioStatus,
  isDailyBrightnessAligned,
  type DailyGameState,
} from '../../shared/dailyEngine';
import type { DailyBindKey, DailyWindowMode } from '../../shared/dailyGenerator';

type DailySettingsPanelProps = {
  state: DailyGameState;
  practiceMode: boolean;
  onClose: () => void;
  onResetDaily: () => void;
  onStartPractice: () => void;
  onReturnToDaily: () => void;
  onOpenCampaign: () => void;
  onBrightnessChange: (value: number) => void;
  onVolumeChange: (value: number) => void;
  onToggleMute: () => void;
  onInteractKeyChange: (key: DailyBindKey) => void;
  onWindowModeChange: (mode: DailyWindowMode) => void;
};

export function DailySettingsPanel({
  state,
  practiceMode,
  onClose,
  onResetDaily,
  onStartPractice,
  onReturnToDaily,
  onOpenCampaign,
  onBrightnessChange,
  onVolumeChange,
  onToggleMute,
  onInteractKeyChange,
  onWindowModeChange,
}: DailySettingsPanelProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const { puzzle, settings, feedback } = state;
  const audioStatus = getDailyAudioStatus(settings, puzzle);
  const audioStable = audioStatus === 'STABLE';
  const brightOk = isDailyBrightnessAligned(settings.brightness, puzzle);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      id="settings-overlay"
      className="settings-panel"
      aria-labelledby="settings-title"
      aria-describedby="settings-description"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header className="settings-header">
        <div>
          <p className="panel-index">
            OP-01 / Calibration #{puzzle.puzzleNumber}
          </p>
          <h2 id="settings-title">Settings</h2>
        </div>
        <button type="button" className="console-btn" onClick={onClose} autoFocus>
          Resume <kbd>Esc</kbd>
        </button>
      </header>
      <p id="settings-description" className="settings-intro">
        Movement paused. World rules update live. Only the chamber changes.
      </p>

      {puzzle.barrierKind === 'frame' && (
        <section className="setting-module" data-active="true">
          <label htmlFor="daily-window-select" className="setting-label">
            Window Mode
          </label>
          <select
            id="daily-window-select"
            className="console-select"
            value={settings.windowMode}
            onChange={(event) =>
              onWindowModeChange(event.target.value as DailyWindowMode)
            }
          >
            <option value="framed">Framed</option>
            <option value="borderless">Borderless</option>
          </select>
          <p className="setting-caption">
            Retracts the in-game containment shutter without altering your
            viewport.
          </p>
        </section>
      )}

      <section
        className="setting-module"
        data-active={
          puzzle.nodeAMechanic === 'optical' ||
          puzzle.nodeBMechanic === 'optical' ||
          puzzle.barrierKind === 'watcher'
        }
      >
        <div className="setting-top-row">
          <label htmlFor="daily-brightness-slider" className="setting-label">
            Brightness
          </label>
          <output htmlFor="daily-brightness-slider">
            {settings.brightness}%
          </output>
        </div>
        <input
          id="daily-brightness-slider"
          type="range"
          min={0}
          max={100}
          step={1}
          value={settings.brightness}
          onChange={(event) => onBrightnessChange(Number(event.target.value))}
          className="console-slider"
        />
        <p className="setting-caption" role="status">
          {brightOk
            ? `Optical threshold reached (≥ ${puzzle.thresholds.brightnessThreshold}%).`
            : `Target optical reveal threshold: ≥ ${puzzle.thresholds.brightnessThreshold}%.`}
        </p>
      </section>

      <section
        className="setting-module"
        data-active={
          puzzle.nodeAMechanic === 'audio' ||
          puzzle.nodeBMechanic === 'audio' ||
          puzzle.barrierKind === 'soundgate'
        }
      >
        <div className="setting-top-row">
          <label htmlFor="daily-volume-slider" className="setting-label">
            Volume
          </label>
          <output htmlFor="daily-volume-slider">{settings.volume}%</output>
        </div>
        <input
          id="daily-volume-slider"
          type="range"
          min={0}
          max={100}
          step={1}
          value={settings.volume}
          onChange={(event) => onVolumeChange(Number(event.target.value))}
          className="console-slider"
        />
        <div className="resonance-meter-box">
          <div className="resonance-meter-header">
            <span>
              Signal alignment ({puzzle.thresholds.audioMin}–
              {puzzle.thresholds.audioMax}%)
            </span>
            <span
              className={audioStable ? 'status-ok' : 'status-warn'}
              role="status"
            >
              {audioStatus}
            </span>
          </div>
          <div className="resonance-meter-track" aria-hidden="true">
            <div
              className="resonance-stable-band"
              style={{
                left: `${puzzle.thresholds.audioMin}%`,
                width: `${puzzle.thresholds.audioMax - puzzle.thresholds.audioMin}%`,
              }}
            />
            <div
              className="resonance-level-needle"
              style={{ left: `${settings.volume}%` }}
            />
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={settings.muted}
          onClick={onToggleMute}
          className={`console-btn mute-toggle-btn ${settings.muted ? 'is-muted' : 'is-unmuted'}`}
        >
          Mute: {settings.muted ? 'ON' : 'OFF'}
        </button>
      </section>

      <section
        className="setting-module"
        data-active={
          puzzle.nodeAMechanic === 'controls' ||
          puzzle.nodeBMechanic === 'controls'
        }
      >
        <div className="setting-top-row">
          <label htmlFor="daily-key-select" className="setting-label">
            Interact binding
          </label>
          <span>[{settings.interactKey.toUpperCase()}]</span>
        </div>
        <select
          id="daily-key-select"
          value={settings.interactKey}
          onChange={(event) =>
            onInteractKeyChange(event.target.value as DailyBindKey)
          }
          className="console-select"
        >
          <option value="e">E — Default channel</option>
          <option value="f">F — Auxiliary channel</option>
          <option value="k">K — Override channel</option>
        </select>
      </section>

      <details className="settings-help">
        <summary>Calibration notes &amp; modes</summary>
        <p>
          1. Activate the West machine. 2. Clear the central barrier using live
          world settings. 3. Power the East machine along the cable, then exit.
        </p>
        <p className="settings-feedback">{feedback}</p>
      </details>

      <footer className="settings-actions">
        <button
          type="button"
          className="console-btn console-btn-ghost"
          onClick={onResetDaily}
        >
          Reset Chamber
        </button>
        {practiceMode ? (
          <button
            type="button"
            className="console-btn console-btn-ghost"
            onClick={onReturnToDaily}
          >
            Today&apos;s Daily
          </button>
        ) : (
          <button
            type="button"
            className="console-btn console-btn-ghost"
            onClick={onStartPractice}
          >
            Random Practice
          </button>
        )}
        <button
          type="button"
          className="console-btn console-btn-ghost"
          onClick={onOpenCampaign}
        >
          Story Campaign (6 Rooms)
        </button>
      </footer>
    </dialog>
  );
}
