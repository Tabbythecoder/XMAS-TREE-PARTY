import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createUI, STYLE_META, GIFT_TYPES } from './ui.js';

const container = document.getElementById('scene-container');
const labelsLayer = document.getElementById('labels-layer');

// ---------------------------------------------------------------------------
// 1. Scene, Camera, Renderer, Post-Processing & Controls
// ---------------------------------------------------------------------------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070b14);
scene.fog = new THREE.FogExp2(0x070b14, 0.016);

const camera = new THREE.PerspectiveCamera(
  45,
  window.innerWidth / window.innerHeight,
  0.1,
  120
);
camera.position.set(0, 4.2, 13.5);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.appendChild(renderer.domElement);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.22, // subtle strength
  0.25, // radius
  0.92  // high threshold — keeps night sky deep and crisp
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 3.6, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.enablePan = false;
controls.minDistance = 6;
controls.maxDistance = 24;
controls.minPolarAngle = 0.22;
controls.maxPolarAngle = Math.PI / 2 - 0.03;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.38;

let userInteracting = false;
let autoRotateTimer = null;
controls.addEventListener('start', () => {
  userInteracting = true;
  controls.autoRotate = false;
  if (autoRotateTimer) clearTimeout(autoRotateTimer);
});
controls.addEventListener('end', () => {
  userInteracting = false;
  autoRotateTimer = setTimeout(() => {
    if (!userInteracting) controls.autoRotate = true;
  }, 2800);
});

// ---------------------------------------------------------------------------
// 2. Balanced Lighting (Crisp Pine Needles, Warm Glow, Zero White Washout)
// ---------------------------------------------------------------------------
const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x334155, 1.3);
scene.add(hemiLight);

const mainDirLight = new THREE.DirectionalLight(0xfff7ed, 1.8);
mainDirLight.position.set(6, 12, 8);
scene.add(mainDirLight);

const coolRimLight = new THREE.DirectionalLight(0x93c5fd, 0.55);
coolRimLight.position.set(-7, 7, -8);
scene.add(coolRimLight);

// Warm PointLights arranged around the tree so foliage and gifts catch warm highlights
const treeLights = [];
const treeLightPositions = [
  [2.4, 2.2, 2.4],
  [-2.4, 2.5, 2.0],
  [0, 4.3, -2.5],
  [0, 6.2, 1.6],
];
for (const [lx, ly, lz] of treeLightPositions) {
  const pl = new THREE.PointLight(0xfde68a, 1.45, 12, 1.4);
  pl.position.set(lx, ly, lz);
  scene.add(pl);
  treeLights.push(pl);
}

// ---------------------------------------------------------------------------
// 3. Textures & Cozy Nordic Snow Stage
// ---------------------------------------------------------------------------
function createSoftGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.28, 'rgba(253, 230, 138, 0.45)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const softGlowTex = createSoftGlowTexture();

function buildSnowStage() {
  const stageGroup = new THREE.Group();

  // Outer dark winter horizon floor
  const outerFloor = new THREE.Mesh(
    new THREE.CircleGeometry(65, 64),
    new THREE.MeshStandardMaterial({
      color: 0x0b1220,
      roughness: 0.95,
      metalness: 0.02,
    })
  );
  outerFloor.rotation.x = -Math.PI / 2;
  outerFloor.position.y = -0.04;
  stageGroup.add(outerFloor);

  // Main circular snow mound (flat top at y = 0 for tree, gifts & Figure)
  const moundGeo = new THREE.CylinderGeometry(8.2, 10.6, 0.28, 72);
  const moundMat = new THREE.MeshStandardMaterial({
    color: 0xdbe7f3,
    roughness: 0.92,
    metalness: 0.02,
  });
  const mound = new THREE.Mesh(moundGeo, moundMat);
  mound.position.y = -0.14;
  stageGroup.add(mound);

  // Soft snow rim ring
  const rimGeo = new THREE.RingGeometry(7.9, 8.4, 72);
  const rimMat = new THREE.MeshBasicMaterial({
    color: 0x94a3b8,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
  });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.005;
  stageGroup.add(rim);

  scene.add(stageGroup);
}

function buildNightSkyStars() {
  const count = 420;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const r = 42 + Math.random() * 28;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.44; // upper hemisphere only
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi) + 2;
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xe2e8f0,
    size: 0.22,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  scene.add(new THREE.Points(geo, mat));
}

// Multi-layered falling snow
const snowLayers = [];
function buildFallingSnow() {
  const configs = [
    { count: 550, size: 0.14, speedY: 0.85, opacity: 0.75, spread: 24 },
    { count: 400, size: 0.09, speedY: 0.55, opacity: 0.45, spread: 34 },
  ];

  for (const cfg of configs) {
    const positions = new Float32Array(cfg.count * 3);
    const phases = new Float32Array(cfg.count);
    for (let i = 0; i < cfg.count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * cfg.spread;
      positions[i * 3 + 1] = Math.random() * 16;
      positions[i * 3 + 2] = (Math.random() - 0.5) * cfg.spread;
      phases[i] = Math.random() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const mat = new THREE.PointsMaterial({
      color: 0xf8fafc,
      size: cfg.size,
      map: softGlowTex,
      transparent: true,
      opacity: cfg.opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const points = new THREE.Points(geo, mat);
    scene.add(points);
    snowLayers.push({ points, phases, speedY: cfg.speedY, spread: cfg.spread });
  }
}

buildSnowStage();
buildNightSkyStars();
buildFallingSnow();

// ---------------------------------------------------------------------------
// 4. GLTF Helpers & 3D Scan Christmas Tree + Champagne Fairy Lights
// ---------------------------------------------------------------------------
const gltfLoader = new GLTFLoader();

function normalizeModelToHeight(model, targetHeight) {
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  box.getSize(size);
  const scale = size.y > 0 ? targetHeight / size.y : 1;
  model.scale.multiplyScalar(scale);

  // Recompute bounds after scaling and seat base flush at y = 0, centered on X/Z
  model.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(model);
  const center = new THREE.Vector3();
  scaledBox.getCenter(center);

  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= scaledBox.min.y;
}

function tuneModelMaterials(root, roughness = 0.75, metalness = 0.05) {
  root.traverse((child) => {
    if (!child.isMesh) return;
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    for (const mat of materials) {
      if (!mat) continue;
      if (mat.map) {
        mat.map.colorSpace = THREE.SRGBColorSpace;
        mat.map.needsUpdate = true;
      }
      if (mat.emissiveMap) {
        mat.emissiveMap.colorSpace = THREE.SRGBColorSpace;
        mat.emissiveMap.needsUpdate = true;
      }
      if ('roughness' in mat) mat.roughness = roughness;
      if ('metalness' in mat) mat.metalness = metalness;
      mat.needsUpdate = true;
    }
  });
}

const ledBulbs = [];
function buildChampagneGarland(treeHeight = 7.5) {
  const garlandGroup = new THREE.Group();
  const turns = 6.2;
  const points = [];
  const steps = 160;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = 0.85 + t * (treeHeight - 1.35);
    const radius = 2.05 * (1 - t * 0.84) + 0.12;
    const angle = t * turns * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius));
  }

  const curve = new THREE.CatmullRomCurve3(points);
  const wireGeo = new THREE.TubeGeometry(curve, 140, 0.014, 6, false);
  const wireMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.8,
    metalness: 0.2,
  });
  garlandGroup.add(new THREE.Mesh(wireGeo, wireMat));

  const bulbGeo = new THREE.SphereGeometry(0.052, 10, 10);
  const bulbCount = 76;
  for (let i = 0; i < bulbCount; i++) {
    const t = i / (bulbCount - 1);
    const pos = curve.getPointAt(t);
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde68a,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.copy(pos);
    garlandGroup.add(bulb);

    ledBulbs.push({
      mesh: bulb,
      mat: bulbMat,
      phase: i * 0.47,
    });
  }

  scene.add(garlandGroup);
}

function loadChristmasTree() {
  gltfLoader.load(
    '/models/christmas_tree_3d_scan.glb',
    (gltf) => {
      const tree = gltf.scene;
      normalizeModelToHeight(tree, 7.5);
      tuneModelMaterials(tree, 0.75, 0.05);
      scene.add(tree);
      buildChampagneGarland(7.5);
    },
    undefined,
    (err) => {
      console.error('[3D] Failed to load christmas_tree_3d_scan.glb:', err);
    }
  );
}

loadChristmasTree();

// ---------------------------------------------------------------------------
// 5. Figure (Roblox DOORS) — Patrol & Easter Egg Interaction
// ---------------------------------------------------------------------------
const PATROL_RADIUS = 5.3;
const figureRoot = new THREE.Group();
figureRoot.position.set(PATROL_RADIUS, 0, 0);
scene.add(figureRoot);

let figureMixer = null;
let figureLoaded = false;
let figureAngle = 0;
let doorsBoostTimer = 0;
const DOORS_BOOST_DURATION = 6.2; // seconds for 1 fast lap

function loadFigureModel() {
  gltfLoader.load(
    '/models/figure_doors_roblox.glb',
    (gltf) => {
      const figure = gltf.scene;
      normalizeModelToHeight(figure, 2.4);
      tuneModelMaterials(figure, 0.68, 0.08);
      figureRoot.add(figure);

      if (gltf.animations && gltf.animations.length > 0) {
        figureMixer = new THREE.AnimationMixer(figure);
        for (const clip of gltf.animations) {
          const action = figureMixer.clipAction(clip);
          action.play();
        }
      }
      figureLoaded = true;
    },
    undefined,
    (err) => {
      console.error('[3D] Failed to load figure_doors_roblox.glb:', err);
    }
  );
}

loadFigureModel();

function triggerDoorsEasterEgg(reason = 'button') {
  if (doorsBoostTimer <= 0.2) {
    const msg =
      reason === 'gift'
        ? '👁️ Figure đã nghe thấy tiếng mở hộp quà...'
        : '👁️ Figure đã nghe thấy tiếng động! Đang chạy quanh cây...';
    ui.showToast(msg);
  }
  doorsBoostTimer = DOORS_BOOST_DURATION;
}

// ---------------------------------------------------------------------------
// 6. Patterned 3D Gift Boxes & Floating Icon Labels
// ---------------------------------------------------------------------------
function createGiftPaperTexture(baseHex, accentHex, pattern = 'stripes') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = accentHex;
  ctx.strokeStyle = accentHex;

  if (pattern === 'stripes') {
    ctx.globalAlpha = 0.22;
    for (let i = -256; i < 512; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 256, 256);
      ctx.lineWidth = 10;
      ctx.stroke();
    }
  } else if (pattern === 'dots') {
    ctx.globalAlpha = 0.28;
    for (let y = 16; y < 256; y += 36) {
      for (let x = 16; x < 256; x += 36) {
        const offsetX = (Math.floor(y / 36) % 2) * 18;
        ctx.beginPath();
        ctx.arc((x + offsetX) % 256, y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    // Nordic plaid
    ctx.globalAlpha = 0.18;
    for (let i = 0; i < 256; i += 42) {
      ctx.fillRect(i, 0, 12, 256);
      ctx.fillRect(0, i, 256, 12);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

const GIFT_STYLE_CONFIG = {
  'box-ruby': { base: '#9f1239', accent: '#fda4af', ribbon: '#fde68a', pattern: 'plaid' },
  'box-champagne': { base: '#b45309', accent: '#fef3c7', ribbon: '#f43f5e', pattern: 'stripes' },
  'box-emerald': { base: '#065f46', accent: '#a7f3d0', ribbon: '#fde68a', pattern: 'dots' },
  'ornament-gold': { base: '#92400e', accent: '#fde68a', ribbon: '#fffbeb', pattern: 'dots' },
  'ornament-crimson': { base: '#881337', accent: '#fecdd3', ribbon: '#fde68a', pattern: 'stripes' },
};

const paperTextureCache = new Map();
function getPaperTexture(styleKey) {
  if (!paperTextureCache.has(styleKey)) {
    const cfg = GIFT_STYLE_CONFIG[styleKey] || GIFT_STYLE_CONFIG['box-ruby'];
    paperTextureCache.set(styleKey, createGiftPaperTexture(cfg.base, cfg.accent, cfg.pattern));
  }
  return paperTextureCache.get(styleKey);
}

const giftMeshes = [];
const giftEntries = [];
const giftIdSet = new Set();

function computeGiftPosition(index) {
  // Two neat inner rings (r = 2.35 and r = 3.25) well inside Figure's patrol radius (5.3)
  const innerCapacity = 8;
  if (index < innerCapacity) {
    const angle = (index / innerCapacity) * Math.PI * 2 + 0.3;
    return { x: Math.cos(angle) * 2.35, z: Math.sin(angle) * 2.35, rotY: -angle + 0.4 };
  }
  const outerIdx = index - innerCapacity;
  const ringSlotCount = 12;
  const ringNumber = Math.floor(outerIdx / ringSlotCount);
  const slotInRing = outerIdx % ringSlotCount;
  const radius = 3.25 + ringNumber * 0.72;
  const angle = (slotInRing / ringSlotCount) * Math.PI * 2 + ringNumber * 0.25;
  return { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius, rotY: -angle };
}

function createGiftBoxMesh(gift, index) {
  const styleCfg = GIFT_STYLE_CONFIG[gift.style] || GIFT_STYLE_CONFIG['box-ruby'];
  const group = new THREE.Group();

  const w = 0.56 + (index % 3) * 0.08;
  const h = 0.44 + ((index + 1) % 3) * 0.08;
  const d = 0.54 + ((index + 2) % 3) * 0.07;

  const boxGeo = new THREE.BoxGeometry(w, h, d);
  const boxMat = new THREE.MeshStandardMaterial({
    map: getPaperTexture(gift.style),
    roughness: 0.62,
    metalness: 0.05,
  });
  const boxMesh = new THREE.Mesh(boxGeo, boxMat);
  boxMesh.position.y = h / 2;
  boxMesh.userData.gift = gift;
  group.add(boxMesh);
  giftMeshes.push(boxMesh);

  // Lid slightly wider for tactile detail
  const lidGeo = new THREE.BoxGeometry(w + 0.04, 0.08, d + 0.04);
  const lidMesh = new THREE.Mesh(lidGeo, boxMat);
  lidMesh.position.y = h - 0.02;
  lidMesh.userData.gift = gift;
  group.add(lidMesh);
  giftMeshes.push(lidMesh);

  // Raised Satin Ribbons
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: styleCfg.ribbon,
    roughness: 0.32,
    metalness: 0.28,
  });

  const ribbonX = new THREE.Mesh(new THREE.BoxGeometry(w + 0.055, h + 0.05, 0.09), ribbonMat);
  ribbonX.position.y = h / 2 + 0.01;
  ribbonX.userData.gift = gift;
  group.add(ribbonX);
  giftMeshes.push(ribbonX);

  const ribbonZ = new THREE.Mesh(new THREE.BoxGeometry(0.09, h + 0.05, d + 0.055), ribbonMat);
  ribbonZ.position.y = h / 2 + 0.01;
  ribbonZ.userData.gift = gift;
  group.add(ribbonZ);
  giftMeshes.push(ribbonZ);

  // 3D Bow Loops on top
  const bowGeo = new THREE.TorusGeometry(0.09, 0.026, 8, 18);
  const bowLeft = new THREE.Mesh(bowGeo, ribbonMat);
  bowLeft.position.set(-0.08, h + 0.08, 0);
  bowLeft.rotation.y = Math.PI / 5;
  bowLeft.rotation.x = Math.PI / 3;
  group.add(bowLeft);

  const bowRight = new THREE.Mesh(bowGeo, ribbonMat);
  bowRight.position.set(0.08, h + 0.08, 0);
  bowRight.rotation.y = -Math.PI / 5;
  bowRight.rotation.x = Math.PI / 3;
  group.add(bowRight);

  const pos = computeGiftPosition(index);
  group.position.set(pos.x, 0, pos.z);
  group.rotation.y = pos.rotY;
  scene.add(group);

  // Floating Label with Icon + Sender Name
  const typeInfo = GIFT_TYPES[gift.giftType] || GIFT_TYPES.mystery;
  const meta = STYLE_META[gift.style] || STYLE_META['box-ruby'];

  const labelEl = document.createElement('button');
  labelEl.type = 'button';
  labelEl.className = 'gift-label';
  labelEl.title = `${typeInfo.emoji} ${gift.giftName} — ${gift.sender}`;

  const emojiSpan = document.createElement('span');
  emojiSpan.className = 'gift-label-emoji';
  emojiSpan.textContent = typeInfo.emoji;

  const nameSpan = document.createElement('span');
  nameSpan.className = 'gift-label-name';
  nameSpan.textContent = gift.sender;

  const dotSpan = document.createElement('span');
  dotSpan.className = 'gift-label-dot';
  dotSpan.style.backgroundColor = meta.color;

  labelEl.appendChild(emojiSpan);
  labelEl.appendChild(nameSpan);
  labelEl.appendChild(dotSpan);

  labelEl.addEventListener('click', (e) => {
    e.stopPropagation();
    focusGiftAndOpenCard(gift, group.position);
  });

  labelsLayer.appendChild(labelEl);

  giftEntries.push({
    gift,
    group,
    anchorOffsetY: h + 0.42,
    labelEl,
    baseY: 0,
    spawnPhase: index * 0.7,
  });
}

function addGiftToScene(gift, isNewLive = false) {
  if (!gift || giftIdSet.has(gift.id)) return;
  giftIdSet.add(gift.id);
  const index = giftEntries.length;
  createGiftBoxMesh(gift, index);

  if (isNewLive) {
    triggerDoorsEasterEgg('gift');
  }
}

function focusGiftAndOpenCard(gift, worldPos) {
  if (worldPos) {
    controls.autoRotate = false;
  }
  ui.openCardModal(gift);
}

// ---------------------------------------------------------------------------
// 7. Raycasting for 3D Gift Clicks (Distinguish Click vs Orbit Drag)
// ---------------------------------------------------------------------------
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pointerDownPos = { x: 0, y: 0 };

renderer.domElement.addEventListener('pointerdown', (e) => {
  pointerDownPos = { x: e.clientX, y: e.clientY };
});

renderer.domElement.addEventListener('pointerup', (e) => {
  const dx = e.clientX - pointerDownPos.x;
  const dy = e.clientY - pointerDownPos.y;
  if (Math.hypot(dx, dy) > 6) return;

  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(giftMeshes, false);
  if (hits.length > 0) {
    const gift = hits[0].object.userData?.gift;
    if (gift) {
      ui.openCardModal(gift);
    }
  }
});

// ---------------------------------------------------------------------------
// 8. UI & Socket.io Real-Time Sync
// ---------------------------------------------------------------------------
let allGifts = [];
const socket = io();

const ui = createUI({
  onSubmitGift: (payload) =>
    new Promise((resolve) => {
      socket.emit('gift:create', payload, (res) => {
        resolve(res);
      });
    }),
  onSelectGiftFromList: (gift) => {
    const entry = giftEntries.find((item) => item.gift.id === gift.id);
    focusGiftAndOpenCard(gift, entry?.group.position);
  },
  onTriggerDoorsNoise: () => {
    triggerDoorsEasterEgg('button');
  },
});

socket.on('guests:count', (count) => {
  ui.updateGuestCount(count);
});

socket.on('gifts:init', (gifts) => {
  allGifts = Array.isArray(gifts) ? gifts : [];
  for (const gift of allGifts) {
    addGiftToScene(gift, false);
  }
  ui.renderGiftsList(allGifts);
});

socket.on('gift:added', (gift) => {
  if (!gift) return;
  if (!allGifts.some((g) => g.id === gift.id)) {
    allGifts.push(gift);
  }
  addGiftToScene(gift, true);
  ui.renderGiftsList(allGifts);
  const typeInfo = GIFT_TYPES[gift.giftType] || GIFT_TYPES.mystery;
  ui.showToast(`${typeInfo.emoji} ${gift.sender} vừa đặt "${gift.giftName}" dưới gốc thông!`);
});

// ---------------------------------------------------------------------------
// 9. Animation Loop & Floating Label Projection
// ---------------------------------------------------------------------------
const clock = new THREE.Clock();
const projVec = new THREE.Vector3();
const lookTarget = new THREE.Vector3();

function updateLabels() {
  const width = window.innerWidth;
  const height = window.innerHeight;

  for (const entry of giftEntries) {
    projVec.copy(entry.group.position);
    projVec.y += entry.anchorOffsetY;
    projVec.project(camera);

    const isBehind = projVec.z > 1 || projVec.z < -1;
    if (isBehind) {
      entry.labelEl.style.opacity = '0';
      entry.labelEl.style.pointerEvents = 'none';
      continue;
    }

    const x = (projVec.x * 0.5 + 0.5) * width;
    const y = (-projVec.y * 0.5 + 0.5) * height;

    entry.labelEl.style.opacity = '1';
    entry.labelEl.style.pointerEvents = 'auto';
    entry.labelEl.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -100%)`;
  }
}

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.1);
  const elapsed = clock.elapsedTime;

  // 1. Update Falling Snow
  for (const layer of snowLayers) {
    const posAttr = layer.points.geometry.getAttribute('position');
    const arr = posAttr.array;
    const count = layer.phases.length;
    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      arr[idx + 1] -= layer.speedY * delta;
      arr[idx] += Math.sin(elapsed * 0.8 + layer.phases[i]) * 0.18 * delta;
      if (arr[idx + 1] < 0) {
        arr[idx + 1] = 16;
        arr[idx] = (Math.random() - 0.5) * layer.spread;
        arr[idx + 2] = (Math.random() - 0.5) * layer.spread;
      }
    }
    posAttr.needsUpdate = true;
  }

  // 2. Update Champagne LED Garland & Tree Lights (pulse warmly during DOORS Easter Egg)
  const isDoorsActive = doorsBoostTimer > 0;
  for (const bulb of ledBulbs) {
    if (isDoorsActive) {
      const flash = 0.7 + 1.8 * Math.abs(Math.sin(elapsed * 9.5 + bulb.phase));
      bulb.mat.emissiveIntensity = flash;
    } else {
      bulb.mat.emissiveIntensity = 1.15 + 0.55 * Math.sin(elapsed * 2.1 + bulb.phase);
    }
  }
  for (let i = 0; i < treeLights.length; i++) {
    treeLights[i].intensity = isDoorsActive
      ? 1.15 + 0.95 * Math.abs(Math.sin(elapsed * 8 + i))
      : 1.45 + 0.12 * Math.sin(elapsed * 1.5 + i);
  }

  // 3. Update Figure (Roblox DOORS) Patrol + AnimationMixer
  if (figureLoaded) {
    if (doorsBoostTimer > 0) {
      doorsBoostTimer = Math.max(0, doorsBoostTimer - delta);
    }
    const angularSpeed = doorsBoostTimer > 0 ? 1.12 : 0.24;
    const animSpeed = doorsBoostTimer > 0 ? 2.1 : 1.0;

    if (figureMixer) {
      figureMixer.timeScale = animSpeed;
      figureMixer.update(delta);
    }

    figureAngle += angularSpeed * delta;
    const fx = Math.cos(figureAngle) * PATROL_RADIUS;
    const fz = Math.sin(figureAngle) * PATROL_RADIUS;
    figureRoot.position.set(fx, 0, fz);

    // Face forward along circular tangent
    const nextAngle = figureAngle + 0.06;
    lookTarget.set(
      Math.cos(nextAngle) * PATROL_RADIUS,
      0,
      Math.sin(nextAngle) * PATROL_RADIUS
    );
    figureRoot.lookAt(lookTarget);
  }

  controls.update();
  composer.render();
  updateLabels();
}

animate();

// ---------------------------------------------------------------------------
// 10. Responsive Resize
// ---------------------------------------------------------------------------
window.addEventListener('resize', () => {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  composer.setSize(width, height);
  bloomPass.setSize(width, height);
});
