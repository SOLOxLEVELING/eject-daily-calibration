import { useState } from 'react';
import {
  canInteractDailyNodeA,
  canInteractDailyNodeB,
  getDailyAudioStatus,
  getDailyFinaleChecks,
  getDailyTileAt,
  isDailyAdjacent,
  isDailyBrightnessAligned,
  isDailyExitOpen,
  isDailyKeyAuthorized,
  isDailyMachineReady,
  type DailyGameState,
} from '../../shared/dailyEngine';
import type {
  DailyDirection,
  DailyMachineKind,
} from '../../shared/dailyGenerator';
import { getWorldLight } from '../game/lighting';
import { Operator } from './Operator';

type DailyWorldGridProps = {
  state: DailyGameState;
  onMove: (direction: DailyDirection) => void;
  onInteract: () => void;
};

function machineLabel(
  mechanic: DailyMachineKind,
  ready: boolean,
  activated: boolean,
  audioStatus: string,
  requiredKey: string,
  isEastWaitingCarrier: boolean
): { label: string; code: string } {
  if (mechanic === 'optical') {
    if (activated) return { label: 'Linked optical receiver', code: 'LINKED' };
    if (ready) return { label: 'Revealed optical receiver', code: 'SIGNAL FOUND' };
    return { label: 'Faint optical lens', code: 'FAINT TRACE' };
  }
  if (mechanic === 'audio') {
    if (activated) return { label: 'Powered acoustic relay', code: 'POWERED' };
    if (isEastWaitingCarrier) {
      return { label: 'Acoustic relay awaiting carrier', code: 'NO CARRIER' };
    }
    return { label: `Acoustic resonator: ${audioStatus}`, code: audioStatus };
  }
  if (activated) {
    return { label: 'Authorized keybind terminal', code: 'AUTHORIZED' };
  }
  return {
    label: `Terminal: ${requiredKey.toUpperCase()} authorized`,
    code: ready ? `${requiredKey.toUpperCase()}: READY` : `REQ: [${requiredKey.toUpperCase()}]`,
  };
}

export function DailyWorldGrid({
  state,
  onMove,
  onInteract,
}: DailyWorldGridProps) {
  const { puzzle, position, settings, stage } = state;
  const bindLabel = settings.interactKey.toUpperCase();
  const brightnessAligned = isDailyBrightnessAligned(
    settings.brightness,
    puzzle
  );
  const [glyphDiscovered, setGlyphDiscovered] = useState(false);
  if (
    (puzzle.nodeAMechanic === 'optical' ||
      puzzle.nodeBMechanic === 'optical') &&
    brightnessAligned &&
    !glyphDiscovered
  ) {
    setGlyphDiscovered(true);
  }

  const audioStatus = getDailyAudioStatus(settings, puzzle);
  const keyAuthorized = isDailyKeyAuthorized(settings.interactKey, puzzle);
  const finaleChecks = getDailyFinaleChecks(settings, puzzle);
  const exitUnlocked = isDailyExitOpen(puzzle, stage, settings);

  const adjacentA = isDailyAdjacent(position, puzzle.nodeAPosition);
  const adjacentB = isDailyAdjacent(position, puzzle.nodeBPosition);
  const adjacentExit = isDailyAdjacent(position, puzzle.exitPosition);

  const canInteractA = canInteractDailyNodeA(state);
  const canInteractB = canInteractDailyNodeB(state);
  const canInteractNow = canInteractA || canInteractB;

  const showInteract =
    (adjacentA && stage === 'unlinked') ||
    (adjacentB && stage !== 'powered');

  const light = getWorldLight(settings.brightness);
  const lightCenter = `${((position.x + 0.5) / puzzle.width) * 100}% ${((position.y + 0.5) / puzzle.height) * 100}%`;
  const lightSize = `${(light.outerRadius / puzzle.width) * 100}% ${(light.outerRadius / puzzle.height) * 100}%`;

  let contextualHint = '';
  if (adjacentA) {
    if (stage !== 'unlinked') {
      contextualHint = 'West node latched. Follow the cable east.';
    } else if (canInteractA) {
      contextualHint = 'West node aligned. Press Interact.';
    } else if (puzzle.nodeAMechanic === 'optical') {
      contextualHint = `Optical lens needs brightness ≥ ${puzzle.thresholds.brightnessThreshold}%.`;
    } else if (puzzle.nodeAMechanic === 'audio') {
      contextualHint = `Resonator ${audioStatus.toLowerCase()} (need ${puzzle.thresholds.audioMin}–${puzzle.thresholds.audioMax}% unmuted).`;
    } else {
      contextualHint = `Rebind Interact key to [${puzzle.thresholds.requiredKey.toUpperCase()}].`;
    }
  } else if (adjacentB) {
    if (stage === 'powered') {
      contextualHint = exitUnlocked
        ? 'Circuit powered. Exit is open.'
        : 'East powered. Align OPT + AUD + KEY live to open Finale Exit.';
    } else if (stage === 'unlinked') {
      contextualHint = 'No carrier yet. Activate West node first.';
    } else if (canInteractB) {
      contextualHint = 'East node aligned. Press Interact.';
    } else if (puzzle.nodeBMechanic === 'optical') {
      contextualHint = `Optical receiver needs brightness ≥ ${puzzle.thresholds.brightnessThreshold}%.`;
    } else if (puzzle.nodeBMechanic === 'audio') {
      contextualHint = `Relay ${audioStatus.toLowerCase()} (need ${puzzle.thresholds.audioMin}–${puzzle.thresholds.audioMax}% unmuted).`;
    } else {
      contextualHint = `Rebind Interact key to [${puzzle.thresholds.requiredKey.toUpperCase()}].`;
    }
  } else if (adjacentExit) {
    if (exitUnlocked) {
      contextualHint = 'The way is open.';
    } else if (stage === 'powered' && puzzle.isFinale) {
      contextualHint = `Finale Gate locked: OPT ${puzzle.thresholds.brightnessThreshold}%+, AUD ${puzzle.thresholds.audioMin}-${puzzle.thresholds.audioMax}%, KEY [${puzzle.thresholds.requiredKey.toUpperCase()}].`;
    } else {
      contextualHint = 'Exit sealed. Power the East node first.';
    }
  }

  const ax = puzzle.nodeAPosition.x * 100 + 50;
  const ay = puzzle.nodeAPosition.y * 100 + 50;
  const bx = puzzle.nodeBPosition.x * 100 + 50;
  const by = puzzle.nodeBPosition.y * 100 + 50;
  const ex = puzzle.exitPosition.x * 100 + 50;
  const ey = puzzle.exitPosition.y * 100 + 50;
  const midX = puzzle.barrierX * 100 + 50;
  const inputPath = `M${ax} ${ay}H${midX}V${by}H${bx}`;
  const outputPath = `M${bx} ${by}V${ey}H${ex}`;

  const frameClosed =
    puzzle.barrierKind === 'frame' && settings.windowMode !== 'borderless';

  return (
    <section
      key={`${puzzle.dateKey}-${puzzle.sectorIndex}`}
      className="room-scene"
      aria-label={`Daily Calibration #${puzzle.puzzleNumber} Sector ${puzzle.sectorIndex + 1}: ${puzzle.title}`}
      data-room="daily"
      data-cross-stage={stage}
    >
      <div
        className="world-grid"
        role="grid"
        data-window-mode={
          puzzle.barrierKind === 'frame'
            ? frameClosed
              ? 'framed'
              : 'borderless'
            : undefined
        }
        aria-label={`${puzzle.title} chamber`}
        style={{
          gridTemplateColumns: `repeat(${puzzle.width}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${puzzle.height}, minmax(0, 1fr))`,
        }}
      >
        <svg
          className="cross-cable"
          viewBox={`0 0 ${puzzle.width * 100} ${puzzle.height * 100}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path className="cable-jacket" d={`${inputPath} ${outputPath}`} />
          <path className="cable-input" d={inputPath} />
          <path className="cable-output" d={outputPath} />
        </svg>

        {puzzle.tiles.map((row, y) => (
          <div key={y} className="world-row" role="row">
            {row.map((baseTile, x) => {
              const tile =
                getDailyTileAt(puzzle, { x, y }, settings) ?? baseTile;
              const isFrame = baseTile === 'frame';
              const isWatcher = baseTile === 'watcher';
              const watcherActive = isWatcher && tile === 'wall';
              const isSoundGate = baseTile === 'soundgate';
              const soundGateClosed = isSoundGate && tile === 'wall';
              const isPlayer = position.x === x && position.y === y;
              const isNodeA = baseTile === 'nodeA';
              const isNodeB = baseTile === 'nodeB';
              const isNode = isNodeA || isNodeB;
              const nodeNearby = isNode && isDailyAdjacent(position, { x, y });
              const mechanic = isNodeA
                ? puzzle.nodeAMechanic
                : puzzle.nodeBMechanic;
              const nodeActivated = isNodeA
                ? stage !== 'unlinked'
                : stage === 'powered';
              const nodeReady =
                isNode && isDailyMachineReady(mechanic, settings, puzzle);
              const nodeRevealed = isNode && !nodeActivated && nodeReady;
              const nodeObscured =
                isNode &&
                mechanic === 'optical' &&
                !brightnessAligned &&
                !nodeActivated;
              const nodeUnstable =
                isNode && !nodeActivated && !nodeRevealed && !nodeObscured;
              const isEastWaiting = isNodeB && stage === 'unlinked';

              const { label: machineAria, code: machineCode } = machineLabel(
                mechanic,
                nodeReady,
                nodeActivated,
                audioStatus,
                puzzle.thresholds.requiredKey,
                isEastWaiting
              );

              const exposedWall =
                tile === 'wall' &&
                y < puzzle.height - 1 &&
                getDailyTileAt(puzzle, { x, y: y + 1 }, settings) !== 'wall';

              const tileClasses = [
                'world-tile',
                isNode ? 'tile-node' : `tile-${tile}`,
                isFrame ? 'tile-frame' : '',
                isWatcher ? 'tile-watcher' : '',
                isSoundGate ? 'tile-soundgate' : '',
                isPlayer ? 'tile-player' : '',
                nodeObscured ? 'tile-node-obscured' : '',
                nodeRevealed ? 'tile-node-revealed' : '',
                nodeUnstable ? 'tile-node-unstable' : '',
                nodeActivated ? 'tile-node-activated' : '',
                nodeNearby &&
                ((isNodeA && canInteractA) || (isNodeB && canInteractB))
                  ? 'tile-node-ready'
                  : '',
                tile === 'exit'
                  ? exitUnlocked
                    ? 'tile-exit-unlocked'
                    : 'tile-exit-locked'
                  : '',
              ]
                .filter(Boolean)
                .join(' ');

              const label = isPlayer
                ? 'Operator OP-01'
                : isSoundGate
                  ? soundGateClosed
                    ? 'Sound-sensitive shutter: sealed by sound'
                    : 'Sound-sensitive shutter: silent, open'
                  : isWatcher
                    ? watcherActive
                      ? 'Watcher: active beam, passage blocked'
                      : 'Watcher: sight lost, passage open'
                    : isFrame
                      ? !frameClosed
                        ? 'Retracted frame: clear passage'
                        : 'Containment frame: blocked passage'
                      : isNode
                        ? machineAria
                        : tile === 'exit'
                          ? exitUnlocked
                            ? 'Open exit'
                            : 'Sealed exit'
                          : tile === 'wall'
                            ? 'Bulkhead wall'
                            : 'Floor';

              return (
                <div
                  key={`${x}-${y}`}
                  role="gridcell"
                  aria-label={label}
                  className={tileClasses}
                  data-coords={`${x},${y}`}
                  data-tile={isNode ? 'node' : tile}
                  data-frame-state={isFrame ? settings.windowMode : undefined}
                  data-watcher-state={
                    isWatcher ? (watcherActive ? 'active' : 'blind') : undefined
                  }
                  data-soundgate-state={
                    isSoundGate
                      ? soundGateClosed
                        ? 'closed'
                        : 'open'
                      : undefined
                  }
                  data-wall-face={exposedWall || undefined}
                  data-nearby={
                    isNode
                      ? nodeNearby
                      : isFrame
                        ? isDailyAdjacent(position, { x, y })
                        : tile === 'exit'
                          ? adjacentExit
                          : undefined
                  }
                  data-audio-level={
                    isNode && mechanic === 'audio'
                      ? audioStatus.toLowerCase().replaceAll(' ', '-')
                      : undefined
                  }
                  data-cross-relay-state={
                    isNodeB && mechanic === 'audio'
                      ? nodeActivated
                        ? 'powered'
                        : stage === 'unlinked'
                          ? 'no-carrier'
                          : audioStatus.toLowerCase().replaceAll(' ', '-')
                      : undefined
                  }
                  data-exit-state={
                    tile === 'exit'
                      ? exitUnlocked
                        ? 'unlocked'
                        : 'locked'
                      : undefined
                  }
                >
                  {tile === 'wall' &&
                    !isFrame &&
                    !isWatcher &&
                    !isSoundGate && (
                      <span className="tile-wall-mark" aria-hidden="true" />
                    )}
                  {tile === 'wall' && x === 3 && y === 0 && (
                    <span className="wall-inscription" aria-hidden="true">
                      {puzzle.wallInscription}
                    </span>
                  )}
                  {tile === 'floor' && (
                    <span className="tile-floor-cross" aria-hidden="true" />
                  )}

                  {isSoundGate && (
                    <div className="soundgate-mechanism" aria-hidden="true">
                      <span className="soundgate-leaf soundgate-leaf-left" />
                      <span className="soundgate-leaf soundgate-leaf-right" />
                      <svg
                        className="soundgate-sensor"
                        viewBox="0 0 100 40"
                        focusable="false"
                      >
                        <path
                          className="soundgate-housing"
                          d="M10 3h80v34H10z"
                        />
                        <path
                          className="soundgate-waves"
                          d="M35 13q10 7 0 14m10-20q20 13 0 26m10-30q30 17 0 34"
                        />
                        <path className="soundgate-silence" d="M30 20h40" />
                      </svg>
                      <span className="soundgate-status">
                        {soundGateClosed ? 'SOUND · SEALED' : 'SILENT · OPEN'}
                      </span>
                    </div>
                  )}

                  {isWatcher && (
                    <div className="watcher-mechanism" aria-hidden="true">
                      <svg
                        className="watcher-eye"
                        viewBox="0 0 100 50"
                        focusable="false"
                      >
                        <path
                          className="watcher-mount"
                          d="M20 0h60v10H20zM12 18l12-8h52l12 8v18L76 46H24L12 36z"
                        />
                        <path
                          className="watcher-lid"
                          d="M22 27Q50 3 78 27Q50 51 22 27Z"
                        />
                        <circle
                          className="watcher-pupil"
                          cx="50"
                          cy="27"
                          r="9"
                        />
                        <path className="watcher-shut" d="M22 27h56" />
                      </svg>
                      <span className="watcher-beam" />
                      <span className="watcher-status">
                        {watcherActive
                          ? 'WATCHING · BLOCKED'
                          : 'SIGHT LOST · OPEN'}
                      </span>
                    </div>
                  )}

                  {isFrame && (
                    <div className="frame-mechanism" aria-hidden="true">
                      <span className="frame-rail" />
                      <span className="frame-beam frame-beam-top" />
                      <span className="frame-beam frame-beam-bottom" />
                    </div>
                  )}

                  {isNode && (
                    <div
                      className={`tile-entity ${nodeObscured ? 'tile-entity-obscured' : nodeUnstable ? 'tile-entity-exit' : 'tile-entity-node'}`}
                      aria-hidden="true"
                    >
                      <svg
                        className="room-machine"
                        viewBox="0 0 100 64"
                        focusable="false"
                      >
                        <path className="machine-shadow" d="M9 54h82v8H9z" />
                        {mechanic === 'optical' && (
                          <>
                            <path
                              className="machine-housing"
                              d="M18 53V15l8-8h48l8 8v38z"
                            />
                            <path
                              className="optical-socket"
                              d="M50 12 72 32 50 52 28 32z"
                            />
                            {glyphDiscovered && (
                              <circle
                                className="glyph-discovery"
                                cx="50"
                                cy="32"
                                r="29"
                              />
                            )}
                            <g className="optical-signal">
                              <path d="m50 18 15 14-15 14-15-14zM50 24v16m-8-8h16" />
                              <path d="M23 19h8m38 0h8M23 45h8m38 0h8" />
                            </g>
                          </>
                        )}
                        {mechanic === 'audio' && (
                          <>
                            <path
                              className="machine-housing"
                              d="M18 52h64v7H18zM20 47V17h8v30m44 0V17h8v30"
                            />
                            {isNodeB && (
                              <path
                                className="relay-coil"
                                d="M10 16v28m5-28v28m70-28v28m5-28v28M9 55h82"
                              />
                            )}
                            <circle
                              className="resonator-ring"
                              cx="50"
                              cy="29"
                              r="22"
                            />
                            <path
                              className="resonator-wave"
                              d="M32 29h7l5-11 7 22 6-17 5 6h7"
                            />
                            <path className="resonator-mute" d="m34 13 32 32" />
                          </>
                        )}
                        {mechanic === 'controls' && (
                          <>
                            <path
                              className="machine-housing"
                              d="M20 5h60v37H20zM28 42l-8 14h60l-8-14"
                            />
                            <path
                              className="terminal-screen"
                              d="M26 11h48v25H26z"
                            />
                            <text
                              className="terminal-key"
                              x="50"
                              y="30"
                              textAnchor="middle"
                            >
                              {keyAuthorized || nodeActivated
                                ? puzzle.thresholds.requiredKey.toUpperCase()
                                : bindLabel}
                            </text>
                            <path d="M31 48h38m-40 5h42" />
                          </>
                        )}
                      </svg>
                      <span className="entity-code">{machineCode}</span>
                    </div>
                  )}

                  {tile === 'exit' && (
                    <div
                      className={`tile-entity ${exitUnlocked ? 'tile-entity-exit-open' : 'tile-entity-exit'}`}
                      aria-hidden="true"
                    >
                      <div
                        className={`door-frame ${exitUnlocked ? 'entity-open-bar' : 'entity-lock-bar'}`}
                      >
                        <span className="door-leaf door-leaf-left" />
                        <span className="door-leaf door-leaf-right" />
                        <span className="door-threshold" />
                      </div>
                      <span className="entity-code">
                        {exitUnlocked ? 'OPEN' : puzzle.isFinale ? 'FINALE' : 'SEALED'}
                      </span>
                    </div>
                  )}

                  {isPlayer && (
                    <div
                      className="tile-entity tile-entity-player"
                      aria-hidden="true"
                    >
                      <Operator />
                      <span className="entity-code">OP-01</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}

        {puzzle.barrierKind === 'frame' && (
          <div className="frame-aperture" aria-hidden="true">
            <div
              className="frame-shutter"
              style={{
                left: `${(puzzle.barrierX / puzzle.width) * 100}%`,
              }}
            >
              <span className="shutter-ribs" />
              <span className="shutter-label">
                CONTAINMENT SHUTTER <span>APERTURE SEALED</span>
              </span>
              <span className="shutter-spine" />
            </div>
          </div>
        )}

        <div
          className="world-luminance-veil"
          aria-hidden="true"
          data-light-center={lightCenter}
          data-darkness={light.darkness}
          style={{
            background: `radial-gradient(ellipse ${lightSize} at ${lightCenter}, transparent ${(light.innerRadius / light.outerRadius) * 100}%, rgba(0, 0, 0, ${light.darkness}) 100%)`,
          }}
        />
      </div>

      <footer className="scene-controls">
        <div className="movement-controls">
          <span className="movement-hint">
            Move <kbd>WASD / Arrows</kbd>
          </span>
          <div
            className="onscreen-dpad"
            role="group"
            aria-label="On-screen movement controls"
          >
            {(
              [
                ['left', '←'],
                ['up', '↑'],
                ['down', '↓'],
                ['right', '→'],
              ] as const
            ).map(([direction, symbol]) => (
              <button
                key={direction}
                type="button"
                className="dpad-btn"
                aria-label={`Move ${direction}`}
                onClick={(event) => {
                  onMove(direction);
                  if (event.detail > 0) event.currentTarget.blur();
                }}
              >
                {symbol}
              </button>
            ))}
          </div>
        </div>
        <div className="nearby-interaction">
          {puzzle.isFinale && (
            <div className="finale-pills" aria-label="Finale live settings lock">
              <span className="finale-pill" data-ready={finaleChecks.optical}>
                OPT ≥{puzzle.thresholds.brightnessThreshold}%
              </span>
              <span className="finale-pill" data-ready={finaleChecks.audio}>
                AUD {puzzle.thresholds.audioMin}-{puzzle.thresholds.audioMax}%
              </span>
              <span className="finale-pill" data-ready={finaleChecks.controls}>
                KEY [{puzzle.thresholds.requiredKey.toUpperCase()}]
              </span>
            </div>
          )}
          <span
            className="context-text"
            role="status"
            data-testid="viewport-context-hint"
          >
            {contextualHint || state.feedback}
          </span>
          {showInteract && (
            <button
              type="button"
              onClick={(event) => {
                onInteract();
                if (event.detail > 0) event.currentTarget.blur();
              }}
              className={`console-btn interact-action-btn ${canInteractNow ? 'interact-btn-ready' : ''}`}
              aria-label={`Interact using bound key ${bindLabel}`}
              data-testid="onscreen-interact-btn"
            >
              Interact <kbd>{bindLabel}</kbd>
            </button>
          )}
        </div>
      </footer>
    </section>
  );
}
