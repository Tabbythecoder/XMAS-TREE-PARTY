import * as THREE from 'three';

/**
 * Builds a detailed 3D Santa Hat (velvet red drooping cone, fluffy white fur brim, and pom-pom).
 */
export function createSantaHat() {
  const hatGroup = new THREE.Group();

  const redVelvetMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.85,
    metalness: 0.04,
  });

  const whiteFurMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.95,
    metalness: 0.0,
  });

  // Fluffy white brim ring + fur puffs
  const brim = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.048, 12, 28), whiteFurMat);
  brim.rotation.x = Math.PI / 2;
  hatGroup.add(brim);

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), whiteFurMat);
    puff.position.set(Math.cos(a) * 0.185, 0, Math.sin(a) * 0.185);
    hatGroup.add(puff);
  }

  // Lower cone body
  const baseCone = new THREE.Mesh(new THREE.ConeGeometry(0.175, 0.26, 20), redVelvetMat);
  baseCone.position.set(0, 0.13, 0);
  hatGroup.add(baseCone);

  // Upper drooping tip segment tilted to the side
  const tipGroup = new THREE.Group();
  tipGroup.position.set(0.02, 0.22, 0);
  tipGroup.rotation.z = -0.68;
  tipGroup.rotation.x = 0.18;

  const tipCone = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.22, 16), redVelvetMat);
  tipCone.position.set(0, 0.1, 0);
  tipGroup.add(tipCone);

  const pomPom = new THREE.Mesh(new THREE.SphereGeometry(0.058, 14, 14), whiteFurMat);
  pomPom.position.set(0, 0.22, 0);
  tipGroup.add(pomPom);

  hatGroup.add(tipGroup);

  // Slight jaunty tilt on the head
  hatGroup.rotation.z = -0.1;
  hatGroup.rotation.x = -0.06;
  return hatGroup;
}

/**
 * Web Audio API synthesizer for DOORS-style low growl and heavy footsteps.
 * Lazily initializes AudioContext on user interaction so it never throws.
 */
export class DoorsSoundSynth {
  constructor() {
    this.ctx = null;
  }

  _ensureCtx() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playAlertGrowl() {
    const ctx = this._ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.001, now);
    master.gain.exponentialRampToValueAtTime(0.24, now + 0.15);
    master.gain.exponentialRampToValueAtTime(0.16, now + 0.9);
    master.gain.exponentialRampToValueAtTime(0.001, now + 1.8);
    master.connect(ctx.destination);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.exponentialRampToValueAtTime(110, now + 1.6);
    filter.connect(master);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(72, now);
    osc1.frequency.exponentialRampToValueAtTime(41, now + 1.7);
    osc1.connect(filter);

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(54, now);
    osc2.frequency.exponentialRampToValueAtTime(34, now + 1.7);
    osc2.connect(filter);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 1.85);
    osc2.stop(now + 1.85);
  }

  playFootstep() {
    const ctx = this._ensureCtx();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.11, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    gain.connect(ctx.destination);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(88, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.14);
    osc.connect(gain);

    osc.start(now);
    osc.stop(now + 0.17);
  }
}

/**
 * Splits a static mesh geometry into anatomical bone-pivot groups based on
 * normalized coordinates (+Y up 0..2.4, +Z forward, +X left/right) so every
 * limb, torso, and head can be procedurally animated with smooth lerp.
 */
function buildSegmentedRigFromModel(gltfScene) {
  // Normalize to height 2.4, center X/Z, feet at y = 0
  const rawBox = new THREE.Box3().setFromObject(gltfScene);
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);
  const scale = rawSize.y > 0 ? 2.4 / rawSize.y : 1;

  // Center and rotate +90deg around Y so Figure's mouth (-X in GLB) faces +Z
  const wrapper = new THREE.Group();
  gltfScene.scale.multiplyScalar(scale);
  gltfScene.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(gltfScene);
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);
  gltfScene.position.x -= scaledCenter.x;
  gltfScene.position.z -= scaledCenter.z;
  gltfScene.position.y -= scaledBox.min.y;

  wrapper.add(gltfScene);
  wrapper.rotation.y = Math.PI / 2;
  wrapper.updateMatrixWorld(true);

  // Create articulated joint hierarchy
  const hips = new THREE.Group();
  hips.position.set(0, 1.04, 0);

  const torso = new THREE.Group();
  torso.position.set(0, 0.28, 0);
  hips.add(torso);

  const head = new THREE.Group();
  head.position.set(0, 0.66, 0);
  torso.add(head);

  const leftUpperArm = new THREE.Group();
  leftUpperArm.position.set(0.27, 0.48, 0);
  torso.add(leftUpperArm);

  const leftLowerArm = new THREE.Group();
  leftLowerArm.position.set(0.69, -0.60, 0);
  leftUpperArm.add(leftLowerArm);

  const rightUpperArm = new THREE.Group();
  rightUpperArm.position.set(-0.27, 0.48, 0);
  torso.add(rightUpperArm);

  const rightLowerArm = new THREE.Group();
  rightLowerArm.position.set(-0.69, -0.60, 0);
  rightUpperArm.add(rightLowerArm);

  const leftUpperLeg = new THREE.Group();
  leftUpperLeg.position.set(0.11, 0, 0);
  hips.add(leftUpperLeg);

  const leftLowerLeg = new THREE.Group();
  leftLowerLeg.position.set(0, -0.52, 0);
  leftUpperLeg.add(leftLowerLeg);

  const rightUpperLeg = new THREE.Group();
  rightUpperLeg.position.set(-0.11, 0, 0);
  hips.add(rightUpperLeg);

  const rightLowerLeg = new THREE.Group();
  rightLowerLeg.position.set(0, -0.52, 0);
  rightUpperLeg.add(rightLowerLeg);

  const partMap = {
    head: { group: head, worldPivot: new THREE.Vector3(0, 1.98, 0) },
    upperTorso: { group: torso, worldPivot: new THREE.Vector3(0, 1.32, 0) },
    lowerTorso: { group: hips, worldPivot: new THREE.Vector3(0, 1.04, 0) },
    leftUpperArm: { group: leftUpperArm, worldPivot: new THREE.Vector3(0.27, 1.80, 0) },
    leftLowerArm: { group: leftLowerArm, worldPivot: new THREE.Vector3(0.96, 1.20, 0) },
    rightUpperArm: { group: rightUpperArm, worldPivot: new THREE.Vector3(-0.27, 1.80, 0) },
    rightLowerArm: { group: rightLowerArm, worldPivot: new THREE.Vector3(-0.96, 1.20, 0) },
    leftUpperLeg: { group: leftUpperLeg, worldPivot: new THREE.Vector3(0.11, 1.04, 0) },
    leftLowerLeg: { group: leftLowerLeg, worldPivot: new THREE.Vector3(0.11, 0.52, 0) },
    rightUpperLeg: { group: rightUpperLeg, worldPivot: new THREE.Vector3(-0.11, 1.04, 0) },
    rightLowerLeg: { group: rightLowerLeg, worldPivot: new THREE.Vector3(-0.11, 0.52, 0) },
  };

  function classifyVertex(x, y) {
    if (x > 0.27) return x > 0.96 ? 'leftLowerArm' : 'leftUpperArm';
    if (x < -0.27) return x < -0.96 ? 'rightLowerArm' : 'rightUpperArm';
    if (y >= 1.98) return 'head';
    if (y >= 1.32) return 'upperTorso';
    if (y >= 1.04) return 'lowerTorso';
    if (x >= 0) return y >= 0.52 ? 'leftUpperLeg' : 'leftLowerLeg';
    return y >= 0.52 ? 'rightUpperLeg' : 'rightLowerLeg';
  }

  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const nA = new THREE.Vector3();
  const nB = new THREE.Vector3();
  const nC = new THREE.Vector3();

  wrapper.traverse((child) => {
    if (!child.isMesh || !child.geometry) return;

    // Ensure crisp sRGB & natural material response
    const mat = child.material;
    if (mat) {
      if (mat.map) {
        mat.map.colorSpace = THREE.SRGBColorSpace;
        mat.map.needsUpdate = true;
      }
      if ('roughness' in mat) mat.roughness = 0.68;
      if ('metalness' in mat) mat.metalness = 0.08;
      mat.needsUpdate = true;
    }

    const geo = child.geometry;
    const pos = geo.getAttribute('position');
    if (!pos) return;
    const norm = geo.getAttribute('normal');
    const uv = geo.getAttribute('uv');
    const index = geo.getIndex();

    const normalMat = new THREE.Matrix3().getNormalMatrix(child.matrixWorld);

    // Bucket triangles by anatomical part
    const buckets = {};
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
      const partKey = classifyVertex(cx, cy);

      if (!buckets[partKey]) {
        buckets[partKey] = { positions: [], normals: [], uvs: [] };
      }
      const b = buckets[partKey];
      const piv = partMap[partKey].worldPivot;

      b.positions.push(
        vA.x - piv.x, vA.y - piv.y, vA.z - piv.z,
        vB.x - piv.x, vB.y - piv.y, vB.z - piv.z,
        vC.x - piv.x, vC.y - piv.y, vC.z - piv.z
      );

      if (norm) {
        nA.fromBufferAttribute(norm, i0).applyMatrix3(normalMat).normalize();
        nB.fromBufferAttribute(norm, i1).applyMatrix3(normalMat).normalize();
        nC.fromBufferAttribute(norm, i2).applyMatrix3(normalMat).normalize();
        b.normals.push(nA.x, nA.y, nA.z, nB.x, nB.y, nB.z, nC.x, nC.y, nC.z);
      }

      if (uv) {
        b.uvs.push(
          uv.getX(i0), uv.getY(i0),
          uv.getX(i1), uv.getY(i1),
          uv.getX(i2), uv.getY(i2)
        );
      }
    }

    for (const [partKey, data] of Object.entries(buckets)) {
      const partGeo = new THREE.BufferGeometry();
      partGeo.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3));
      if (data.normals.length > 0) {
        partGeo.setAttribute('normal', new THREE.Float32BufferAttribute(data.normals, 3));
      } else {
        partGeo.computeVertexNormals();
      }
      if (data.uvs.length > 0) {
        partGeo.setAttribute('uv', new THREE.Float32BufferAttribute(data.uvs, 2));
      }
      const mesh = new THREE.Mesh(partGeo, mat);
      partMap[partKey].group.add(mesh);
    }
  });

  // Attach Santa Hat directly to head pivot so it tilts and nods with Figure's head
  const santaHat = createSantaHat();
  santaHat.position.set(0, 0.39, -0.01);
  head.add(santaHat);

  return {
    root: hips,
    joints: {
      hips,
      torso,
      head,
      leftUpperArm,
      leftLowerArm,
      rightUpperArm,
      rightLowerArm,
      leftUpperLeg,
      leftLowerLeg,
      rightUpperLeg,
      rightLowerLeg,
    },
  };
}

/**
 * Finds standard Roblox/humanoid bones if the GLB contains a real Skeleton,
 * otherwise builds the segmented procedural rig.
 */
export function createFigureController(gltfScene) {
  const foundBones = {};
  const boneNames = [
    'UpperTorso',
    'LowerTorso',
    'Head',
    'LeftUpperArm',
    'LeftLowerArm',
    'RightUpperArm',
    'RightLowerArm',
    'LeftUpperLeg',
    'LeftLowerLeg',
    'RightUpperLeg',
    'RightLowerLeg',
  ];

  gltfScene.traverse((obj) => {
    if (obj.isBone) {
      const key = boneNames.find((n) => obj.name.toLowerCase().includes(n.toLowerCase()));
      if (key && !foundBones[key]) {
        foundBones[key] = obj;
      }
    }
  });

  const hasFullSkeleton = Boolean(foundBones.Head && foundBones.LeftUpperArm && foundBones.RightUpperArm);
  if (hasFullSkeleton) {
    console.info('[FigureRig] Detected native THREE.Bone rig:', Object.keys(foundBones));
  } else {
    console.info('[FigureRig] Static mesh detected — building articulated procedural joint rig.');
  }

  const rig = buildSegmentedRigFromModel(gltfScene);
  const sound = new DoorsSoundSynth();

  // Resting spot beside the tree (visible in default camera, clear of gift boxes)
  const REST_POS = new THREE.Vector3(3.85, 0, 2.25);
  const REST_YAW = -0.42;
  const PATROL_RADIUS = 5.15;
  const PATROL_DURATION = 10.5; // 10-12 seconds patrol lap

  const container = new THREE.Group();
  container.position.copy(REST_POS);
  container.rotation.y = REST_YAW;
  container.add(rig.root);

  let state = 'RESTING'; // RESTING | STANDING_UP | PATROLLING | RETURNING | SITTING_DOWN
  let stateTimer = 0;
  let walkPhase = 0;
  let lastStepSign = 1;
  let patrolStartAngle = Math.atan2(REST_POS.z, REST_POS.x);
  let patrolProgress = 0;

  const targetPos = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();

  function lerpJoint(joint, rx, ry, rz, t) {
    joint.rotation.x = THREE.MathUtils.lerp(joint.rotation.x, rx, t);
    joint.rotation.y = THREE.MathUtils.lerp(joint.rotation.y, ry, t);
    joint.rotation.z = THREE.MathUtils.lerp(joint.rotation.z, rz, t);
  }

  function applySittingPose(elapsed, t) {
    const j = rig.joints;
    j.hips.position.y = THREE.MathUtils.lerp(j.hips.position.y, 0.34, t);

    // Relaxed torso lean + gentle breathing head nod
    lerpJoint(j.torso, -0.14 + Math.sin(elapsed * 1.1) * 0.02, 0, 0, t);
    lerpJoint(
      j.head,
      0.08 + Math.sin(elapsed * 1.1) * 0.05,
      Math.sin(elapsed * 0.45) * 0.08,
      Math.sin(elapsed * 0.7) * 0.04,
      t
    );

    // Legs bent forward comfortably on the snow
    lerpJoint(j.leftUpperLeg, -1.28, 0.06, 0.18, t);
    lerpJoint(j.rightUpperLeg, -1.28, -0.06, -0.18, t);
    lerpJoint(j.leftLowerLeg, 1.12, 0, 0, t);
    lerpJoint(j.rightLowerLeg, 1.12, 0, 0, t);

    // Arms relaxed down from A-pose, resting near knees/snow
    lerpJoint(j.leftUpperArm, -0.35, 0, -0.68, t);
    lerpJoint(j.rightUpperArm, -0.35, 0, 0.68, t);
    lerpJoint(j.leftLowerArm, -0.42, 0, 0, t);
    lerpJoint(j.rightLowerArm, -0.42, 0, 0, t);
  }

  function applyWalkingPose(elapsed, speedFactor, t) {
    const j = rig.joints;
    const stride = Math.sin(walkPhase);
    const bounce = Math.abs(stride) * 0.055;
    j.hips.position.y = THREE.MathUtils.lerp(j.hips.position.y, 1.04 + bounce, t);

    // Predatory forward lean + hunting head sway
    lerpJoint(j.torso, 0.14, stride * 0.06, 0, t);
    lerpJoint(
      j.head,
      0.16 + Math.sin(elapsed * 3.4) * 0.06,
      Math.sin(elapsed * 2.3) * 0.24,
      Math.cos(elapsed * 1.8) * 0.07,
      t
    );

    // Legs swinging
    lerpJoint(j.leftUpperLeg, -stride * 0.56 * speedFactor, 0, 0.04, t);
    lerpJoint(j.rightUpperLeg, stride * 0.56 * speedFactor, 0, -0.04, t);
    lerpJoint(j.leftLowerLeg, Math.max(0, stride) * 0.58 * speedFactor, 0, 0, t);
    lerpJoint(j.rightLowerLeg, Math.max(0, -stride) * 0.58 * speedFactor, 0, 0, t);

    // Arms down from A-pose, swinging opposite to legs
    lerpJoint(j.leftUpperArm, stride * 0.48 * speedFactor, 0, -0.82, t);
    lerpJoint(j.rightUpperArm, -stride * 0.48 * speedFactor, 0, 0.82, t);
    lerpJoint(j.leftLowerArm, -0.38, 0, 0, t);
    lerpJoint(j.rightLowerArm, -0.38, 0, 0, t);
  }

  // Initialize immediately in sitting pose so there is never a T-pose flash
  applySittingPose(0, 1);

  return {
    object3D: container,

    isAlertActive() {
      return state !== 'RESTING';
    },

    triggerAlert(reason = 'button') {
      sound.playAlertGrowl();
      if (state === 'RESTING' || state === 'SITTING_DOWN') {
        state = 'STANDING_UP';
        stateTimer = 0;
      } else if (state === 'RETURNING') {
        state = 'PATROLLING';
        patrolProgress = 0;
        patrolStartAngle = Math.atan2(container.position.z, container.position.x);
      }
      return reason;
    },

    update(delta, elapsed) {
      const smooth = 1 - Math.exp(-8 * delta);

      if (state === 'RESTING') {
        container.position.lerp(REST_POS, smooth);
        container.rotation.y = THREE.MathUtils.lerp(container.rotation.y, REST_YAW, smooth);
        applySittingPose(elapsed, smooth);
        return;
      }

      if (state === 'STANDING_UP') {
        stateTimer += delta;
        // Stand up in 0.8s, lifting head sharply
        applyWalkingPose(elapsed, 0.15, smooth);
        if (stateTimer >= 0.8) {
          state = 'PATROLLING';
          stateTimer = 0;
          patrolProgress = 0;
          patrolStartAngle = Math.atan2(container.position.z, container.position.x);
        }
        return;
      }

      if (state === 'PATROLLING') {
        stateTimer += delta;
        patrolProgress = Math.min(1, stateTimer / PATROL_DURATION);

        const angle = patrolStartAngle + patrolProgress * Math.PI * 2;
        targetPos.set(Math.cos(angle) * PATROL_RADIUS, 0, Math.sin(angle) * PATROL_RADIUS);
        container.position.lerp(targetPos, 1 - Math.exp(-6 * delta));

        const nextAngle = angle + 0.08;
        lookTarget.set(Math.cos(nextAngle) * PATROL_RADIUS, 0, Math.sin(nextAngle) * PATROL_RADIUS);
        container.lookAt(lookTarget);

        walkPhase += delta * 6.8;
        const stepSign = Math.sin(walkPhase) >= 0 ? 1 : -1;
        if (stepSign !== lastStepSign) {
          lastStepSign = stepSign;
          sound.playFootstep();
        }
        applyWalkingPose(elapsed, 1.0, smooth);

        if (patrolProgress >= 1) {
          state = 'RETURNING';
          stateTimer = 0;
        }
        return;
      }

      if (state === 'RETURNING') {
        const dist = container.position.distanceTo(REST_POS);
        if (dist > 0.18) {
          lookTarget.copy(REST_POS);
          container.lookAt(lookTarget);
          const step = Math.min(dist, delta * 2.6);
          const dir = targetPos.copy(REST_POS).sub(container.position).normalize();
          container.position.addScaledVector(dir, step);

          walkPhase += delta * 5.2;
          applyWalkingPose(elapsed, 0.8, smooth);
        } else {
          container.position.copy(REST_POS);
          state = 'SITTING_DOWN';
          stateTimer = 0;
        }
        return;
      }

      if (state === 'SITTING_DOWN') {
        stateTimer += delta;
        container.position.lerp(REST_POS, smooth);
        container.rotation.y = THREE.MathUtils.lerp(container.rotation.y, REST_YAW, smooth);
        applySittingPose(elapsed, smooth);
        if (stateTimer >= 0.9) {
          state = 'RESTING';
          stateTimer = 0;
        }
      }
    },
  };
}
