import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { ChamberArrival } from './ChamberArrival';
import { EscapeScene } from './EscapeScene';
import { Hud } from './Hud';
import { OpeningSequence } from './OpeningSequence';
import { PatchDeck } from './PatchDeck';
import { SettingsPanel } from './SettingsPanel';
import { TitleScreen } from './TitleScreen';
import { WorldGrid } from './WorldGrid';
import { startBedroomAudio } from '../game/bedroomAudio';
import {
  playConsoleTone,
  unlockConsoleAudio,
  type ConsoleToneKind,
} from '../game/consoleAudio';
import { createInitialState, gameReducer } from '../game/gameReducer';
import { getRoomBlueprint } from '../game/levels';
import {
  canActivateGlyph,
  canActivateResonator,
  canActivateTerminal,
  canMove,
  formatBindKey,
  getAudioStatus,
  getNextCrossTalkStage,
  getNextPosition,
  getTileAt,
  isRoomExitUnlocked,
} from '../game/rules';
import type { BindKey, Direction, RoomId, Settings } from '../game/types';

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

const CANDIDATE_BIND_KEYS = new Set<BindKey>(['e', 'f', 'k']);

const KEY_TO_DIRECTION: Record<string, Direction> = {
  w: 'up',
  arrowup: 'up',
  s: 'down',
  arrowdown: 'down',
  a: 'left',
  arrowleft: 'left',
  d: 'right',
  arrowright: 'right',
};

export function CampaignMode({ onExitCampaign }: { onExitCampaign: () => void }) {
  const [state, dispatch] = useReducer(
    gameReducer,
    undefined,
    createInitialState
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const sceneRef = useRef<HTMLElement | null>(null);
  const startPlaying = useCallback(() => dispatch({ type: 'START_GAME' }), []);
  const bedroomStopRef = useRef<(() => void) | null>(null);
  const [bedroomSound, setBedroomSound] = useState(false);
  const [voiceRoom, setVoiceRoom] = useState<RoomId | null>(null);
  const silenceBedroom = useCallback(() => {
    bedroomStopRef.current?.();
    bedroomStopRef.current = null;
    setBedroomSound(false);
  }, []);
  useEffect(() => () => bedroomStopRef.current?.(), []);
  useEffect(() => {
    if (state.phase !== 'intro' && state.phase !== 'cinematic') {
      bedroomStopRef.current?.();
      bedroomStopRef.current = null;
    }
  }, [state.phase]);
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    const unlock = () => unlockConsoleAudio();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  function returnToTitle() {
    silenceBedroom();
    setVoiceRoom(null);
    setSettingsOpen(false);
    dispatch({ type: 'RESTART_GAME' });
  }

  function triggerTone(kind: ConsoleToneKind, customSettings?: Settings) {
    const activeSettings = customSettings ?? stateRef.current.settings;
    playConsoleTone(kind, {
      muted: activeSettings.muted,
      volume: activeSettings.volume,
      probeStatus: getAudioStatus(activeSettings),
    });
  }

  const triggerMove = useCallback(
    (direction: Direction) => {
      const current = stateRef.current;
      if (current.phase !== 'playing' || settingsOpen) return;
      const room = getRoomBlueprint(current.room);
      const target = getNextPosition(current.position, direction);
      const allowed = canMove(room, target, current.progress, current.settings);
      const tile = getTileAt(room, target, current.settings);

      if (!allowed) triggerTone('blocked');
      else if (tile === 'exit')
        triggerTone(current.room === 'finale' ? 'win' : 'unlock');
      else triggerTone('step');

      dispatch({ type: 'MOVE', direction });
    },
    [settingsOpen]
  );

  const triggerInteract = useCallback(() => {
    const current = stateRef.current;
    if (current.phase !== 'playing' || settingsOpen) return;
    const room = getRoomBlueprint(current.room);
    const willUnlock =
      (current.room === 'display' &&
        canActivateGlyph(
          current.position,
          room.nodePosition,
          current.settings,
          current.progress
        )) ||
      (current.room === 'audio' &&
        canActivateResonator(
          current.position,
          room.nodePosition,
          current.settings,
          current.progress
        )) ||
      (current.room === 'controls' &&
        canActivateTerminal(
          current.position,
          room.nodePosition,
          current.settings,
          current.progress
        )) ||
      (current.room === 'crosstalk' &&
        getNextCrossTalkStage(
          room,
          current.position,
          current.settings,
          current.progress
        ) !== current.progress.crossTalkStage);

    triggerTone(willUnlock ? 'unlock' : 'blocked');
    dispatch({ type: 'INTERACT' });
  }, [settingsOpen]);

  const bindLabel = formatBindKey(state.settings.interactKey);
  const currentChamber = getRoomBlueprint(state.room);

  useEffect(() => {
    if (state.phase !== 'playing') return;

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
      } else if (CANDIDATE_BIND_KEYS.has(key as BindKey)) {
        event.preventDefault();
        triggerTone('blocked');
        dispatch({ type: 'REJECT_UNBOUND_KEY', key: key as BindKey });
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [state.phase, settingsOpen, triggerMove, triggerInteract]);

  useEffect(() => {
    if (state.phase === 'playing' && !settingsOpen) {
      sceneRef.current?.focus({ preventScroll: true });
    }
  }, [state.phase, settingsOpen]);

  if (state.phase === 'cinematic') {
    return (
      <OpeningSequence
        state={state}
        onComplete={startPlaying}
        onSilenceBedroom={silenceBedroom}
      />
    );
  }

  if (state.phase === 'intro') {
    return (
      <div className="campaign-wrapper">
        <button
          type="button"
          className="console-btn campaign-back-btn"
          onClick={onExitCampaign}
        >
          ← Back to Daily Calibration
        </button>
        <TitleScreen
          onStart={() => {
            setBedroomSound(false);
            dispatch({ type: 'START_INTRO' });
          }}
          soundEnabled={bedroomSound}
          onToggleSound={() => {
            if (bedroomStopRef.current) silenceBedroom();
            else {
              bedroomStopRef.current = startBedroomAudio();
              setBedroomSound(Boolean(bedroomStopRef.current));
            }
          }}
        />
      </div>
    );
  }

  if (state.phase === 'won') {
    return <EscapeScene onReplay={onExitCampaign} />;
  }

  const settingControls = {
    activeRoom: state.room,
    settings: state.settings,
    feedback: state.feedback,
    onBrightnessChange: (value: number) =>
      dispatch({ type: 'SET_BRIGHTNESS', value }),
    onVolumeChange: (value: number) => {
      if (value > 0 && !state.settings.muted && !voiceRoom) {
        setVoiceRoom(state.room);
      }
      triggerTone('probe', { ...state.settings, volume: value });
      dispatch({ type: 'SET_VOLUME', value });
    },
    onToggleMute: () => {
      const nextSettings = gameReducer(state, { type: 'TOGGLE_MUTE' }).settings;
      if (!nextSettings.muted && nextSettings.volume > 0 && !voiceRoom) {
        setVoiceRoom(state.room);
      }
      triggerTone('probe', nextSettings);
      dispatch({ type: 'TOGGLE_MUTE' });
    },
    onInteractKeyChange: (value: BindKey) =>
      dispatch({ type: 'SET_INTERACT_KEY', value }),
    onWindowModeChange: (value: Settings['windowMode']) =>
      dispatch({ type: 'SET_WINDOW_MODE', value }),
  };

  return (
    <div className="game-screen" data-phase="playing">
      <Hud
        chamber={currentChamber}
        settings={state.settings}
        progress={state.progress}
        onOpenSettings={() => setSettingsOpen(true)}
      />
      <main
        ref={sceneRef}
        className="game-world"
        tabIndex={0}
        aria-label="Chamber. Move with WASD or arrow keys. Open settings with Escape."
        onPointerDown={(event) => {
          if (!settingsOpen && !isInteractiveControl(event.target)) {
            sceneRef.current?.focus({ preventScroll: true });
          }
        }}
      >
        <WorldGrid
          chamber={currentChamber}
          position={state.position}
          settings={state.settings}
          progress={state.progress}
          onMove={triggerMove}
          onInteract={triggerInteract}
        />
        <ChamberArrival
          key={state.room}
          room={state.room}
          bindLabel={bindLabel}
          voiceRestored={voiceRoom === state.room && !settingsOpen}
          complete={isRoomExitUnlocked(
            state.room,
            state.progress,
            state.settings
          )}
          onReturnToWorld={() =>
            sceneRef.current?.focus({ preventScroll: true })
          }
        />
      </main>

      <PatchDeck
        {...settingControls}
        onReturnToWorld={() => sceneRef.current?.focus({ preventScroll: true })}
      />

      {settingsOpen && (
        <SettingsPanel
          {...settingControls}
          onClose={() => setSettingsOpen(false)}
          onRestart={returnToTitle}
          onReturnToIntro={onExitCampaign}
        />
      )}
    </div>
  );
}
