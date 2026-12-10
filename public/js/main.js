import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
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
camera.position.set(0, 3.8, 11.8);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 2.75, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.enablePan = false;
controls.minDistance = 5.2;
controls.maxDistance = 19;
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
// 2. Lighting (Cozy Nordic Winter Night)
// ---------------------------------------------------------------------------
const ambientLight = new THREE.AmbientLight(0x94a3b8, 0.75);
scene.add(ambientLight);

const starLight = new THREE.PointLight(0xfde68a, 3.2, 22, 1.5);
starLight.position.set(0, 6.6, 0);
scene.add(starLight);

const warmCoreLight = new THREE.PointLight(0xf59e0b, 1.8, 12, 1.6);
warmCoreLight.position.set(0, 2.4, 0);
scene.add(warmCoreLight);

const moonLight = new THREE.DirectionalLight(0xcbd5e1, 0.95);
moonLight.position.set(-6, 10, 7);
scene.add(moonLight);

const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.35);
rimLight.position.set(7, 5, -8);
scene.add(rimLight);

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

// Subtle snowy ground disc under the tree
function createGroundStage() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(256, 256, 16, 256, 256, 256);
  grad.addColorStop(0, 'rgba(30, 41, 59, 0.85)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.55)');
  grad.addColorStop(1, 'rgba(7, 11, 20, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(canvas);
  const geo = new THREE.CircleGeometry(6.5, 64);
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    transparent: true,
    roughness: 0.92,
    metalness: 0.05,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0;
  scene.add(mesh);

  // Subtle warm golden ring around base
  const ringGeo = new THREE.RingGeometry(1.48, 1.52, 64);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfde68a,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.01;
  scene.add(ring);
}
createGroundStage();

// ---------------------------------------------------------------------------
// 4. Artistic 3D Spiral Christmas Tree + Top Star
// ---------------------------------------------------------------------------
const treeGroup = new THREE.Group();
scene.add(treeGroup);

const TREE_HEIGHT = 6.0;
const TREE_BASE_Y = 0.35;
const TREE_BASE_RADIUS = 2.35;

function createTreeParticles() {
  const count = 3400;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);

  const palette = [
    new THREE.Color(0xfde68a), // Champagne Gold
    new THREE.Color(0xfde68a), // Champagne Gold (weighted)
    new THREE.Color(0x10b981), // Deep Pine Emerald
    new THREE.Color(0x10b981), // Deep Pine Emerald (weighted)
    new THREE.Color(0x059669), // Rich Pine
    new THREE.Color(0xf43f5e), // Ruby Red
    new THREE.Color(0xfffbeb), // Warm Ivory Spark
  ];

  const spiralTurns = 11.5;

  for (let i = 0; i < count; i++) {
    const t = i / count; // 0 (bottom) -> 1 (top)
    // Slight curve so bottom is fuller
    const y = TREE_BASE_Y + t * TREE_HEIGHT;
    const coneRadius = TREE_BASE_RADIUS * Math.pow(1 - t, 0.92);

    // Multi-strand spiral + organic scatter
    const strandOffset = (i % 3) * ((Math.PI * 2) / 3);
    const angle = t * Math.PI * 2 * spiralTurns + strandOffset + (Math.random() - 0.5) * 0.55;
    const radialJitter = coneRadius * (0.72 + Math.random() * 0.34);

    positions[i * 3] = Math.cos(angle) * radialJitter;
    positions[i * 3 + 1] = y + (Math.random() - 0.5) * 0.14;
    positions[i * 3 + 2] = Math.sin(angle) * radialJitter;

    const color = palette[Math.floor(Math.random() * palette.length)];
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;

    sizes[i] = 14 + Math.random() * 20;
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
        float twinkle = 0.68 + 0.32 * sin(uTime * 2.1 + aPhase);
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
        gl_FragColor = vec4(vColor, tex.a * vAlpha * 0.92);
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

// ---------------------------------------------------------------------------
// 4b. Solid 3D Christmas Tree Core (Trunk, 5 Foliage Tiers, Garland & Baubles)
// ---------------------------------------------------------------------------
function createPineNeedleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0f3d26';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 900; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const len = 6 + Math.random() * 10;
    const angle = (Math.random() - 0.5) * 0.9;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(20, 83, 45, 0.7)' : 'rgba(6, 40, 22, 0.65)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.sin(angle) * len, y + Math.cos(angle) * len);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

function createSolidTreeCore() {
  const coreGroup = new THREE.Group();
  const pineTex = createPineNeedleTexture();

  // 1. Trunk (Thân cây gỗ nâu trầm)
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 1.05, 16);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x4a2e1b,
    roughness: 0.92,
    metalness: 0.04,
  });
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 0.525;
  coreGroup.add(trunk);

  // 2. Five Layered Foliage Tiers (5 tầng tán lá xếp chồng)
  const tiers = [
    { radius: 1.98, height: 1.85, y: 1.55, color: 0x0b3b24 },
    { radius: 1.66, height: 1.72, y: 2.48, color: 0x14532d },
    { radius: 1.32, height: 1.56, y: 3.38, color: 0x0b3b24 },
    { radius: 0.98, height: 1.38, y: 4.22, color: 0x14532d },
    { radius: 0.64, height: 1.18, y: 5.02, color: 0x0f472a },
  ];

  tiers.forEach((tier, tierIdx) => {
    const geo = new THREE.ConeGeometry(tier.radius, tier.height, 28, 6, false);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const radialDist = Math.hypot(vx, vz);
      if (radialDist > 0.08) {
        // Subtle organic bough undulation so the silhouette feels natural
        const angle = Math.atan2(vz, vx);
        const wave = 1 + 0.075 * Math.sin(angle * 7 + tierIdx * 1.4) + 0.04 * Math.cos(vy * 5.0);
        pos.setX(i, vx * wave);
        pos.setZ(i, vz * wave);
      }
    }
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      color: tier.color,
      map: pineTex,
      roughness: 0.86,
      metalness: 0.06,
    });

    const cone = new THREE.Mesh(geo, mat);
    cone.position.y = tier.y;
    coreGroup.add(cone);
  });

  // 3. Warm Spiral Fairy Light Garland hugging the foliage
  const bulbCount = 96;
  const bulbPositions = new Float32Array(bulbCount * 3);
  const garlandTurns = 5.5;
  for (let i = 0; i < bulbCount; i++) {
    const t = i / (bulbCount - 1);
    const y = 0.85 + t * 4.9;
    const r = (1.95 * Math.pow(1 - t, 0.92)) + 0.08;
    const angle = t * Math.PI * 2 * garlandTurns;
    bulbPositions[i * 3] = Math.cos(angle) * r;
    bulbPositions[i * 3 + 1] = y;
    bulbPositions[i * 3 + 2] = Math.sin(angle) * r;
  }
  const garlandGeo = new THREE.BufferGeometry();
  garlandGeo.setAttribute('position', new THREE.BufferAttribute(bulbPositions, 3));
  const garlandMat = new THREE.PointsMaterial({
    size: 0.2,
    map: glowTexture,
    color: 0xfde68a,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  coreGroup.add(new THREE.Points(garlandGeo, garlandMat));

  // 4. Fixed Glossy Glass Baubles on the foliage
  const baubleColors = [0xf43f5e, 0xfde68a, 0xe2e8f0, 0xf59e0b];
  const baubleGeo = new THREE.SphereGeometry(0.115, 18, 18);
  const goldenAngle = 2.39996323;
  for (let i = 0; i < 16; i++) {
    const t = 0.14 + (i / 16) * 0.72;
    const y = 0.9 + t * 4.75;
    const r = (1.92 * Math.pow(1 - t, 0.92)) + 0.06;
    const angle = i * goldenAngle + 0.35;
    const color = baubleColors[i % baubleColors.length];

    const baubleMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.22,
      roughness: 0.14,
      metalness: 0.82,
    });
    const bauble = new THREE.Mesh(baubleGeo, baubleMat);
    bauble.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    coreGroup.add(bauble);
  }

  treeGroup.add(coreGroup);
}

createSolidTreeCore();

// Top 3D Glowing Star
function createTopStar() {
  const starGroup = new THREE.Group();
  starGroup.position.set(0, TREE_BASE_Y + TREE_HEIGHT + 0.32, 0);

  const shape = new THREE.Shape();
  const outerR = 0.42;
  const innerR = 0.17;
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
    depth: 0.08,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.03,
    bevelThickness: 0.03,
  });
  extrudeGeo.center();

  const starMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.5,
    roughness: 0.2,
    metalness: 0.8,
  });

  const starMesh = new THREE.Mesh(extrudeGeo, starMat);
  starGroup.add(starMesh);

  // Soft Halo around star
  const haloMat = new THREE.SpriteMaterial({
    map: glowTexture,
    color: 0xfde68a,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.set(2.2, 2.2, 1);
  starGroup.add(halo);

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
    position: new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius),
    rotationY: angle + Math.PI * 0.15,
  };
}

function addGiftToScene(gift, { animatePop = false } = {}) {
  if (giftsMap.has(gift.id)) return;

  const meta = STYLE_META[gift.style] || STYLE_META['box-ruby'];
  const typeInfo = GIFT_TYPES[gift.giftType] || GIFT_TYPES.mystery;
  const isOrnament = meta.isOrnament;
  const { group, labelY, iconBaseY } = isOrnament
    ? createOrnamentMesh(gift.style)
    : createGiftBoxMesh(gift.style);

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

  controls.update();
  updateFloatingLabels();
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  treeShaderMat.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio, 2);
});

animate();
