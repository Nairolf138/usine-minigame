import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { SoundEngine } from '../game/audio';
import {
  computeThirdPersonCameraPose,
  evaluateRhythmNoteHit,
  getActiveObjectives,
  getFloorElevation,
  getInteractableDefinitions,
  getNearestInteractable,
  tryMovePlayer,
} from '../game/rules';
import { buildVenueScene, type VenueSceneRefs } from '../game/sceneBuilder';
import type {
  ActiveModal,
  ConcertSummary,
  GameState,
  GameStatus,
  InteractableDef,
  RhythmState,
} from '../game/types';

export interface TouchInputState {
  fwd: boolean;
  bwd: boolean;
  turnL: boolean;
  turnR: boolean;
}

interface VenueViewportProps {
  status: GameStatus;
  activeModal: ActiveModal;
  gameStateRef: React.MutableRefObject<GameState>;
  rhythmRef: React.MutableRefObject<RhythmState | null>;
  touchInputRef: React.MutableRefObject<TouchInputState>;
  minimapCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  sfx: SoundEngine;
  pointerLockTrigger: number;
  onZoneChange: (zoneId: string, name: string, specs: string) => void;
  onNearestChange: (nearest: InteractableDef | null) => void;
  onInteract: () => void;
  onToggleTorch: () => void;
  onToggleCamera: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onFinishConcert: (summary: ConcertSummary) => void;
  onStartFromTitle: () => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const VenueViewport: React.FC<VenueViewportProps> = ({
  status,
  activeModal,
  gameStateRef,
  rhythmRef,
  touchInputRef,
  minimapCanvasRef,
  sfx,
  pointerLockTrigger,
  onZoneChange,
  onNearestChange,
  onInteract,
  onToggleTorch,
  onToggleCamera,
  onTogglePause,
  onToggleMute,
  onFinishConcert,
  onStartFromTitle,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const rhythmOverlayRef = useRef<HTMLCanvasElement>(null);
  const [contextLost, setContextLost] = useState(false);

  const callbacksRef = useRef({
    status,
    activeModal,
    onZoneChange,
    onNearestChange,
    onInteract,
    onToggleTorch,
    onToggleCamera,
    onTogglePause,
    onToggleMute,
    onFinishConcert,
    onStartFromTitle,
  });

  useEffect(() => {
    callbacksRef.current = {
      status,
      activeModal,
      onZoneChange,
      onNearestChange,
      onInteract,
      onToggleTorch,
      onToggleCamera,
      onTogglePause,
      onToggleMute,
      onFinishConcert,
      onStartFromTitle,
    };
  });

  // Trigger pointer lock when requested from HUD button
  useEffect(() => {
    if (pointerLockTrigger === 0) return;
    const canvas = mountRef.current?.querySelector('canvas');
    if (canvas && canvas.requestPointerLock) {
      try {
        canvas.requestPointerLock();
      } catch {
        // Pointer lock may fail in headless mode
      }
    }
  }, [pointerLockTrigger]);

  // Exit pointer lock whenever leaving active playing mode or opening modal
  useEffect(() => {
    if (status !== 'playing' || activeModal !== null || gameStateRef.current.flags.rhythmActive) {
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    }
  }, [status, activeModal, gameStateRef]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvasEl = renderer.domElement;
    canvasEl.style.width = '100%';
    canvasEl.style.height = '100%';
    canvasEl.style.display = 'block';
    canvasEl.setAttribute('data-testid', 'venue-webgl-canvas');
    container.innerHTML = '';
    container.appendChild(canvasEl);

    const camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.1, 90);
    camera.rotation.order = 'YXZ';

    const initialDefs = getInteractableDefinitions(gameStateRef.current);
    const sceneRefs: VenueSceneRefs = buildVenueScene(
      renderer,
      camera,
      initialDefs,
      isSoftwareGl
    );

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(320, Math.floor(rect.width));
      const h = Math.max(240, Math.floor(rect.height));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();

    if (!isSoftwareGl) {
      renderer.compile(sceneRefs.scene, camera);
    }

    const resizeObs = new ResizeObserver(resize);
    resizeObs.observe(container);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    canvasEl.addEventListener('webglcontextlost', onContextLost);
    canvasEl.addEventListener('webglcontextrestored', onContextRestored);

    // Input state isolated from React renders
    const keys = new Set<string>();
    let dragging = false;
    let lastMX = 0;
    let lastMY = 0;

    const clearInputs = () => {
      keys.clear();
      dragging = false;
      touchInputRef.current.fwd = false;
      touchInputRef.current.bwd = false;
      touchInputRef.current.turnL = false;
      touchInputRef.current.turnR = false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const cb = callbacksRef.current;

      if (cb.status === 'title') {
        if ((k === 'enter' || k === ' ') && cb.activeModal === null) {
          e.preventDefault();
          cb.onStartFromTitle();
        }
        return;
      }

      if (k === 'escape' || k === 'p') {
        if (cb.activeModal === null && (cb.status === 'playing' || cb.status === 'paused')) {
          e.preventDefault();
          clearInputs();
          cb.onTogglePause();
          return;
        }
      }

      if (k === 'm' && cb.activeModal === null) {
        cb.onToggleMute();
        return;
      }

      if (cb.status !== 'playing' || cb.activeModal !== null) return;

      const gs = gameStateRef.current;
      if (gs.flags.rhythmActive && rhythmRef.current) {
        if (k === ' ') {
          e.preventDefault();
          const rd = rhythmRef.current;
          const nowSec = (performance.now() - rd.startTime) / 1000;
          if (rd.starEnergy >= 100 && nowSec > rd.starActiveUntil) {
            rd.starEnergy = 0;
            rd.starActiveUntil = nowSec + 5.5;
            sfx.playSuccess();
            rd.feedback = { text: 'STAR POWER x2 !', color: '#ffd166', timer: 35 };
          }
          return;
        }
        const laneMap: Record<string, number> = { d: 0, f: 1, j: 2, k: 3 };
        if (laneMap[k] !== undefined && !e.repeat) {
          const lane = laneMap[k];
          const rd = rhythmRef.current;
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
        }
        return;
      }

      keys.add(k);

      if ((k === 'e' || k === ' ') && !e.repeat) {
        if (k === ' ') e.preventDefault();
        cb.onInteract();
      }
      if (k === 'f' && !e.repeat) {
        cb.onToggleTorch();
      }
      if (k === 'v' && !e.repeat) {
        cb.onToggleCamera();
      }
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        e.preventDefault();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.key.toLowerCase());
    };

    const onMouseDown = (e: MouseEvent) => {
      if (callbacksRef.current.status !== 'playing') return;
      dragging = true;
      lastMX = e.clientX;
      lastMY = e.clientY;
    };

    const onMouseUp = () => {
      dragging = false;
    };

    const onMouseMove = (e: MouseEvent) => {
      const cb = callbacksRef.current;
      const gs = gameStateRef.current;
      if (cb.status !== 'playing' || cb.activeModal !== null || gs.flags.rhythmActive) return;

      if (document.pointerLockElement === canvasEl) {
        gs.player.yaw -= e.movementX * 0.0026;
        gs.player.pitch = Math.max(-0.65, Math.min(0.75, gs.player.pitch - e.movementY * 0.0022));
      } else if (dragging) {
        gs.player.yaw -= (e.clientX - lastMX) * 0.0055;
        gs.player.pitch = Math.max(
          -0.65,
          Math.min(0.75, gs.player.pitch - (e.clientY - lastMY) * 0.0045)
        );
        lastMX = e.clientX;
        lastMY = e.clientY;
      }
    };

    const onBlur = () => clearInputs();
    const onVisChange = () => {
      if (document.hidden) clearInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvasEl.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisChange);

    // Spatial sound heartbeat (Studios 1-2 & Café-Musique)
    let spatialBeat = 0;
    const spatialInterval = window.setInterval(() => {
      const cb = callbacksRef.current;
      const gs = gameStateRef.current;
      if (cb.status !== 'playing' || gs.flags.rhythmActive || sfx.muted) return;
      spatialBeat++;
      const p = gs.player;
      const dStud = Math.hypot(p.x - 11.5, p.z + 8.5);
      if (dStud < 9) {
        const v = (1 - dStud / 9) * 0.12;
        if (spatialBeat % 2 === 0) sfx.playKick(v);
        else sfx.playSnare(v * 0.7);
      }
      const dClub = Math.hypot(p.x - 15.5, p.z - 1.0);
      if (dClub < 9 && spatialBeat % 2 === 0) {
        const notes = [164.81, 220, 293.66, 246.94];
        sfx.playTone(
          notes[spatialBeat % 4],
          'triangle',
          0.24,
          (1 - dClub / 9) * (gs.flags.tunedGuitar ? 0.1 : 0.06)
        );
      }
    }, 420);

    // Track last published React UI snapshots so we only trigger React state when discrete values change
    let lastZoneId = gameStateRef.current.currentZone;
    let lastNearestId: string | null = null;
    let lastNearestLabel: string | null = null;
    let frameId = 0;
    let disposed = false;
    let prevNow = performance.now();
    const _lookTarget = new THREE.Vector3();
    const _camAnchor = new THREE.Vector3();
    const _camDesired = new THREE.Vector3();
    const _camDir = new THREE.Vector3();
    const _smoothedCamPos = new THREE.Vector3();
    const _smoothedLookAt = new THREE.Vector3();
    const _raycaster = new THREE.Raycaster();
    let camInitialized = false;
    let wasMoving = false;

    const drawMinimap = (gs: GameState) => {
      const mc = minimapCanvasRef.current;
      if (!mc) return;
      const mctx = mc.getContext('2d');
      if (!mctx) return;
      const w = mc.width;
      const h = mc.height;
      mctx.clearRect(0, 0, w, h);

      const mapX = (x: number) => ((x + 8) / 42) * w;
      const mapZ = (z: number) => ((z + 20) / 41) * h;

      const drawRect = (x1: number, z1: number, x2: number, z2: number, col: string, label: string) => {
        mctx.fillStyle = col;
        mctx.fillRect(mapX(x1), mapZ(z1), mapX(x2) - mapX(x1), mapZ(z2) - mapZ(z1));
        mctx.strokeStyle = '#38415c';
        mctx.lineWidth = 1;
        mctx.strokeRect(mapX(x1), mapZ(z1), mapX(x2) - mapX(x1), mapZ(z2) - mapZ(z1));
        mctx.fillStyle = 'rgba(238,241,248,0.6)';
        mctx.font = 'bold 8px sans-serif';
        mctx.fillText(label, mapX(x1) + 4, mapZ(z1) + 11);
      };

      drawRect(-7.5, -19, 7.5, -11.2, '#221520', 'LOGES 75m²');
      drawRect(-7.5, -11.2, 7.5, 0, '#2a1820', 'SCÈNE 164m²');
      drawRect(-7.5, 0, 7.5, 20.3, '#111829', 'G. SALLE 480m²');
      drawRect(7.5, -19, 19.5, -11.5, '#192230', 'NIV.01');
      drawRect(7.5, -11.5, 19.5, -2, '#151c28', 'ST. 1-2');
      drawRect(7.5, -2, 19.5, 16, '#231822', 'CAFÉ 173m²');
      drawRect(19.8, -3, 34, 18, '#191d28', 'PARKING');

      // GTA-style Quest Objective Waypoint Pins
      const objectives = getActiveObjectives(gs);
      objectives.forEach((obj) => {
        const ox = mapX(obj.x);
        const oz = mapZ(obj.z);
        if (obj.primary) {
          mctx.strokeStyle = obj.color;
          mctx.lineWidth = 1.4;
          mctx.beginPath();
          mctx.arc(ox, oz, 5.5, 0, Math.PI * 2);
          mctx.stroke();
        }
        mctx.fillStyle = '#080a10';
        mctx.beginPath();
        mctx.arc(ox, oz, obj.primary ? 4.2 : 3.2, 0, Math.PI * 2);
        mctx.fill();
        mctx.fillStyle = obj.color;
        mctx.beginPath();
        mctx.arc(ox, oz, obj.primary ? 3 : 2.2, 0, Math.PI * 2);
        mctx.fill();
      });

      const px = mapX(gs.player.x);
      const pz = mapZ(gs.player.z);
      const fwdX = -Math.sin(gs.player.yaw);
      const fwdZ = -Math.cos(gs.player.yaw);

      // Directional FOV Cone
      mctx.fillStyle = 'rgba(255, 159, 28, 0.2)';
      mctx.beginPath();
      mctx.moveTo(px, pz);
      const baseAngle = Math.atan2(fwdZ, fwdX);
      mctx.arc(px, pz, 18, baseAngle - 0.45, baseAngle + 0.45);
      mctx.closePath();
      mctx.fill();

      mctx.strokeStyle = '#ff9f1c';
      mctx.lineWidth = 2;
      mctx.beginPath();
      mctx.moveTo(px, pz);
      mctx.lineTo(px + fwdX * 13, pz + fwdZ * 13);
      mctx.stroke();

      mctx.fillStyle = '#ff9f1c';
      mctx.beginPath();
      mctx.arc(px, pz, 4, 0, Math.PI * 2);
      mctx.fill();
    };

    const drawRhythmOverlay = (rd: RhythmState, t: number) => {
      const ov = rhythmOverlayRef.current;
      if (!ov) return;
      const octx = ov.getContext('2d');
      if (!octx) return;

      const starOn = t < rd.starActiveUntil;
      const W = ov.width;
      const H = ov.height;
      octx.clearRect(0, 0, W, H);

      const colors = ['#ff3358', '#ff9f1c', '#2ec4b6', '#ea7af4'];
      const keyLabels = ['D', 'F', 'J', 'K'];
      const hitY = 370;
      const speed = 230;
      const startX = 240;
      const laneW = 80;

      octx.fillStyle = starOn ? 'rgba(40, 25, 65, 0.72)' : 'rgba(8, 10, 18, 0.66)';
      octx.fillRect(startX, 0, laneW * 4, H);

      for (let i = 0; i < 4; i++) {
        const lx = startX + i * laneW;
        if (rd.laneFlash[i] > 0) {
          octx.fillStyle = 'rgba(255,255,255,0.22)';
          octx.fillRect(lx, 0, laneW, H);
          rd.laneFlash[i]--;
        }
        octx.strokeStyle = starOn ? '#ffd166' : 'rgba(255,255,255,0.18)';
        octx.lineWidth = 1;
        octx.strokeRect(lx, 0, laneW, H);

        octx.strokeStyle = colors[i];
        octx.lineWidth = 3;
        octx.beginPath();
        octx.arc(lx + laneW / 2, hitY, 22, 0, Math.PI * 2);
        octx.stroke();

        octx.fillStyle = '#ffffff';
        octx.font = 'bold 16px monospace';
        octx.textAlign = 'center';
        octx.fillText(keyLabels[i], lx + laneW / 2, hitY + 5);
      }

      rd.notes.forEach((n) => {
        if (n.hit) return;
        const y = hitY - (n.time - t) * speed;
        if (y > -20 && y < H + 20) {
          const cx = startX + n.lane * laneW + laneW / 2;
          octx.fillStyle = n.missed ? '#444444' : starOn ? '#ffd166' : colors[n.lane];
          octx.beginPath();
          octx.arc(cx, y, 17, 0, Math.PI * 2);
          octx.fill();
          octx.fillStyle = '#ffffff';
          octx.beginPath();
          octx.arc(cx, y, 6, 0, Math.PI * 2);
          octx.fill();
        }
      });

      // Score & Star Power HUD
      octx.textAlign = 'left';
      octx.fillStyle = '#ffffff';
      octx.font = 'bold 20px monospace';
      octx.fillText(`SCORE: ${rd.score}`, 20, 42);
      octx.fillStyle = '#ff9f1c';
      octx.fillText(`COMBO: x${rd.combo}`, 20, 70);

      octx.fillStyle = '#1b2030';
      octx.fillRect(20, 86, 168, 14);
      octx.fillStyle = rd.starEnergy >= 100 ? '#ffd166' : '#2ec4b6';
      octx.fillRect(20, 86, 168 * Math.min(1, rd.starEnergy / 100), 14);
      octx.strokeStyle = '#ffffff';
      octx.lineWidth = 1.5;
      octx.strokeRect(20, 86, 168, 14);

      octx.font = 'bold 12px sans-serif';
      octx.fillStyle = '#ffd166';
      octx.fillText(
        starOn
          ? 'STAR POWER ACTIF (x2)!'
          : rd.starEnergy >= 100
          ? 'APPUIE SUR [ESPACE] !'
          : 'STAR POWER',
        20,
        118
      );

      if (rd.feedback.timer > 0) {
        rd.feedback.timer--;
        octx.textAlign = 'center';
        octx.fillStyle = rd.feedback.color;
        octx.font = 'bold 26px sans-serif';
        octx.fillText(rd.feedback.text, W / 2, 160);
        octx.textAlign = 'left';
      }
    };

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const rawDt = Math.max(0.001, (now - prevNow) / 1000);
      const dt = Math.min(0.05, rawDt);
      const moveTotalDt = Math.min(0.28, rawDt);
      prevNow = now;
      const sec = now / 1000;

      const cb = callbacksRef.current;
      const gs = gameStateRef.current;

      // Sync visual toggles
      sceneRefs.gradinGroup.visible = gs.gradinMode;
      sceneRefs.standingCrowdGroup.visible = !gs.gradinMode;
      sceneRefs.galaxyMesh.visible = gs.galaxyMode;
      sceneRefs.dmxLightsGroup.visible = gs.flags.dmxInstalled;
      sceneRefs.goboPoints.visible = gs.flags.dmxInstalled;

      if (cb.status === 'title') {
        // Live World Camera Tour framing L'Usine stone gables, smokestacks, green awning & wet parking
        sceneRefs.playerRig.root.visible = false;
        camInitialized = false;
        camera.position.set(
          30.4 + Math.sin(sec * 0.16) * 1.4,
          3.75 + Math.sin(sec * 0.22) * 0.3,
          12.8 + Math.cos(sec * 0.14) * 2.2
        );
        _lookTarget.set(18.8, 3.1, 6.2);
        camera.lookAt(_lookTarget);
        sceneRefs.torchLight.intensity = 0;
        sceneRefs.starBeamsGroup.visible = false;
      } else if (cb.status === 'playing' && gs.flags.rhythmActive && rhythmRef.current) {
        const rd = rhythmRef.current;
        const t = (now - rd.startTime) / 1000;
        const starOn = t < rd.starActiveUntil;

        sceneRefs.playerRig.root.visible = false;
        camInitialized = false;

        camera.position.set(Math.sin(t * 0.45) * 2.6, 2.75, -1.2);
        camera.rotation.y = Math.PI + Math.sin(t * 0.35) * 0.2;
        camera.rotation.x = 0.08 + Math.sin(t * 0.65) * 0.04;
        camera.rotation.z = 0;

        sceneRefs.starBeamsGroup.visible = starOn;
        if (starOn) {
          sceneRefs.starBeamsGroup.rotation.y = sec * 2.4;
        }

        const beatIdx = Math.floor(t / 0.5);
        if (beatIdx > rd.lastBeat && t < rd.duration - 0.5) {
          rd.lastBeat = beatIdx;
          if (beatIdx % 2 === 0) sfx.playKick();
          else sfx.playSnare();
        }

        rd.notes.forEach((n) => {
          if (!n.hit && !n.missed && t - n.time > 0.22) {
            n.missed = true;
            rd.combo = 0;
            rd.feedback = { text: 'RATÉ...', color: '#ff3358', timer: 18 };
          }
        });

        drawRhythmOverlay(rd, t);

        if (t >= rd.duration) {
          const total = rd.notes.length;
          const pct = Math.round((rd.hits / total) * 100);
          let rank = 'C — Prometteur';
          if (pct >= 90) rank = "S — LÉGENDE DE L'USINE";
          else if (pct >= 75) rank = 'A — Régisseur Star';
          else if (pct >= 50) rank = 'B — Concert Solide';

          cb.onFinishConcert({
            rank,
            score: rd.score,
            accuracy: pct,
            hits: rd.hits,
            totalNotes: total,
            maxCombo: rd.maxCombo,
            hype: gs.hype,
          });
        }
      } else {
        sceneRefs.starBeamsGroup.visible = false;
        let isMovingNow = false;
        let isSprintingNow = false;

        if (cb.status === 'playing' && cb.activeModal === null) {
          let move = 0;
          let strafe = 0;
          let turn = 0;
          const ti = touchInputRef.current;
          if (keys.has('z') || keys.has('w') || keys.has('arrowup') || ti.fwd) move += 1;
          if (keys.has('s') || keys.has('arrowdown') || ti.bwd) move -= 1;
          if (keys.has('q') || keys.has('a')) strafe -= 1;
          if (keys.has('d')) strafe += 1;
          if (keys.has('arrowleft') || ti.turnL) turn += 1;
          if (keys.has('arrowright') || ti.turnR) turn -= 1;

          const sprint = keys.has('shift');
          isSprintingNow = sprint;
          gs.player.yaw += turn * 2.2 * moveTotalDt;

          let rem = moveTotalDt;
          while (rem > 0) {
            const stepDt = Math.min(0.05, rem);
            rem -= stepDt;
            const res = tryMovePlayer(gs.player, move, strafe, sprint, stepDt);
            gs.player.x = res.x;
            gs.player.y = res.y;
            gs.player.z = res.z;
            if (res.moved) {
              isMovingNow = true;
              gs.player.bob += stepDt * 10 * (sprint ? 1.55 : 1.0);
            }
            if (res.zone && res.zone.id !== lastZoneId) {
              lastZoneId = res.zone.id;
              gs.currentZone = res.zone.id;
              gs.zoneName = res.zone.name;
              gs.zoneSpecs = res.zone.specs;
              cb.onZoneChange(res.zone.id, res.zone.name, res.zone.specs);
            }
          }

          const defs = getInteractableDefinitions(gs);
          const near = getNearestInteractable(gs.player, defs);
          const nearId = near ? near.id : null;
          const nearLabel = near ? near.label : null;
          if (nearId !== lastNearestId || nearLabel !== lastNearestLabel) {
            lastNearestId = nearId;
            lastNearestLabel = nearLabel;
            cb.onNearestChange(near);
          }
        }

        wasMoving = isMovingNow;
        const p = gs.player;
        const rig = sceneRefs.playerRig;

        if (gs.cameraMode === 'third') {
          rig.root.visible = true;
          rig.root.position.set(p.x, p.y, p.z);
          rig.root.rotation.y = p.yaw;

          if (wasMoving) {
            const swingAmp = isSprintingNow ? 0.68 : 0.48;
            const stride = Math.sin(p.bob) * swingAmp;
            rig.leftLeg.rotation.x = stride;
            rig.rightLeg.rotation.x = -stride;
            rig.leftArm.rotation.x = -stride * 0.8;
            rig.rightArm.rotation.x = stride * 0.8;
            rig.body.position.y = Math.abs(Math.sin(p.bob)) * 0.045;
          } else {
            const decay = Math.exp(-12 * dt);
            rig.leftLeg.rotation.x *= decay;
            rig.rightLeg.rotation.x *= decay;
            rig.leftArm.rotation.x *= decay;
            rig.rightArm.rotation.x *= decay;
            rig.body.position.y *= decay;
          }

          const pose = computeThirdPersonCameraPose(p);
          _camAnchor.set(pose.anchor.x, pose.anchor.y, pose.anchor.z);
          _camDesired.set(pose.desiredPos.x, pose.desiredPos.y, pose.desiredPos.z);
          _camDir.subVectors(_camDesired, _camAnchor);
          const desiredDist = _camDir.length();
          if (desiredDist > 0.05) {
            _camDir.normalize();
            _raycaster.set(_camAnchor, _camDir);
            _raycaster.far = desiredDist;
            const hits = _raycaster.intersectObjects(sceneRefs.cameraRayMeshes, false);
            if (hits.length > 0 && hits[0].distance < desiredDist) {
              const safeDist = Math.max(0.75, hits[0].distance - 0.3);
              _camDesired.copy(_camAnchor).addScaledVector(_camDir, safeDist);
            }
          }

          _lookTarget.set(pose.lookAt.x, pose.lookAt.y, pose.lookAt.z);
          if (!camInitialized) {
            _smoothedCamPos.copy(_camDesired);
            _smoothedLookAt.copy(_lookTarget);
            camInitialized = true;
          } else {
            const alpha = 1 - Math.exp(-14 * dt);
            _smoothedCamPos.lerp(_camDesired, alpha);
            _smoothedLookAt.lerp(_lookTarget, alpha);
          }
          camera.position.copy(_smoothedCamPos);
          camera.lookAt(_smoothedLookAt);
        } else {
          rig.root.visible = false;
          camInitialized = false;
          camera.position.set(p.x, p.y + 1.65 + Math.sin(p.bob) * 0.032, p.z);
          camera.rotation.y = p.yaw;
          camera.rotation.x = p.pitch;
          camera.rotation.z = 0;
        }

        const hasTorch = gs.inventory.some((i) => i.id === 'flashlight');
        sceneRefs.torchLight.intensity = gs.torchOn && hasTorch ? 3.2 : 0;
      }

      // Dynamic audience arrival with hype
      const count = Math.floor((gs.hype / 100) * sceneRefs.dynamicAudienceGroup.children.length);
      sceneRefs.dynamicAudienceGroup.children.forEach((ch, idx) => {
        ch.visible = idx < count;
      });

      // Ambient scene motion
      sceneRefs.dmxLightsGroup.rotation.y = Math.sin(sec * 0.7) * 0.08;
      sceneRefs.goboPoints.position.y = Math.sin(sec * 1.4) * 0.18;
      sceneRefs.hazePoints.position.y = Math.sin(sec * 0.4) * 0.22;
      if (gs.galaxyMode) {
        sceneRefs.galaxyMesh.rotation.z = sec * 0.03;
      }
      sceneRefs.npcTags.forEach((t) => {
        t.sprite.position.y = t.baseY + Math.sin(sec * 2.5 + t.baseY) * 0.07;
      });
      if (sceneRefs.standingCrowdGroup.visible) {
        sceneRefs.standingCrowdGroup.position.y = Math.abs(Math.sin(sec * 5)) * 0.14;
      }

      // Sync zone if floor changed after reset
      const curFloor = getFloorElevation(gs.player.x, gs.player.z, gs.player.y);
      if (curFloor && curFloor.zone.id !== lastZoneId) {
        lastZoneId = curFloor.zone.id;
        cb.onZoneChange(curFloor.zone.id, curFloor.zone.name, curFloor.zone.specs);
      }

      renderer.render(sceneRefs.scene, camera);
      drawMinimap(gs);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      frameId = window.setTimeout(tick, 16);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      clearInterval(spatialInterval);
      resizeObs.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvasEl.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisChange);
      canvasEl.removeEventListener('webglcontextlost', onContextLost);
      canvasEl.removeEventListener('webglcontextrestored', onContextRestored);
      sceneRefs.dispose();
      renderer.dispose();
    };
  }, [gameStateRef, rhythmRef, touchInputRef, minimapCanvasRef, sfx]);

  const rhythmActive = status === 'playing' && gameStateRef.current.flags.rhythmActive;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#050711]">
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      <canvas
        ref={rhythmOverlayRef}
        width={800}
        height={450}
        className={`pointer-events-none absolute inset-0 h-full w-full ${
          rhythmActive ? 'block' : 'hidden'
        }`}
      />

      {contextLost && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#06080f]/95 p-6 text-center">
          <p className="font-display text-2xl font-bold text-amber-400">
            Contexte 3D interrompu
          </p>
          <p className="mt-2 text-sm text-slate-300">
            Rechargez la page pour réinitialiser la scène WebGL de L'Usine.
          </p>
        </div>
      )}
    </div>
  );
};
