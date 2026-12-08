import './styles.css';

import { context, requestExpandedMode } from '@devvit/web/client';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Operator } from './components/Operator';
import { useDailyState } from './hooks/useDailyState';
import { generateDailyPuzzle, getUtcDateKey } from '../shared/dailyGenerator';

function getSafeContextUsername(): string | null {
  try {
    return context.username ?? null;
  } catch {
    return null;
  }
}

export const Splash = () => {
  const { dailyState } = useDailyState();
  const puzzle = generateDailyPuzzle(dailyState.dateKey || getUtcDateKey());
  const username = getSafeContextUsername() ?? dailyState.username ?? 'OP-01';

  return (
    <main className="eject-splash" aria-labelledby="splash-title">
      <div className="splash-card">
        <div className="splash-header">
          <span className="hud-badge">EJECT</span>
          <span className="splash-tag">
            DAILY CALIBRATION #{puzzle.puzzleNumber} · 3 SECTORS
          </span>
        </div>

        <div className="splash-hero">
          <div className="splash-operator-frame" aria-hidden="true">
            <Operator />
          </div>
          <div className="splash-copy">
            <h1 id="splash-title">{puzzle.title}</h1>
            <p className="splash-pitch">
              Settings are the dungeon. Tune brightness, audio, keybinds, and
              window mode across 3 daily sectors to escape.
            </p>
          </div>
        </div>

        <div className="splash-meta">
          <span>PLAYER: {username}</span>
          <span>STREAK: {dailyState.streak}d</span>
          <span>ESCAPED TODAY: {dailyState.communityEscapes}</span>
        </div>

        <div className="splash-actions">
          <button
            type="button"
            className="console-btn console-btn-primary splash-start-btn"
            onClick={(e) => {
              void requestExpandedMode(e.nativeEvent, 'game');
            }}
          >
            {dailyState.completedToday
              ? 'REPLAY DAILY CALIBRATION'
              : 'ENTER CALIBRATION'}
          </button>
        </div>
      </div>
    </main>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
