export type GameStatus = 'title' | 'playing' | 'paused' | 'gameover';

export type CameraMode = 'third' | 'first';

export interface ObjectiveMarker {
  id: string;
  label: string;
  x: number;
  z: number;
  color: string;
  primary: boolean;
}

export type ActiveModal =
  | null
  | 'gallery'
  | 'keypad'
  | 'tuner'
  | 'synth'
  | 'mixer';

export interface InventoryItem {
  id: string;
  label: string;
  icon: string;
}

export interface PlayerState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  speed: number;
  bob: number;
}

export interface GameFlags {
  talkedSamira: boolean;
  gaveCoffee: boolean;
  openedBus: boolean;
  tunedGuitar: boolean;
  foundXlr: boolean;
  jammedStudio5: boolean;
  gavePick: boolean;
  dmxInstalled: boolean;
  xlrInstalled: boolean;
  setlistInstalled: boolean;
  mixDone: boolean;
  rhythmActive: boolean;
}

export interface GameState {
  player: PlayerState;
  cameraMode: CameraMode;
  hype: number;
  minutes: number;
  torchOn: boolean;
  gradinMode: boolean;
  galaxyMode: boolean;
  inventory: InventoryItem[];
  currentZone: string;
  zoneName: string;
  zoneSpecs: string;
  dialogue: {
    speaker: string;
    text: string;
  };
  flags: GameFlags;
}

export interface FloorRamp {
  axis: 'x' | 'z';
  min: number;
  max: number;
  yMin: number;
  yMax: number;
}

export interface FloorZone {
  id: string;
  name: string;
  specs: string;
  x1: number;
  x2: number;
  z1: number;
  z2: number;
  y?: number;
  ramp?: FloorRamp;
}

// [x1, z1, x2, z2, yMin, yMax]
export type ColliderBox = [number, number, number, number, number, number];

export interface InteractableDef {
  id: string;
  x: number;
  y: number;
  z: number;
  label: string;
  accentHex?: number;
}

export interface VenuePhoto {
  title: string;
  url: string;
  desc: string;
}

export interface RhythmNote {
  lane: number;
  time: number;
  hit: boolean;
  missed: boolean;
}

export interface RhythmState {
  startTime: number;
  pausedElapsed: number;
  notes: RhythmNote[];
  score: number;
  combo: number;
  maxCombo: number;
  hits: number;
  lastBeat: number;
  starEnergy: number;
  starActiveUntil: number;
  feedback: {
    text: string;
    color: string;
    timer: number;
  };
  laneFlash: [number, number, number, number];
  duration: number;
}

export interface ConcertSummary {
  rank: string;
  score: number;
  accuracy: number;
  hits: number;
  totalNotes: number;
  maxCombo: number;
  hype: number;
}
