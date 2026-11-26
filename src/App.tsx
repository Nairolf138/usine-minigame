/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { Modals } from './components/Modals';
import { TitleOverlay } from './components/TitleOverlay';
import { VenueViewport, type TouchInputState } from './components/VenueViewport';
import { SoundEngine } from './game/audio';
import {
  createInitialGameState,
  createRhythmNotes,
  evaluateRhythmNoteHit,
  getInteractableDefinitions,
  getNearestInteractable,
} from './game/rules';
import type {
  ActiveModal,
  ConcertSummary,
  GameState,
  GameStatus,
  InteractableDef,
  RhythmState,
} from './game/types';

export default function App() {
  const sfx = useMemo(() => new SoundEngine(), []);

  const initialAutoStart = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);

  const [status, setStatus] = useState<GameStatus>(initialAutoStart ? 'playing' : 'title');
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [concertSummary, setConcertSummary] = useState<ConcertSummary | null>(null);
  const [muted, setMuted] = useState(false);
  const [pointerLockTrigger, setPointerLockTrigger] = useState(0);

  const gameStateRef = useRef<GameState>(createInitialGameState());
  const rhythmRef = useRef<RhythmState | null>(null);
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const touchInputRef = useRef<TouchInputState>({
    fwd: false,
    bwd: false,
    turnL: false,
    turnR: false,
  });

  const [uiState, setUiState] = useState<GameState>(() =>
    structuredClone(gameStateRef.current)
  );
  const [nearest, setNearest] = useState<InteractableDef | null>(null);

  const syncUi = useCallback(() => {
    setUiState(structuredClone(gameStateRef.current));
  }, []);

  // Mirror state machine onto document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = status;
  }, [status]);

  const addItem = useCallback((id: string, label: string, icon: string) => {
    const gs = gameStateRef.current;
    if (!gs.inventory.some((i) => i.id === id)) {
      gs.inventory.push({ id, label, icon });
      sfx.playSuccess();
    }
  }, [sfx]);

  const removeItem = useCallback((id: string) => {
    const gs = gameStateRef.current;
    gs.inventory = gs.inventory.filter((i) => i.id !== id);
  }, []);

  const hasItem = useCallback((id: string) => {
    return gameStateRef.current.inventory.some((i) => i.id === id);
  }, []);

  const addHype = useCallback((amount: number) => {
    const gs = gameStateRef.current;
    gs.hype = Math.min(100, gs.hype + amount);
    gs.minutes = Math.min(29, gs.minutes + 4);
  }, []);

  const setDialogue = useCallback((speaker: string, text: string) => {
    gameStateRef.current.dialogue = { speaker, text };
  }, []);

  const startRhythmConcert = useCallback(() => {
    const gs = gameStateRef.current;
    gs.flags.rhythmActive = true;
    gs.flags.dmxInstalled = true;
    gs.zoneName = "LIVE SUR LA SCÈNE DE 164,5 m² — L'USINE ISTRES !";
    gs.dialogue = {
      speaker: 'Max Vane',
      text: "« BONSOIR ISTRES !! CHARGEZ LE STAR POWER ET FAITES EXPLOSER L'USINE !! »",
    };

    rhythmRef.current = {
      startTime: performance.now(),
      pausedElapsed: 0,
      notes: createRhythmNotes(),
      score: 0,
      combo: 0,
      maxCombo: 0,
      hits: 0,
      lastBeat: -1,
      starEnergy: 0,
      starActiveUntil: 0,
      feedback: { text: '', color: '#fff', timer: 0 },
      laneFlash: [0, 0, 0, 0],
      duration: 31.5,
    };
    setActiveModal(null);
    setConcertSummary(null);
    setStatus('playing');
    syncUi();
  }, [syncUi]);

  const handleInteract = useCallback(() => {
    const gs = gameStateRef.current;
    if (status !== 'playing' || activeModal !== null || gs.flags.rhythmActive) return;

    const defs = getInteractableDefinitions(gs);
    const target = getNearestInteractable(gs.player, defs);
    if (!target) return;

    const f = gs.flags;
    switch (target.id) {
      case 'gerard':
        if (hasItem('coffee') && !f.gaveCoffee) {
          removeItem('coffee');
          f.gaveCoffee = true;
          addItem('flashlight', 'Lampe Torche', '🔦');
          gs.torchOn = true;
          addHype(10);
          setDialogue(
            'Gérard',
            "« Merci pour le café chaud ! Prends ma lampe torche (touche F), elle t'éclairera dans le Studio 4 au Niveau 01 (+3,64 m) ! »"
          );
        } else if (!f.gaveCoffee) {
          sfx.playClick();
          setDialogue(
            'Gérard',
            '« Quel mistral sur la RN 569 ! Passe par le SAS et demande un café serré à Samira au Bar ! »'
          );
        } else {
          sfx.playClick();
          setDialogue(
            'Gérard',
            "« Tout roule sur le parking gratuit, les voitures continuent d'arriver ! »"
          );
        }
        break;

      case 'plaque':
        sfx.playClick();
        setDialogue(
          'Plaque murale',
          "« L'USINE — Ancienne usine d'engrais de Rassuen réhabilitée en Scène de Musiques Actuelles. Inaugurée le 14 février 1998. »"
        );
        break;

      case 'tourbus':
        if (f.openedBus) {
          sfx.playClick();
          setDialogue('Léo', "« J'ai déjà récupéré la clé de puissance DMX. »");
        } else {
          sfx.playClick();
          setActiveModal('keypad');
        }
        break;

      case 'samira':
        if (!f.talkedSamira) {
          f.talkedSamira = true;
          addItem('coffee', 'Café serré', '☕');
          addItem('rider', 'Plateau Rider', '🫒');
          setDialogue(
            'Samira (Bar)',
            '« Tiens Léo : ce café pour Gérard dehors, et ce plateau Rider (olives & eau) pour Max Vane dans les Loges 01-03 ! »'
          );
        } else {
          sfx.playClick();
          setDialogue(
            'Samira (Bar)',
            '« Le bar courbe tourne déjà bien, les premiers fans commandent des pressions ! »'
          );
        }
        break;

      case 'photoClub':
      case 'photoSalle':
        sfx.playClick();
        setActiveModal('gallery');
        break;

      case 'kevin':
        if (!f.tunedGuitar) {
          sfx.playClick();
          setActiveModal('tuner');
        } else {
          sfx.playClick();
          setDialogue('Kévin', '« Le Club (300 pl.) chauffe à blanc ! File dans la Grande Salle ! »');
        }
        break;

      case 'studio1':
        sfx.playKick();
        window.setTimeout(() => sfx.playSnare(), 140);
        window.setTimeout(() => sfx.playKick(), 280);
        setDialogue(
          'Studios 1 & 2',
          "Studio 1 (20 m²) et Studio 2 (19,5 m²) répètent à fond ! Monte l'escalier juste à droite pour le Niveau 01 (+3,64 m)."
        );
        break;

      case 'xlrCable':
        if (f.foundXlr) {
          sfx.playClick();
          setDialogue('Léo', "« J'ai déjà pris le câble XLR blindé ici. »");
        } else if (hasItem('flashlight')) {
          f.foundXlr = true;
          addItem('xlr', 'Câble XLR blindé', '🔌');
          addHype(10);
          setDialogue(
            'Léo',
            "« Trouvé ! Grâce à la lampe torche, j'ai repéré le câble XLR dans le Studio 4 (13,5 m²) ! »"
          );
        } else {
          sfx.playError();
          setDialogue(
            'Léo',
            '« Il fait noir complet dans le Studio 4... Demande une lampe torche à Gérard sur le parking ! »'
          );
        }
        break;

      case 'studio5':
        sfx.playClick();
        setActiveModal('synth');
        break;

      case 'max':
        if (hasItem('pick') && !f.gavePick) {
          removeItem('pick');
          if (hasItem('rider')) removeItem('rider');
          f.gavePick = true;
          addItem('setlist', 'Setlist Officielle', '📜');
          addHype(20);
          setDialogue(
            'Max Vane',
            "« Médiator titane ET olives de Provence ! Vous êtes royaux à L'Usine ! File la Setlist à Marco en régie FOH ! »"
          );
        } else if (!f.gavePick) {
          sfx.playClick();
          setDialogue(
            'Max Vane',
            '« Il me faut un médiator porte-bonheur avant de monter sur les 164,5 m² de scène ! Va voir Kévin dans le Café-Musique ! »'
          );
        } else {
          sfx.playClick();
          setDialogue('Max Vane', '« Apporte la Setlist à Marco à la Console FOH dans la Grande Salle ! »');
        }
        break;

      case 'dmxBox':
        if (f.dmxInstalled) {
          sfx.playClick();
          setDialogue(
            'Léo',
            '« Les ponts Mother Trust 700 & Ponts mobiles 300 à 7,20 m sont allumés ! »'
          );
        } else if (hasItem('dmxKey')) {
          removeItem('dmxKey');
          f.dmxInstalled = true;
          addHype(15);
          sfx.playSuccess();
          setDialogue(
            'Léo',
            "« CLAC ! Les projecteurs bleus & ambre, le gobo étoilé sur les pierres et la Galaxie s'illuminent ! »"
          );
        } else {
          sfx.playError();
          setDialogue(
            'Léo',
            "« L'armoire Puissance Électrique (côté cour de la scène) est verrouillée ! La clé est dans le tourbus sur le parking. »"
          );
        }
        break;

      case 'marco': {
        let updated = false;
        if (hasItem('xlr') && !f.xlrInstalled) {
          removeItem('xlr');
          f.xlrInstalled = true;
          addHype(10);
          updated = true;
        }
        if (hasItem('setlist') && !f.setlistInstalled) {
          removeItem('setlist');
          f.setlistInstalled = true;
          addHype(15);
          updated = true;
        }
        if (updated) sfx.playSuccess();

        if (!f.dmxInstalled || !f.xlrInstalled || !f.setlistInstalled) {
          if (!updated) sfx.playClick();
          setDialogue(
            'Marco (Régie)',
            '« Vérifie la Checklist (Puissance DMX côté scène, Câble XLR du Studio 4, Setlist des Loges) avant la balance ! »'
          );
        } else if (!f.mixDone) {
          sfx.playClick();
          setActiveModal('mixer');
        } else {
          sfx.playSuccess();
          startRhythmConcert();
        }
        break;
      }

      default:
        break;
    }

    syncUi();
  }, [
    activeModal,
    addHype,
    addItem,
    hasItem,
    removeItem,
    setDialogue,
    sfx,
    startRhythmConcert,
    status,
    syncUi,
  ]);

  const handleStartFromTitle = useCallback(() => {
    sfx.init();
    sfx.playSuccess();
    setActiveModal(null);
    setStatus('playing');
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    syncUi();
  }, [sfx, syncUi]);

  const handleRestart = useCallback(() => {
    gameStateRef.current = createInitialGameState();
    rhythmRef.current = null;
    setConcertSummary(null);
    setActiveModal(null);
    setNearest(null);
    setStatus('playing');
    syncUi();
  }, [syncUi]);

  const handleReturnToTitle = useCallback(() => {
    gameStateRef.current = createInitialGameState();
    rhythmRef.current = null;
    setConcertSummary(null);
    setActiveModal(null);
    setNearest(null);
    setStatus('title');
    syncUi();
  }, [syncUi]);

  const handleTogglePause = useCallback(() => {
    setStatus((prev) => {
      if (prev === 'playing') {
        if (rhythmRef.current && gameStateRef.current.flags.rhythmActive) {
          rhythmRef.current.pausedElapsed = performance.now() - rhythmRef.current.startTime;
        }
        return 'paused';
      }
      if (prev === 'paused') {
        if (rhythmRef.current && gameStateRef.current.flags.rhythmActive) {
          rhythmRef.current.startTime = performance.now() - rhythmRef.current.pausedElapsed;
        }
        return 'playing';
      }
      return prev;
    });
  }, []);

  const handleToggleMute = useCallback(() => {
    const m = sfx.toggleMute();
    setMuted(m);
  }, [sfx]);

  const handleToggleTorch = useCallback(() => {
    if (!hasItem('flashlight')) return;
    gameStateRef.current.torchOn = !gameStateRef.current.torchOn;
    syncUi();
  }, [hasItem, syncUi]);

  const handleToggleCamera = useCallback(() => {
    const gs = gameStateRef.current;
    gs.cameraMode = gs.cameraMode === 'third' ? 'first' : 'third';
    sfx.playClick();
    syncUi();
  }, [sfx, syncUi]);

  const handleToggleConfig = useCallback(() => {
    gameStateRef.current.gradinMode = !gameStateRef.current.gradinMode;
    syncUi();
  }, [syncUi]);

  const handleToggleGalaxy = useCallback(() => {
    gameStateRef.current.galaxyMode = !gameStateRef.current.galaxyMode;
    syncUi();
  }, [syncUi]);

  const handleZoneChange = useCallback(
    (zoneId: string, name: string, specs: string) => {
      gameStateRef.current.currentZone = zoneId;
      gameStateRef.current.zoneName = name;
      gameStateRef.current.zoneSpecs = specs;
      syncUi();
    },
    [syncUi]
  );

  const handleFinishConcert = useCallback(
    (summary: ConcertSummary) => {
      gameStateRef.current.flags.rhythmActive = false;
      rhythmRef.current = null;
      setConcertSummary(summary);
      setStatus('gameover');
      sfx.playSuccess();
      syncUi();
    },
    [sfx, syncUi]
  );

  const handleRhythmLane = useCallback(
    (lane: number) => {
      const rd = rhythmRef.current;
      if (!rd || !gameStateRef.current.flags.rhythmActive) return;
      rd.laneFlash[lane] = 6;
      const t = (performance.now() - rd.startTime) / 1000;
      const starOn = t < rd.starActiveUntil;
      const res = evaluateRhythmNoteHit(rd.notes, lane, t, rd.combo, starOn);
      if (res.hit && res.noteIndex >= 0) {
        rd.notes[res.noteIndex].hit = true;
        rd.hits++;
        rd.combo++;
        if (rd.combo > rd.maxCombo) rd.maxCombo = rd.combo;
        if (!starOn) rd.starEnergy = Math.min(100, rd.starEnergy + 12.5);
        rd.score += res.points;
        sfx.playRockNote(lane, starOn);
        rd.feedback =
          res.quality === 'perfect'
            ? { text: starOn ? 'PARFAIT x2!' : 'PARFAIT !', color: '#2ec4b6', timer: 18 }
            : { text: starOn ? 'BIEN x2!' : 'BIEN !', color: '#ff9f1c', timer: 15 };
      } else {
        sfx.playTone(90, 'triangle', 0.07, 0.07);
      }
    },
    [sfx]
  );

  const handleStarPower = useCallback(() => {
    const rd = rhythmRef.current;
    if (!rd) return;
    const nowSec = (performance.now() - rd.startTime) / 1000;
    if (rd.starEnergy >= 100 && nowSec > rd.starActiveUntil) {
      rd.starEnergy = 0;
      rd.starActiveUntil = nowSec + 5.5;
      sfx.playSuccess();
      rd.feedback = { text: 'STAR POWER x2 !', color: '#ffd166', timer: 35 };
    }
  }, [sfx]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#050711] select-none">
      <VenueViewport
        status={status}
        activeModal={activeModal}
        gameStateRef={gameStateRef}
        rhythmRef={rhythmRef}
        touchInputRef={touchInputRef}
        minimapCanvasRef={minimapCanvasRef}
        sfx={sfx}
        pointerLockTrigger={pointerLockTrigger}
        onZoneChange={handleZoneChange}
        onNearestChange={setNearest}
        onInteract={handleInteract}
        onToggleTorch={handleToggleTorch}
        onToggleCamera={handleToggleCamera}
        onTogglePause={handleTogglePause}
        onToggleMute={handleToggleMute}
        onFinishConcert={handleFinishConcert}
        onStartFromTitle={handleStartFromTitle}
      />

      {status === 'title' && (
        <TitleOverlay
          onStart={handleStartFromTitle}
          onOpenGallery={() => {
            sfx.playClick();
            setActiveModal('gallery');
          }}
        />
      )}

      {(status === 'playing' || status === 'paused') && (
        <GameHud
          gameState={uiState}
          nearest={nearest}
          muted={muted}
          minimapCanvasRef={minimapCanvasRef}
          touchInputRef={touchInputRef}
          onInteract={handleInteract}
          onOpenGallery={() => {
            sfx.playClick();
            setActiveModal('gallery');
          }}
          onRequestPointerLock={() => setPointerLockTrigger((c) => c + 1)}
          onToggleCamera={handleToggleCamera}
          onToggleMute={handleToggleMute}
          onTogglePause={handleTogglePause}
          onToggleConfig={handleToggleConfig}
          onToggleGalaxy={handleToggleGalaxy}
          onToggleTorch={handleToggleTorch}
          onRhythmLane={handleRhythmLane}
          onStarPower={handleStarPower}
        />
      )}

      <Modals
        status={status}
        activeModal={activeModal}
        concertSummary={concertSummary}
        sfx={sfx}
        onCloseModal={() => setActiveModal(null)}
        onBusSuccess={() => {
          gameStateRef.current.flags.openedBus = true;
          addItem('dmxKey', 'Clé Puissance DMX', '🔑');
          addHype(10);
          setDialogue(
            'Léo',
            "« 1998, année d'ouverture ! J'ai la clé de l'armoire Puissance Électrique DMX ! »"
          );
          setActiveModal(null);
          syncUi();
        }}
        onTunerSuccess={() => {
          gameStateRef.current.flags.tunedGuitar = true;
          addItem('pick', 'Médiator Titane', '🔺');
          addHype(15);
          setDialogue(
            'Kévin',
            '« Guitare parfaitement accordée ! Prends ce médiator porte-bonheur pour Max Vane en loge ! »'
          );
          setActiveModal(null);
          syncUi();
        }}
        onSynthClose={() => {
          if (!gameStateRef.current.flags.jammedStudio5) {
            gameStateRef.current.flags.jammedStudio5 = true;
            addHype(10);
            setDialogue('Léo', '« Ce Studio 5 (26,5 m²) sonne monstrueusement bien ! (+10% Hype) »');
          }
          setActiveModal(null);
          syncUi();
        }}
        onMixerSuccess={() => {
          gameStateRef.current.flags.mixDone = true;
          addHype(20);
          sfx.playSuccess();
          setDialogue(
            'Marco (Régie)',
            '« BALANCE PARFAITE ! 20h30 pile : le concert commence sur la Grande Scène ! »'
          );
          setActiveModal(null);
          syncUi();
          window.setTimeout(() => startRhythmConcert(), 900);
        }}
        onResume={handleTogglePause}
        onRestart={handleRestart}
        onReturnToTitle={handleReturnToTitle}
        onReplayConcert={startRhythmConcert}
      />
    </main>
  );
}
