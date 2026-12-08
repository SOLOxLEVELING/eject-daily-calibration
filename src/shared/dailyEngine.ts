import type {
  DailyBindKey,
  DailyCoordinates,
  DailyDirection,
  DailyMachineKind,
  DailyPuzzleBlueprint,
  DailyRunBlueprint,
  DailySettings,
  DailyTileKind,
} from './dailyGenerator';

export type DailyStage = 'unlinked' | 'routed' | 'powered';
export type DailyPhase = 'playing' | 'won';
export type DailyAudioStatus = 'MUTED' | 'TOO LOW' | 'STABLE' | 'TOO HIGH';

export type DailyFinaleChecks = {
  optical: boolean;
  audio: boolean;
  controls: boolean;
  allAligned: boolean;
};

export type DailyGameState = {
  sectors: readonly DailyPuzzleBlueprint[];
  sectorIndex: number;
  puzzle: DailyPuzzleBlueprint;
  phase: DailyPhase;
  position: DailyCoordinates;
  settings: DailySettings;
  stage: DailyStage;
  moves: number;
  tweaks: number;
  feedback: string;
};

export type DailyGameAction =
  | {
      type: 'RESET';
      puzzle?: DailyPuzzleBlueprint | undefined;
      sectors?: DailyRunBlueprint | undefined;
    }
  | { type: 'MOVE'; direction: DailyDirection }
  | { type: 'INTERACT' }
  | { type: 'REJECT_UNBOUND_KEY'; key: DailyBindKey }
  | { type: 'SET_BRIGHTNESS'; value: number }
  | { type: 'SET_VOLUME'; value: number }
  | { type: 'SET_MUTED'; value: boolean }
  | { type: 'TOGGLE_MUTE' }
  | { type: 'SET_INTERACT_KEY'; value: DailyBindKey }
  | { type: 'SET_WINDOW_MODE'; value: DailySettings['windowMode'] };

export const DAILY_DEFAULT_SETTINGS: DailySettings = {
  brightness: 20,
  volume: 25,
  muted: false,
  interactKey: 'e',
  windowMode: 'framed',
};

export function clampPct(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

export function isDailyBrightnessAligned(
  brightness: number,
  puzzle: DailyPuzzleBlueprint
): boolean {
  return clampPct(brightness) >= puzzle.thresholds.brightnessThreshold;
}

export function getDailyAudioStatus(
  settings: Pick<DailySettings, 'volume' | 'muted'>,
  puzzle: DailyPuzzleBlueprint
): DailyAudioStatus {
  if (settings.muted) return 'MUTED';
  const vol = clampPct(settings.volume);
  if (vol < puzzle.thresholds.audioMin) return 'TOO LOW';
  if (vol > puzzle.thresholds.audioMax) return 'TOO HIGH';
  return 'STABLE';
}

export function isDailyAudioAligned(
  settings: Pick<DailySettings, 'volume' | 'muted'>,
  puzzle: DailyPuzzleBlueprint
): boolean {
  return getDailyAudioStatus(settings, puzzle) === 'STABLE';
}

export function isDailyKeyAuthorized(
  interactKey: DailyBindKey,
  puzzle: DailyPuzzleBlueprint
): boolean {
  return interactKey === puzzle.thresholds.requiredKey;
}

export function getDailyFinaleChecks(
  settings: DailySettings,
  puzzle: DailyPuzzleBlueprint
): DailyFinaleChecks {
  const optical = isDailyBrightnessAligned(settings.brightness, puzzle);
  const audio = isDailyAudioAligned(settings, puzzle);
  const controls = isDailyKeyAuthorized(settings.interactKey, puzzle);
  return {
    optical,
    audio,
    controls,
    allAligned: optical && audio && controls,
  };
}

export function isDailyMachineReady(
  mechanic: DailyMachineKind,
  settings: DailySettings,
  puzzle: DailyPuzzleBlueprint
): boolean {
  switch (mechanic) {
    case 'optical':
      return isDailyBrightnessAligned(settings.brightness, puzzle);
    case 'audio':
      return isDailyAudioAligned(settings, puzzle);
    case 'controls':
      return isDailyKeyAuthorized(settings.interactKey, puzzle);
  }
}

export function isDailyExitOpen(
  puzzle: DailyPuzzleBlueprint,
  stage: DailyStage,
  settings: DailySettings
): boolean {
  if (stage !== 'powered') return false;
  if (!puzzle.isFinale) return true;
  return getDailyFinaleChecks(settings, puzzle).allAligned;
}

export function isDailyAdjacent(
  a: DailyCoordinates,
  b: DailyCoordinates
): boolean {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
}

export function getDailyNextPosition(
  pos: DailyCoordinates,
  direction: DailyDirection
): DailyCoordinates {
  switch (direction) {
    case 'up':
      return { x: pos.x, y: pos.y - 1 };
    case 'down':
      return { x: pos.x, y: pos.y + 1 };
    case 'left':
      return { x: pos.x - 1, y: pos.y };
    case 'right':
      return { x: pos.x + 1, y: pos.y };
  }
}

export function getDailyTileAt(
  puzzle: DailyPuzzleBlueprint,
  target: DailyCoordinates,
  settings?: DailySettings | undefined
): DailyTileKind | null {
  if (
    target.x < 0 ||
    target.x >= puzzle.width ||
    target.y < 0 ||
    target.y >= puzzle.height
  ) {
    return null;
  }
  const base = puzzle.tiles[target.y]?.[target.x] ?? null;
  if (!base) return null;
  if (base === 'frame') {
    return settings?.windowMode === 'borderless' ? 'floor' : 'wall';
  }
  if (base === 'watcher') {
    return isDailyBrightnessAligned(settings?.brightness ?? 0, puzzle)
      ? 'wall'
      : 'floor';
  }
  if (base === 'soundgate') {
    return (settings?.muted ?? true) ? 'floor' : 'wall';
  }
  return base;
}

export function canMoveDaily(
  puzzle: DailyPuzzleBlueprint,
  target: DailyCoordinates,
  stage: DailyStage,
  settings: DailySettings
): boolean {
  const tile = getDailyTileAt(puzzle, target, settings);
  if (!tile) return false;
  if (tile === 'floor') return true;
  if (tile === 'exit') return isDailyExitOpen(puzzle, stage, settings);
  return false;
}

export function canInteractDailyNodeA(
  state: Pick<DailyGameState, 'puzzle' | 'position' | 'settings' | 'stage'>
): boolean {
  if (state.stage !== 'unlinked') return false;
  return (
    isDailyAdjacent(state.position, state.puzzle.nodeAPosition) &&
    isDailyMachineReady(
      state.puzzle.nodeAMechanic,
      state.settings,
      state.puzzle
    )
  );
}

export function canInteractDailyNodeB(
  state: Pick<DailyGameState, 'puzzle' | 'position' | 'settings' | 'stage'>
): boolean {
  if (state.stage !== 'routed') return false;
  return (
    isDailyAdjacent(state.position, state.puzzle.nodeBPosition) &&
    isDailyMachineReady(
      state.puzzle.nodeBMechanic,
      state.settings,
      state.puzzle
    )
  );
}

export function createInitialDailyState(
  puzzle: DailyPuzzleBlueprint
): DailyGameState {
  return {
    sectors: [puzzle],
    sectorIndex: 0,
    puzzle,
    phase: 'playing',
    position: { ...puzzle.spawn },
    settings: { ...DAILY_DEFAULT_SETTINGS },
    stage: 'unlinked',
    moves: 0,
    tweaks: 0,
    feedback: `DAILY CALIBRATION #${puzzle.puzzleNumber} // ROUTE WEST RECEIVER TO POWER EAST RELAY.`,
  };
}

export function createInitialDailyRunState(
  sectors: DailyRunBlueprint
): DailyGameState {
  const first = sectors[0];
  return {
    sectors,
    sectorIndex: 0,
    puzzle: first,
    phase: 'playing',
    position: { ...first.spawn },
    settings: { ...DAILY_DEFAULT_SETTINGS },
    stage: 'unlinked',
    moves: 0,
    tweaks: 0,
    feedback: `SECTOR 01/03 // ${first.title}: ROUTE WEST NODE TO POWER EAST.`,
  };
}

function describeMechanicNeeded(
  mechanic: DailyMachineKind,
  puzzle: DailyPuzzleBlueprint,
  settings: DailySettings
): string {
  if (mechanic === 'optical') {
    return `RAISE BRIGHTNESS TO ≥ ${puzzle.thresholds.brightnessThreshold}%`;
  }
  if (mechanic === 'audio') {
    const status = getDailyAudioStatus(settings, puzzle);
    return `UNMUTE & TUNE VOLUME TO ${puzzle.thresholds.audioMin}–${puzzle.thresholds.audioMax}% (${status})`;
  }
  return `REBIND INTERACT TO [${puzzle.thresholds.requiredKey.toUpperCase()}]`;
}

function describeFinaleMissing(
  settings: DailySettings,
  puzzle: DailyPuzzleBlueprint
): string {
  const checks = getDailyFinaleChecks(settings, puzzle);
  const missing: string[] = [];
  if (!checks.optical) {
    missing.push(`BRIGHTNESS ≥ ${puzzle.thresholds.brightnessThreshold}%`);
  }
  if (!checks.audio) {
    missing.push(
      `AUDIO ${puzzle.thresholds.audioMin}–${puzzle.thresholds.audioMax}% UNMUTED`
    );
  }
  if (!checks.controls) {
    missing.push(`KEY [${puzzle.thresholds.requiredKey.toUpperCase()}]`);
  }
  return `FINALE LOCK ACTIVE // ALIGN LIVE: ${missing.join(' + ')}.`;
}

export function dailyGameReducer(
  state: DailyGameState,
  action: DailyGameAction
): DailyGameState {
  const puzzle = state.puzzle;
  const bindUpper = state.settings.interactKey.toUpperCase();

  switch (action.type) {
    case 'RESET':
      if (action.sectors) {
        return createInitialDailyRunState(action.sectors);
      }
      if (action.puzzle) {
        return createInitialDailyState(action.puzzle);
      }
      if (state.sectors.length === 3) {
        return createInitialDailyRunState(state.sectors as DailyRunBlueprint);
      }
      return createInitialDailyState(state.puzzle);

    case 'REJECT_UNBOUND_KEY': {
      if (state.phase !== 'playing') return state;
      const pressed = action.key.toUpperCase();
      return {
        ...state,
        feedback: `KEY [${pressed}] UNBOUND // ACTIVE INTERACT KEY IS [${bindUpper}].`,
      };
    }

    case 'MOVE': {
      if (state.phase !== 'playing') return state;
      const target = getDailyNextPosition(state.position, action.direction);
      const baseTile = puzzle.tiles[target.y]?.[target.x];
      const resolvedTile = getDailyTileAt(puzzle, target, state.settings);

      if (!canMoveDaily(puzzle, target, state.stage, state.settings)) {
        if (baseTile === 'frame') {
          return {
            ...state,
            feedback:
              'THE FRAME SEALS THE PASSAGE // SWITCH WINDOW MODE TO BORDERLESS.',
          };
        }
        if (baseTile === 'watcher') {
          return {
            ...state,
            feedback: `WATCHER BEAM ACTIVE // DROP BRIGHTNESS BELOW ${puzzle.thresholds.brightnessThreshold}% TO CROSS.`,
          };
        }
        if (baseTile === 'soundgate') {
          return {
            ...state,
            feedback:
              'SILENT CROSSING // SOUND SEALS THE SHUTTERS. MUTE AUDIO TO PASS.',
          };
        }
        if (resolvedTile === 'exit') {
          if (state.stage === 'powered' && puzzle.isFinale) {
            return {
              ...state,
              feedback: describeFinaleMissing(state.settings, puzzle),
            };
          }
          return {
            ...state,
            feedback:
              state.stage === 'unlinked'
                ? 'EXIT SEALED // ACTIVATE THE WEST NODE FIRST, THEN FOLLOW THE CABLE EAST.'
                : 'EXIT SEALED // POWER THE EAST NODE TO RELEASE THE GATE.',
          };
        }
        if (resolvedTile === 'nodeA') {
          return {
            ...state,
            feedback:
              state.stage !== 'unlinked'
                ? 'WEST NODE LATCHED // CROSS EAST TO THE SECOND NODE.'
                : isDailyMachineReady(
                      puzzle.nodeAMechanic,
                      state.settings,
                      puzzle
                    )
                  ? `WEST NODE READY // PRESS [${bindUpper}] OR TAP INTERACT.`
                  : `WEST NODE DORMANT // ${describeMechanicNeeded(puzzle.nodeAMechanic, puzzle, state.settings)}.`,
          };
        }
        if (resolvedTile === 'nodeB') {
          return {
            ...state,
            feedback:
              state.stage === 'powered'
                ? puzzle.isFinale
                  ? describeFinaleMissing(state.settings, puzzle)
                  : 'EAST NODE POWERED // STEP ONTO THE OPEN EXIT.'
                : state.stage === 'unlinked'
                  ? 'NO CARRIER // ACTIVATE THE WEST NODE FIRST.'
                  : isDailyMachineReady(
                        puzzle.nodeBMechanic,
                        state.settings,
                        puzzle
                      )
                    ? `EAST NODE READY // PRESS [${bindUpper}] OR TAP INTERACT.`
                    : `EAST NODE DORMANT // ${describeMechanicNeeded(puzzle.nodeBMechanic, puzzle, state.settings)}.`,
          };
        }
        return {
          ...state,
          feedback: 'MOVEMENT BLOCKED // BULKHEAD WALL.',
        };
      }

      if (resolvedTile === 'exit') {
        const nextSectorIndex = state.sectorIndex + 1;
        const nextPuzzle = state.sectors[nextSectorIndex];
        if (nextPuzzle) {
          return {
            ...state,
            sectorIndex: nextSectorIndex,
            puzzle: nextPuzzle,
            position: { ...nextPuzzle.spawn },
            stage: 'unlinked',
            moves: state.moves + 1,
            settings:
              nextPuzzle.barrierKind === 'frame'
                ? { ...state.settings, windowMode: 'framed' }
                : state.settings,
            feedback: `SECTOR 0${nextSectorIndex + 1}/0${state.sectors.length} // ${nextPuzzle.title}.`,
          };
        }

        return {
          ...state,
          position: target,
          moves: state.moves + 1,
          phase: 'won',
          feedback: `DAILY CALIBRATION #${puzzle.puzzleNumber} COMPLETE // CONTAINMENT BYPASSED.`,
        };
      }

      let feedback = `OP-01 // (X:0${target.x}, Y:0${target.y})`;
      if (
        isDailyAdjacent(target, puzzle.nodeAPosition) &&
        state.stage === 'unlinked'
      ) {
        feedback = isDailyMachineReady(
          puzzle.nodeAMechanic,
          state.settings,
          puzzle
        )
          ? `WEST NODE ALIGNED // PRESS [${bindUpper}] OR TAP INTERACT.`
          : `WEST NODE // ${describeMechanicNeeded(puzzle.nodeAMechanic, puzzle, state.settings)}.`;
      } else if (
        isDailyAdjacent(target, puzzle.nodeBPosition) &&
        state.stage !== 'powered'
      ) {
        feedback =
          state.stage === 'unlinked'
            ? 'EAST NODE // NO CARRIER FROM WEST NODE YET.'
            : isDailyMachineReady(
                  puzzle.nodeBMechanic,
                  state.settings,
                  puzzle
                )
              ? `EAST NODE ALIGNED // PRESS [${bindUpper}] OR TAP INTERACT.`
              : `EAST NODE // ${describeMechanicNeeded(puzzle.nodeBMechanic, puzzle, state.settings)}.`;
      } else if (
        isDailyAdjacent(target, puzzle.exitPosition) &&
        state.stage === 'powered'
      ) {
        feedback = isDailyExitOpen(puzzle, state.stage, state.settings)
          ? 'EXIT GATE OPEN // STEP ONTO EXIT TO PROCEED.'
          : describeFinaleMissing(state.settings, puzzle);
      }

      return {
        ...state,
        position: target,
        moves: state.moves + 1,
        feedback,
      };
    }

    case 'INTERACT': {
      if (state.phase !== 'playing') return state;

      if (canInteractDailyNodeA(state)) {
        return {
          ...state,
          stage: 'routed',
          feedback:
            puzzle.barrierKind === 'watcher'
              ? `CARRIER ROUTED // DIM BRIGHTNESS BELOW ${puzzle.thresholds.brightnessThreshold}% TO SLIP PAST THE WATCHER.`
              : puzzle.barrierKind === 'soundgate'
                ? 'CARRIER ROUTED // MUTE AUDIO TO OPEN THE SILENT CROSSING.'
                : 'CARRIER ROUTED // SWITCH WINDOW MODE TO BORDERLESS TO RETRACT THE FRAME.',
        };
      }

      if (canInteractDailyNodeB(state)) {
        const exitOpen = isDailyExitOpen(puzzle, 'powered', state.settings);
        return {
          ...state,
          stage: 'powered',
          feedback: puzzle.isFinale
            ? exitOpen
              ? 'FINALE GATE OPEN // ALL SYSTEMS LIVE — STEP ONTO THE EXIT.'
              : `CIRCUIT POWERED // ${describeFinaleMissing(state.settings, puzzle)}`
            : 'CIRCUIT POWERED // EXIT GATE RELEASED — WALK TO EXIT TO ADVANCE.',
        };
      }

      if (isDailyAdjacent(state.position, puzzle.nodeAPosition)) {
        return {
          ...state,
          feedback:
            state.stage !== 'unlinked'
              ? 'WEST NODE ALREADY ROUTED // PROCEED EAST.'
              : `WEST NODE // ${describeMechanicNeeded(puzzle.nodeAMechanic, puzzle, state.settings)}.`,
        };
      }

      if (isDailyAdjacent(state.position, puzzle.nodeBPosition)) {
        return {
          ...state,
          feedback:
            state.stage === 'powered'
              ? isDailyExitOpen(puzzle, state.stage, state.settings)
                ? 'EXIT ALREADY POWERED // WALK ONTO THE EXIT.'
                : describeFinaleMissing(state.settings, puzzle)
              : state.stage === 'unlinked'
                ? 'NO CARRIER // ROUTE THE WEST NODE FIRST.'
                : `EAST NODE // ${describeMechanicNeeded(puzzle.nodeBMechanic, puzzle, state.settings)}.`,
        };
      }

      return {
        ...state,
        feedback: 'MOVE BESIDE AN ACTIVE NODE TO INTERACT.',
      };
    }

    case 'SET_BRIGHTNESS': {
      if (state.phase !== 'playing') return state;
      const brightness = clampPct(action.value);
      if (brightness === state.settings.brightness) return state;
      const onWatcher =
        puzzle.tiles[state.position.y]?.[state.position.x] === 'watcher';
      if (onWatcher && isDailyBrightnessAligned(brightness, puzzle)) {
        return {
          ...state,
          feedback:
            'WATCHER PASSAGE OCCUPIED // STEP CLEAR BEFORE RAISING BRIGHTNESS.',
        };
      }
      const nextSettings = { ...state.settings, brightness };
      const aligned = isDailyBrightnessAligned(brightness, puzzle);
      return {
        ...state,
        settings: nextSettings,
        tweaks: state.tweaks + 1,
        feedback:
          puzzle.barrierKind === 'watcher'
            ? aligned
              ? `BRIGHTNESS ${brightness}% // WATCHER BEAM ACTIVE.`
              : `BRIGHTNESS ${brightness}% // WATCHER BLINDED — PASSAGE CLEAR.`
            : aligned
              ? `BRIGHTNESS ${brightness}% // OPTICAL SIGNAL ALIGNED.`
              : `BRIGHTNESS ${brightness}% // BELOW ${puzzle.thresholds.brightnessThreshold}% THRESHOLD.`,
      };
    }

    case 'SET_VOLUME': {
      if (state.phase !== 'playing') return state;
      const volume = clampPct(action.value);
      if (volume === state.settings.volume) return state;
      const nextSettings = { ...state.settings, volume };
      const status = getDailyAudioStatus(nextSettings, puzzle);
      return {
        ...state,
        settings: nextSettings,
        tweaks: state.tweaks + 1,
        feedback: `ACOUSTIC GAIN ${volume}% [${status}] // TARGET BAND ${puzzle.thresholds.audioMin}–${puzzle.thresholds.audioMax}% UNMUTED.`,
      };
    }

    case 'SET_MUTED': {
      if (state.phase !== 'playing') return state;
      if (action.value === state.settings.muted) return state;
      const onSoundGate =
        puzzle.tiles[state.position.y]?.[state.position.x] === 'soundgate';
      if (!action.value && onSoundGate) {
        return {
          ...state,
          feedback:
            'SILENT CROSSING OCCUPIED // STEP CLEAR BEFORE UNMUTING.',
        };
      }
      const nextSettings = { ...state.settings, muted: action.value };
      const status = getDailyAudioStatus(nextSettings, puzzle);
      return {
        ...state,
        settings: nextSettings,
        tweaks: state.tweaks + 1,
        feedback:
          puzzle.barrierKind === 'soundgate'
            ? action.value
              ? 'AUDIO MUTED // SILENT CROSSING SHUTTERS RETRACTED.'
              : `AUDIO UNMUTED [${status}] // SILENT CROSSING SEALED.`
            : action.value
              ? 'AUDIO MUTED // ACOUSTIC BUS CLAMPED.'
              : `AUDIO UNMUTED [${status}] // VOLUME ${nextSettings.volume}%.`,
      };
    }

    case 'TOGGLE_MUTE':
      return dailyGameReducer(state, {
        type: 'SET_MUTED',
        value: !state.settings.muted,
      });

    case 'SET_INTERACT_KEY': {
      if (state.phase !== 'playing') return state;
      if (action.value === state.settings.interactKey) return state;
      const nextSettings = { ...state.settings, interactKey: action.value };
      const auth = isDailyKeyAuthorized(action.value, puzzle);
      return {
        ...state,
        settings: nextSettings,
        tweaks: state.tweaks + 1,
        feedback: auth
          ? `INTERACT REBOUND TO [${action.value.toUpperCase()}] // KEY AUTHORIZED.`
          : `INTERACT REBOUND TO [${action.value.toUpperCase()}] // REQUIRES [${puzzle.thresholds.requiredKey.toUpperCase()}].`,
      };
    }

    case 'SET_WINDOW_MODE': {
      if (state.phase !== 'playing') return state;
      if (puzzle.barrierKind !== 'frame') return state;
      if (action.value === state.settings.windowMode) return state;
      if (
        action.value === 'framed' &&
        state.position.x >= puzzle.barrierX
      ) {
        return {
          ...state,
          feedback:
            'FRAME OCCUPIED // RETURN TO THE ENTRY SIDE BEFORE RESTORING FRAMED.',
        };
      }
      const nextSettings = { ...state.settings, windowMode: action.value };
      return {
        ...state,
        settings: nextSettings,
        tweaks: state.tweaks + 1,
        feedback:
          action.value === 'borderless'
            ? 'WINDOW MODE: BORDERLESS // CONTAINMENT FRAME RETRACTED.'
            : 'WINDOW MODE: FRAMED // CONTAINMENT FRAME RESTORED.',
      };
    }

    default:
      return state;
  }
}
