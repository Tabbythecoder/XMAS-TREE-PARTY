import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

function createOakFloorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#2a1b12';
  ctx.fillRect(0, 0, 512, 512);

  // Oak planks
  const plankH = 64;
  for (let y = 0; y < 512; y += plankH) {
    const shade = (Math.sin(y * 0.17) * 8) | 0;
    ctx.fillStyle = `rgb(${42 + shade}, ${27 + Math.floor(shade * 0.6)}, ${18 + Math.floor(shade * 0.4)})`;
    ctx.fillRect(0, y, 512, plankH - 2);

    // Subtle wood grain lines
    ctx.strokeStyle = 'rgba(18, 10, 6, 0.32)';
    ctx.lineWidth = 1.2;
    for (let g = 0; g < 6; g++) {
      const gy = y + 8 + g * 9;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(170, gy + (g % 2 ? 3 : -3), 340, gy + (g % 2 ? -2 : 2), 512, gy);
      ctx.stroke();
    }

    // Plank seam
    ctx.fillStyle = '#140c08';
    ctx.fillRect(0, y + plankH - 2, 512, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 7);
  return tex;
}

function createVelvetRugTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Deep crimson velvet center
  const grad = ctx.createRadialGradient(256, 256, 30, 256, 256, 256);
  grad.addColorStop(0, '#7f1d1d');
  grad.addColorStop(0.82, '#5c1215');
  grad.addColorStop(1, '#450a0a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Ornate gold border rings
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(256, 256, 232, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(256, 256, 214, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(256, 256, 245, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDoorPlaqueTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  // Brushed brass plaque
  const grad = ctx.createLinearGradient(0, 0, 256, 128);
  grad.addColorStop(0, '#d97706');
  grad.addColorStop(0.5, '#fde68a');
  grad.addColorStop(1, '#b45309');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 240, 112);

  ctx.fillStyle = '#271306';
  ctx.font = 'bold 68px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('0050', 128, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildBookshelf(woodMat, bookPalette) {
  const shelfGroup = new THREE.Group();
  const width = 3.1;
  const height = 5.4;
  const depth = 0.72;

  // Back panel
  const back = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.08), woodMat);
  back.position.set(0, height / 2, -depth / 2 + 0.04);
  shelfGroup.add(back);

  // Side pillars
  for (const sx of [-width / 2 + 0.07, width / 2 - 0.07]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.14, height, depth), woodMat);
    side.position.set(sx, height / 2, 0);
    shelfGroup.add(side);
  }

  // Top crown molding & bottom plinth
  const crown = new THREE.Mesh(new THREE.BoxGeometry(width + 0.22, 0.22, depth + 0.14), woodMat);
  crown.position.set(0, height + 0.08, 0.04);
  shelfGroup.add(crown);

  // 5 horizontal shelves + books
  const shelfLevels = [0.22, 1.35, 2.48, 3.61, 4.74];
  const bookGeo = new THREE.BoxGeometry(1, 1, 1);

  for (let s = 0; s < shelfLevels.length; s++) {
    const sy = shelfLevels[s];
    const plank = new THREE.Mesh(new THREE.BoxGeometry(width - 0.14, 0.09, depth), woodMat);
    plank.position.set(0, sy, 0);
    shelfGroup.add(plank);

    if (s < shelfLevels.length - 1) {
      let cursorX = -width / 2 + 0.22;
      while (cursorX < width / 2 - 0.28) {
        const bw = 0.09 + Math.random() * 0.09;
        const bh = 0.56 + Math.random() * 0.28;
        const bd = 0.36 + Math.random() * 0.1;
        const color = bookPalette[Math.floor(Math.random() * bookPalette.length)];
        const bookMat = new THREE.MeshStandardMaterial({
          color,
          roughness: 0.82,
          metalness: 0.05,
        });
        const book = new THREE.Mesh(bookGeo, bookMat);
        book.scale.set(bw, bh, bd);
        book.position.set(cursorX + bw / 2, sy + 0.045 + bh / 2, 0.04);
        if (Math.random() < 0.12) {
          book.rotation.z = (Math.random() - 0.5) * 0.16;
        }
        shelfGroup.add(book);
        cursorX += bw + 0.015;
      }
    }
  }

  // Small warm candle on the second shelf
  const candle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.055, 0.22, 10),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.6 })
  );
  candle.position.set(0.6, 1.5, 0.18);
  shelfGroup.add(candle);

  const flame = new THREE.Mesh(
    new THREE.SphereGeometry(0.035, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfde68a })
  );
  flame.position.set(0.6, 1.64, 0.18);
  shelfGroup.add(flame);

  return shelfGroup;
}

function buildDoor0050(woodMat) {
  const doorGroup = new THREE.Group();

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1e120b,
    roughness: 0.8,
    metalness: 0.1,
  });

  // Door frame
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.7, 4.9, 0.32), frameMat);
  frame.position.set(0, 2.45, 0);
  doorGroup.add(frame);

  // Door leaf
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(2.25, 4.55, 0.14), woodMat);
  leaf.position.set(0, 2.28, 0.1);
  doorGroup.add(leaf);

  // Brass 0050 plaque
  const plaque = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 0.42, 0.04),
    new THREE.MeshStandardMaterial({
      map: createDoorPlaqueTexture(),
      roughness: 0.35,
      metalness: 0.65,
    })
  );
  plaque.position.set(0, 3.05, 0.19);
  doorGroup.add(plaque);

  // Brass handle
  const handle = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3, metalness: 0.8 })
  );
  handle.position.set(0.82, 2.05, 0.22);
  doorGroup.add(handle);

  // Warm light spilling from above & under the door
  const doorLight = new THREE.PointLight(0xfbbf24, 1.4, 9, 1.6);
  doorLight.position.set(0, 2.6, 1.1);
  doorGroup.add(doorLight);

  return doorGroup;
}

/**
 * Builds the DOORS Library (Door 50) semi-enclosed Christmas environment:
 * - Oak hardwood floor + classic red velvet rug with gold trim
 * - Subtle indoor snow patches
 * - Curved arc of classic wooden bookshelves with warm candles
 * - Iconic Door 0050 in the background
 */
export function buildLibraryStage(scene) {
  const stageGroup = new THREE.Group();

  // 1. Oak Hardwood Floor
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(28, 64),
    new THREE.MeshStandardMaterial({
      map: createOakFloorTexture(),
      roughness: 0.8,
      metalness: 0.04,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.01;
  stageGroup.add(floor);

  // 2. Classic Red Velvet Rug under the tree & gifts
  const rug = new THREE.Mesh(
    new THREE.CircleGeometry(6.3, 64),
    new THREE.MeshStandardMaterial({
      map: createVelvetRugTexture(),
      roughness: 0.92,
      metalness: 0.02,
    })
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.y = 0.002;
  stageGroup.add(rug);

  // 3. Subtle drifted winter snow patches around the rug edge
  const snowPatchMat = new THREE.MeshStandardMaterial({
    color: 0xdbe7f3,
    roughness: 0.94,
    metalness: 0.01,
    transparent: true,
    opacity: 0.78,
  });
  const patchCoords = [
    [-4.6, 4.1, 1.3],
    [4.9, 3.8, 1.1],
    [-5.8, -1.2, 0.95],
    [5.7, -1.8, 1.05],
  ];
  for (const [px, pz, pr] of patchCoords) {
    const patch = new THREE.Mesh(new THREE.CircleGeometry(pr, 24), snowPatchMat);
    patch.rotation.x = -Math.PI / 2;
    patch.position.set(px, 0.004, pz);
    stageGroup.add(patch);
  }

  // 4. Curved Arc of Classic Tall Bookshelves behind the tree
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x3b2314,
    roughness: 0.75,
    metalness: 0.06,
  });
  const bookPalette = [0x7f1d1d, 0x14532d, 0x1e3a8a, 0x78350f, 0x4c1d95, 0x92400e, 0x334155];

  const shelfAngles = [-2.55, -2.0, -1.15, -0.6];
  const shelfRadius = 8.4;
  for (const ang of shelfAngles) {
    const shelf = buildBookshelf(woodMat, bookPalette);
    shelf.position.set(Math.cos(ang) * shelfRadius, 0, Math.sin(ang) * shelfRadius);
    shelf.lookAt(0, 0, 0);
    stageGroup.add(shelf);
  }

  // Warm ambient candlelight along the bookshelf arc
  const shelfLightL = new THREE.PointLight(0xfde68a, 1.35, 11, 1.5);
  shelfLightL.position.set(-4.8, 2.6, -5.2);
  stageGroup.add(shelfLightL);

  const shelfLightR = new THREE.PointLight(0xfde68a, 1.35, 11, 1.5);
  shelfLightR.position.set(4.8, 2.6, -5.2);
  stageGroup.add(shelfLightR);

  // 5. Iconic Door 0050 centered in the far background arc
  const door50 = buildDoor0050(woodMat);
  door50.position.set(0, 0, -9.2);
  stageGroup.add(door50);

  scene.add(stageGroup);
  return stageGroup;
}

/**
 * Loads the big leather armchair (/models/big_leather_chair_outdated.glb),
 * scales it to backrest height ~2.25, seats legs at y = 0, tunes sRGB leather material,
 * and returns { group, seatPos, seatHeight, chairYaw, standExitPos }.
 */
export function loadLeatherChair(scene, onLoaded) {
  const CHAIR_POS = new THREE.Vector3(3.75, 0, 1.95);
  const CHAIR_YAW = -0.58; // Faces diagonally toward center/camera (+Z in model is chair front)

  const loader = new GLTFLoader();
  loader.load(
    '/models/big_leather_chair_outdated.glb',
    (gltf) => {
      const chair = gltf.scene;

      // Normalize height to 2.25 units and seat legs flush at y = 0
      const rawBox = new THREE.Box3().setFromObject(chair);
      const rawSize = new THREE.Vector3();
      rawBox.getSize(rawSize);
      const scale = rawSize.y > 0 ? 2.25 / rawSize.y : 1;
      chair.scale.multiplyScalar(scale);
      chair.updateMatrixWorld(true);

      const scaledBox = new THREE.Box3().setFromObject(chair);
      const center = new THREE.Vector3();
      scaledBox.getCenter(center);
      chair.position.x -= center.x;
      chair.position.z -= center.z;
      chair.position.y -= scaledBox.min.y;

      chair.traverse((child) => {
        if (!child.isMesh || !child.material) return;
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const mat of mats) {
          if (mat.map) {
            mat.map.colorSpace = THREE.SRGBColorSpace;
            mat.map.needsUpdate = true;
          }
          if ('roughness' in mat) mat.roughness = 0.65;
          if ('metalness' in mat) mat.metalness = 0.08;
          mat.needsUpdate = true;
        }
      });

      const chairGroup = new THREE.Group();
      chairGroup.position.copy(CHAIR_POS);
      chairGroup.rotation.y = CHAIR_YAW;
      chairGroup.add(chair);
      chairGroup.updateMatrixWorld(true);
      scene.add(chairGroup);

      // Measure exact cushion top height in world space
      let seatHeight = 0.72;
      const cushion = chair.getObjectByName('Cushion_low');
      if (cushion) {
        const cBox = new THREE.Box3().setFromObject(cushion);
        seatHeight = THREE.MathUtils.clamp(cBox.max.y - 0.04, 0.64, 0.78);
      }

      const forward = new THREE.Vector3(Math.sin(CHAIR_YAW), 0, Math.cos(CHAIR_YAW));
      const seatPos = CHAIR_POS.clone().addScaledVector(forward, 0.14);
      const standExitPos = CHAIR_POS.clone().addScaledVector(forward, 1.15);

      if (typeof onLoaded === 'function') {
        onLoaded({
          group: chairGroup,
          seatPos,
          seatHeight,
          chairYaw: CHAIR_YAW,
          standExitPos,
        });
      }
    },
    undefined,
    (err) => {
      console.error('[3D] Failed to load big_leather_chair_outdated.glb:', err);
    }
  );
}
