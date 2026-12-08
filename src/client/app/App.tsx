import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { showToast } from '@devvit/web/client';
import {
  canInteractDailyNodeA,
  canInteractDailyNodeB,
  canMoveDaily,
  createInitialDailyRunState,
  dailyGameReducer,
  getDailyAudioStatus,
  getDailyNextPosition,
  getDailyTileAt,
} from '../../shared/dailyEngine';
import { formatDailyResultCard } from '../../shared/dailyFormat';
import {
  generateDailyRun,
  getUtcDateKey,
  type DailyBindKey,
  type DailyDirection,
  type DailySettings,
} from '../../shared/dailyGenerator';
import { CampaignMode } from '../components/CampaignMode';
import { DailyCompleteModal } from '../components/DailyCompleteModal';
import { DailyHud } from '../components/DailyHud';
import { DailyPatchDeck } from '../components/DailyPatchDeck';
import { DailySettingsPanel } from '../components/DailySettingsPanel';
import { DailyWorldGrid } from '../components/DailyWorldGrid';
import { useDailyState } from '../hooks/useDailyState';

function isInteractiveControl(element: EventTarget | null): boolean {
  return (
    element instanceof Element &&
    Boolean(
      element.closest(
        'input, select, textarea, button, summary, a[href], [contenteditable]:not([contenteditable="false"])'
      )
    )
  );
}

type ToneKind = 'step' | 'blocked' | 'unlock' | 'win' | 'probe';

const CANDIDATE_BIND_KEYS = new Set<DailyBindKey>(['e', 'f', 'k']);

const KEY_TO_DIRECTION: Record<string, DailyDirection> = {
  w: 'up',
  arrowup: 'up',
  s: 'down',
  arrowdown: 'down',
  a: 'left',
  arrowleft: 'left',
  d: 'right',
  arrowright: 'right',
};

function randomPracticeDateKey(seedOffset: number): string {
  const base = Date.UTC(2027, 2, 1 + (seedOffset % 300));
  return getUtcDateKey(new Date(base));
}

export function App() {
  const [mode, setMode] = useState<'daily' | 'campaign'>('daily');
  const [practiceCount, setPracticeCount] = useState(0);
  const [practiceMode, setPracticeMode] = useState(false);

  const { dailyState, recordCompletion, shareToRedditThread } = useDailyState();

  const [state, dispatch] = useReducer(
    dailyGameReducer,
    undefined,
    () => createInitialDailyRunState(generateDailyRun(getUtcDateKey()))
  );

  // Sync to server-authoritative UTC date if needed before first player input
  useEffect(() => {
    if (
      !practiceMode &&
      dailyState.dateKey !== state.puzzle.dateKey &&
      state.sectorIndex === 0 &&
      state.moves === 0 &&
      state.tweaks === 0 &&
      state.phase === 'playing'
    ) {
      dispatch({
        type: 'RESET',
        sectors: generateDailyRun(dailyState.dateKey),
      });
    }
  }, [
    dailyState.dateKey,
    practiceMode,
    state.moves,
    state.phase,
    state.puzzle.dateKey,
    state.sectorIndex,
    state.tweaks,
  ]);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [shareStatus, setShareStatus] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const recordedWinRef = useRef<string | null>(null);

  const sceneRef = useRef<HTMLElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    if (mode !== 'daily' || state.phase !== 'playing' || settingsOpen) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [mode, state.phase, settingsOpen]);

  useEffect(() => {
    if (mode !== 'daily' || practiceMode || state.phase !== 'won') return;
    if (recordedWinRef.current === state.puzzle.dateKey) return;
    recordedWinRef.current = state.puzzle.dateKey;
    void recordCompletion({
      dateKey: state.puzzle.dateKey,
      timeSeconds: Math.max(1, elapsedSeconds),
      moves: state.moves,
      tweaks: state.tweaks,
    });
  }, [
    elapsedSeconds,
    mode,
    practiceMode,
    recordCompletion,
    state.moves,
    state.phase,
    state.puzzle.dateKey,
    state.tweaks,
  ]);

  function playConsoleTone(kind: ToneKind, customSettings?: DailySettings) {
    const active = customSettings ?? stateRef.current.settings;
    if (active.muted || active.volume <= 0) return;

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const maxGain = Math.min(0.07, (active.volume / 100) * 0.065);

      if (kind === 'step') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(240, now);
        gain.gain.setValueAtTime(maxGain * 0.5, now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.045);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.05);
      } else if (kind === 'blocked') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(110, now);
        gain.gain.setValueAtTime(maxGain * 0.65, now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.09);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.095);
      } else if (kind === 'unlock' || kind === 'win') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.setValueAtTime(kind === 'win' ? 660 : 554.37, now + 0.07);
        gain.gain.setValueAtTime(maxGain, now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.23);
      } else if (kind === 'probe') {
        const status = getDailyAudioStatus(active, stateRef.current.puzzle);
        osc.type = status === 'STABLE' ? 'sine' : 'triangle';
        const freq =
          status === 'STABLE' ? 440 : status === 'TOO LOW' ? 260 : 620;
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(maxGain * 0.45, now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.06);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.065);
      }
    } catch {
      // Ignore Web Audio errors
    }
  }

  const triggerMove = useCallback(
    (direction: DailyDirection) => {
      const current = stateRef.current;
      if (current.phase !== 'playing' || settingsOpen) return;
      const target = getDailyNextPosition(current.position, direction);
      const allowed = canMoveDaily(
        current.puzzle,
        target,
        current.stage,
        current.settings
      );
      const tile = getDailyTileAt(current.puzzle, target, current.settings);

      if (!allowed) playConsoleTone('blocked');
      else if (tile === 'exit') {
        playConsoleTone(
          current.sectorIndex >= current.sectors.length - 1 ? 'win' : 'unlock'
        );
      } else playConsoleTone('step');

      dispatch({ type: 'MOVE', direction });
    },
    [settingsOpen]
  );

  const triggerInteract = useCallback(() => {
    const current = stateRef.current;
    if (current.phase !== 'playing' || settingsOpen) return;
    const willUnlock =
      canInteractDailyNodeA(current) || canInteractDailyNodeB(current);
    playConsoleTone(willUnlock ? 'unlock' : 'blocked');
    dispatch({ type: 'INTERACT' });
  }, [settingsOpen]);

  useEffect(() => {
    if (mode !== 'daily' || state.phase !== 'playing') return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const key = event.key.toLowerCase();
      if (key === 'escape' && !settingsOpen && !event.repeat) {
        event.preventDefault();
        setSettingsOpen(true);
        return;
      }
      if (
        settingsOpen ||
        event.isComposing ||
        isInteractiveControl(event.target) ||
        isInteractiveControl(document.activeElement)
      ) {
        return;
      }
      const direction = KEY_TO_DIRECTION[key];
      if (direction) {
        event.preventDefault();
        triggerMove(direction);
      } else if (key === stateRef.current.settings.interactKey) {
        event.preventDefault();
        triggerInteract();
      } else if (CANDIDATE_BIND_KEYS.has(key as DailyBindKey)) {
        event.preventDefault();
        playConsoleTone('blocked');
        dispatch({ type: 'REJECT_UNBOUND_KEY', key: key as DailyBindKey });
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, state.phase, settingsOpen, triggerMove, triggerInteract]);

  useEffect(() => {
    if (mode === 'daily' && state.phase === 'playing' && !settingsOpen) {
      sceneRef.current?.focus({ preventScroll: true });
    }
  }, [mode, state.phase, settingsOpen]);

  function resetToTodayDaily() {
    setPracticeMode(false);
    setSettingsOpen(false);
    setShareStatus(null);
    setElapsedSeconds(0);
    dispatch({
      type: 'RESET',
      sectors: generateDailyRun(dailyState.dateKey),
    });
  }

  function startPracticeSeed() {
    const nextOffset = practiceCount + 1;
    setPracticeCount(nextOffset);
    setPracticeMode(true);
    setSettingsOpen(false);
    setShareStatus(null);
    setElapsedSeconds(0);
    dispatch({
      type: 'RESET',
      sectors: generateDailyRun(randomPracticeDateKey(nextOffset)),
    });
  }

  async function handleCopyResult() {
    const text = formatDailyResultCard({
      puzzle: state.puzzle,
      sectorsCount: state.sectors.length,
      timeSeconds: Math.max(1, elapsedSeconds),
      moves: state.moves,
      tweaks: state.tweaks,
      streak: Math.max(1, dailyState.streak),
    });
    try {
      await navigator.clipboard.writeText(text);
      setShareStatus('Calibration card copied to clipboard.');
      try {
        showToast('Result copied to clipboard');
      } catch {
        // Ignore outside Devvit
      }
    } catch {
      setShareStatus(text);
    }
  }

  async function handleShareToThread() {
    setSharing(true);
    try {
      const response = await shareToRedditThread({
        dateKey: state.puzzle.dateKey,
        timeSeconds: Math.max(1, elapsedSeconds),
        moves: state.moves,
        tweaks: state.tweaks,
      });
      if (response) {
        setShareStatus(response.message);
      } else {
        await handleCopyResult();
      }
    } finally {
      setSharing(false);
    }
  }

  if (mode === 'campaign') {
    return <CampaignMode onExitCampaign={() => setMode('daily')} />;
  }

  const dailyControls = {
    onBrightnessChange: (value: number) =>
      dispatch({ type: 'SET_BRIGHTNESS', value }),
    onVolumeChange: (value: number) => {
      playConsoleTone('probe', { ...state.settings, volume: value });
      dispatch({ type: 'SET_VOLUME', value });
    },
    onToggleMute: () => {
      const next = dailyGameReducer(state, { type: 'TOGGLE_MUTE' }).settings;
      playConsoleTone('probe', next);
      dispatch({ type: 'TOGGLE_MUTE' });
    },
    onInteractKeyChange: (value: DailyBindKey) =>
      dispatch({ type: 'SET_INTERACT_KEY', value }),
    onWindowModeChange: (value: DailySettings['windowMode']) =>
      dispatch({ type: 'SET_WINDOW_MODE', value }),
  };

  return (
    <div className="game-screen" data-phase={state.phase}>
      <DailyHud
        state={state}
        elapsedSeconds={elapsedSeconds}
        streak={dailyState.streak}
        practiceMode={practiceMode}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenCampaign={() => setMode('campaign')}
      />
      <main
        ref={sceneRef}
        className="game-world"
        tabIndex={0}
        aria-label="Daily Calibration Chamber. Move with WASD or arrow keys. Open settings with Escape."
        onPointerDown={(event) => {
          if (!settingsOpen && !isInteractiveControl(event.target)) {
            sceneRef.current?.focus({ preventScroll: true });
          }
        }}
      >
        <DailyWorldGrid
          state={state}
          onMove={triggerMove}
          onInteract={triggerInteract}
        />
      </main>

      <DailyPatchDeck
        state={state}
        {...dailyControls}
        onReturnToWorld={() => sceneRef.current?.focus({ preventScroll: true })}
      />

      {settingsOpen && (
        <DailySettingsPanel
          state={state}
          practiceMode={practiceMode}
          {...dailyControls}
          onClose={() => setSettingsOpen(false)}
          onResetDaily={() => {
            setSettingsOpen(false);
            setElapsedSeconds(0);
            setShareStatus(null);
            dispatch({ type: 'RESET' });
          }}
          onStartPractice={startPracticeSeed}
          onReturnToDaily={resetToTodayDaily}
          onOpenCampaign={() => {
            setSettingsOpen(false);
            setMode('campaign');
          }}
        />
      )}

      {state.phase === 'won' && (
        <DailyCompleteModal
          state={state}
          elapsedSeconds={elapsedSeconds}
          practiceMode={practiceMode}
          stats={{
            streak: Math.max(1, dailyState.streak),
            communityEscapes: Math.max(1, dailyState.communityEscapes),
            bestTimeSeconds: dailyState.bestTimeSeconds,
            alreadyCompletedToday: dailyState.completedToday,
            username: dailyState.username,
          }}
          shareStatus={shareStatus}
          sharing={sharing}
          onCopyResult={() => {
            void handleCopyResult();
          }}
          onShareToThread={() => {
            void handleShareToThread();
          }}
          onReplayDaily={() => {
            setElapsedSeconds(0);
            setShareStatus(null);
            dispatch({ type: 'RESET' });
          }}
          onStartPractice={startPracticeSeed}
          onOpenCampaign={() => setMode('campaign')}
        />
      )}
    </div>
  );
}
