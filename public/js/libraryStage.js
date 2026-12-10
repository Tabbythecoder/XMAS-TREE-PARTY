import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

function createOakGrainTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#e5ddd5';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle wood plank & grain pattern (tinted by vertex colors per architectural part)
  const plankH = 64;
  for (let y = 0; y < 512; y += plankH) {
    const shade = (Math.sin(y * 0.21) * 10) | 0;
    ctx.fillStyle = `rgb(${232 + shade}, ${224 + shade}, ${216 + shade})`;
    ctx.fillRect(0, y, 512, plankH - 2);

    ctx.strokeStyle = 'rgba(40, 24, 14, 0.22)';
    ctx.lineWidth = 1.2;
    for (let g = 0; g < 5; g++) {
      const gy = y + 10 + g * 10;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(160, gy + (g % 2 ? 3 : -3), 340, gy + (g % 2 ? -2 : 2), 512, gy);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(20, 12, 8, 0.35)';
    ctx.fillRect(0, y + plankH - 2, 512, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

function createVelvetRugTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(256, 256, 30, 256, 256, 256);
  grad.addColorStop(0, '#6b141a');
  grad.addColorStop(0.84, '#520f14');
  grad.addColorStop(1, '#3b0a0e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = '#c59b27';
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

/**
 * Loads /models/roblox_doors-room_50.glb, scales & centers its open lobby at (0, 0, 0),
 * and applies procedural DOORS Library vertex colors + oak/velvet PBR textures.
 */
export function buildLibraryStage(scene) {
  const stageGroup = new THREE.Group();

  // Royal Crimson Velvet Rug with Gold Trim centered under the tree & gifts
  const rug = new THREE.Mesh(
    new THREE.CircleGeometry(5.9, 64),
    new THREE.MeshStandardMaterial({
      map: createVelvetRugTexture(),
      roughness: 0.85,
      metalness: 0.04,
    })
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.y = 0.012;
  stageGroup.add(rug);

  // Two warm candlelight PointLights illuminating the surrounding Door 50 bookshelves
  const candleLightL = new THREE.PointLight(0xfbbf24, 1.8, 18, 1.35);
  candleLightL.position.set(-6.5, 3.6, -6.5);
  stageGroup.add(candleLightL);

  const candleLightR = new THREE.PointLight(0xfbbf24, 1.8, 18, 1.35);
  candleLightR.position.set(6.5, 3.6, -6.5);
  stageGroup.add(candleLightR);

  const loader = new GLTFLoader();
  loader.load(
    '/models/roblox_doors-room_50.glb',
    (gltf) => {
      const room = gltf.scene;
      const ROOM_SCALE = 0.36;
      room.scale.setScalar(ROOM_SCALE);
      // Align main lobby floor (raw y=38.0, z=51.0 at scale 0.36) to world (0, 0, 0)
      room.position.set(0, -38.0, -51.0);
      room.updateMatrixWorld(true);

      const oakMap = createOakGrainTexture();
      const sharedRoomMat = new THREE.MeshStandardMaterial({
        map: oakMap,
        vertexColors: true,
        roughness: 0.7,
        metalness: 0.06,
      });

      const bookPalette = [
        new THREE.Color(0x7f1d1d), // Wine red
        new THREE.Color(0x14532d), // Moss green
        new THREE.Color(0x1e3a8a), // Deep navy
        new THREE.Color(0x78350f), // Saddle leather
        new THREE.Color(0xd6c7a9), // Aged cream
      ];
      const floorColor = new THREE.Color(0x2b1a10);
      const shelfColor = new THREE.Color(0x382214);
      const wallColor = new THREE.Color(0x221915);
      const brassColor = new THREE.Color(0xd4af37);
      const tmpPos = new THREE.Vector3();
      const tmpNorm = new THREE.Vector3();

      room.traverse((child) => {
        if (!child.isMesh || !child.geometry) return;
        const geo = child.geometry;
        const pos = geo.getAttribute('position');
        if (!pos) return;
        const norm = geo.getAttribute('normal');
        const normalMat = new THREE.Matrix3().getNormalMatrix(child.matrixWorld);

        const colors = new Float32Array(pos.count * 3);
        for (let i = 0; i < pos.count; i++) {
          tmpPos.fromBufferAttribute(pos, i).applyMatrix4(child.matrixWorld);
          if (norm) {
            tmpNorm.fromBufferAttribute(norm, i).applyMatrix3(normalMat).normalize();
          } else {
            tmpNorm.set(0, 1, 0);
          }

          let c = wallColor;
          if (tmpPos.y <= 0.22 && tmpNorm.y > 0.65) {
            c = floorColor;
          } else if (tmpPos.y > 7.8 && Math.abs(tmpPos.x) < 9 && Math.abs(tmpPos.z) < 9) {
            c = brassColor;
          } else if (tmpPos.y > 0.6 && tmpPos.y < 6.4) {
            // Deterministic book-spine vs walnut shelf coloring
            const hash = Math.abs(Math.floor(tmpPos.x * 7.3 + tmpPos.z * 5.7 + tmpPos.y * 3.1));
            if (Math.abs(tmpNorm.y) < 0.45 && hash % 3 !== 0) {
              c = bookPalette[hash % bookPalette.length];
            } else {
              c = shelfColor;
            }
          }

          colors[i * 3] = c.r;
          colors[i * 3 + 1] = c.g;
          colors[i * 3 + 2] = c.b;
        }

        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        child.material = sharedRoomMat;
      });

      stageGroup.add(room);
    },
    undefined,
    (err) => {
      console.error('[3D] Failed to load roblox_doors-room_50.glb:', err);
    }
  );

  scene.add(stageGroup);
  return stageGroup;
}

/**
 * Loads the big leather armchair (/models/big_leather_chair_outdated.glb),
 * scales it to backrest height ~2.25, seats legs at y = 0, measures exact cushion top & front edge,
 * and returns { group, seatPos, seatHeight, chairYaw, standExitPos }.
 */
export function loadLeatherChair(scene, onLoaded) {
  const CHAIR_POS = new THREE.Vector3(3.75, 0, 1.95);
  const CHAIR_YAW = -0.58;

  const loader = new GLTFLoader();
  loader.load(
    '/models/big_leather_chair_outdated.glb',
    (gltf) => {
      const chair = gltf.scene;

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

      // Measure exact cushion top (seatY) and seat front edge so Figure sits cleanly on front half
      let seatHeight = 0.80;
      const cushion = chair.getObjectByName('Cushion_low');
      if (cushion) {
        const cBox = new THREE.Box3().setFromObject(cushion);
        // Add +0.06 thigh thickness clearance above cushion top
        seatHeight = THREE.MathUtils.clamp(cBox.max.y + 0.05, 0.72, 0.88);
      }

      const forward = new THREE.Vector3(Math.sin(CHAIR_YAW), 0, Math.cos(CHAIR_YAW));
      // Shift Figure forward (+0.34) onto the front half of the cushion, clear of the backrest
      const seatPos = CHAIR_POS.clone().addScaledVector(forward, 0.34);
      const standExitPos = CHAIR_POS.clone().addScaledVector(forward, 1.32);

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
