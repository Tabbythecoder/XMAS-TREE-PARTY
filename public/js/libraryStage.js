import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

function createVelvetRugTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(128, 128, 16, 128, 128, 128);
  grad.addColorStop(0, '#6e141a');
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

function buildMergedMesh(bucket, material) {
  if (bucket.positions.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(bucket.positions, 3));
  if (bucket.normals.length > 0) {
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(bucket.normals, 3));
  } else {
    geo.computeVertexNormals();
  }
  if (bucket.colors) {
    geo.setAttribute('color', new THREE.Float32BufferAttribute(bucket.colors, 3));
  }
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

/**
 * Loads /models/roblox_doors-room_50.glb, strips static entities / center-lobby clutter,
 * culls far/tiny geometry, and merges the entire room into 3 fast MeshLambertMaterial draw calls
 * for rock-solid 60 FPS.
 */
export function buildLibraryStage(scene) {
  const stageGroup = new THREE.Group();

  // Royal Crimson Velvet Rug with Gold Trim centered under tree & gifts
  const rug = new THREE.Mesh(
    new THREE.CircleGeometry(5.6, 48),
    new THREE.MeshLambertMaterial({
      map: createVelvetRugTexture(),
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
      room.scale.setScalar(0.36);
      room.position.set(0, -38.0, -51.0);
      room.updateMatrixWorld(true);

      const floorBucket = { positions: [], normals: [] };
      const structBucket = { positions: [], normals: [] };
      const bookBucket = { positions: [], normals: [], colors: [] };

      const bookPalette = [
        new THREE.Color(0x7f1d1d),
        new THREE.Color(0x14532d),
        new THREE.Color(0x1e3a8a),
        new THREE.Color(0x78350f),
        new THREE.Color(0xd6c7a9),
      ];

      const vA = new THREE.Vector3();
      const vB = new THREE.Vector3();
      const vC = new THREE.Vector3();
      const nA = new THREE.Vector3();
      const nB = new THREE.Vector3();
      const nC = new THREE.Vector3();
      const edge1 = new THREE.Vector3();
      const edge2 = new THREE.Vector3();

      const entityNameRe = /figure|monster|rig|character|entity/i;

      room.traverse((child) => {
        if (!child.isMesh || !child.geometry) return;
        if (entityNameRe.test(child.name || '')) {
          child.visible = false;
          return;
        }

        const geo = child.geometry;
        const pos = geo.getAttribute('position');
        if (!pos) return;
        const norm = geo.getAttribute('normal');
        const index = geo.getIndex();
        const normalMat = new THREE.Matrix3().getNormalMatrix(child.matrixWorld);
        const triCount = index ? index.count / 3 : pos.count / 3;

        for (let t = 0; t < triCount; t++) {
          const i0 = index ? index.getX(t * 3) : t * 3;
          const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
          const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;

          vA.fromBufferAttribute(pos, i0).applyMatrix4(child.matrixWorld);
          vB.fromBufferAttribute(pos, i1).applyMatrix4(child.matrixWorld);
          vC.fromBufferAttribute(pos, i2).applyMatrix4(child.matrixWorld);

          const cx = (vA.x + vB.x + vC.x) / 3;
          const cy = (vA.y + vB.y + vC.y) / 3;
          const cz = (vA.z + vB.z + vC.z) / 3;
          const radial = Math.hypot(cx, cz);

          // Cull far outer walls/high ceiling (>22u or y>9.5) and below-floor basement (y<-0.3)
          if (radial > 22 || cy > 9.5 || cy < -0.3) continue;

          // Clear center lobby (r < 5.6) of any tables/chairs/static Figure above floor
          if (radial < 5.6 && cy > 0.14) continue;

          // Skip micro-triangles (< 0.04 edge) on upper shelves for performance
          edge1.subVectors(vB, vA);
          edge2.subVectors(vC, vA);
          if (cy > 5.0 && edge1.lengthSq() < 0.002 && edge2.lengthSq() < 0.002) continue;

          if (norm) {
            nA.fromBufferAttribute(norm, i0).applyMatrix3(normalMat).normalize();
            nB.fromBufferAttribute(norm, i1).applyMatrix3(normalMat).normalize();
            nC.fromBufferAttribute(norm, i2).applyMatrix3(normalMat).normalize();
          }

          const avgNy = norm ? (nA.y + nB.y + nC.y) / 3 : 0;

          let target = structBucket;
          if (cy <= 0.22 && avgNy > 0.65) {
            target = floorBucket;
          } else if (cy > 0.65 && cy < 5.8 && Math.abs(avgNy) < 0.45) {
            const hash = Math.abs(Math.floor(cx * 7.3 + cz * 5.7 + cy * 3.1));
            if (hash % 3 !== 0) {
              target = bookBucket;
              const col = bookPalette[hash % bookPalette.length];
              bookBucket.colors.push(col.r, col.g, col.b, col.r, col.g, col.b, col.r, col.g, col.b);
            }
          }

          target.positions.push(vA.x, vA.y, vA.z, vB.x, vB.y, vB.z, vC.x, vC.y, vC.z);
          if (norm) {
            target.normals.push(nA.x, nA.y, nA.z, nB.x, nB.y, nB.z, nC.x, nC.y, nC.z);
          }
        }
      });

      const floorMesh = buildMergedMesh(
        floorBucket,
        new THREE.MeshLambertMaterial({ color: 0x2c1a10 })
      );
      const structMesh = buildMergedMesh(
        structBucket,
        new THREE.MeshLambertMaterial({ color: 0x241710 })
      );
      const bookMesh = buildMergedMesh(
        bookBucket,
        new THREE.MeshLambertMaterial({ vertexColors: true })
      );

      if (floorMesh) stageGroup.add(floorMesh);
      if (structMesh) stageGroup.add(structMesh);
      if (bookMesh) stageGroup.add(bookMesh);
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
