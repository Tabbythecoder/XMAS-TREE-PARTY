import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createUI, STYLE_META, GIFT_TYPES } from './ui.js';

const container = document.getElementById('scene-container');
const labelsLayer = document.getElementById('labels-layer');

// ---------------------------------------------------------------------------
// 1. Scene, Camera, Renderer, Controls
// ---------------------------------------------------------------------------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070b14);
scene.fog = new THREE.FogExp2(0x070b14, 0.024);

const camera = new THREE.PerspectiveCamera(
  45,
  window.innerWidth / window.innerHeight,
  0.1,
  140
);
camera.position.set(0, 4.5, 14.5);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
container.appendChild(renderer.domElement);

// Post-processing: subtle UnrealBloomPass (no white washout)
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.25, // strength
  0.3,  // radius
  0.92  // threshold
);
composer.addPass(bloomPass);

const outputPass = new OutputPass();
composer.addPass(outputPass);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 3.3, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.enablePan = false;
controls.minDistance = 6.5;
controls.maxDistance = 24;
controls.minPolarAngle = 0.25;
controls.maxPolarAngle = Math.PI * 0.49;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.42;

// Pause auto-rotate briefly while user drags
let userInteracting = false;
controls.addEventListener('start', () => {
  userInteracting = true;
  controls.autoRotate = false;
});
controls.addEventListener('end', () => {
  userInteracting = false;
  setTimeout(() => {
    if (!userInteracting) controls.autoRotate = true;
  }, 2800);
});

// ---------------------------------------------------------------------------
// 2. Lighting (Balanced Cozy Nordic Night — No White Washout)
// ---------------------------------------------------------------------------
const ambientLight = new THREE.AmbientLight(0x64748b, 0.75);
scene.add(ambientLight);

const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x3b2314, 0.65);
scene.add(hemiLight);

const mainDirLight = new THREE.DirectionalLight(0xfff7ed, 1.35);
mainDirLight.position.set(5, 11, 7);
scene.add(mainDirLight);

const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.75);
rimLight.position.set(-6, 6, -9);
scene.add(rimLight);

// Gentle warm PointLights inside the tree
[2.2, 4.4].forEach((yPos) => {
  const coreLight = new THREE.PointLight(0xfcd34d, 1.35, 9, 1.5);
  coreLight.position.set(0, yPos, 0);
  scene.add(coreLight);
});

const starLight = new THREE.PointLight(0xfcd34d, 1.5, 12, 1.5);
starLight.position.set(0, 6.45, 0);
scene.add(starLight);

// ---------------------------------------------------------------------------
// 3. Procedural Soft Glow Texture & Ground Stage
// ---------------------------------------------------------------------------
function createSoftGlowTexture(innerColor = 'rgba(255,255,255,1)', midColor = 'rgba(255,255,255,0.4)') {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.28, midColor);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

const glowTexture = createSoftGlowTexture();

// Soft round snow mound under the tree & gifts
function createGroundStage() {
  const points = [
    new THREE.Vector2(0, 0.12),
    new THREE.Vector2(1.4, 0.11),
    new THREE.Vector2(2.8, 0.08),
    new THREE.Vector2(3.85, 0.03),
    new THREE.Vector2(4.4, 0.0),
  ];
  const moundGeo = new THREE.LatheGeometry(points, 64);
  const moundMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.9,
    metalness: 0.02,
  });
  const mound = new THREE.Mesh(moundGeo, moundMat);
  mound.position.y = -0.02;
  scene.add(mound);

  const ringGeo = new THREE.RingGeometry(1.42, 1.46, 64);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfcd34d,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.095;
  scene.add(ring);
}
createGroundStage();

// ---------------------------------------------------------------------------
// 4. High-Detail 3D Christmas Tree (InstancedMesh Pine Needles + Bloom LEDs)
// ---------------------------------------------------------------------------
const treeGroup = new THREE.Group();
scene.add(treeGroup);

const TREE_BASE_Y = 1.38; // ~22% exposed trunk height above snowy base
const TREE_HEIGHT = 4.88; // Reaches y = 6.26 right up to the star
const TREE_BASE_RADIUS = 2.25;

// Subtle ambient shimmer particles around the tree
function createTreeParticles() {
  const count = 900;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);

  const palette = [
    new THREE.Color(0xfde047),
    new THREE.Color(0xfffbeb),
    new THREE.Color(0xa7f3d0),
    new THREE.Color(0xfb7185),
  ];

  for (let i = 0; i < count; i++) {
    const t = 1 - Math.sqrt(1 - Math.random());
    const y = TREE_BASE_Y + t * TREE_HEIGHT;
    const coneRadius = Math.max(0.22, TREE_BASE_RADIUS * Math.pow(1 - t, 0.9)) + 0.14;
    const angle = Math.random() * Math.PI * 2;
    const r = coneRadius * (0.85 + Math.random() * 0.25);

    positions[i * 3] = Math.cos(angle) * r;
    positions[i * 3 + 1] = y + (Math.random() - 0.5) * 0.18;
    positions[i * 3 + 2] = Math.sin(angle) * r;

    const color = palette[Math.floor(Math.random() * palette.length)];
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;

    sizes[i] = (7 + Math.random() * 7) * (1.0 - 0.5 * t);
    phases[i] = Math.random() * Math.PI * 2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uTexture: { value: glowTexture },
    },
    vertexShader: `
      attribute float aSize;
      attribute float aPhase;
      attribute vec3 aColor;
      varying vec3 vColor;
      varying float vAlpha;
      uniform float uTime;
      uniform float uPixelRatio;

      void main() {
        vColor = aColor;
        float twinkle = 0.55 + 0.45 * sin(uTime * 2.2 + aPhase);
        vAlpha = twinkle;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * twinkle * uPixelRatio * (10.0 / max(-mvPosition.z, 1.0));
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform sampler2D uTexture;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec4 tex = texture2D(uTexture, gl_PointCoord);
        if (tex.a < 0.02) discard;
        gl_FragColor = vec4(vColor, tex.a * vAlpha * 0.58);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  treeGroup.add(points);
  return material;
}

const treeShaderMat = createTreeParticles();

function createBarkTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#4a2e1b';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 320; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const h = 18 + Math.random() * 44;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(32, 18, 8, 0.55)' : 'rgba(104, 68, 38, 0.38)';
    ctx.lineWidth = 1.5 + Math.random() * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 4, y + h);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let ledBulbMesh = null;
let ledBulbBaseColors = [];
let ledBulbCount = 0;

function createNaturalPineBoughGeo(seed = 0) {
  // Smooth organic flattened pine bough pad (no sharp spikes)
  const geo = new THREE.SphereGeometry(0.36, 12, 10);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const wave =
      1 +
      0.14 * Math.sin(vx * 6.5 + seed) +
      0.12 * Math.cos(vz * 5.8 + seed * 1.4);
    pos.setXYZ(i, vx * wave * 1.25, vy * 0.42, vz * wave * 1.45);
  }
  geo.computeVertexNormals();
  return geo;
}

function createHighDetailPineTree() {
  const pineGroup = new THREE.Group();
  const barkTex = createBarkTexture();

  // 1. Textured Wood Trunk (#4A2E1B)
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: barkTex,
    roughness: 0.85,
    metalness: 0.04,
  });
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.27, 5.95, 16),
    trunkMat
  );
  trunk.position.y = 2.98;
  pineGroup.add(trunk);

  const rootFlare = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.4, 0.38, 16),
    trunkMat
  );
  rootFlare.position.y = 0.22;
  pineGroup.add(rootFlare);

  // 2. 10 Tiers of Natural Pine Branches with Snow-Dusted Top Layer
  const branchStemGeo = new THREE.CylinderGeometry(0.015, 0.042, 1, 6);
  branchStemGeo.translate(0, 0.5, 0);
  branchStemGeo.rotateX(Math.PI / 2);

  const boughGeo = createNaturalPineBoughGeo(1.2);
  const snowCapGeo = new THREE.SphereGeometry(0.28, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.48);
  snowCapGeo.scale(1.2, 0.25, 1.38);

  const pineMaterials = [
    new THREE.MeshStandardMaterial({ color: 0x143d29, roughness: 0.82, metalness: 0.04 }),
    new THREE.MeshStandardMaterial({ color: 0x1b4332, roughness: 0.82, metalness: 0.04 }),
  ];
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.85,
    metalness: 0.02,
  });

  const goldenAngle = 2.39996323;
  const tierCount = 10;
  const dummy = new THREE.Object3D();

  for (let tier = 0; tier < tierCount; tier++) {
    const t = tier / (tierCount - 1); // 0 (bottom) -> 1 (top)
    const y = TREE_BASE_Y + t * (TREE_HEIGHT - 0.18);
    const branchLength = 2.15 * (1 - t * 0.86);
    const branchesInTier = Math.max(5, Math.round(10 - t * 5));
    const droopPitch = 0.2 * (1 - t * 1.4);

    for (let b = 0; b < branchesInTier; b++) {
      const yaw =
        tier * goldenAngle +
        (b / branchesInTier) * Math.PI * 2 +
        (Math.random() - 0.5) * 0.1;

      const branchPivot = new THREE.Group();
      branchPivot.position.set(0, y, 0);
      branchPivot.rotation.y = yaw;
      branchPivot.rotation.x = droopPitch;

      const stem = new THREE.Mesh(branchStemGeo, trunkMat);
      stem.scale.set(1, 1, branchLength * 0.92);
      branchPivot.add(stem);

      // Layered soft pine boughs along the branch
      const clusterCount = t < 0.6 ? 4 : 3;
      for (let c = 0; c < clusterCount; c++) {
        const frac = (c + 1) / clusterCount;
        const boughMat = pineMaterials[(tier + c) % pineMaterials.length];
        const bough = new THREE.Mesh(boughGeo, boughMat);

        const bScale = (1.05 - frac * 0.3) * (1 - t * 0.52);
        bough.scale.set(bScale, bScale, bScale);
        bough.position.set(
          ((c % 2 === 0 ? 1 : -1) * 0.07) * (1 - t),
          0.02,
          branchLength * (0.25 + frac * 0.72)
        );
        bough.rotation.y = (c - 1) * 0.25;
        branchPivot.add(bough);

        // Thin natural snow dusting on the upper surface of outer boughs
        if (frac >= 0.55) {
          const snowCap = new THREE.Mesh(snowCapGeo, snowMat);
          snowCap.scale.setScalar(bScale * 0.92);
          snowCap.position.copy(bough.position);
          snowCap.position.y += 0.1 * bScale;
          snowCap.rotation.y = bough.rotation.y;
          branchPivot.add(snowCap);
        }
      }

      pineGroup.add(branchPivot);
    }
  }

  // Soft pine crown right under the top star
  const crownBough = new THREE.Mesh(boughGeo, pineMaterials[0]);
  crownBough.scale.set(0.55, 1.1, 0.55);
  crownBough.position.y = TREE_BASE_Y + TREE_HEIGHT - 0.15;
  pineGroup.add(crownBough);

  // 3. Golden Spiral Ribbon Garland
  const ribbonPoints = [];
  const ribbonTurns = 5.5;
  for (let i = 0; i <= 140; i++) {
    const t = i / 140;
    const y = TREE_BASE_Y + 0.08 + t * (TREE_HEIGHT - 0.2);
    const r = Math.max(0.18, TREE_BASE_RADIUS * (1 - t * 0.89)) + 0.04;
    const angle = t * Math.PI * 2 * ribbonTurns;
    ribbonPoints.push(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r));
  }
  const ribbonCurve = new THREE.CatmullRomCurve3(ribbonPoints);
  const ribbonGeo = new THREE.TubeGeometry(ribbonCurve, 140, 0.02, 6, false);
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: 0xfcd34d,
    emissive: 0x78350f,
    emissiveIntensity: 0.22,
    metalness: 0.85,
    roughness: 0.22,
  });
  pineGroup.add(new THREE.Mesh(ribbonGeo, ribbonMat));

  // 4. Spiral LED Garlands (Compact bulbs, warm gold #FCD34D)
  const bulbsPerStrand = 105;
  ledBulbCount = bulbsPerStrand * 2;
  const bulbGeo = new THREE.SphereGeometry(0.045, 10, 10);
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfcd34d,
    emissive: 0xfcd34d,
    emissiveIntensity: 1.45,
    roughness: 0.2,
    metalness: 0.1,
  });

  ledBulbMesh = new THREE.InstancedMesh(bulbGeo, bulbMat, ledBulbCount);
  ledBulbBaseColors = [];

  const cGold = new THREE.Color(0xfcd34d);
  const cWarmWhite = new THREE.Color(0xfffbeb);
  const cBurgundy = new THREE.Color(0x991b1b);

  let idx = 0;
  for (let strand = 0; strand < 2; strand++) {
    const strandPhase = strand * Math.PI;
    const turns = 6.0;
    for (let i = 0; i < bulbsPerStrand; i++) {
      const t = i / (bulbsPerStrand - 1);
      const y = TREE_BASE_Y + 0.06 + t * (TREE_HEIGHT - 0.16);
      const r = Math.max(0.16, TREE_BASE_RADIUS * (1 - t * 0.89)) + 0.08;
      const angle = t * Math.PI * 2 * turns + strandPhase;

      dummy.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      ledBulbMesh.setMatrixAt(idx, dummy.matrix);

      const baseCol = i % 8 === 0 ? cBurgundy : i % 4 === 0 ? cWarmWhite : cGold;
      ledBulbBaseColors.push(baseCol.clone());
      ledBulbMesh.setColorAt(idx, baseCol);
      idx++;
    }
  }
  ledBulbMesh.instanceMatrix.needsUpdate = true;
  if (ledBulbMesh.instanceColor) ledBulbMesh.instanceColor.needsUpdate = true;
  pineGroup.add(ledBulbMesh);

  // 5. Glossy Round Baubles (Burgundy #991B1B, Bronze Gold #D97706, Silver #CBD5E1)
  const baublePalette = [0x991b1b, 0xd97706, 0xcbd5e1];
  const baubleGeo = new THREE.SphereGeometry(0.105, 20, 20);
  for (let i = 0; i < 20; i++) {
    const t = 0.06 + (i / 20) * 0.8;
    const y = TREE_BASE_Y + t * (TREE_HEIGHT - 0.25);
    const r = Math.max(0.24, TREE_BASE_RADIUS * (1 - t * 0.88)) - 0.02;
    const angle = i * goldenAngle + 0.4;
    const col = baublePalette[i % baublePalette.length];

    const baubleMat = new THREE.MeshPhysicalMaterial({
      color: col,
      metalness: 0.85,
      roughness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
    });
    const bauble = new THREE.Mesh(baubleGeo, baubleMat);
    bauble.position.set(Math.cos(angle) * r, y - 0.06, Math.sin(angle) * r);
    pineGroup.add(bauble);
  }

  treeGroup.add(pineGroup);
}

createHighDetailPineTree();

// Top 3D Glowing Star (Crisp & Balanced)
function createTopStar() {
  const starGroup = new THREE.Group();
  starGroup.position.set(0, TREE_BASE_Y + TREE_HEIGHT + 0.2, 0);

  const shape = new THREE.Shape();
  const outerR = 0.34;
  const innerR = 0.14;
  const points = 5;

  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / points - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.07,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.025,
    bevelThickness: 0.025,
  });
  extrudeGeo.center();

  const starMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfcd34d,
    emissiveIntensity: 1.55,
    roughness: 0.2,
    metalness: 0.75,
  });

  const starMesh = new THREE.Mesh(extrudeGeo, starMat);
  starGroup.add(starMesh);

  treeGroup.add(starGroup);
  return starGroup;
}

const topStar = createTopStar();

// ---------------------------------------------------------------------------
// 5. Multi-Layered Parallax Snowfall
// ---------------------------------------------------------------------------
const snowLayers = [];

function createSnowLayer({ count, size, opacity, speedY, spreadX, spreadY }) {
  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * spreadX;
    positions[i * 3 + 1] = Math.random() * spreadY;
    positions[i * 3 + 2] = (Math.random() - 0.5) * spreadX;
    speeds[i] = speedY * (0.75 + Math.random() * 0.5);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const mat = new THREE.PointsMaterial({
    size,
    map: glowTexture,
    color: 0xe2e8f0,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geo, mat);
  scene.add(points);
  snowLayers.push({ points, speeds, spreadX, spreadY });
}

// 3 parallax depth layers
createSnowLayer({ count: 260, size: 0.22, opacity: 0.72, speedY: 0.9, spreadX: 22, spreadY: 16 });
createSnowLayer({ count: 380, size: 0.13, opacity: 0.48, speedY: 0.58, spreadX: 28, spreadY: 18 });
createSnowLayer({ count: 480, size: 0.08, opacity: 0.28, speedY: 0.35, spreadX: 36, spreadY: 20 });

// ---------------------------------------------------------------------------
// 6. 3D Gift Boxes (with Ribbons & Bows) & Hanging Ornaments
// ---------------------------------------------------------------------------
const giftsMap = new Map(); // id -> { gift, group, labelEl, anchorOffset, targetScale, isOrnament }
const interactiveMeshes = [];

const giftWrapTextures = new Map();

function createGiftWrapTexture(styleKey) {
  if (giftWrapTextures.has(styleKey)) return giftWrapTextures.get(styleKey);

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (styleKey === 'box-champagne') {
    ctx.fillStyle = '#d97706';
    ctx.fillRect(0, 0, 256, 256);
    // Diagonal warm ivory stripes
    ctx.strokeStyle = 'rgba(255, 251, 235, 0.28)';
    ctx.lineWidth = 10;
    for (let i = -256; i < 512; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 256, 256);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(253, 230, 138, 0.35)';
    for (let i = 0; i < 40; i++) {
      ctx.beginPath();
      ctx.arc(Math.random() * 256, Math.random() * 256, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (styleKey === 'box-emerald') {
    ctx.fillStyle = '#065f46';
    ctx.fillRect(0, 0, 256, 256);
    // Nordic tartan plaid
    ctx.fillStyle = 'rgba(16, 185, 129, 0.28)';
    for (let i = 0; i < 256; i += 48) {
      ctx.fillRect(i, 0, 18, 256);
      ctx.fillRect(0, i, 256, 18);
    }
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.38)';
    ctx.lineWidth = 2;
    for (let i = 24; i < 256; i += 48) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 256);
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
    }
  } else {
    // box-ruby: Crimson plaid + fine snowfall dots
    ctx.fillStyle = '#9f1239';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(244, 63, 94, 0.32)';
    for (let i = 0; i < 256; i += 44) {
      ctx.fillRect(i, 0, 16, 256);
      ctx.fillRect(0, i, 256, 16);
    }
    ctx.fillStyle = 'rgba(254, 243, 199, 0.48)';
    for (let i = 0; i < 45; i++) {
      ctx.beginPath();
      ctx.arc(Math.random() * 256, Math.random() * 256, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  giftWrapTextures.set(styleKey, tex);
  return tex;
}

const iconSpriteTextures = new Map();

function createGiftIconSprite(emoji, accentHex) {
  const cacheKey = `${emoji}-${accentHex}`;
  let tex = iconSpriteTextures.get(cacheKey);
  if (!tex) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    // Soft glowing circular badge
    const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 58);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.88)');
    grad.addColorStop(0.7, 'rgba(15, 23, 42, 0.65)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(64, 64, 58, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(64, 64, 42, 0, Math.PI * 2);
    ctx.stroke();

    ctx.font = '52px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, 64, 67);

    tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    iconSpriteTextures.set(cacheKey, tex);
  }

  const spriteMat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(spriteMat);
  sprite.scale.set(0.42, 0.42, 1);
  return sprite;
}

function createGiftBoxMesh(styleKey) {
  const palette = {
    'box-ruby': { box: 0xffffff, ribbon: 0xfde68a },
    'box-champagne': { box: 0xffffff, ribbon: 0xfffbeb },
    'box-emerald': { box: 0xffffff, ribbon: 0xfde68a },
  };
  const colors = palette[styleKey] || palette['box-ruby'];
  const wrapTexture = createGiftWrapTexture(styleKey);

  const group = new THREE.Group();
  const w = 0.54;
  const h = 0.45;
  const d = 0.54;

  const boxMat = new THREE.MeshStandardMaterial({
    color: colors.box,
    map: wrapTexture,
    roughness: 0.48,
    metalness: 0.14,
  });
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: colors.ribbon,
    emissive: colors.ribbon,
    emissiveIntensity: 0.22,
    roughness: 0.26,
    metalness: 0.68,
  });

  // Base box
  const baseGeo = new THREE.BoxGeometry(w, h, d);
  const baseMesh = new THREE.Mesh(baseGeo, boxMat);
  baseMesh.position.y = h / 2;
  group.add(baseMesh);

  // Lid
  const lidGeo = new THREE.BoxGeometry(w + 0.05, 0.1, d + 0.05);
  const lidMesh = new THREE.Mesh(lidGeo, boxMat);
  lidMesh.position.y = h + 0.02;
  group.add(lidMesh);

  // Cross ribbons
  const rib1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, h + 0.09, 0.08), ribbonMat);
  rib1.position.y = h / 2 + 0.02;
  group.add(rib1);

  const rib2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, h + 0.09, d + 0.06), ribbonMat);
  rib2.position.y = h / 2 + 0.02;
  group.add(rib2);

  // Bow loops on top
  const loopGeo = new THREE.TorusGeometry(0.09, 0.024, 10, 20);
  const loopL = new THREE.Mesh(loopGeo, ribbonMat);
  loopL.position.set(-0.08, h + 0.12, 0);
  loopL.rotation.set(Math.PI / 4, 0, Math.PI / 5);
  group.add(loopL);

  const loopR = new THREE.Mesh(loopGeo, ribbonMat);
  loopR.position.set(0.08, h + 0.12, 0);
  loopR.rotation.set(Math.PI / 4, 0, -Math.PI / 5);
  group.add(loopR);

  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 12), ribbonMat);
  knot.position.set(0, h + 0.1, 0);
  group.add(knot);

  return { group, labelY: h + 0.72, iconBaseY: h + 0.42 };
}

// 1. Procedural 3D Teddy Bear (Gấu bông)
function createTeddyBearModel() {
  const group = new THREE.Group();
  const furMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85, metalness: 0.02 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.8, metalness: 0.02 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.6 });
  const bowMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.15 });

  // Torso
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 16), furMat);
  torso.scale.set(1, 1.15, 0.9);
  torso.position.y = 0.22;
  group.add(torso);

  // Cream belly patch
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), creamMat);
  belly.scale.set(0.9, 1.05, 0.45);
  belly.position.set(0, 0.22, 0.12);
  group.add(belly);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 16), furMat);
  head.position.y = 0.48;
  group.add(head);

  // Ears
  const earGeo = new THREE.SphereGeometry(0.055, 12, 12);
  [-0.12, 0.12].forEach((x) => {
    const ear = new THREE.Mesh(earGeo, furMat);
    ear.position.set(x, 0.6, -0.01);
    group.add(ear);
  });

  // Cream Muzzle & Nose
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 12), creamMat);
  muzzle.scale.set(1.1, 0.85, 0.85);
  muzzle.position.set(0, 0.45, 0.13);
  group.add(muzzle);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), eyeMat);
  nose.position.set(0, 0.47, 0.185);
  group.add(nose);

  // Glossy Black Eyes
  const eyeGeo = new THREE.SphereGeometry(0.018, 10, 10);
  [-0.055, 0.055].forEach((x) => {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(x, 0.51, 0.135);
    group.add(eye);
  });

  // Arms & Legs
  const limbGeo = new THREE.SphereGeometry(0.065, 12, 12);
  [-0.18, 0.18].forEach((x) => {
    const arm = new THREE.Mesh(limbGeo, furMat);
    arm.scale.set(0.85, 1.35, 0.85);
    arm.position.set(x, 0.27, 0.04);
    arm.rotation.z = x < 0 ? 0.45 : -0.45;
    group.add(arm);

    const leg = new THREE.Mesh(limbGeo, furMat);
    leg.scale.set(0.95, 0.9, 1.35);
    leg.position.set(x * 0.65, 0.06, 0.12);
    group.add(leg);
  });

  // Red Bow Tie on chest
  const bowL = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.07, 8), bowMat);
  bowL.rotation.z = -Math.PI / 2;
  bowL.position.set(-0.035, 0.35, 0.16);
  group.add(bowL);

  const bowR = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.07, 8), bowMat);
  bowR.rotation.z = Math.PI / 2;
  bowR.position.set(0.035, 0.35, 0.16);
  group.add(bowR);

  return { group, labelY: 0.95, iconBaseY: 0.72 };
}

// 2. Procedural 3D Gamepad (Tay cầm chơi game)
function createGamepadModel() {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.35, metalness: 0.18 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.2 });

  // Center bridge
  const center = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.24), bodyMat);
  center.position.y = 0.16;
  center.rotation.x = -0.35;
  group.add(center);

  // Left & Right Ergonomic Grips
  const gripGeo = new THREE.CylinderGeometry(0.075, 0.055, 0.28, 14);
  [-0.21, 0.21].forEach((x) => {
    const grip = new THREE.Mesh(gripGeo, bodyMat);
    grip.position.set(x, 0.12, 0.06);
    grip.rotation.set(0.75, 0, x < 0 ? 0.22 : -0.22);
    group.add(grip);
  });

  // Cross D-pad on left
  const dpadH = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.025, 0.03), darkMat);
  dpadH.position.set(-0.13, 0.225, -0.01);
  dpadH.rotation.x = -0.35;
  group.add(dpadH);
  const dpadV = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.025, 0.09), darkMat);
  dpadV.position.set(-0.13, 0.225, -0.01);
  dpadV.rotation.x = -0.35;
  group.add(dpadV);

  // Analog thumbsticks
  const stickGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.03, 12);
  [-0.065, 0.065].forEach((x) => {
    const stick = new THREE.Mesh(stickGeo, darkMat);
    stick.position.set(x, 0.2, 0.055);
    stick.rotation.x = -0.35;
    group.add(stick);
  });

  // 4 Colored Action Buttons on right (Blue, Red, Yellow, Green)
  const btnGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.022, 10);
  const btns = [
    { dx: 0, dz: -0.038, color: 0x3b82f6 },
    { dx: 0.038, dz: 0, color: 0xef4444 },
    { dx: 0, dz: 0.038, color: 0x22c55e },
    { dx: -0.038, dz: 0, color: 0xeab308 },
  ];
  btns.forEach((b) => {
    const btn = new THREE.Mesh(
      btnGeo,
      new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.3, metalness: 0.2 })
    );
    btn.position.set(0.13 + b.dx, 0.225 - b.dz * 0.35, -0.01 + b.dz);
    btn.rotation.x = -0.35;
    group.add(btn);
  });

  return { group, labelY: 0.64, iconBaseY: 0.42 };
}

// 3. Procedural 3D Hot Cocoa Mug & Candy Cane (Cốc Socola nóng & Kẹo gậy)
function createCocoaMugModel() {
  const group = new THREE.Group();
  const mugMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.32, metalness: 0.1 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  const cocoaMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.25, metalness: 0.05 });

  // Mug body
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.155, 0.34, 20), mugMat);
  mug.position.y = 0.17;
  group.add(mug);

  // White decorative rim
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.018, 10, 24), whiteMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.34;
  group.add(rim);

  // Handle
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.022, 10, 18, Math.PI), mugMat);
  handle.rotation.z = -Math.PI / 2;
  handle.position.set(0.16, 0.18, 0);
  group.add(handle);

  // Hot cocoa surface
  const cocoa = new THREE.Mesh(new THREE.CircleGeometry(0.152, 20), cocoaMat);
  cocoa.rotation.x = -Math.PI / 2;
  cocoa.position.y = 0.31;
  group.add(cocoa);

  // Mini white marshmallows
  const marshGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.028, 10);
  [
    [-0.04, 0.04],
    [0.05, 0.02],
    [-0.01, -0.05],
    [0.06, -0.04],
  ].forEach(([mx, mz]) => {
    const marsh = new THREE.Mesh(marshGeo, whiteMat);
    marsh.position.set(mx, 0.322, mz);
    marsh.rotation.set(0.2, mx * 5, 0.15);
    group.add(marsh);
  });

  // Striped Candy Cane leaning out
  const caneCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.04, 0.22, 0),
    new THREE.Vector3(-0.08, 0.44, 0.02),
    new THREE.Vector3(-0.04, 0.52, 0.03),
    new THREE.Vector3(0.02, 0.5, 0.03),
  ]);
  const caneMat = new THREE.MeshStandardMaterial({ color: 0xfef2f2, emissive: 0xdc2626, emissiveIntensity: 0.25, roughness: 0.3 });
  const cane = new THREE.Mesh(new THREE.TubeGeometry(caneCurve, 20, 0.02, 8, false), caneMat);
  group.add(cane);

  return { group, labelY: 0.85, iconBaseY: 0.62 };
}

// 4. Procedural 3D Gingerbread House (Nhà bánh gừng)
function createGingerbreadHouseModel() {
  const group = new THREE.Group();
  const doughMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.82, metalness: 0.02 });
  const icingMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65, metalness: 0.02 });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xfcd34d,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.1,
    roughness: 0.2,
  });

  // House walls
  const walls = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.36), doughMat);
  walls.position.y = 0.14;
  group.add(walls);

  // Pitched roof (2 angled slabs with white snow icing)
  const roofSlabGeo = new THREE.BoxGeometry(0.32, 0.04, 0.42);
  [-1, 1].forEach((side) => {
    const roof = new THREE.Mesh(roofSlabGeo, icingMat);
    roof.position.set(side * 0.12, 0.34, 0);
    roof.rotation.z = side * -0.68;
    group.add(roof);
  });

  // Warm glowing window & door
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.02), doughMat);
  door.position.set(0, 0.08, 0.185);
  group.add(door);

  const winL = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.02), windowMat);
  winL.position.set(-0.12, 0.16, 0.185);
  group.add(winL);

  const winR = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.02), windowMat);
  winR.position.set(0.12, 0.16, 0.185);
  group.add(winR);

  // Candy gumdrops along roof ridge
  const candyColors = [0xef4444, 0x22c55e, 0xfcd34d];
  const candyGeo = new THREE.SphereGeometry(0.028, 10, 10);
  for (let i = 0; i < 4; i++) {
    const candy = new THREE.Mesh(
      candyGeo,
      new THREE.MeshStandardMaterial({ color: candyColors[i % candyColors.length], roughness: 0.3 })
    );
    candy.position.set(0, 0.44, -0.14 + i * 0.095);
    group.add(candy);
  }

  return { group, labelY: 0.78, iconBaseY: 0.56 };
}

function createOrnamentMesh(styleKey) {
  const isGold = styleKey === 'ornament-gold';
  const mainColor = isGold ? 0xfbbf24 : 0xf43f5e;
  const emissiveColor = isGold ? 0xd97706 : 0xbe123c;

  const group = new THREE.Group();

  const ballGeo = new THREE.SphereGeometry(0.19, 24, 24);
  const ballMat = new THREE.MeshStandardMaterial({
    color: mainColor,
    emissive: emissiveColor,
    emissiveIntensity: 0.48,
    roughness: 0.18,
    metalness: 0.72,
  });
  const ball = new THREE.Mesh(ballGeo, ballMat);
  group.add(ball);

  // Golden cap
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.055, 0.06, 12),
    new THREE.MeshStandardMaterial({ color: 0xfde68a, metalness: 0.85, roughness: 0.2 })
  );
  cap.position.y = 0.2;
  group.add(cap);

  // Soft glow aura
  const aura = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture,
      color: mainColor,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  aura.scale.set(0.9, 0.9, 1);
  group.add(aura);

  return { group, labelY: 0.58, iconBaseY: 0.36 };
}

let boxIndex = 0;
let ornamentIndex = 0;

function computeGiftPlacement(isOrnament) {
  const goldenAngle = 2.39996323; // ~137.5 deg for natural non-overlapping spiral
  if (isOrnament) {
    const idx = ornamentIndex++;
    const t = 0.2 + ((idx * 0.23) % 0.66); // height fraction on tree canopy
    const y = TREE_BASE_Y + t * TREE_HEIGHT;
    const r = TREE_BASE_RADIUS * Math.pow(1 - t, 0.92) + 0.16;
    const angle = idx * goldenAngle + 0.6;
    return {
      position: new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r),
      rotationY: -angle,
    };
  }

  const idx = boxIndex++;
  const ring = Math.floor(idx / 8);
  const radius = 1.95 + ring * 0.78 + (idx % 2) * 0.18;
  const angle = idx * goldenAngle;
  return {
    position: new THREE.Vector3(Math.cos(angle) * radius, 0.075, Math.sin(angle) * radius),
    rotationY: angle + Math.PI * 0.15,
  };
}

function createGiftModel(gift) {
  const type = gift.giftType || 'mystery';
  if (type === 'teddy') return createTeddyBearModel();
  if (type === 'gaming' || type === 'gamepad') return createGamepadModel();
  if (type === 'cocoa') return createCocoaMugModel();
  if (type === 'cookie' || type === 'gingerbread') return createGingerbreadHouseModel();
  return createGiftBoxMesh(gift.style);
}

function addGiftToScene(gift, { animatePop = false } = {}) {
  if (giftsMap.has(gift.id)) return;

  const meta = STYLE_META[gift.style] || STYLE_META['box-ruby'];
  const typeInfo = GIFT_TYPES[gift.giftType] || GIFT_TYPES.mystery;
  const isOrnament = meta.isOrnament;
  const { group, labelY, iconBaseY } = isOrnament
    ? createOrnamentMesh(gift.style)
    : createGiftModel(gift);

  // Floating 3D Icon Sprite above each gift/ornament
  const iconSprite = createGiftIconSprite(typeInfo.emoji, meta.color);
  iconSprite.position.set(0, iconBaseY, 0);
  group.add(iconSprite);

  const placement = computeGiftPlacement(isOrnament);
  group.position.copy(placement.position);
  group.rotation.y = placement.rotationY;
  group.userData.giftId = gift.id;

  // Tag all child meshes for raycasting
  group.traverse((child) => {
    if (child.isMesh) {
      child.userData.giftId = gift.id;
      interactiveMeshes.push(child);
    }
  });

  if (animatePop) {
    group.scale.setScalar(0.01);
  }

  // Ornaments rotate with the tree; gift boxes sit under the tree on the ground
  if (isOrnament) {
    treeGroup.add(group);
  } else {
    scene.add(group);
  }

  // Create Floating Name Label with Gift Icon
  const labelEl = document.createElement('button');
  labelEl.type = 'button';
  labelEl.className = 'gift-label';

  const iconSpan = document.createElement('span');
  iconSpan.textContent = typeInfo.emoji;
  iconSpan.style.fontSize = '12.5px';
  iconSpan.style.lineHeight = '1';

  const text = document.createElement('span');
  text.textContent = gift.sender;

  labelEl.appendChild(iconSpan);
  labelEl.appendChild(text);
  labelEl.addEventListener('click', () => handleGiftSelect(gift));
  labelsLayer.appendChild(labelEl);

  giftsMap.set(gift.id, {
    gift,
    group,
    iconSprite,
    iconBaseY,
    bobPhase: Math.random() * Math.PI * 2,
    labelEl,
    labelY,
    isOrnament,
    currentScale: animatePop ? 0.01 : 1,
    targetScale: 1,
  });

  if (animatePop) {
    const worldPos = new THREE.Vector3();
    group.getWorldPosition(worldPos);
    spawnFireworkBurst(worldPos.add(new THREE.Vector3(0, 0.35, 0)), meta.color);
  }
}

// ---------------------------------------------------------------------------
// 7. 3D Particle Firework Burst
// ---------------------------------------------------------------------------
const activeBursts = [];

function spawnFireworkBurst(origin, hexColor = '#FDE68A') {
  const count = 75;
  const positions = new Float32Array(count * 3);
  const velocities = [];

  for (let i = 0; i < count; i++) {
    positions[i * 3] = origin.x;
    positions[i * 3 + 1] = origin.y;
    positions[i * 3 + 2] = origin.z;

    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const speed = 1.6 + Math.random() * 2.4;

    velocities.push(
      new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta) * speed,
        Math.cos(phi) * speed + 0.8,
        Math.sin(phi) * Math.sin(theta) * speed
      )
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const mat = new THREE.PointsMaterial({
    size: 0.22,
    map: glowTexture,
    color: new THREE.Color(hexColor),
    transparent: true,
    opacity: 1,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geo, mat);
  scene.add(points);
  activeBursts.push({ points, velocities, age: 0, maxAge: 1.35 });
}

// ---------------------------------------------------------------------------
// 8. Raycasting (Click / Tap on 3D Gifts without interfering with OrbitControls)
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
  // Ignore drags
  if (Math.hypot(dx, dy) > 6) return;

  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(interactiveMeshes, false);
  if (hits.length > 0) {
    const giftId = hits[0].object.userData.giftId;
    const entry = giftsMap.get(giftId);
    if (entry) {
      handleGiftSelect(entry.gift);
    }
  }
});

// ---------------------------------------------------------------------------
// 9. UI & Socket.io Real-time Sync
// ---------------------------------------------------------------------------
let allGifts = [];
const socket = window.io();

const ui = createUI({
  onSubmitGift: (payload) =>
    new Promise((resolve) => {
      socket.emit('gift:create', payload, (res) => {
        resolve(res);
      });
    }),
  onSelectGiftFromList: (gift) => {
    handleGiftSelect(gift);
  },
});

function handleGiftSelect(gift) {
  const entry = giftsMap.get(gift.id);
  const meta = STYLE_META[gift.style] || STYLE_META['box-ruby'];
  if (entry) {
    const worldPos = new THREE.Vector3();
    entry.group.getWorldPosition(worldPos);
    spawnFireworkBurst(worldPos.add(new THREE.Vector3(0, 0.3, 0)), meta.color);
  }
  ui.openCardModal(gift);
}

socket.on('guests:count', (count) => {
  ui.updateGuestCount(count);
});

socket.on('gifts:init', (gifts) => {
  allGifts = Array.isArray(gifts) ? gifts : [];
  allGifts.forEach((gift) => addGiftToScene(gift, { animatePop: false }));
  ui.renderGiftsList(allGifts);
});

socket.on('gift:added', (gift) => {
  if (!gift || giftsMap.has(gift.id)) return;
  allGifts.push(gift);
  addGiftToScene(gift, { animatePop: true });
  ui.renderGiftsList(allGifts);
  ui.showToast(`✦ ${gift.sender} vừa đặt "${gift.giftName}" lên cây thông!`);
});

// ---------------------------------------------------------------------------
// 10. Animation Loop & Label Projection
// ---------------------------------------------------------------------------
const clock = new THREE.Clock();
const tempVec = new THREE.Vector3();

function updateFloatingLabels() {
  const width = window.innerWidth;
  const height = window.innerHeight;

  for (const entry of giftsMap.values()) {
    entry.group.getWorldPosition(tempVec);
    tempVec.y += entry.labelY;
    tempVec.project(camera);

    // Hide if behind camera
    if (tempVec.z > 1) {
      entry.labelEl.style.opacity = '0';
      entry.labelEl.style.pointerEvents = 'none';
      continue;
    }

    const x = (tempVec.x * 0.5 + 0.5) * width;
    const y = (-tempVec.y * 0.5 + 0.5) * height;

    entry.labelEl.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
    entry.labelEl.style.opacity = '1';
    entry.labelEl.style.pointerEvents = 'auto';
  }
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  // Update tree shader time & gentle rotation
  treeShaderMat.uniforms.uTime.value = elapsed;
  treeGroup.rotation.y += dt * 0.14;
  topStar.rotation.y = elapsed * 0.6;

  // Update parallax snow
  for (const layer of snowLayers) {
    const posAttr = layer.points.geometry.getAttribute('position');
    const arr = posAttr.array;
    for (let i = 0; i < layer.speeds.length; i++) {
      arr[i * 3 + 1] -= layer.speeds[i] * dt;
      arr[i * 3] += Math.sin(elapsed * 0.5 + i) * 0.0025;
      if (arr[i * 3 + 1] < -0.5) {
        arr[i * 3 + 1] = layer.spreadY;
        arr[i * 3] = (Math.random() - 0.5) * layer.spreadX;
      }
    }
    posAttr.needsUpdate = true;
  }

  // Smooth pop-in scale & gentle bobbing for 3D gift icon sprites
  for (const entry of giftsMap.values()) {
    if (entry.currentScale < entry.targetScale) {
      entry.currentScale = Math.min(entry.targetScale, entry.currentScale + dt * 3.2);
      const s = entry.currentScale;
      // Subtle overshoot feel
      const eased = 1 - Math.pow(1 - s, 3);
      entry.group.scale.setScalar(eased);
    }
    if (entry.iconSprite) {
      entry.iconSprite.position.y = entry.iconBaseY + Math.sin(elapsed * 2.2 + entry.bobPhase) * 0.045;
    }
  }

  // Update firework bursts
  for (let i = activeBursts.length - 1; i >= 0; i--) {
    const burst = activeBursts[i];
    burst.age += dt;
    const progress = burst.age / burst.maxAge;
    if (progress >= 1) {
      scene.remove(burst.points);
      burst.points.geometry.dispose();
      burst.points.material.dispose();
      activeBursts.splice(i, 1);
      continue;
    }

    const posAttr = burst.points.geometry.getAttribute('position');
    const arr = posAttr.array;
    for (let j = 0; j < burst.velocities.length; j++) {
      const v = burst.velocities[j];
      v.y -= 2.6 * dt; // gentle gravity
      v.multiplyScalar(0.985);
      arr[j * 3] += v.x * dt;
      arr[j * 3 + 1] += v.y * dt;
      arr[j * 3 + 2] += v.z * dt;
    }
    posAttr.needsUpdate = true;
    burst.points.material.opacity = 1 - progress;
  }

  // Gentle wave twinkle on spiral LED bulbs
  if (ledBulbMesh && ledBulbMesh.instanceColor) {
    const tempCol = new THREE.Color();
    for (let i = 0; i < ledBulbCount; i++) {
      const wave = 0.58 + 0.55 * Math.sin(elapsed * 2.6 + i * 0.35);
      tempCol.copy(ledBulbBaseColors[i]).multiplyScalar(wave);
      ledBulbMesh.setColorAt(i, tempCol);
    }
    ledBulbMesh.instanceColor.needsUpdate = true;
  }

  controls.update();
  updateFloatingLabels();
  composer.render();
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  composer.setSize(window.innerWidth, window.innerHeight);
  bloomPass.setSize(window.innerWidth, window.innerHeight);
  treeShaderMat.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio, 2);
});

animate();
