import React, { useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Eye,
  Flashlight,
  Map as MapIcon,
  Pause,
  Sparkles,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { formatVenueClock } from '../game/rules';
import type { GameState, InteractableDef } from '../game/types';
import type { TouchInputState } from './VenueViewport';

interface GameHudProps {
  gameState: GameState;
  nearest: InteractableDef | null;
  muted: boolean;
  minimapCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  touchInputRef: React.MutableRefObject<TouchInputState>;
  onInteract: () => void;
  onOpenGallery: () => void;
  onRequestPointerLock: () => void;
  onToggleCamera: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onToggleConfig: () => void;
  onToggleGalaxy: () => void;
  onToggleTorch: () => void;
  onRhythmLane: (lane: number) => void;
  onStarPower: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  gameState,
  nearest,
  muted,
  minimapCanvasRef,
  touchInputRef,
  onInteract,
  onOpenGallery,
  onRequestPointerLock,
  onToggleCamera,
  onToggleMute,
  onTogglePause,
  onToggleConfig,
  onToggleGalaxy,
  onToggleTorch,
  onRhythmLane,
  onStarPower,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const hasTorch = gameState.inventory.some((i) => i.id === 'flashlight');
  const rhythmActive = gameState.flags.rhythmActive;

  const setTouch = (key: keyof TouchInputState, val: boolean) => {
    touchInputRef.current[key] = val;
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 md:p-4">
      {/* Top Row: Left Zone & Clock/Hype, Right Utility Controls */}
      <div className="flex items-start justify-between gap-3">
        <div className="pointer-events-auto max-w-md rounded-lg border border-slate-700/80 bg-[#0b0e17]/88 px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-mono-tabular text-sm font-bold text-amber-400">
              {formatVenueClock(gameState.minutes)}
            </span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <div className="flex items-center gap-2 text-xs text-slate-200">
              <span className="text-slate-400">Hype</span>
              <div className="h-2 w-16 overflow-hidden rounded-full bg-slate-900">
                <div
                  className="h-full bg-amber-500 transition-all duration-300"
                  style={{ width: `${gameState.hype}%` }}
                />
              </div>
              <span className="font-mono-tabular font-bold text-amber-300">
                {Math.round(gameState.hype)}%
              </span>
            </div>
          </div>
          <p className="mt-1 text-sm font-semibold text-teal-300" data-testid="zone-name">
            {gameState.zoneName}
          </p>
          <p className="text-xs text-slate-400">{gameState.zoneSpecs}</p>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenGallery();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#0b0e17]/88 px-2.5 py-2 text-xs font-semibold text-slate-100 hover:border-amber-400 whitespace-nowrap shrink-0"
          >
            <Camera className="h-3.5 w-3.5 text-amber-400" />
            <span className="hidden sm:inline">Photos &amp; Plans</span>
          </button>

          {!rhythmActive && (
            <>
              <button
                type="button"
                tabIndex={-1}
                data-testid="camera-mode-toggle"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleCamera();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#0b0e17]/88 px-2.5 py-2 text-xs font-semibold text-slate-100 hover:border-amber-400 whitespace-nowrap shrink-0"
              >
                <Video className="h-3.5 w-3.5 text-amber-400" />
                <span>{gameState.cameraMode === 'third' ? '3e Pers. [V]' : '1re Pers. [V]'}</span>
              </button>

              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRequestPointerLock();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#0b0e17]/88 px-2.5 py-2 text-xs font-semibold text-slate-100 hover:border-amber-400 whitespace-nowrap shrink-0"
              >
                <Eye className="h-3.5 w-3.5 text-teal-300" />
                <span className="hidden md:inline">Souris</span>
              </button>
            </>
          )}

          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? 'Activer le son' : 'Couper le son'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="inline-flex items-center justify-center rounded-lg border border-slate-700/80 bg-[#0b0e17]/88 p-2 text-slate-100 hover:border-amber-400"
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-teal-300" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Pause"
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePause();
            }}
            className="inline-flex items-center justify-center rounded-lg border border-slate-700/80 bg-[#0b0e17]/88 p-2 text-slate-100 hover:border-amber-400"
          >
            <Pause className="h-4 w-4 text-amber-400" />
          </button>
        </div>
      </div>

      {/* Center Crosshair (1st-person exploration only) */}
      {!rhythmActive && gameState.cameraMode === 'first' && (
        <div
          aria-hidden="true"
          className="fixed left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/60"
        />
      )}

      {/* Bottom Row: Left Radar + Collapsible Régie Drawer, Center Dialogue / Action / Rhythm Lanes */}
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        {/* Bottom-left Minimap & Collapsible Régie Panel */}
        <div className="pointer-events-auto flex flex-col gap-2 self-start">
          {drawerOpen && (
            <div className="w-64 rounded-lg border border-slate-700/80 bg-[#0b0e17]/92 p-3 text-xs">
              <div className="mb-2 flex items-center justify-between border-b border-slate-800 pb-1.5">
                <span className="font-semibold text-slate-200">Ambiance &amp; Régie</span>
              </div>

              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={onToggleConfig}
                  className="rounded border border-slate-700 bg-[#141928] px-2.5 py-1.5 text-left font-medium text-slate-100 hover:border-amber-400"
                >
                  {gameState.gradinMode
                    ? 'Config : Gradin Bleu (Photo)'
                    : 'Config : Fosse Debout (1 400 pl.)'}
                </button>
                <button
                  type="button"
                  onClick={onToggleGalaxy}
                  className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-[#141928] px-2.5 py-1.5 text-left font-medium text-slate-100 hover:border-amber-400"
                >
                  <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                  {gameState.galaxyMode ? 'Galaxie Voûte : ON' : 'Galaxie Voûte : OFF'}
                </button>
              </div>

              <p className="mt-3 mb-1.5 font-semibold text-slate-400">Checklist Grande Salle</p>
              <ul className="space-y-1">
                <li className={gameState.flags.dmxInstalled ? 'text-teal-300 line-through' : 'text-slate-300'}>
                  {gameState.flags.dmxInstalled ? '✓ ' : '○ '}Puissance DMX (Ponts 7,20 m)
                </li>
                <li className={gameState.flags.xlrInstalled ? 'text-teal-300 line-through' : 'text-slate-300'}>
                  {gameState.flags.xlrInstalled ? '✓ ' : '○ '}Câble XLR (Studio 4 Niv. 01)
                </li>
                <li className={gameState.flags.setlistInstalled ? 'text-teal-300 line-through' : 'text-slate-300'}>
                  {gameState.flags.setlistInstalled ? '✓ ' : '○ '}Setlist (Loges 01-03)
                </li>
                <li className={gameState.flags.mixDone ? 'text-teal-300 line-through' : 'text-slate-300'}>
                  {gameState.flags.mixDone ? '✓ ' : '○ '}Balance Console FOH
                </li>
              </ul>

              <p className="mt-3 mb-1.5 font-semibold text-slate-400">Sacoche de Régie</p>
              <div className="flex flex-wrap gap-1.5">
                {gameState.inventory.length === 0 ? (
                  <span className="italic text-slate-500">Vide pour l&apos;instant</span>
                ) : (
                  gameState.inventory.map((it) => (
                    <span
                      key={it.id}
                      className="rounded border border-amber-500/60 bg-[#161b2a] px-2 py-0.5 text-[11px] text-amber-200"
                    >
                      {it.icon} {it.label}
                    </span>
                  ))
                )}
              </div>
            </div>
          )}

          <div className="flex items-end gap-2">
            <div className="hidden overflow-hidden rounded-lg border border-slate-700/80 bg-[#080a10]/90 p-1.5 sm:block">
              <canvas ref={minimapCanvasRef} width={180} height={156} className="block rounded" />
            </div>

            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#0b0e17]/90 px-3 py-2 text-xs font-semibold text-slate-100 hover:border-amber-400 whitespace-nowrap shrink-0"
            >
              <MapIcon className="h-3.5 w-3.5 text-amber-400" />
              Régie &amp; Plan
              {drawerOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {/* Bottom-Center / Right: Dialogue + Interact / Rhythm Controls */}
        <div className="pointer-events-auto flex w-full max-w-xl flex-col gap-2 md:items-end">
          {!rhythmActive ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                {nearest && (
                  <button
                    type="button"
                    onClick={onInteract}
                    className="rounded-lg bg-teal-400 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-teal-300 whitespace-nowrap shrink-0"
                  >
                    [E] {nearest.label}
                  </button>
                )}

                {hasTorch && (
                  <button
                    type="button"
                    onClick={onToggleTorch}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 ${
                      gameState.torchOn
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-slate-700 bg-[#0b0e17]/90 text-slate-200'
                    }`}
                  >
                    <Flashlight className="h-3.5 w-3.5" />
                    {gameState.torchOn ? 'Torche ON [F]' : 'Torche OFF [F]'}
                  </button>
                )}

                {/* Compact Touch Pad for mobile/click navigation */}
                <div className="flex items-center gap-1 md:hidden">
                  <button
                    type="button"
                    aria-label="Tourner à gauche"
                    onPointerDown={() => setTouch('turnL', true)}
                    onPointerUp={() => setTouch('turnL', false)}
                    onPointerLeave={() => setTouch('turnL', false)}
                    className="rounded border border-slate-700 bg-[#0b0e17]/90 px-2.5 py-2 text-xs font-bold text-slate-100"
                  >
                    ↶
                  </button>
                  <button
                    type="button"
                    aria-label="Avancer"
                    onPointerDown={() => setTouch('fwd', true)}
                    onPointerUp={() => setTouch('fwd', false)}
                    onPointerLeave={() => setTouch('fwd', false)}
                    className="rounded border border-slate-700 bg-[#0b0e17]/90 px-2.5 py-2 text-xs font-bold text-slate-100"
                  >
                    ▲
                  </button>
                  <button
                    type="button"
                    aria-label="Reculer"
                    onPointerDown={() => setTouch('bwd', true)}
                    onPointerUp={() => setTouch('bwd', false)}
                    onPointerLeave={() => setTouch('bwd', false)}
                    className="rounded border border-slate-700 bg-[#0b0e17]/90 px-2.5 py-2 text-xs font-bold text-slate-100"
                  >
                    ▼
                  </button>
                  <button
                    type="button"
                    aria-label="Tourner à droite"
                    onPointerDown={() => setTouch('turnR', true)}
                    onPointerUp={() => setTouch('turnR', false)}
                    onPointerLeave={() => setTouch('turnR', false)}
                    className="rounded border border-slate-700 bg-[#0b0e17]/90 px-2.5 py-2 text-xs font-bold text-slate-100"
                  >
                    ↷
                  </button>
                </div>
              </div>

              <div className="w-full rounded-lg border border-slate-700/80 bg-[#0b0e17]/90 px-3.5 py-2.5 text-xs leading-relaxed text-slate-200 md:text-sm">
                <span className="mr-1.5 font-bold text-amber-400">
                  {gameState.dialogue.speaker} :
                </span>
                <span>{gameState.dialogue.text}</span>
              </div>
            </>
          ) : (
            <div className="grid w-full grid-cols-5 gap-2 rounded-lg border border-slate-700/80 bg-[#0b0e17]/92 p-2.5">
              <button
                type="button"
                onPointerDown={() => onRhythmLane(0)}
                className="rounded border border-rose-500 bg-rose-500/10 py-2.5 text-xs font-extrabold text-rose-400 active:bg-rose-500/30"
              >
                D · Riff
              </button>
              <button
                type="button"
                onPointerDown={() => onRhythmLane(1)}
                className="rounded border border-amber-500 bg-amber-500/10 py-2.5 text-xs font-extrabold text-amber-400 active:bg-amber-500/30"
              >
                F · Basse
              </button>
              <button
                type="button"
                onPointerDown={() => onRhythmLane(2)}
                className="rounded border border-teal-400 bg-teal-400/10 py-2.5 text-xs font-extrabold text-teal-300 active:bg-teal-400/30"
              >
                J · Guitare
              </button>
              <button
                type="button"
                onPointerDown={() => onRhythmLane(3)}
                className="rounded border border-fuchsia-400 bg-fuchsia-400/10 py-2.5 text-xs font-extrabold text-fuchsia-300 active:bg-fuchsia-400/30"
              >
                K · Solo
              </button>
              <button
                type="button"
                onPointerDown={onStarPower}
                className="rounded border border-yellow-300 bg-yellow-400/15 py-2.5 text-xs font-extrabold text-yellow-200 active:bg-yellow-400/35"
              >
                ESPACE · x2
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
