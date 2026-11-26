import * as THREE from 'three';

export const PBR_TEXTURE_URLS = {
  stone: '/src/assets/images/tex_provencal_stone_1795705203733.jpg',
  wood: '/src/assets/images/tex_stage_wood_1795705204227.jpg',
  asphalt: '/src/assets/images/tex_night_asphalt_1795705204718.jpg',
} as const;

export interface LoadedPbrTextures {
  stoneLarge: THREE.Texture;
  stoneMedium: THREE.Texture;
  stageWood: THREE.Texture;
  barWood: THREE.Texture;
  asphalt: THREE.Texture;
  asphaltRoughness: THREE.CanvasTexture;
  woodRoughness: THREE.CanvasTexture;
  dispose: () => void;
}

export function loadPbrTextures(
  maxAnisotropy: number,
  onReady?: () => void
): LoadedPbrTextures {
  const loader = new THREE.TextureLoader();
  const allTextures: THREE.Texture[] = [];

  const loadTiled = (url: string, rx: number, ry: number): THREE.Texture => {
    const tex = loader.load(url, () => {
      tex.needsUpdate = true;
      onReady?.();
    });
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.anisotropy = maxAnisotropy;
    allTextures.push(tex);
    return tex;
  };

  const stoneLarge = loadTiled(PBR_TEXTURE_URLS.stone, 5, 2);
  const stoneMedium = loadTiled(PBR_TEXTURE_URLS.stone, 2.5, 1.8);
  const stageWood = loadTiled(PBR_TEXTURE_URLS.wood, 3.2, 2.6);
  const barWood = loadTiled(PBR_TEXTURE_URLS.wood, 2.2, 1);
  const asphalt = loadTiled(PBR_TEXTURE_URLS.asphalt, 3.5, 4.5);

  const asphaltRoughness = makeWetAsphaltRoughnessMap(maxAnisotropy);
  const woodRoughness = makeWoodRoughnessMap(maxAnisotropy);
  allTextures.push(asphaltRoughness, woodRoughness);

  return {
    stoneLarge,
    stoneMedium,
    stageWood,
    barWood,
    asphalt,
    asphaltRoughness,
    woodRoughness,
    dispose: () => {
      allTextures.forEach((t) => t.dispose());
    },
  };
}

export function makeWetAsphaltRoughnessMap(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;

  // Damp tarmac base (mid-high roughness)
  g.fillStyle = '#c8c8c8';
  g.fillRect(0, 0, 256, 256);

  // Specular rain puddles (darker = smoother = sharper streetlamp & awning reflections)
  const puddles = [
    { x: 64, y: 74, r: 44 },
    { x: 185, y: 120, r: 52 },
    { x: 96, y: 198, r: 38 },
    { x: 215, y: 218, r: 34 },
  ];
  puddles.forEach((p) => {
    const grad = g.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.r);
    grad.addColorStop(0, '#2a2a2a');
    grad.addColorStop(0.55, '#464646');
    grad.addColorStop(1, 'rgba(200,200,200,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    g.fill();
  });

  // Subtle aggregate grain
  for (let i = 0; i < 900; i++) {
    const gx = (i * 73) % 256;
    const gy = (i * 139) % 256;
    g.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(60,60,60,0.08)';
    g.fillRect(gx, gy, 2, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.5, 4.5);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function makeWoodRoughnessMap(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#9c9c9c';
  g.fillRect(0, 0, 256, 256);

  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    const shade = 118 + ((row * 29) % 58);
    g.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
    g.fillRect(0, y + 1, 256, 30);
    g.fillStyle = '#d4d4d4';
    g.fillRect(0, y, 256, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.2, 2.6);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function makeGalaxyTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = '#03040a';
  g.fillRect(0, 0, 512, 512);

  const rad = g.createRadialGradient(256, 256, 15, 256, 256, 240);
  rad.addColorStop(0, 'rgba(255, 215, 145, 0.72)');
  rad.addColorStop(0.32, 'rgba(99, 102, 241, 0.45)');
  rad.addColorStop(0.68, 'rgba(168, 85, 247, 0.22)');
  rad.addColorStop(1, 'rgba(3, 4, 10, 0)');
  g.fillStyle = rad;
  g.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 450; i++) {
    g.fillStyle = i % 5 === 0 ? '#93c5fd' : '#ffffff';
    g.fillRect((i * 73) % 512, (i * 137) % 512, (i % 2) + 1, (i % 2) + 1);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function makePosterTexture(
  title: string,
  color: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const g = c.getContext('2d')!;
  g.fillStyle = '#eeeeee';
  g.fillRect(0, 0, 256, 320);
  g.fillStyle = color;
  g.fillRect(14, 14, 228, 292);
  g.fillStyle = '#ffffff';
  g.font = 'bold 28px sans-serif';
  g.textAlign = 'center';
  g.fillText(title, 128, 130);
  g.fillStyle = '#ffd166';
  g.font = 'bold 18px monospace';
  g.fillText("LIVE AT L'USINE", 128, 180);
  g.fillStyle = '#ffffff';
  g.font = '14px monospace';
  g.fillText('ISTRES · RN 569', 128, 240);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function makeVenueSignTexture(
  title: string,
  subtitle: string,
  accentColor: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const g = c.getContext('2d')!;
  g.fillStyle = '#090c14';
  g.fillRect(0, 0, 512, 160);
  g.strokeStyle = accentColor;
  g.lineWidth = 6;
  g.strokeRect(6, 6, 500, 148);

  g.fillStyle = '#f8fafc';
  g.font = 'bold 54px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(title, 256, 66);

  g.fillStyle = accentColor;
  g.font = 'bold 22px monospace';
  g.fillText(subtitle, 256, 120);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function makeEmergencySortieTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const g = c.getContext('2d')!;
  g.fillStyle = '#15803d';
  g.fillRect(0, 0, 256, 96);
  g.strokeStyle = '#dcfce7';
  g.lineWidth = 4;
  g.strokeRect(4, 4, 248, 88);
  g.fillStyle = '#ffffff';
  g.font = 'bold 38px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('SORTIE ↓', 128, 49);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function makeFloatingBadge(text: string, bgHex: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(12, 15, 24, 0.9)';
  g.fillRect(4, 8, 152, 48);
  g.strokeStyle = '#' + bgHex.toString(16).padStart(6, '0');
  g.lineWidth = 4;
  g.strokeRect(4, 8, 152, 48);
  g.fillStyle = '#ffffff';
  g.font = 'bold 24px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 80, 33);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
