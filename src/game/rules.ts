import type {
  ColliderBox,
  ConcertSummary,
  FloorZone,
  GameState,
  InteractableDef,
  ObjectiveMarker,
  RhythmNote,
} from './types';
import { COLLIDERS, FLOOR_ZONES, RHYTHM_PATTERN } from './worldData';

export function createInitialGameState(): GameState {
  const startZone = FLOOR_ZONES.find((z) => z.id === 'parking')!;
  return {
    player: {
      x: 25.5,
      y: 0.0,
      z: 7.5,
      yaw: Math.PI / 2,
      pitch: 0.04,
      speed: 4.8,
      bob: 0,
    },
    cameraMode: 'third',
    hype: 20,
    minutes: 0,
    torchOn: false,
    gradinMode: true,
    galaxyMode: true,
    inventory: [],
    currentZone: startZone.id,
    zoneName: startZone.name,
    zoneSpecs: startZone.specs,
    dialogue: {
      speaker: 'Marco (Talkie)',
      text: '« Léo ! 20h00, le public arrive ! Entre par le SAS, parle à Samira au Bar (café + plateau Rider), récupère la clé DMX dans le tourbus, le câble XLR au Studio 4 (+3,64 m), et passe aux Loges ! »',
    },
    flags: {
      talkedSamira: false,
      gaveCoffee: false,
      openedBus: false,
      tunedGuitar: false,
      foundXlr: false,
      jammedStudio5: false,
      gavePick: false,
      dmxInstalled: false,
      xlrInstalled: false,
      setlistInstalled: false,
      mixDone: false,
      rhythmActive: false,
    },
  };
}

export function hasInventoryItem(state: GameState, id: string): boolean {
  return state.inventory.some((item) => item.id === id);
}

export function getFloorElevation(
  x: number,
  z: number,
  curY: number,
  zones: FloorZone[] = FLOOR_ZONES
): { y: number; zone: FloorZone } | null {
  let bestY: number | null = null;
  let matchedZone: FloorZone | null = null;

  for (const zDef of zones) {
    if (x >= zDef.x1 && x <= zDef.x2 && z >= zDef.z1 && z <= zDef.z2) {
      let h = zDef.y ?? 0;
      if (zDef.ramp) {
        const r = zDef.ramp;
        const val = r.axis === 'z' ? z : x;
        const t = Math.max(0, Math.min(1, (val - r.min) / (r.max - r.min)));
        h = r.yMin + t * (r.yMax - r.yMin);
      }
      if (Math.abs(h - curY) <= 1.45) {
        if (bestY === null || h > bestY) {
          bestY = h;
          matchedZone = zDef;
        }
      }
    }
  }

  return bestY !== null && matchedZone ? { y: bestY, zone: matchedZone } : null;
}

export function hitsCollider(
  x: number,
  z: number,
  y: number,
  colliders: ColliderBox[] = COLLIDERS
): boolean {
  const r = 0.34;
  for (const c of colliders) {
    if (y + 1.6 < c[4] || y > c[5]) continue;
    if (x + r > c[0] && x - r < c[2] && z + r > c[1] && z - r < c[3]) {
      return true;
    }
  }
  return false;
}

export function tryMovePlayer(
  player: { x: number; y: number; z: number; yaw: number; speed: number },
  move: number,
  strafe: number,
  sprint: boolean,
  dt: number
): { x: number; y: number; z: number; moved: boolean; zone: FloorZone | null } {
  let nx = player.x;
  let ny = player.y;
  let nz = player.z;
  let moved = false;

  if (move !== 0 || strafe !== 0) {
    const fwdX = -Math.sin(player.yaw);
    const fwdZ = -Math.cos(player.yaw);
    const rightX = Math.cos(player.yaw);
    const rightZ = -Math.sin(player.yaw);
    let dx = fwdX * move + rightX * strafe;
    let dz = fwdZ * move + rightZ * strafe;
    const len = Math.hypot(dx, dz) || 1;
    const mult = sprint ? 1.55 : 1.0;
    dx = (dx / len) * player.speed * mult * dt;
    dz = (dz / len) * player.speed * mult * dt;

    const checkX = getFloorElevation(nx + dx, nz, ny);
    if (checkX && !hitsCollider(nx + dx, nz, ny)) {
      nx += dx;
      ny = checkX.y;
      moved = true;
    }

    const checkZ = getFloorElevation(nx, nz + dz, ny);
    if (checkZ && !hitsCollider(nx, nz + dz, ny)) {
      nz += dz;
      ny = checkZ.y;
      moved = true;
    }
  }

  const current = getFloorElevation(nx, nz, ny);
  return {
    x: nx,
    y: ny,
    z: nz,
    moved,
    zone: current ? current.zone : null,
  };
}

export function getInteractableDefinitions(state: GameState): InteractableDef[] {
  const f = state.flags;
  return [
    {
      id: 'gerard',
      x: 23.6,
      y: 0.0,
      z: 11.2,
      label: 'Parler à Gérard (Sécurité)',
      accentHex: 0xfbbf24,
    },
    {
      id: 'plaque',
      x: 20.1,
      y: 0.0,
      z: 4.5,
      label: 'Lire la plaque 1998',
      accentHex: 0xff9f1c,
    },
    {
      id: 'tourbus',
      x: 26.0,
      y: 0.0,
      z: 2.6,
      label: f.openedBus ? 'Coffre ouvert' : 'Coffre du Tourbus',
      accentHex: 0xff9f1c,
    },
    {
      id: 'samira',
      x: 12.2,
      y: 0.0,
      z: 11.4,
      label: 'Parler à Samira (Bar 173,5 m²)',
      accentHex: 0x2ec4b6,
    },
    {
      id: 'photoClub',
      x: 18.6,
      y: 0.0,
      z: 13.8,
      label: 'Borne Photos & Plans réels',
      accentHex: 0x3b82f6,
    },
    {
      id: 'kevin',
      x: 15.5,
      y: 0.65,
      z: 1.0,
      label: f.tunedGuitar ? 'Saluer Kévin (Scène 35,5 m²)' : 'Accorder Kévin (Café-Musique)',
      accentHex: 0xd62828,
    },
    {
      id: 'studio1',
      x: 10.5,
      y: 0.0,
      z: -7.5,
      label: 'Écouter Studios 1 & 2 (Niv. 00)',
      accentHex: 0x2ec4b6,
    },
    {
      id: 'xlrCable',
      x: 11.0,
      y: 3.64,
      z: -16.2,
      label: f.foundXlr ? 'Studio 4 (13,5 m² - vide)' : 'Prendre Câble XLR (Studio 4 Niv. 01)',
      accentHex: 0xff3358,
    },
    {
      id: 'studio5',
      x: 15.0,
      y: 3.64,
      z: -16.2,
      label: 'Tester le Synthé (Studio 5 · 26,5 m²)',
      accentHex: 0x2ec4b6,
    },
    {
      id: 'max',
      x: 3.2,
      y: 0.0,
      z: -15.5,
      label: 'Parler à Max Vane (Loges 01-03)',
      accentHex: 0xea7af4,
    },
    {
      id: 'dmxBox',
      x: -6.8,
      y: 1.0,
      z: -4.5,
      label: f.dmxInstalled ? 'Puissance DMX (Active)' : 'Armoire Puissance Électrique',
      accentHex: 0xff9f1c,
    },
    {
      id: 'photoSalle',
      x: 6.7,
      y: 0.0,
      z: 3.5,
      label: 'Borne Photos Grande Salle (480 m²)',
      accentHex: 0x3b82f6,
    },
    {
      id: 'marco',
      x: 5.6,
      y: 0.0,
      z: 8.2,
      label: 'Console Son FOH (Marco)',
      accentHex: 0x2ec4b6,
    },
  ];
}

export function getNearestInteractable(
  player: { x: number; y: number; z: number },
  defs: InteractableDef[],
  maxDist = 3.1
): InteractableDef | null {
  let best: InteractableDef | null = null;
  let bestDist = maxDist;

  for (const it of defs) {
    const d = Math.hypot(it.x - player.x, it.z - player.z);
    if (Math.abs(it.y - player.y) < 1.8 && d < bestDist) {
      bestDist = d;
      best = it;
    }
  }
  return best;
}

export function isFaderMixValid(values: number[]): boolean {
  return values.length === 4 && values.every((v) => v >= 70 && v <= 85);
}

export function isTunerNeedleInZone(needlePos: number): boolean {
  return needlePos >= 40 && needlePos <= 58;
}

export function createRhythmNotes(): RhythmNote[] {
  return RHYTHM_PATTERN.map((lane, idx) => ({
    lane,
    time: 2.0 + idx * 0.5,
    hit: false,
    missed: false,
  }));
}

export function evaluateRhythmNoteHit(
  notes: RhythmNote[],
  lane: number,
  currentTimeSec: number,
  currentCombo: number,
  starOn: boolean
): {
  hit: boolean;
  quality: 'perfect' | 'good' | 'miss';
  points: number;
  noteIndex: number;
} {
  let bestIndex = -1;
  let bestDiff = 999;

  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    if (!n.hit && !n.missed && n.lane === lane) {
      const diff = Math.abs(n.time - currentTimeSec);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIndex = i;
      }
    }
  }

  if (bestIndex === -1 || bestDiff > 0.22) {
    return { hit: false, quality: 'miss', points: 0, noteIndex: -1 };
  }

  const nextCombo = currentCombo + 1;
  const mult = starOn ? 2 : 1;

  if (bestDiff <= 0.09) {
    return {
      hit: true,
      quality: 'perfect',
      points: (100 + nextCombo * 5) * mult,
      noteIndex: bestIndex,
    };
  }

  return {
    hit: true,
    quality: 'good',
    points: (50 + nextCombo * 2) * mult,
    noteIndex: bestIndex,
  };
}

export function computeConcertRank(
  hits: number,
  totalNotes: number,
  score: number,
  maxCombo: number,
  hype: number
): ConcertSummary {
  const accuracy = totalNotes > 0 ? Math.round((hits / totalNotes) * 100) : 0;
  let rank = 'C — Prometteur';
  if (accuracy >= 90) rank = "S — LÉGENDE DE L'USINE";
  else if (accuracy >= 75) rank = 'A — Régisseur Star';
  else if (accuracy >= 50) rank = 'B — Concert Solide';

  return {
    rank,
    score,
    accuracy,
    hits,
    totalNotes,
    maxCombo,
    hype,
  };
}

export function formatVenueClock(minutes: number): string {
  const clamped = Math.max(0, Math.min(30, Math.round(minutes)));
  return `20:${String(clamped).padStart(2, '0')}`;
}

export interface ThirdPersonPose {
  anchor: { x: number; y: number; z: number };
  desiredPos: { x: number; y: number; z: number };
  lookAt: { x: number; y: number; z: number };
}

export function computeThirdPersonCameraPose(
  player: { x: number; y: number; z: number; yaw: number; pitch: number },
  shoulderOffset = 0.52,
  distance = 3.15,
  shoulderHeight = 1.62
): ThirdPersonPose {
  const fwdX = -Math.sin(player.yaw);
  const fwdZ = -Math.cos(player.yaw);
  const rightX = Math.cos(player.yaw);
  const rightZ = -Math.sin(player.yaw);

  const cosPitch = Math.cos(player.pitch);
  const sinPitch = Math.sin(player.pitch);

  const anchor = {
    x: player.x + rightX * shoulderOffset,
    y: player.y + shoulderHeight,
    z: player.z + rightZ * shoulderOffset,
  };

  // Camera sits behind and slightly right of Léo (GTA over-the-shoulder framing)
  const backDist = distance * cosPitch;
  const desiredPos = {
    x: anchor.x - fwdX * backDist,
    y: Math.max(player.y + 0.45, anchor.y - sinPitch * distance * 0.8 + 0.24),
    z: anchor.z - fwdZ * backDist,
  };

  const lookDist = 6.0;
  const lookAt = {
    x: anchor.x + fwdX * lookDist * cosPitch,
    y: anchor.y + sinPitch * lookDist,
    z: anchor.z + fwdZ * lookDist * cosPitch,
  };

  return { anchor, desiredPos, lookAt };
}

export function getActiveObjectives(state: GameState): ObjectiveMarker[] {
  const f = state.flags;
  const has = (id: string) => state.inventory.some((i) => i.id === id);
  const markers: ObjectiveMarker[] = [];

  if (!f.talkedSamira) {
    markers.push({ id: 'samira', label: 'Bar (Samira)', x: 12.2, z: 11.4, color: '#2ec4b6', primary: true });
  }
  if (!f.gaveCoffee) {
    markers.push({
      id: 'gerard',
      label: 'Gérard (Parking)',
      x: 23.6,
      z: 11.2,
      color: '#fbbf24',
      primary: has('coffee'),
    });
  }
  if (!f.openedBus) {
    markers.push({ id: 'tourbus', label: 'Tourbus (1998)', x: 26.0, z: 2.6, color: '#ff9f1c', primary: true });
  }
  if (!f.dmxInstalled) {
    markers.push({
      id: 'dmxBox',
      label: 'Armoire DMX',
      x: -6.8,
      z: -4.5,
      color: '#ff9f1c',
      primary: has('dmxKey'),
    });
  }
  if (!f.foundXlr) {
    markers.push({
      id: 'xlrCable',
      label: 'Studio 4 (XLR)',
      x: 11.0,
      z: -16.2,
      color: '#ff3358',
      primary: has('flashlight'),
    });
  }
  if (!f.tunedGuitar) {
    markers.push({ id: 'kevin', label: 'Kévin (Club)', x: 15.5, z: 1.0, color: '#ef4444', primary: true });
  }
  if (!f.gavePick) {
    markers.push({
      id: 'max',
      label: 'Max Vane (Loges)',
      x: 3.2,
      z: -15.5,
      color: '#ea7af4',
      primary: has('pick'),
    });
  }
  if (!f.mixDone || !f.xlrInstalled || !f.setlistInstalled || !f.dmxInstalled) {
    const ready = f.dmxInstalled && (f.xlrInstalled || has('xlr')) && (f.setlistInstalled || has('setlist'));
    markers.push({
      id: 'marco',
      label: 'Marco FOH',
      x: 5.6,
      z: 8.2,
      color: '#38bdf8',
      primary: ready,
    });
  }

  return markers;
}
