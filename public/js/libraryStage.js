import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

function createVelvetRugTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(128, 128, 16, 128, 128, 128);
  grad.addColorStop(0, '#6b141a');
  grad.addColorStop(0.84, '#520f14');
  grad.addColorStop(1, '#3b0a0e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#c59b27';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(128, 128, 116, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(128, 128, 107, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Lightweight, 60-FPS circular oak & crimson-velvet stage at y = 0
 * for the Christmas tree, gifts, leather armchair, and Figure.
 */
export function buildLibraryStage(scene) {
  const stageGroup = new THREE.Group();

  // Warm dark oak circular floor platform (radius 9, top flush at y = 0)
  const oakPlatform = new THREE.Mesh(
    new THREE.CylinderGeometry(9.0, 9.4, 0.24, 64),
    new THREE.MeshStandardMaterial({
      color: 0x231710,
      roughness: 0.8,
      metalness: 0.04,
    })
  );
  oakPlatform.position.y = -0.12;
  stageGroup.add(oakPlatform);

  // Subtle brass rim around the oak stage
  const rim = new THREE.Mesh(
    new THREE.RingGeometry(8.85, 9.02, 64),
    new THREE.MeshBasicMaterial({
      color: 0xc59b27,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
    })
  );
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.004;
  stageGroup.add(rim);

  // Royal Crimson Velvet Rug with Gold Trim centered under tree & gifts
  const rug = new THREE.Mesh(
    new THREE.CircleGeometry(5.6, 56),
    new THREE.MeshLambertMaterial({
      map: createVelvetRugTexture(),
    })
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.y = 0.012;
  stageGroup.add(rug);

  scene.add(stageGroup);
  return stageGroup;
}

/**
 * Loads the big leather armchair (/models/big_leather_chair_outdated.glb),
 * rotates it 180 deg internally so its front faces +Z, places it at (3.2, 0, 1.5)
 * angled toward the camera (-0.45 rad), and computes exact cushion seat coords.
 */
export function loadLeatherChair(scene, onLoaded) {
  const CHAIR_POS = new THREE.Vector3(3.2, 0, 1.5);
  const CHAIR_YAW = -0.45;

  const loader = new GLTFLoader();
  loader.load(
    '/models/big_leather_chair_outdated.glb',
    (gltf) => {
      const chair = gltf.scene;

      const rawBox = new THREE.Box3().setFromObject(chair);
      const rawSize = new THREE.Vector3();
      rawBox.getSize(rawSize);
      const scale = rawSize.y > 0 ? 2.15 / rawSize.y : 1;
      chair.scale.multiplyScalar(scale);
      // Rotate 180 deg around Y so Cushion_low (front) faces +Z and Back_low is at -Z
      chair.rotation.y = Math.PI;
      chair.updateMatrixWorld(true);

      const scaledBox = new THREE.Box3().setFromObject(chair);
      const center = new THREE.Vector3();
      scaledBox.getCenter(center);
      chair.position.x -= center.x;
      chair.position.z -= center.z;
      chair.position.y -= scaledBox.min.y;

      chair.traverse((child) => {
        if (!child.isMesh || !child.material) return;
        child.castShadow = false;
        child.receiveShadow = false;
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

      // Measure exact cushion top (seatTopY) & center in world space
      let seatTopY = 0.85;
      const seatCenter = CHAIR_POS.clone();
      const cushion = chair.getObjectByName('Cushion_low');
      if (cushion) {
        const cBox = new THREE.Box3().setFromObject(cushion);
        cBox.getCenter(seatCenter);
        seatTopY = cBox.max.y;
      }

      const forwardDir = new THREE.Vector3(Math.sin(CHAIR_YAW), 0, Math.cos(CHAIR_YAW));
      // Place Figure's hips at ~65% toward front edge of cushion, +0.08 above seatTopY
      const seatPos = new THREE.Vector3(seatCenter.x, 0, seatCenter.z).addScaledVector(forwardDir, 0.16);
      const seatHeight = seatTopY + 0.08;
      const standExitPos = new THREE.Vector3(seatCenter.x, 0, seatCenter.z).addScaledVector(forwardDir, 1.18);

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
