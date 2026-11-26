import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { InteractableDef } from './types';
import {
  loadPbrTextures,
  makeContactShadowTexture,
  makeEmergencySortieTexture,
  makeFloatingBadge,
  makeGalaxyTexture,
  makePosterTexture,
  makeVenueSignTexture,
} from './textures';

export interface NpcTag {
  id: string;
  sprite: THREE.Sprite;
  baseY: number;
}

export interface PlayerRig {
  root: THREE.Group;
  body: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  shadow: THREE.Mesh;
}

export interface VenueSceneRefs {
  scene: THREE.Scene;
  playerRig: PlayerRig;
  cameraRayMeshes: THREE.Object3D[];
  dmxLightsGroup: THREE.Group;
  starBeamsGroup: THREE.Group;
  galaxyMesh: THREE.Mesh;
  goboPoints: THREE.Points;
  hazePoints: THREE.Points;
  gradinGroup: THREE.Group;
  standingCrowdGroup: THREE.Group;
  dynamicAudienceGroup: THREE.Group;
  torchLight: THREE.SpotLight;
  npcTags: NpcTag[];
  dispose: () => void;
}

export function buildVenueScene(
  renderer: THREE.WebGLRenderer,
  camera: THREE.PerspectiveCamera,
  interactables: InteractableDef[],
  isSoftwareGl: boolean
): VenueSceneRefs {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x040710);
  scene.fog = new THREE.FogExp2(0x050814, 0.0135);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.82;
  pmremGenerator.dispose();

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const pbr = loadPbrTextures(maxAniso);
  const cameraRayMeshes: THREE.Object3D[] = [];

  // Lighting budget: Hemisphere + Directional Key + 4 PointLights + Player Torch
  const hemi = new THREE.HemisphereLight(0x93c5fd, 0x241c17, 0.58);
  scene.add(hemi);

  const moonKey = new THREE.DirectionalLight(0xffe7c7, 0.92);
  moonKey.position.set(30, 24, 18);
  if (!isSoftwareGl) {
    moonKey.castShadow = true;
    moonKey.shadow.mapSize.set(1024, 1024);
    moonKey.shadow.camera.near = 2;
    moonKey.shadow.camera.far = 68;
    moonKey.shadow.camera.left = -28;
    moonKey.shadow.camera.right = 28;
    moonKey.shadow.camera.top = 28;
    moonKey.shadow.camera.bottom = -28;
    moonKey.shadow.bias = -0.0005;
    moonKey.shadow.normalBias = 0.02;
  }
  scene.add(moonKey);

  // 1) Café-Musique & Bar warm wash
  const warmClubLight = new THREE.PointLight(0xff9f1c, 2.5, 25, 1.35);
  warmClubLight.position.set(13.5, 4.3, 7.5);
  scene.add(warmClubLight);

  // 2) Studios Niv 00 / Backstage directional fill
  const studioLight00 = new THREE.PointLight(0x2ec4b6, 1.7, 20, 1.35);
  studioLight00.position.set(11.5, 3.3, -7.8);
  scene.add(studioLight00);

  // 3) DMX Blue Wash (Grande Salle) - kept inside dmxLightsGroup (<= 4 total PointLights)
  // 4) DMX Amber Wash (Grande Scène) - kept inside dmxLightsGroup

  const torchLight = new THREE.SpotLight(0xfff3d1, 0, 24, Math.PI / 5, 0.45, 1.1);
  camera.add(torchLight);
  camera.add(torchLight.target);
  torchLight.target.position.set(0, 0, -5);
  scene.add(camera);

  // Shared PBR Materials
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: pbr.stoneLarge,
    roughness: 0.88,
    metalness: 0.03,
  });

  const plainStoneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: pbr.stoneMedium,
    roughness: 0.86,
    metalness: 0.03,
  });

  const stageWoodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: pbr.stageWood,
    roughnessMap: pbr.woodRoughness,
    roughness: 0.72,
    metalness: 0.05,
  });

  const barWoodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: pbr.barWood,
    roughness: 0.62,
    metalness: 0.06,
  });

  const parkingMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: pbr.asphalt,
    roughnessMap: pbr.asphaltRoughness,
    roughness: 0.82,
    metalness: 0.1,
  });

  const darkFloorMat = new THREE.MeshStandardMaterial({ color: 0x131620, roughness: 0.78 });
  const clubFloorMat = new THREE.MeshStandardMaterial({ color: 0x1b1521, roughness: 0.74 });
  const blackSteelMat = new THREE.MeshStandardMaterial({
    color: 0x10131b,
    roughness: 0.38,
    metalness: 0.72,
  });
  const trussMat = new THREE.MeshStandardMaterial({
    color: 0xc5cdd9,
    roughness: 0.22,
    metalness: 0.9,
  });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5d391f, roughness: 0.68 });
  const curtainMat = new THREE.MeshStandardMaterial({ color: 0x0b0c12, roughness: 0.95 });
  const emeraldAwningMat = new THREE.MeshStandardMaterial({
    color: 0x0d8e68,
    roughness: 0.34,
    metalness: 0.55,
  });
  const frostedGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x99f6e4,
    roughness: 0.16,
    metalness: 0.08,
    transmission: 0.45,
    transparent: true,
    opacity: 0.55,
  });
  const lacquerBarTopMat = new THREE.MeshPhysicalMaterial({
    color: 0x6b3a1b,
    roughness: 0.24,
    metalness: 0.08,
    clearcoat: 0.88,
    clearcoatRoughness: 0.14,
  });
  const sortieTex = makeEmergencySortieTexture(maxAniso);
  const sortieMat = new THREE.MeshBasicMaterial({ map: sortieTex });
  const contactShadowTex = makeContactShadowTexture();
  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    parent: THREE.Object3D = scene,
    rayBlock = false
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    parent.add(m);
    if (rayBlock) cameraRayMeshes.push(m);
    return m;
  };

  const addContactShadow = (x: number, y: number, z: number, radius = 0.5, parent: THREE.Object3D = scene) => {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(radius, 16), contactShadowMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(x, y + 0.015, z);
    parent.add(disc);
    return disc;
  };

  // =================================================
  // A. GRANDE SALLE (480 m²) & GRANDE SCÈNE (164,5 m²)
  // =================================================
  addBox(15, 0.2, 31.6, 0, -0.1, 4.6, darkFloorMat, scene, true);
  // Grande Scène decked in weathered dark stage planks
  addBox(15, 1.0, 11.2, 0, 0.5, -5.6, stageWoodMat, scene, true);
  addBox(15.08, 0.12, 0.18, 0, 0.96, 0.02, blackSteelMat, scene); // Stage front steel bullnose

  // Side Access Stairs (Cour & Jardin)
  for (let i = 0; i < 4; i++) {
    addBox(1.8, 0.25 * (4 - i), 0.6, 6.5, 0.125 * (4 - i), 0.3 + i * 0.6, woodMat);
    addBox(1.8, 0.25 * (4 - i), 0.6, -6.5, 0.125 * (4 - i), 0.3 + i * 0.6, woodMat);
  }

  // Black acoustic pendrillon wing curtains on stage
  [-8.8, -5.6, -2.4].forEach((cz) => {
    addBox(1.3, 5.2, 0.16, -6.65, 3.6, cz, curtainMat);
    addBox(1.3, 5.2, 0.16, 6.65, 3.6, cz, curtainMat);
  });
  // Upstage Concert Backdrop Banner
  const backdropMat = new THREE.MeshStandardMaterial({
    map: makeVenueSignTexture("L'USINE · LIVE", 'GRANDE SCÈNE 164,5 m²', '#ff9f1c', maxAniso),
    roughness: 0.75,
  });
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 2.3), backdropMat);
  backdrop.position.set(0, 4.3, -10.88);
  scene.add(backdrop);

  // 5 Wedge Monitors + Chrome Mic Stands
  [-4.2, -1.8, 0.0, 1.8, 4.2].forEach((wx) => {
    const w = addBox(
      0.78,
      0.36,
      0.54,
      wx,
      1.15,
      -0.35,
      new THREE.MeshStandardMaterial({ color: 0x1c202c, roughness: 0.55 })
    );
    w.rotation.x = 0.35;
  });
  [-3.0, 0.0, 3.0].forEach((mx) => {
    addBox(0.04, 1.48, 0.04, mx, 1.74, -1.4, trussMat);
    addBox(0.32, 0.04, 0.32, mx, 1.02, -1.4, blackSteelMat);
  });

  // L-Acoustics Style Line-Array PA Speaker Hangs + Dual-18" Subwoofers
  [-6.1, 6.1].forEach((px, sideIdx) => {
    const arrayGrp = new THREE.Group();
    arrayGrp.position.set(px, 5.4, 0.45);
    arrayGrp.rotation.y = sideIdx === 0 ? 0.22 : -0.22;
    addBox(0.95, 0.12, 0.6, 0, 0.72, 0, blackSteelMat, arrayGrp);
    for (let c = 0; c < 5; c++) {
      const cab = addBox(0.88, 0.26, 0.54, 0, 0.44 - c * 0.3, c * 0.06, blackSteelMat, arrayGrp);
      cab.rotation.x = 0.08 * c;
    }
    scene.add(arrayGrp);

    // Subwoofer dual stack under proscenium wings
    addBox(1.25, 0.9, 0.85, px * 0.92, 0.45, 0.45, blackSteelMat);
  });

  // Composite Drum Kit on carpeted riser
  const drumKit = new THREE.Group();
  drumKit.position.set(0, 1.0, -5.8);
  addBox(2.6, 0.26, 2.2, 0, 0.13, 0, blackSteelMat, drumKit);
  const drumShellMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.25,
    metalness: 0.25,
  });
  const bassDrum = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.46, 0.56, 18),
    drumShellMat
  );
  bassDrum.rotation.x = Math.PI / 2;
  bassDrum.position.set(0, 0.72, 0.1);
  drumKit.add(bassDrum);
  const drumHead = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 18),
    new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.5 })
  );
  drumHead.position.set(0, 0.72, 0.39);
  drumKit.add(drumHead);
  const snare = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, 0.18, 14),
    trussMat
  );
  snare.position.set(-0.4, 0.85, -0.2);
  drumKit.add(snare);
  [-0.22, 0.22].forEach((tx) => {
    const tom = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.24, 14), drumShellMat);
    tom.position.set(tx, 1.18, 0.05);
    tom.rotation.x = 0.25;
    drumKit.add(tom);
  });
  const cymbalMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    metalness: 0.92,
    roughness: 0.16,
  });
  [-0.72, 0.72].forEach((cx) => {
    addBox(0.03, 1.35, 0.03, cx, 0.92, -0.1, trussMat, drumKit);
    const cym = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.02, 16), cymbalMat);
    cym.position.set(cx, 1.6, -0.1);
    cym.rotation.x = 0.15;
    drumKit.add(cym);
  });
  scene.add(drumKit);

  // Composite Marshall Amp Stacks
  const ampGoldMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    metalness: 0.88,
    roughness: 0.22,
  });
  const grilleMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
  [-5.2, 5.2].forEach((ax) => {
    const stack = new THREE.Group();
    stack.position.set(ax, 1.0, -7.2);
    addBox(1.45, 0.85, 0.72, 0, 0.425, 0, blackSteelMat, stack);
    addBox(1.45, 0.85, 0.72, 0, 1.28, 0, blackSteelMat, stack);
    addBox(1.32, 0.72, 0.04, 0, 0.425, 0.37, grilleMat, stack);
    addBox(1.32, 0.72, 0.04, 0, 1.28, 0.37, grilleMat, stack);
    addBox(1.36, 0.34, 0.62, 0, 1.88, 0, blackSteelMat, stack);
    addBox(1.26, 0.14, 0.04, 0, 1.88, 0.32, ampGoldMat, stack);
    scene.add(stack);
  });

  // Genie Lift (côté cour)
  const genie = new THREE.Group();
  genie.position.set(-5.8, 0, 3.5);
  addBox(1.3, 0.18, 1.3, 0, 0.09, 0, blackSteelMat, genie);
  addBox(0.36, 3.5, 0.36, 0, 1.85, 0, trussMat, genie);
  addBox(1.15, 0.9, 1.15, 0, 3.6, 0, blackSteelMat, genie);
  addBox(1.2, 0.06, 1.2, 0, 4.1, 0, trussMat, genie);
  scene.add(genie);

  // Stone Masonry Walls (Grande Salle)
  addBox(0.4, 6.4, 31.6, -7.5, 3.2, 4.6, stoneMat, scene, true);
  addBox(0.4, 6.4, 15.8, 7.5, 3.2, -3.3, stoneMat, scene, true);
  addBox(0.4, 6.4, 13.0, 7.5, 3.2, 13.9, stoneMat, scene, true);
  addBox(0.4, 3.0, 2.8, 7.5, 4.9, 6.0, stoneMat, scene, true);
  addBox(15.2, 9.2, 0.4, 0, 4.6, 20.3, stoneMat, scene, true);
  addBox(12.2, 6.6, 0.4, 1.4, 3.3, -11.2, blackSteelMat, scene, true);
  addBox(1.0, 6.6, 0.4, -7.0, 3.3, -11.2, blackSteelMat, scene, true);
  addBox(2.2, 3.6, 0.4, -5.5, 4.8, -11.2, blackSteelMat, scene, true);

  // Protruding Stone Pilasters + Capitals + Arched Clerestory Window Recesses
  [-6.0, 1.0, 8.0, 15.0].forEach((pz) => {
    addBox(0.55, 5.4, 0.72, -7.22, 2.7, pz, plainStoneMat);
    addBox(0.68, 0.26, 0.86, -7.2, 5.45, pz, plainStoneMat);
    addBox(0.55, 5.4, 0.72, 7.22, 2.7, pz, plainStoneMat);
    addBox(0.68, 0.26, 0.86, 7.2, 5.45, pz, plainStoneMat);
  });

  // Recessed Emergency Exit Doors with Crisp Green Backlit SORTIE Signs
  const addExitDoor = (x: number, z: number, facingX: number) => {
    addBox(0.14, 2.35, 1.38, x, 1.18, z, blackSteelMat);
    addBox(0.06, 0.08, 1.1, x + facingX * 0.08, 1.05, z, trussMat); // Push bar
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.24), sortieMat);
    sign.position.set(x + facingX * 0.08, 2.6, z);
    sign.rotation.y = facingX > 0 ? Math.PI / 2 : -Math.PI / 2;
    scene.add(sign);
  };
  addExitDoor(-7.26, 4.5, 1);
  addExitDoor(-7.26, 11.5, 1);
  addExitDoor(7.26, 11.5, -1);

  // 4 Massive Curved Black Steel Arches + Bolted Base Brackets
  [-6.0, 1.0, 8.0, 15.0].forEach((az) => {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-7.35, 4.3, az),
      new THREE.Vector3(0, 9.9, az),
      new THREE.Vector3(7.35, 4.3, az)
    );
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 26, 0.28, 8, false), blackSteelMat));
    addBox(0.32, 0.65, 0.55, -7.15, 4.35, az, blackSteelMat);
    addBox(0.32, 0.65, 0.55, 7.15, 4.35, az, blackSteelMat);
  });

  // Barrel-Vaulted Ceiling & Galaxy Projection
  const vault = new THREE.Mesh(
    new THREE.CylinderGeometry(7.6, 7.6, 31.6, 22, 1, true, 0, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0x04060d, side: THREE.BackSide })
  );
  vault.rotation.z = Math.PI / 2;
  vault.rotation.y = Math.PI / 2;
  vault.position.set(0, 4.3, 4.6);
  scene.add(vault);
  cameraRayMeshes.push(vault);

  const galaxyMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 24),
    new THREE.MeshBasicMaterial({
      map: makeGalaxyTexture(maxAniso),
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  galaxyMesh.rotation.x = Math.PI / 2;
  galaxyMesh.position.set(0, 7.5, 5.5);
  scene.add(galaxyMesh);

  // Aluminum Mother Trust 700 & Mobile 300 Trusses at 7.20 m
  [-8.5, -5.5, -2.5, 2.8].forEach((tz) => {
    const grp = new THREE.Group();
    [-0.18, 0.18].forEach((dy) => {
      [-0.18, 0.18].forEach((dz) => {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.05, 0.05), trussMat);
        bar.position.set(0, 7.2 + dy, tz + dz);
        grp.add(bar);
      });
    });
    for (let x = -6.4; x <= 6.4; x += 1.28) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.38, 0.38), trussMat);
      strut.position.set(x, 7.2, tz);
      grp.add(strut);
    }
    scene.add(grp);
  });

  // Floating Atmospheric Concert Haze/Dust Motes
  const hazeGeo = new THREE.BufferGeometry();
  const hazeVerts: number[] = [];
  for (let i = 0; i < 190; i++) {
    hazeVerts.push(
      -6.5 + ((i * 1.73) % 13),
      0.8 + ((i * 0.67) % 5.8),
      -8.0 + ((i * 2.11) % 26.0)
    );
  }
  hazeGeo.setAttribute('position', new THREE.Float32BufferAttribute(hazeVerts, 3));
  const hazePoints = new THREE.Points(
    hazeGeo,
    new THREE.PointsMaterial({
      color: 0xdbeafe,
      size: 0.08,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    })
  );
  scene.add(hazePoints);

  // Gobo Mirror-Ball Starry Speckles on Stone Walls
  const goboGeo = new THREE.BufferGeometry();
  const goboVerts: number[] = [];
  const goboCols: number[] = [];
  for (let i = 0; i < 420; i++) {
    const side = i % 2 === 0 ? -7.15 : 7.15;
    goboVerts.push(side, 0.8 + ((i * 0.37) % 4.8), -8.0 + ((i * 0.73) % 27.5));
    const isBlue = i % 3 === 0;
    goboCols.push(isBlue ? 0.5 : 1.0, isBlue ? 0.75 : 0.88, isBlue ? 1.0 : 0.55);
  }
  goboGeo.setAttribute('position', new THREE.Float32BufferAttribute(goboVerts, 3));
  goboGeo.setAttribute('color', new THREE.Float32BufferAttribute(goboCols, 3));
  const goboPoints = new THREE.Points(
    goboGeo,
    new THREE.PointsMaterial({ size: 0.15, vertexColors: true, transparent: true, opacity: 0.85 })
  );
  goboPoints.visible = false;
  scene.add(goboPoints);

  // DMX Moving Heads & Volumetric Cones
  const dmxLightsGroup = new THREE.Group();
  [
    { x: -4.5, z: 2.8, col: 0x3b82f6, tx: -2, tz: 9 },
    { x: 4.5, z: 2.8, col: 0x3b82f6, tx: 2, tz: 9 },
    { x: -2.2, z: -2.5, col: 0xff9f1c, tx: 0, tz: -4 },
    { x: 2.2, z: -2.5, col: 0xff9f1c, tx: 0, tz: -4 },
    { x: -5.0, z: 10.0, col: 0x3b82f6, tx: 0, tz: 15 },
    { x: 5.0, z: 10.0, col: 0xff9f1c, tx: 0, tz: 15 },
  ].forEach((sp) => {
    addBox(0.28, 0.22, 0.28, sp.x, 7.05, sp.z, blackSteelMat, dmxLightsGroup);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 8),
      new THREE.MeshBasicMaterial({ color: sp.col })
    );
    bulb.position.set(sp.x, 6.9, sp.z);
    dmxLightsGroup.add(bulb);

    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(2.7, 7.4, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: sp.col,
        transparent: true,
        opacity: 0.15,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    cone.position.set((sp.x + sp.tx) / 2, 3.45, (sp.z + sp.tz) / 2);
    cone.lookAt(sp.tx, 0, sp.tz);
    cone.rotateX(-Math.PI / 2);
    dmxLightsGroup.add(cone);
  });
  // PointLight #3 & #4
  const blueWash = new THREE.PointLight(0x2563eb, 2.8, 34, 1.4);
  blueWash.position.set(0, 6.5, 10);
  const amberWash = new THREE.PointLight(0xff9f1c, 2.2, 26, 1.4);
  amberWash.position.set(0, 6.2, -3);
  dmxLightsGroup.add(blueWash, amberWash);
  dmxLightsGroup.visible = false;
  scene.add(dmxLightsGroup);

  // Star Power Strobe Beams
  const starBeamsGroup = new THREE.Group();
  [-4, 0, 4].forEach((bx, idx) => {
    const beam = new THREE.Mesh(
      new THREE.ConeGeometry(3.2, 8.2, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: idx % 2 === 0 ? 0xffd166 : 0xea7af4,
        transparent: true,
        opacity: 0.2,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beam.position.set(bx, 3.8, 2.5);
    starBeamsGroup.add(beam);
  });
  starBeamsGroup.visible = false;
  scene.add(starBeamsGroup);

  // Blue Gradin + Illuminated LED Step Strips + Tubular Handrails + Rear Projection Window
  const gradinGroup = new THREE.Group();
  const blueSeatMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.38 });
  const stepLedMat = new THREE.MeshBasicMaterial({ color: 0x93c5fd });
  const seatGeo = new THREE.BoxGeometry(0.46, 0.46, 0.42);
  const seatPositions: Array<{ x: number; y: number; z: number }> = [];

  for (let rz = 3.0; rz <= 8.2; rz += 1.0) {
    for (let rx = -5.5; rx <= 5.5; rx += 0.65) {
      if (Math.abs(rx) < 0.7) continue;
      seatPositions.push({ x: rx, y: 0.35, z: rz });
    }
  }
  for (let tier = 0; tier < 9; tier++) {
    const tz = 10.2 + tier * 0.95;
    const ty = 0.28 * (tier + 1);
    addBox(5.8, ty, 0.95, -4.1, ty / 2, tz, blackSteelMat, gradinGroup);
    addBox(5.8, ty, 0.95, 4.1, ty / 2, tz, blackSteelMat, gradinGroup);
    // Subtle glowing blue LED stair-nosing along central aisle
    addBox(2.15, 0.03, 0.06, 0, ty + 0.015, tz - 0.44, stepLedMat, gradinGroup);
    for (let rx = -6.4; rx <= 6.4; rx += 0.65) {
      if (Math.abs(rx) < 1.25) continue;
      seatPositions.push({ x: rx, y: ty + 0.3, z: tz });
    }
  }
  addBox(14.0, 2.6, 1.8, 0, 1.3, 19.3, blackSteelMat, gradinGroup);
  addBox(14.0, 0.06, 0.06, 0, 3.6, 20.1, trussMat, gradinGroup);
  addBox(14.0, 0.06, 0.06, 0, 3.15, 20.1, trussMat, gradinGroup);
  // Tubular galvanized aisle handrails
  [-1.2, 1.2].forEach((hx) => {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 9.0, 8), trussMat);
    rail.position.set(hx, 2.05, 14.3);
    rail.rotation.x = Math.PI / 2 - 0.29;
    gradinGroup.add(rail);
  });
  // Rear Control Booth Window
  addBox(2.6, 1.35, 0.16, 0, 4.2, 20.08, frostedGlassMat, gradinGroup);
  addBox(2.75, 0.08, 0.2, 0, 3.5, 20.08, blackSteelMat, gradinGroup);

  const instSeats = new THREE.InstancedMesh(seatGeo, blueSeatMat, seatPositions.length);
  const dummy = new THREE.Object3D();
  seatPositions.forEach((sp, idx) => {
    dummy.position.set(sp.x, sp.y, sp.z);
    dummy.updateMatrix();
    instSeats.setMatrixAt(idx, dummy.matrix);
  });
  instSeats.instanceMatrix.needsUpdate = true;
  instSeats.computeBoundingSphere();
  gradinGroup.add(instSeats);
  scene.add(gradinGroup);

  // Standing 1,400 Crowd
  const standingCrowdGroup = new THREE.Group();
  const crowdHeadMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
  const crowdPositions: Array<{ x: number; y: number; z: number }> = [];
  for (let cz = 2.0; cz <= 16.0; cz += 1.35) {
    for (let cx = -6.0; cx <= 6.0; cx += 1.15) {
      crowdPositions.push({ x: cx + (Math.round(cz) % 2) * 0.35, y: 1.55, z: cz });
    }
  }
  const instCrowd = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.22, 8, 8),
    crowdHeadMat,
    crowdPositions.length
  );
  crowdPositions.forEach((cp, idx) => {
    dummy.position.set(cp.x, cp.y, cp.z);
    dummy.updateMatrix();
    instCrowd.setMatrixAt(idx, dummy.matrix);
  });
  instCrowd.instanceMatrix.needsUpdate = true;
  instCrowd.computeBoundingSphere();
  standingCrowdGroup.add(instCrowd);
  standingCrowdGroup.visible = false;
  scene.add(standingCrowdGroup);

  // FOH Mixing Desk
  const foh = new THREE.Group();
  foh.position.set(5.6, 0, 9.3);
  addBox(2.25, 1.05, 0.92, 0, 0.525, 0, blackSteelMat, foh);
  addBox(1.85, 0.14, 0.65, 0, 1.12, -0.04, trussMat, foh);
  addBox(0.6, 0.25, 0.04, -0.45, 1.24, -0.22, new THREE.MeshBasicMaterial({ color: 0x2ec4b6 }), foh);
  addBox(0.6, 0.25, 0.04, 0.45, 1.24, -0.22, new THREE.MeshBasicMaterial({ color: 0xff9f1c }), foh);
  scene.add(foh);

  // =================================================
  // B. BACKSTAGE & LOGES (75 m² + Loges 01-03)
  // =================================================
  addBox(15, 0.2, 7.8, 0, -0.1, -15.1, darkFloorMat, scene, true);
  addBox(15, 0.2, 7.8, 0, 4.2, -15.1, blackSteelMat, scene, true);
  addBox(15.2, 4.4, 0.4, 0, 2.2, -19.0, plainStoneMat, scene, true);
  addBox(0.4, 4.4, 7.8, -7.5, 2.2, -15.1, plainStoneMat, scene, true);
  for (let i = 0; i < 4; i++) {
    addBox(2.0, 0.25 * (i + 1), 0.5, -5.5, 0.125 * (i + 1), -12.8 + i * 0.5, woodMat);
  }
  addBox(1.4, 1.1, 0.9, -2.5, 0.55, -16.8, blackSteelMat);
  addBox(1.4, 1.1, 0.9, -0.8, 0.55, -16.8, blackSteelMat);
  // Leather Backstage Sofa + Vanity Mirror
  addBox(2.6, 0.8, 0.9, 4.2, 0.4, -17.5, new THREE.MeshStandardMaterial({ color: 0x6b1d32, roughness: 0.72 }));
  addBox(2.0, 1.1, 0.08, 4.2, 1.9, -18.7, frostedGlassMat);

  // =================================================
  // C. CAFÉ-MUSIQUE (173,5 m²) + TRUE CURVED BAR
  // =================================================
  addBox(12.2, 0.2, 18.0, 13.5, -0.1, 7.0, clubFloorMat, scene, true);
  addBox(12.2, 0.2, 18.0, 13.5, 5.0, 7.0, blackSteelMat, scene, true);
  for (let bx = 8.5; bx <= 18.5; bx += 2.5) {
    addBox(0.32, 0.36, 18.0, bx, 4.7, 7.0, barWoodMat);
  }

  // Café-Musique Stage (35,5 m², +0,65 m) with wood-plank floor, mini-truss & PAR cans
  addBox(6.2, 0.65, 5.0, 15.7, 0.325, 0.6, stageWoodMat, scene, true);
  addBox(1.6, 0.32, 0.6, 13.4, 0.16, 3.4, woodMat);
  addBox(0.55, 4.2, 4.8, 19.05, 2.75, 0.6, curtainMat);
  addBox(5.6, 0.16, 0.16, 15.7, 4.45, 2.7, trussMat);
  [13.7, 15.0, 16.4, 17.7].forEach((cx) => {
    addBox(0.2, 0.22, 0.26, cx, 4.28, 2.6, blackSteelMat);
    const parCone = new THREE.Mesh(
      new THREE.ConeGeometry(1.1, 3.6, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xff9f1c,
        transparent: true,
        opacity: 0.08,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    parCone.position.set(cx, 2.55, 1.5);
    parCone.rotation.x = 0.35;
    scene.add(parCone);
  });

  // True Curved Crescent Bar Counter (ExtrudeGeometry inside collider [9.5..15.0, 12.2..13.4])
  const barShape = new THREE.Shape();
  const barInnerR = 4.6;
  const barOuterR = 5.45;
  const aStart = -Math.PI * 0.67;
  const aEnd = -Math.PI * 0.33;
  barShape.absarc(0, 0, barOuterR, aStart, aEnd, false);
  barShape.absarc(0, 0, barInnerR, aEnd, aStart, true);
  barShape.closePath();

  const barBaseGeo = new THREE.ExtrudeGeometry(barShape, {
    depth: 1.12,
    bevelEnabled: false,
    curveSegments: 22,
  });
  barBaseGeo.rotateX(Math.PI / 2);
  const barBaseMesh = new THREE.Mesh(barBaseGeo, barWoodMat);
  barBaseMesh.position.set(12.2, 1.12, 17.85);
  scene.add(barBaseMesh);

  // Glossy Clearcoat Bar Top Counter
  const topShape = new THREE.Shape();
  topShape.absarc(0, 0, barOuterR + 0.12, aStart - 0.015, aEnd + 0.015, false);
  topShape.absarc(0, 0, barInnerR - 0.08, aEnd + 0.015, aStart - 0.015, true);
  topShape.closePath();
  const barTopGeo = new THREE.ExtrudeGeometry(topShape, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    curveSegments: 22,
  });
  barTopGeo.rotateX(Math.PI / 2);
  const barTopMesh = new THREE.Mesh(barTopGeo, lacquerBarTopMat);
  barTopMesh.position.set(12.2, 1.21, 17.85);
  scene.add(barTopMesh);

  // Warm Amber Bar Underglow + Hanging Edison Pendants
  const barLedMat = new THREE.MeshBasicMaterial({ color: 0xff9f1c });
  addBox(4.8, 0.06, 0.08, 12.2, 1.06, 12.42, barLedMat);
  [10.4, 11.6, 12.8, 14.0].forEach((px) => {
    addBox(0.03, 1.65, 0.03, px, 4.15, 12.45, blackSteelMat);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffd166 }));
    bulb.position.set(px, 3.28, 12.45);
    scene.add(bulb);
  });

  // Backlit Bottle Shelving + Instanced Glass Bottles
  addBox(4.8, 2.35, 0.42, 12.2, 1.4, 15.2, barWoodMat);
  addBox(4.5, 0.06, 0.3, 12.2, 1.7, 14.95, barLedMat);
  addBox(4.5, 0.06, 0.3, 12.2, 2.25, 14.95, barLedMat);
  const bottleMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.12,
    transmission: 0.45,
    transparent: true,
    opacity: 0.85,
  });
  const instBottles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.055, 0.06, 0.28, 8), bottleMat, 18);
  for (let b = 0; b < 18; b++) {
    const row = b < 9 ? 1.88 : 2.43;
    const bx = 10.2 + (b % 9) * 0.5;
    dummy.position.set(bx, row, 14.92);
    dummy.updateMatrix();
    instBottles.setMatrixAt(b, dummy.matrix);
  }
  instBottles.instanceMatrix.needsUpdate = true;
  scene.add(instBottles);

  // Chrome Barstools + Café Bistro Tables
  [10.0, 11.1, 12.2, 13.3, 14.4].forEach((sx) => {
    const stool = new THREE.Group();
    const arcZ = 11.75 + Math.abs(sx - 12.2) * 0.12;
    stool.position.set(sx, 0, arcZ);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 8), trussMat);
    post.position.y = 0.35;
    const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.09, 12), blackSteelMat);
    cushion.position.y = 0.72;
    stool.add(post, cushion);
    scene.add(stool);
  });
  [
    [9.8, 7.5],
    [16.5, 8.2],
  ].forEach(([tx, tz]) => {
    addBox(0.95, 0.06, 0.95, tx, 0.76, tz, lacquerBarTopMat);
    addBox(0.12, 0.74, 0.12, tx, 0.37, tz, blackSteelMat);
  });

  // South Wall + Posters + Arched Upper Factory Windows
  addBox(12.2, 5.4, 0.4, 13.5, 2.7, 16.0, plainStoneMat, scene, true);
  (
    [
      ['MOTÖRHEAD', '#b91c1c', 10.2],
      ['RUN DMC', '#d97706', 12.8],
      ['STROMAE', '#0f766e', 15.4],
    ] as const
  ).forEach(([t, c, px]) => {
    const pm = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 1.9),
      new THREE.MeshBasicMaterial({ map: makePosterTexture(t, c, maxAniso) })
    );
    pm.position.set(px, 2.5, 15.75);
    pm.rotation.y = Math.PI;
    scene.add(pm);
  });

  // East Facade (SAS 1 & 2 Entrance) + Cantilevered Emerald Awning + Tie-Rods + Glazed Doors
  addBox(0.4, 6.4, 7.6, 19.5, 3.2, 1.8, plainStoneMat, scene, true);
  addBox(0.4, 6.4, 6.6, 19.5, 3.2, 12.7, plainStoneMat, scene, true);
  addBox(0.4, 3.4, 3.8, 19.5, 4.7, 7.5, plainStoneMat, scene, true);

  // Cantilevered Emerald Steel & Glass Awning
  addBox(3.4, 0.14, 5.2, 21.2, 3.65, 7.5, emeraldAwningMat);
  addBox(3.5, 0.08, 5.3, 21.2, 3.76, 7.5, blackSteelMat);
  addBox(3.1, 0.04, 4.8, 21.2, 3.69, 7.5, frostedGlassMat);
  // Diagonal Tension Tie-Rods anchored into stone facade
  [5.4, 9.6].forEach((rz) => {
    addBox(0.14, 3.65, 0.14, 22.65, 1.825, rz, emeraldAwningMat);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 3.15, 8), trussMat);
    rod.position.set(21.1, 4.65, rz);
    rod.rotation.z = -0.95;
    scene.add(rod);
  });
  // Glazed SAS Door Frames flanking open passage
  addBox(0.16, 2.9, 0.45, 19.5, 1.45, 5.8, blackSteelMat);
  addBox(0.16, 2.9, 0.45, 19.5, 1.45, 9.2, blackSteelMat);
  addBox(0.12, 0.06, 4.4, 20.8, 3.55, 7.5, new THREE.MeshBasicMaterial({ color: 0xffd166 }));

  // Illuminated Facade Signage "L'USINE · SMAC ISTRES"
  const facadeSignTex = makeVenueSignTexture("L'USINE", 'SMAC ISTRES · DEPUIS 1998', '#ff9f1c', maxAniso);
  const signMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 1.15),
    new THREE.MeshBasicMaterial({ map: facadeSignTex })
  );
  signMesh.position.set(19.74, 4.8, 7.5);
  signMesh.rotation.y = Math.PI / 2;
  scene.add(signMesh);

  // Exterior Arched Glowing Factory Windows (East Stone Facade)
  [1.2, 12.8].forEach((wz) => {
    addBox(0.14, 2.1, 1.45, 19.68, 4.35, wz, blackSteelMat);
    addBox(0.08, 1.85, 1.2, 19.72, 4.35, wz, new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
  });

  // =================================================
  // D. MULTI-GABLED FACTORY ROOFLINE & INDUSTRIAL SMOKESTACKS
  // =================================================
  const zincRoofMat = new THREE.MeshStandardMaterial({
    color: 0x1b212c,
    roughness: 0.62,
    metalness: 0.35,
  });

  const makeGableMesh = (width: number, height: number, depth: number, mat: THREE.Material) => {
    const s = new THREE.Shape();
    s.moveTo(-width / 2, 0);
    s.lineTo(width / 2, 0);
    s.lineTo(0, height);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
    // Normalize UVs from meters to tiled stone scale so masonry bricks stay crisp
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * 0.14, uv.getY(i) * 0.14);
    }
    uv.needsUpdate = true;
    return new THREE.Mesh(geo, mat);
  };
  // Main Grande Salle Stone Gable (South & North roof peaks)
  const mainGable = makeGableMesh(15.2, 3.6, 31.6, plainStoneMat);
  mainGable.position.set(0, 6.4, -11.2);
  scene.add(mainGable);

  // Dark industrial zinc pitched roof panels over Grande Salle
  const mainSlopeW = Math.hypot(7.8, 3.6);
  const mainSlopeAngle = Math.atan2(3.6, 7.8);
  [-1, 1].forEach((side) => {
    const slope = new THREE.Mesh(new THREE.BoxGeometry(mainSlopeW, 0.18, 32.0), zincRoofMat);
    slope.position.set(side * 3.9, 6.4 + 1.85, 4.6);
    slope.rotation.z = -side * mainSlopeAngle;
    scene.add(slope);
  });

  // Café-Musique Wing Gable + Dark Zinc Roof Panels
  const clubGable = makeGableMesh(18.0, 2.8, 12.2, plainStoneMat);
  clubGable.rotation.y = Math.PI / 2;
  clubGable.position.set(7.5, 5.2, 7.0);
  scene.add(clubGable);

  const clubSlopeW = Math.hypot(9.2, 2.8);
  const clubSlopeAngle = Math.atan2(2.8, 9.2);
  [-1, 1].forEach((side) => {
    const slope = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.16, clubSlopeW), zincRoofMat);
    slope.position.set(13.6, 5.2 + 1.45, 7.0 + side * 4.55);
    slope.rotation.x = side * clubSlopeAngle;
    scene.add(slope);
  });

  // 2 Tall Industrial Brick/Stone Smokestacks of the 1998 Rassuen Fertilizer Factory
  [
    { x: -5.2, z: -13.5, h: 15.5 },
    { x: 18.0, z: -14.2, h: 14.2 },
  ].forEach((st) => {
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 1.05, st.h, 14), plainStoneMat);
    chimney.position.set(st.x, st.h / 2, st.z);
    scene.add(chimney);
    // Steel tension bands + crown lip
    [st.h * 0.45, st.h * 0.72, st.h - 0.3].forEach((ry) => {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.18, 14), blackSteelMat);
      band.position.set(st.x, ry, st.z);
      scene.add(band);
    });
  });

  // =================================================
  // E. STUDIOS NIV. 00 & ESCALIER -> NIVEAU 01 (+3,64m)
  // =================================================
  addBox(0.5, 5.0, 0.4, 7.75, 2.5, -2.0, plainStoneMat, scene, true);
  addBox(8.2, 5.0, 0.4, 15.5, 2.5, -2.0, plainStoneMat, scene, true);
  addBox(3.4, 2.2, 0.4, 9.7, 4.1, -2.0, plainStoneMat, scene, true);
  addBox(12.0, 0.2, 10.0, 13.5, -0.1, -7.0, darkFloorMat, scene, true);
  addBox(0.4, 8.0, 17.0, 19.5, 4.0, -10.5, plainStoneMat, scene, true);
  for (let s = 0; s < 14; s++) {
    const sy = ((s + 1) / 14) * 3.64;
    const sz = -3.8 - s * (7.7 / 14);
    addBox(2.6, sy, 0.62, 17.9, sy / 2, sz, woodMat);
  }
  addBox(0.2, 4.5, 8.0, 16.45, 2.25, -7.5, plainStoneMat, scene, true);
  addBox(12.0, 0.25, 7.5, 13.5, 3.52, -15.25, darkFloorMat, scene, true);
  addBox(12.0, 0.25, 7.5, 13.5, 7.2, -15.25, blackSteelMat, scene, true);
  addBox(12.2, 3.8, 0.4, 13.5, 5.4, -19.0, blackSteelMat, scene, true);

  // Studio 4 Red Indicator LED + XLR Crate & Studio 5 Synth Desk
  addBox(0.4, 0.14, 0.14, 11.0, 6.2, -16.2, new THREE.MeshBasicMaterial({ color: 0xff3358 }));
  addBox(0.95, 0.55, 0.68, 11.0, 3.92, -16.8, blackSteelMat);
  addBox(1.65, 0.9, 0.72, 15.0, 4.09, -16.8, blackSteelMat);
  addBox(
    1.25,
    0.08,
    0.45,
    15.0,
    4.58,
    -16.8,
    new THREE.MeshStandardMaterial({ color: 0x2ec4b6, emissive: 0x0f5e57 })
  );

  // =================================================
  // F. PARKING RN 569 (WET ASPHALT + STREETLAMPS + TOURBUS)
  // =================================================
  addBox(14.5, 0.2, 21.0, 26.8, -0.1, 7.5, parkingMat, scene, true);
  // White parking bay stripes & concrete curbs
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.85 });
  [-1.2, 6.0, 13.2].forEach((sz) => {
    addBox(3.4, 0.015, 0.14, 31.2, 0.01, sz, stripeMat);
  });
  addBox(0.28, 0.16, 19.0, 33.8, 0.08, 7.5, plainStoneMat);

  // 3 Illuminated Parking Streetlamps along RN 569 (clear of title camera sweep)
  [
    [34.2, -1.5],
    [34.2, 8.2],
    [34.8, 18.2],
  ].forEach(([lx, lz]) => {
    addBox(0.14, 5.6, 0.14, lx, 2.8, lz, blackSteelMat);
    addBox(1.2, 0.12, 0.22, lx - 0.55, 5.6, lz, blackSteelMat);
    const lampBulb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 0.2), new THREE.MeshBasicMaterial({ color: 0xffe4b5 }));
    lampBulb.position.set(lx - 0.95, 5.52, lz);
    scene.add(lampBulb);
    const lampCone = new THREE.Mesh(
      new THREE.ConeGeometry(2.6, 5.5, 14, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0.07,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    lampCone.position.set(lx - 0.95, 2.75, lz);
    scene.add(lampCone);
  });

  // Extended exterior ground plane so outdoor horizon never terminates in a void
  const outerGround = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 120),
    new THREE.MeshStandardMaterial({ color: 0x0c1018, roughness: 0.96 })
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.set(38, -0.22, 8);
  scene.add(outerGround);

  // Perimeter Mediterranean trees along RN 569 edge
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x163329, roughness: 0.85 });
  [
    [35.5, -4],
    [36.5, 4],
    [35.8, 12],
    [35.2, 19],
    [25.0, 19.5],
  ].forEach(([tx, tz]) => {
    const tree = new THREE.Group();
    tree.position.set(tx, -0.15, tz);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 2.2, 7), trunkMat);
    trunk.position.y = 1.1;
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.5, 0), leafMat);
    crown.position.y = 2.85;
    tree.add(trunk, crown);
    scene.add(tree);
  });

  // Composite Tourbus
  const bus = new THREE.Group();
  bus.position.set(28.7, 0, 2.6);
  const busBodyMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.32,
    metalness: 0.48,
  });
  const busStripeMat = new THREE.MeshStandardMaterial({
    color: 0xff9f1c,
    roughness: 0.25,
    metalness: 0.25,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.08,
    metalness: 0.85,
  });
  addBox(4.4, 2.4, 2.9, 0, 1.5, 0, busBodyMat, bus, true);
  addBox(4.46, 0.22, 2.96, 0, 1.35, 0, busStripeMat, bus);
  addBox(0.08, 1.1, 2.5, -2.2, 1.9, 0, glassMat, bus);
  addBox(1.8, 0.28, 1.4, 0.4, 2.84, 0, trussMat, bus);
  [27.2 - 28.7, 30.2 - 28.7].forEach((wx) => {
    [1.1 - 2.6, 4.1 - 2.6].forEach((wz) => {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.42, 0.28, 14),
        blackSteelMat
      );
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.42, wz);
      bus.add(wheel);
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.22, 0.3, 12),
        trussMat
      );
      hub.rotation.x = Math.PI / 2;
      hub.position.set(wx, 0.42, wz);
      bus.add(hub);
    });
  });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  addBox(0.1, 0.28, 0.42, -2.23, 0.85, -0.9, headMat, bus);
  addBox(0.1, 0.28, 0.42, -2.23, 0.85, 0.9, headMat, bus);
  scene.add(bus);

  // Night Sky Stars
  const starGeo = new THREE.BufferGeometry();
  const starVerts: number[] = [];
  for (let i = 0; i < 240; i++) {
    starVerts.push(
      14 + ((i * 19.3) % 44),
      12 + ((i * 7.7) % 16),
      -18 + ((i * 23.1) % 52)
    );
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starVerts, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.16 })));

  // =================================================
  // G. GTA-STYLE ARTICULATED PROTAGONIST ("LÉO")
  // =================================================
  const buildProtagonistRig = (): PlayerRig => {
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);

    const jacketMat = new THREE.MeshStandardMaterial({ color: 0x181b24, roughness: 0.48, metalness: 0.12 });
    const collarMat = new THREE.MeshStandardMaterial({ color: 0xff9f1c, roughness: 0.4 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.78 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xe2b296, roughness: 0.62 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x261c15, roughness: 0.8 });

    // Articulated Legs (pivot at hip y = 0.78)
    const makeLeg = (xOff: number) => {
      const legGrp = new THREE.Group();
      legGrp.position.set(xOff, 0.78, 0);
      addBox(0.17, 0.68, 0.19, 0, -0.34, 0, pantsMat, legGrp);
      addBox(0.18, 0.1, 0.25, 0, -0.73, -0.03, shoeMat, legGrp);
      body.add(legGrp);
      return legGrp;
    };
    const leftLeg = makeLeg(-0.11);
    const rightLeg = makeLeg(0.11);

    // Torso (bomber jacket + backstage pass lanyard)
    addBox(0.46, 0.6, 0.25, 0, 1.08, 0, jacketMat, body);
    addBox(0.32, 0.08, 0.26, 0, 1.38, 0, collarMat, body);
    addBox(0.12, 0.16, 0.02, 0.06, 1.04, -0.135, new THREE.MeshBasicMaterial({ color: 0x2ec4b6 }), body);

    // Articulated Arms (pivot at shoulder y = 1.34)
    const makeArm = (xOff: number) => {
      const armGrp = new THREE.Group();
      armGrp.position.set(xOff, 1.34, 0);
      addBox(0.13, 0.48, 0.14, 0, -0.24, 0, jacketMat, armGrp);
      addBox(0.11, 0.12, 0.11, 0, -0.52, 0, skinMat, armGrp);
      body.add(armGrp);
      return armGrp;
    };
    const leftArm = makeArm(-0.31);
    const rightArm = makeArm(0.31);

    // Head + Hair
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 12, 12), skinMat);
    head.position.set(0, 1.56, 0);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.172, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
    hair.position.set(0, 1.58, 0.02);
    body.add(head, hair);

    const shadow = addContactShadow(0, 0, 0, 0.46, root);
    scene.add(root);

    return { root, body, leftLeg, rightLeg, leftArm, rightArm, shadow };
  };

  const playerRig = buildProtagonistRig();

  // =================================================
  // H. 3D ARTICULATED NPCs & INTERACTABLE BADGES
  // =================================================
  const buildCharacter = (
    x: number,
    y: number,
    z: number,
    shirtCol: number,
    pantsCol: number,
    propType: 'guitar' | 'shades' | 'cap' | null
  ) => {
    const grp = new THREE.Group();
    const sMat = new THREE.MeshStandardMaterial({ color: shirtCol, roughness: 0.58 });
    const pMat = new THREE.MeshStandardMaterial({ color: pantsCol, roughness: 0.78 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6b89c, roughness: 0.65 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x11131a, roughness: 0.5 });

    [-0.12, 0.12].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.75, 0.18), pMat);
      leg.position.set(lx, 0.375, 0);
      grp.add(leg);
    });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.24), sMat);
    torso.position.set(0, 1.06, 0);
    grp.add(torso);

    [-0.31, 0.31].forEach((ax) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 0.14), sMat);
      arm.position.set(ax, 1.06, 0);
      grp.add(arm);
    });

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 10), skinMat);
    head.position.set(0, 1.56, 0);
    grp.add(head);

    if (propType === 'guitar') {
      const gBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.42, 0.07),
        new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.3 })
      );
      gBody.position.set(0.08, 0.95, 0.18);
      gBody.rotation.z = -0.5;
      grp.add(gBody);
      const gNeck = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.6, 0.04), darkMat);
      gNeck.position.set(-0.18, 1.22, 0.18);
      gNeck.rotation.z = -0.5;
      grp.add(gNeck);
    } else if (propType === 'shades') {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.08), darkMat);
      sh.position.set(0, 1.58, 0.14);
      grp.add(sh);
    } else if (propType === 'cap') {
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.09, 0.32),
        new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.6 })
      );
      cap.position.set(0, 1.7, 0.03);
      grp.add(cap);
    }

    grp.position.set(x, y, z);
    scene.add(grp);
    addContactShadow(x, y, z);
    return grp;
  };

  buildCharacter(23.6, 0.0, 11.2, 0xfbbf24, 0x1e293b, 'cap'); // Gérard
  buildCharacter(12.2, 0.0, 13.7, 0x2ec4b6, 0x111827, null); // Samira
  buildCharacter(15.5, 0.65, 0.5, 0xd62828, 0x1f2937, 'guitar'); // Kévin
  buildCharacter(3.2, 0.0, -15.5, 0x18181b, 0x111827, 'shades'); // Max Vane
  buildCharacter(5.6, 0.0, 10.1, 0x3b82f6, 0x1f2937, 'cap'); // Marco

  // Dynamic arriving audience
  const dynamicAudienceGroup = new THREE.Group();
  [
    [10.5, 9.2],
    [11.5, 8.6],
    [15.5, 6.8],
    [16.8, 9.5],
    [14.2, 5.2],
    [3.5, 7.5],
    [-3.2, 6.2],
  ].forEach(([ax, az]) => {
    const fan = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.25, 1.65, 8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 })
    );
    fan.position.set(ax, 0.825, az);
    dynamicAudienceGroup.add(fan);
  });
  scene.add(dynamicAudienceGroup);

  // Floating [E] badges
  const npcTags: NpcTag[] = [];
  interactables.forEach((it) => {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: makeFloatingBadge('[E]', it.accentHex ?? 0x2ec4b6) })
    );
    sp.position.set(it.x, it.y + 2.15, it.z);
    sp.scale.set(0.8, 0.34, 1);
    scene.add(sp);
    npcTags.push({ id: it.id, sprite: sp, baseY: it.y + 2.15 });
  });

  const dispose = () => {
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Sprite) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (!m) return;
          const std = m as THREE.MeshStandardMaterial;
          std.map?.dispose();
          std.roughnessMap?.dispose();
          m.dispose();
        });
      }
    });
    pbr.dispose();
    envRT.dispose();
  };

  return {
    scene,
    playerRig,
    cameraRayMeshes,
    dmxLightsGroup,
    starBeamsGroup,
    galaxyMesh,
    goboPoints,
    hazePoints,
    gradinGroup,
    standingCrowdGroup,
    dynamicAudienceGroup,
    torchLight,
    npcTags,
    dispose,
  };
}
