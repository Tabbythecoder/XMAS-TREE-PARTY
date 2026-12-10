import * as THREE from 'three';

/**
 * Builds a detailed 3D Santa Hat (curved velvet red cone, fluffy white fur brim, and pom-pom).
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
  const baseCone = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.178, 0.18, 20), redVelvetMat);
  baseCone.position.set(0, 0.09, 0);
  hatGroup.add(baseCone);

  // Mid bend segment for smooth natural droop
  const midGroup = new THREE.Group();
  midGroup.position.set(0.01, 0.17, 0);
  midGroup.rotation.z = -0.34;
  midGroup.rotation.x = 0.09;

  const midCone = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.105, 0.14, 18), redVelvetMat);
  midCone.position.set(0, 0.06, 0);
  midGroup.add(midCone);

  // Upper drooping tip + white pom-pom
  const tipGroup = new THREE.Group();
  tipGroup.position.set(0.01, 0.12, 0);
  tipGroup.rotation.z = -0.52;
  tipGroup.rotation.x = 0.12;

  const tipCone = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.16, 16), redVelvetMat);
  tipCone.position.set(0, 0.075, 0);
  tipGroup.add(tipCone);

  const pomPom = new THREE.Mesh(new THREE.SphereGeometry(0.058, 14, 14), whiteFurMat);
  pomPom.position.set(0, 0.165, 0);
  tipGroup.add(pomPom);

  midGroup.add(tipGroup);
  hatGroup.add(midGroup);

  hatGroup.rotation.z = -0.09;
  hatGroup.rotation.x = -0.05;
  return hatGroup;
}

/**
 * Web Audio API synthesizer for DOORS-style heavy thud + raspy low roar + footsteps.
 * Lazily initializes AudioContext on user gesture so browsers never block or throw.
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

  playAlertRoar() {
    const ctx = this._ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime;

    // 1. Initial heavy thud when Figure snaps up
    this.playFootstep(0.18);

    // 2. Deep raspy DOORS roar (0.2s - 1.6s)
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.001, now + 0.15);
    master.gain.exponentialRampToValueAtTime(0.28, now + 0.42);
    master.gain.exponentialRampToValueAtTime(0.22, now + 1.05);
    master.gain.exponentialRampToValueAtTime(0.001, now + 1.75);
    master.connect(ctx.destination);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(260, now + 0.15);
    filter.frequency.linearRampToValueAtTime(520, now + 0.55);
    filter.frequency.exponentialRampToValueAtTime(120, now + 1.7);
    filter.connect(master);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(64, now + 0.15);
    osc1.frequency.linearRampToValueAtTime(86, now + 0.5);
    osc1.frequency.exponentialRampToValueAtTime(38, now + 1.7);
    osc1.connect(filter);

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(48, now + 0.15);
    osc2.frequency.exponentialRampToValueAtTime(31, now + 1.7);
    osc2.connect(filter);

    osc1.start(now + 0.15);
    osc2.start(now + 0.15);
    osc1.stop(now + 1.8);
    osc2.stop(now + 1.8);
  }

  playFootstep(volume = 0.12) {
    const ctx = this._ensureCtx();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    gain.connect(ctx.destination);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.16);
    osc.connect(gain);

    osc.start(now);
    osc.stop(now + 0.19);
  }
}

/**
 * Splits static mesh triangles into anatomical joint pivots (+Y up 0..2.4, +Z forward, +X left/right)
 * so Figure's limbs, torso, and head articulate smoothly without T-pose.
 */
function buildSegmentedRigFromModel(gltfScene) {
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

  // Attach Santa Hat directly to Head pivot so it tracks every head tilt/nod/roar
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

function lerpAngle(current, target, t) {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * t;
}

/**
 * Builds the DOORS Figure controller with:
 * - Sitting Idle (breathing + natural head scanning)
 * - 3-Stage Alert: (1) Startled Stand-Up & Roar (0-1.4s), (2) DOORS Stalking/Chasing (1.4-11.0s), (3) Return & Sit Down
 */
export function createFigureController(gltfScene, { onInvestigate } = {}) {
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

  if (Object.keys(foundBones).length > 0) {
    console.info('[FigureRig] Found native bones:', Object.keys(foundBones));
  }

  const rig = buildSegmentedRigFromModel(gltfScene);
  const sound = new DoorsSoundSynth();

  const REST_POS = new THREE.Vector3(3.85, 0, 2.25);
  const REST_YAW = -0.52;
  const ROAR_DURATION = 1.2;
  const INVESTIGATE_DURATION = 2.6;

  // 3 patrol waypoints around gifts & bookshelves (outer ring, non-colliding)
  const WAYPOINTS = [
    { pos: new THREE.Vector3(2.8, 0, -3.9), lookAt: new THREE.Vector3(4.5, 0, -5.8) },  // Back-right bookshelf
    { pos: new THREE.Vector3(-4.2, 0, -2.8), lookAt: new THREE.Vector3(-5.8, 0, -4.5) }, // Back-left bookshelf
    { pos: new THREE.Vector3(-3.3, 0, 3.2), lookAt: new THREE.Vector3(-1.6, 0, 1.8) },   // Front-left gift boxes
  ];

  const container = new THREE.Group();
  container.position.copy(REST_POS);
  container.rotation.y = REST_YAW;
  container.add(rig.root);

  let state = 'RESTING'; // RESTING | ALERT_ROAR | STALKING | INVESTIGATING | RETURNING | SITTING_DOWN
  let stateTimer = 0;
  let waypointIndex = 0;
  let walkPhase = 0;
  let lastStepSign = 1;

  const lookTarget = new THREE.Vector3();

  function lerpJoint(joint, rx, ry, rz, t) {
    joint.rotation.x = THREE.MathUtils.lerp(joint.rotation.x, rx, t);
    joint.rotation.y = THREE.MathUtils.lerp(joint.rotation.y, ry, t);
    joint.rotation.z = THREE.MathUtils.lerp(joint.rotation.z, rz, t);
  }

  function applySittingIdlePose(elapsed, t) {
    const j = rig.joints;
    const breath = Math.sin(elapsed * 1.8);
    // Hips seated close to floor so thighs & shins form a clean 90-deg sit
    j.hips.position.y = THREE.MathUtils.lerp(j.hips.position.y, 0.44, t);

    // Lean torso back ~12 degrees (-0.21 rad) for solid balance + gentle breathing
    lerpJoint(j.torso, -0.21 + breath * 0.025, 0, 0, t);

    // Natural non-mechanical head scanning (look left, linger, look right)
    const scanWave = Math.sin(elapsed * 0.7) + 0.4 * Math.sin(elapsed * 1.9);
    lerpJoint(
      j.head,
      0.14 + breath * 0.035,
      scanWave * 0.36,
      Math.sin(elapsed * 0.7 + 0.6) * 0.11,
      t
    );

    // Thighs raised forward (-80 deg) & open slightly; shins bent DOWNWARD/BACK (+80 deg)
    lerpJoint(j.leftUpperLeg, -1.40, 0.08, 0.22, t);
    lerpJoint(j.rightUpperLeg, -1.40, -0.08, -0.22, t);
    lerpJoint(j.leftLowerLeg, 1.40, 0, 0, t);
    lerpJoint(j.rightLowerLeg, 1.40, 0, 0, t);

    // Arms relaxed down alongside torso, forearms bent forward (-X) resting near knees
    lerpJoint(j.leftUpperArm, -0.24 + breath * 0.02, 0, -0.72, t);
    lerpJoint(j.rightUpperArm, -0.24 + breath * 0.02, 0, 0.72, t);
    lerpJoint(j.leftLowerArm, -0.45, 0, 0, t);
    lerpJoint(j.rightLowerArm, -0.45, 0, 0, t);
  }

  function applyRoarPose(timer, elapsed, t) {
    const j = rig.joints;
    if (timer < 0.45) {
      // Phase 1a: Startled snap-up, bracing arms to stand
      j.hips.position.y = THREE.MathUtils.lerp(j.hips.position.y, 0.98, t * 1.4);
      lerpJoint(j.torso, 0.12, 0, 0, t);
      lerpJoint(j.head, -0.22, 0, 0, t * 1.5);
      lerpJoint(j.leftUpperLeg, -0.25, 0, 0.08, t);
      lerpJoint(j.rightUpperLeg, -0.25, 0, -0.08, t);
      lerpJoint(j.leftLowerLeg, 0.35, 0, 0, t);
      lerpJoint(j.rightLowerLeg, 0.35, 0, 0, t);
      lerpJoint(j.leftUpperArm, -0.2, 0, -0.72, t);
      lerpJoint(j.rightUpperArm, -0.2, 0, 0.72, t);
      lerpJoint(j.leftLowerArm, -0.3, 0, 0, t);
      lerpJoint(j.rightLowerArm, -0.3, 0, 0, t);
    } else {
      // Phase 1b: Full DOORS Roar — head thrown back, arms spread wide
      j.hips.position.y = THREE.MathUtils.lerp(j.hips.position.y, 1.05, t);
      lerpJoint(j.torso, -0.18, 0, 0, t);
      lerpJoint(
        j.head,
        -0.46 + Math.sin(elapsed * 18) * 0.04,
        Math.sin(elapsed * 14) * 0.08,
        Math.cos(elapsed * 12) * 0.05,
        t * 1.3
      );
      lerpJoint(j.leftUpperLeg, -0.08, 0, 0.08, t);
      lerpJoint(j.rightUpperLeg, 0.08, 0, -0.08, t);
      lerpJoint(j.leftLowerLeg, 0.14, 0, 0, t);
      lerpJoint(j.rightLowerLeg, 0.14, 0, 0, t);
      lerpJoint(j.leftUpperArm, -0.52, 0.25, -0.42, t);
      lerpJoint(j.rightUpperArm, -0.52, -0.25, 0.42, t);
      lerpJoint(j.leftLowerArm, -0.28, 0, 0, t);
      lerpJoint(j.rightLowerArm, -0.28, 0, 0, t);
    }
  }

  function applyDoorsStalkingPose(elapsed, speedFactor, t) {
    const j = rig.joints;
    const stride = Math.sin(walkPhase);
    const bob = Math.abs(stride) * 0.075;
    j.hips.position.y = THREE.MathUtils.lerp(j.hips.position.y, 1.02 + bob, t);

    // Hunched 22-degree forward stalk + shoulder roll per heavy step
    lerpJoint(j.torso, 0.38, stride * 0.07, stride * 0.08, t);

    // Head thrust forward sniffing/listening, scanning side to side
    lerpJoint(
      j.head,
      -0.15 + Math.sin(elapsed * 4.2) * 0.05,
      stride * 0.28 + Math.sin(elapsed * 2.7) * 0.12,
      Math.cos(elapsed * 2.2) * 0.08,
      t
    );

    // Heavy high-knee strides (LowerLeg ALWAYS >= 0 so knee only bends backward)
    lerpJoint(j.leftUpperLeg, -stride * 0.62 * speedFactor, 0, 0.05, t);
    lerpJoint(j.rightUpperLeg, stride * 0.62 * speedFactor, 0, -0.05, t);
    lerpJoint(j.leftLowerLeg, Math.max(0, stride) * 0.85 * speedFactor, 0, 0, t);
    lerpJoint(j.rightLowerLeg, Math.max(0, -stride) * 0.85 * speedFactor, 0, 0, t);

    // Long arms bowed forward (-X) at elbows, swinging wide opposite to legs
    lerpJoint(j.leftUpperArm, stride * 0.65 * speedFactor, 0, -0.78, t);
    lerpJoint(j.rightUpperArm, -stride * 0.65 * speedFactor, 0, 0.78, t);
    lerpJoint(j.leftLowerArm, -0.44, 0, 0, t);
    lerpJoint(j.rightLowerArm, -0.44, 0, 0, t);
  }

  function applyInvestigatingPose(elapsed, t) {
    const j = rig.joints;
    // Crouch low to inspect gifts or bookshelves
    j.hips.position.y = THREE.MathUtils.lerp(j.hips.position.y, 0.86, t);
    lerpJoint(j.torso, 0.52, Math.sin(elapsed * 2.1) * 0.08, 0, t);

    // Tilt head close to listen/sniff
    lerpJoint(j.head, -0.18, Math.sin(elapsed * 3.5) * 0.26, 0.22, t);

    // Slight crouch in knees (UpperLeg forward -X, LowerLeg backward +X)
    lerpJoint(j.leftUpperLeg, -0.42, 0, 0.08, t);
    lerpJoint(j.rightUpperLeg, -0.38, 0, -0.08, t);
    lerpJoint(j.leftLowerLeg, 0.48, 0, 0, t);
    lerpJoint(j.rightLowerLeg, 0.44, 0, 0, t);

    // Reach long left arm forward to grope/probe while right arm balances
    lerpJoint(j.leftUpperArm, -1.18 + Math.sin(elapsed * 3.2) * 0.14, 0.12, -0.45, t);
    lerpJoint(j.leftLowerArm, -0.28 + Math.cos(elapsed * 3.8) * 0.12, 0, 0, t);
    lerpJoint(j.rightUpperArm, 0.22, 0, 0.75, t);
    lerpJoint(j.rightLowerArm, -0.35, 0, 0, t);
  }

  // Start immediately in natural sitting pose
  applySittingIdlePose(0, 1);

  return {
    object3D: container,

    isAlertActive() {
      return state !== 'RESTING';
    },

    triggerAlert(reason = 'button') {
      sound.playAlertRoar();
      if (state === 'RESTING' || state === 'SITTING_DOWN') {
        state = 'ALERT_ROAR';
        stateTimer = 0;
        waypointIndex = 0;
      } else if (state === 'RETURNING') {
        state = 'STALKING';
        stateTimer = 0;
        waypointIndex = 0;
      }
      return reason;
    },

    update(delta, elapsed) {
      const smooth = 1 - Math.exp(-8.5 * delta);

      if (state === 'RESTING') {
        container.position.lerp(REST_POS, smooth);
        container.rotation.y = lerpAngle(container.rotation.y, REST_YAW, smooth);
        applySittingIdlePose(elapsed, smooth);
        return;
      }

      if (state === 'ALERT_ROAR') {
        stateTimer += delta;
        applyRoarPose(stateTimer, elapsed, smooth);
        if (stateTimer >= ROAR_DURATION) {
          state = 'STALKING';
          stateTimer = 0;
        }
        return;
      }

      if (state === 'STALKING') {
        const wp = WAYPOINTS[waypointIndex];
        const dist = container.position.distanceTo(wp.pos);
        if (dist > 0.22) {
          lookTarget.copy(wp.pos);
          container.lookAt(lookTarget);
          const step = Math.min(dist, delta * 2.85);
          const dir = lookTarget.sub(container.position).normalize();
          container.position.addScaledVector(dir, step);

          walkPhase += delta * 7.2;
          const stepSign = Math.sin(walkPhase) >= 0 ? 1 : -1;
          if (stepSign !== lastStepSign) {
            lastStepSign = stepSign;
            sound.playFootstep(0.11);
          }
          applyDoorsStalkingPose(elapsed, 1.0, smooth);
        } else {
          state = 'INVESTIGATING';
          stateTimer = 0;
          if (typeof onInvestigate === 'function') {
            onInvestigate(waypointIndex);
          }
        }
        return;
      }

      if (state === 'INVESTIGATING') {
        stateTimer += delta;
        const wp = WAYPOINTS[waypointIndex];
        // Turn smoothly toward the gift/bookshelf being probed
        const dx = wp.lookAt.x - container.position.x;
        const dz = wp.lookAt.z - container.position.z;
        const targetYaw = Math.atan2(dx, dz);
        container.rotation.y = lerpAngle(container.rotation.y, targetYaw, smooth);

        applyInvestigatingPose(elapsed, smooth);

        if (stateTimer >= INVESTIGATE_DURATION) {
          waypointIndex += 1;
          if (waypointIndex < WAYPOINTS.length) {
            state = 'STALKING';
            stateTimer = 0;
          } else {
            state = 'RETURNING';
            stateTimer = 0;
          }
        }
        return;
      }

      if (state === 'RETURNING') {
        const dist = container.position.distanceTo(REST_POS);
        if (dist > 0.18) {
          lookTarget.copy(REST_POS);
          container.lookAt(lookTarget);
          const step = Math.min(dist, delta * 2.5);
          const dir = lookTarget.sub(container.position).normalize();
          container.position.addScaledVector(dir, step);

          walkPhase += delta * 5.0;
          applyDoorsStalkingPose(elapsed, 0.72, smooth);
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
        container.rotation.y = lerpAngle(container.rotation.y, REST_YAW, smooth);
        applySittingIdlePose(elapsed, 1 - Math.exp(-5 * delta));
        if (stateTimer >= 1.0) {
          state = 'RESTING';
          stateTimer = 0;
        }
      }
    },
  };
}
