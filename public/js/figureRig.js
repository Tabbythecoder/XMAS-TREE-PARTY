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

  const brim = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.048, 12, 28), whiteFurMat);
  brim.rotation.x = Math.PI / 2;
  hatGroup.add(brim);

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), whiteFurMat);
    puff.position.set(Math.cos(a) * 0.185, 0, Math.sin(a) * 0.185);
    hatGroup.add(puff);
  }

  const baseCone = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.178, 0.18, 20), redVelvetMat);
  baseCone.position.set(0, 0.09, 0);
  hatGroup.add(baseCone);

  const midGroup = new THREE.Group();
  midGroup.position.set(0.01, 0.17, 0);
  midGroup.rotation.z = -0.34;
  midGroup.rotation.x = 0.09;

  const midCone = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.105, 0.14, 18), redVelvetMat);
  midCone.position.set(0, 0.06, 0);
  midGroup.add(midCone);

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
 * Web Audio API synthesizer for DOORS Figure Scream (multi-layer distorted roar + library echo)
 * and heavy wooden floor footsteps. Unlocks AudioContext on any page click.
 */
export class DoorsSoundSynth {
  constructor() {
    this.ctx = null;
    this._distortionCurve = null;
    this._noiseBuffer = null;

    const unlock = () => {
      this._ensureCtx();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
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

  _getDistortionCurve(amount = 42) {
    if (this._distortionCurve) return this._distortionCurve;
    const n = 2048;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
    }
    this._distortionCurve = curve;
    return curve;
  }

  _getNoiseBuffer(ctx) {
    if (this._noiseBuffer) return this._noiseBuffer;
    const len = Math.floor(ctx.sampleRate * 0.2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this._noiseBuffer = buf;
    return buf;
  }

  playFigureScream() {
    const ctx = this._ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime;

    // Master output + Library echo delay
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.001, now);
    master.gain.exponentialRampToValueAtTime(0.34, now + 0.14);
    master.gain.exponentialRampToValueAtTime(0.28, now + 0.85);
    master.gain.exponentialRampToValueAtTime(0.001, now + 1.75);
    master.connect(ctx.destination);

    const delay = ctx.createDelay(0.5);
    delay.delayTime.value = 0.14;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.34;
    const echoFilter = ctx.createBiquadFilter();
    echoFilter.type = 'lowpass';
    echoFilter.frequency.value = 1400;

    master.connect(delay);
    delay.connect(echoFilter);
    echoFilter.connect(feedback);
    feedback.connect(delay);
    echoFilter.connect(ctx.destination);

    // WaveShaper distortion for DOORS monstrous rasp
    const shaper = ctx.createWaveShaper();
    shaper.curve = this._getDistortionCurve(46);
    shaper.oversample = '2x';
    shaper.connect(master);

    // Layer 1: Low guttural growl (110Hz -> 65Hz)
    const lowFilter = ctx.createBiquadFilter();
    lowFilter.type = 'lowpass';
    lowFilter.frequency.setValueAtTime(380, now);
    lowFilter.frequency.exponentialRampToValueAtTime(160, now + 1.6);
    lowFilter.connect(shaper);

    const lowSaw = ctx.createOscillator();
    lowSaw.type = 'sawtooth';
    lowSaw.frequency.setValueAtTime(110, now);
    lowSaw.frequency.exponentialRampToValueAtTime(65, now + 1.6);
    lowSaw.connect(lowFilter);

    const lowTri = ctx.createOscillator();
    lowTri.type = 'triangle';
    lowTri.frequency.setValueAtTime(82, now);
    lowTri.frequency.exponentialRampToValueAtTime(52, now + 1.6);
    lowTri.connect(lowFilter);

    // Layer 2: High raspy shriek (680Hz -> 920Hz -> 420Hz) through bandpass
    const highFilter = ctx.createBiquadFilter();
    highFilter.type = 'bandpass';
    highFilter.frequency.setValueAtTime(750, now);
    highFilter.frequency.linearRampToValueAtTime(1050, now + 0.45);
    highFilter.frequency.exponentialRampToValueAtTime(420, now + 1.55);
    highFilter.Q.value = 2.2;

    const highGain = ctx.createGain();
    highGain.gain.value = 0.55;
    highFilter.connect(highGain);
    highGain.connect(shaper);

    const shriekOsc = ctx.createOscillator();
    shriekOsc.type = 'sawtooth';
    shriekOsc.frequency.setValueAtTime(680, now);
    shriekOsc.frequency.linearRampToValueAtTime(920, now + 0.42);
    shriekOsc.frequency.exponentialRampToValueAtTime(420, now + 1.55);
    shriekOsc.connect(highFilter);

    lowSaw.start(now);
    lowTri.start(now);
    shriekOsc.start(now);
    lowSaw.stop(now + 1.75);
    lowTri.stop(now + 1.75);
    shriekOsc.stop(now + 1.75);
  }

  playHeavyFootstep(volume = 0.16) {
    const ctx = this._ensureCtx();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;

    // Deep floor thud (65Hz -> 28Hz)
    const thudGain = ctx.createGain();
    thudGain.gain.setValueAtTime(0.001, now);
    thudGain.gain.exponentialRampToValueAtTime(volume, now + 0.014);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    thudGain.connect(ctx.destination);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(65, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.18);
    osc.connect(thudGain);
    osc.start(now);
    osc.stop(now + 0.21);

    // Subtle oak floor creak / impact transient
    const noise = ctx.createBufferSource();
    noise.buffer = this._getNoiseBuffer(ctx);
    const creakFilter = ctx.createBiquadFilter();
    creakFilter.type = 'bandpass';
    creakFilter.frequency.value = 420;
    creakFilter.Q.value = 3.0;
    const creakGain = ctx.createGain();
    creakGain.gain.setValueAtTime(volume * 0.25, now);
    creakGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    noise.connect(creakFilter);
    creakFilter.connect(creakGain);
    creakGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.08);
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

function shortestAngleDist(from, to) {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Smoothly rotates currentYaw toward targetYaw with a max turn rate (rad/s)
 * and returns the remaining angular distance.
 */
function smoothTurnToward(container, targetYaw, maxTurnSpeed, delta) {
  const diff = shortestAngleDist(container.rotation.y, targetYaw);
  const maxStep = maxTurnSpeed * delta;
  const clampedTarget = container.rotation.y + THREE.MathUtils.clamp(diff, -maxStep, maxStep);
  container.rotation.y = THREE.MathUtils.damp(container.rotation.y, clampedTarget, 6.0, delta);
  return diff;
}

const _tmpEuler = new THREE.Euler();
const _tmpQuat = new THREE.Quaternion();

function slerpJoint(joint, rx, ry, rz, t) {
  _tmpEuler.set(rx, ry, rz, 'XYZ');
  _tmpQuat.setFromEuler(_tmpEuler);
  joint.quaternion.slerp(_tmpQuat, t);
}

export function createFigureController(gltfScene, { onInvestigate } = {}) {
  const rig = buildSegmentedRigFromModel(gltfScene);
  const sound = new DoorsSoundSynth();

  // Default chair anchor (updated dynamically when big_leather_chair_outdated.glb loads)
  const CHAIR_SEAT_POS = new THREE.Vector3(3.56, 0, 2.23);
  let CHAIR_YAW = -0.58;
  let SEAT_HEIGHT = 0.80;
  const STAND_EXIT_POS = new THREE.Vector3(3.03, 0, 3.05);

  const ROAR_AFTER_STAND_DURATION = 0.65;
  const STAND_UP_DURATION = 1.0;
  const STALK_SEGMENT_DURATION = 3.8;
  const INVESTIGATE_DURATION = 3.0;
  const PATROL_RADIUS = 4.85;

  const container = new THREE.Group();
  container.position.copy(CHAIR_SEAT_POS);
  container.rotation.y = CHAIR_YAW;
  container.add(rig.root);

  let state = 'CHAIR_SITTING_IDLE';
  let stateTimer = 0;
  let segmentIndex = 0; // 0: arc to stop 1, 1: arc to stop 2
  let orbitAngle = Math.atan2(STAND_EXIT_POS.z, STAND_EXIT_POS.x);
  let walkPhase = 0;
  let strideStrength = 0;
  let lastStepSign = 1;

  const moveDir = new THREE.Vector3();
  const targetPos = new THREE.Vector3();

  /**
   * CHAIR_SITTING_IDLE:
   * - Hips shifted to front half of cushion & raised by thigh thickness (seatHeight).
   * - Thighs parallel to cushion (-85 deg), knees at cushion front edge bent 88 deg down (+1.53 rad).
   * - Torso reclined -10 deg (-0.175 rad) against backrest, arms resting cleanly on armrests.
   */
  function applyChairSittingPose(elapsed, t) {
    const j = rig.joints;
    const breath = Math.sin(elapsed * 1.8);
    j.hips.position.y = THREE.MathUtils.lerp(j.hips.position.y, SEAT_HEIGHT, t);

    slerpJoint(j.torso, -0.175 + breath * 0.022, 0, 0, t);

    const scanWave = Math.sin(elapsed * 0.7) + 0.4 * Math.sin(elapsed * 1.9);
    slerpJoint(
      j.head,
      0.14 + breath * 0.03,
      scanWave * 0.36,
      Math.sin(elapsed * 0.7 + 0.6) * 0.1,
      t
    );

    // Thighs forward 85 deg (-1.48 rad), knees bent 88 deg (+1.53 rad) straight down to carpet
    slerpJoint(j.leftUpperLeg, -1.48, 0.04, 0.14, t);
    slerpJoint(j.rightUpperLeg, -1.48, -0.04, -0.14, t);
    slerpJoint(j.leftLowerLeg, 1.53, 0, 0, t);
    slerpJoint(j.rightLowerLeg, 1.53, 0, 0, t);

    // Arms widened slightly (-0.70 / +0.70) so elbows & forearms sit on top of armrests without clipping
    const tap = Math.sin(elapsed * 2.4) * 0.04;
    slerpJoint(j.leftUpperArm, -0.15 + breath * 0.015, 0, -0.70, t);
    slerpJoint(j.rightUpperArm, -0.15 + breath * 0.015, 0, 0.70, t);
    slerpJoint(j.leftLowerArm, -0.78, 0, 0, t);
    slerpJoint(j.rightLowerArm, -0.78 + tap, 0, 0, t);
  }

  /**
   * 2-Phase Standing Up (0.0-1.0s) using Quaternion.slerp:
   * - Phase 1 (0.0-0.4s): Startle, lean torso forward 25 deg, push hands down on armrests.
   * - Phase 2 (0.4-1.0s): Extend hips/knees to standing height while stepping forward off chair.
   */
  function applyStandingUpPose(timer, t) {
    const j = rig.joints;
    if (timer < 0.4) {
      j.hips.position.y = THREE.MathUtils.lerp(j.hips.position.y, SEAT_HEIGHT + 0.08, t);
      slerpJoint(j.torso, 0.44, 0, 0, t); // Lean forward 25 deg
      slerpJoint(j.head, -0.24, 0, 0, t); // Snap head up toward noise
      slerpJoint(j.leftUpperLeg, -1.15, 0.04, 0.12, t);
      slerpJoint(j.rightUpperLeg, -1.15, -0.04, -0.12, t);
      slerpJoint(j.leftLowerLeg, 1.25, 0, 0, t);
      slerpJoint(j.rightLowerLeg, 1.25, 0, 0, t);
      slerpJoint(j.leftUpperArm, 0.25, 0, -0.62, t);
      slerpJoint(j.rightUpperArm, 0.25, 0, 0.62, t);
      slerpJoint(j.leftLowerArm, -0.95, 0, 0, t);
      slerpJoint(j.rightLowerArm, -0.95, 0, 0, t);
    } else {
      const p = (timer - 0.4) / 0.6;
      j.hips.position.y = THREE.MathUtils.lerp(j.hips.position.y, 1.03, t);
      slerpJoint(j.torso, 0.18, 0, 0, t);
      slerpJoint(j.head, -0.12, 0, 0, t);
      // Step one leg slightly forward to clear the chair edge
      slerpJoint(j.leftUpperLeg, -0.35 * (1 - p * 0.4), 0, 0.06, t);
      slerpJoint(j.rightUpperLeg, 0.18 * (1 - p * 0.4), 0, -0.06, t);
      slerpJoint(j.leftLowerLeg, 0.42, 0, 0, t);
      slerpJoint(j.rightLowerLeg, 0.24, 0, 0, t);
      slerpJoint(j.leftUpperArm, -0.12, 0, -0.76, t);
      slerpJoint(j.rightUpperArm, -0.12, 0, 0.76, t);
      slerpJoint(j.leftLowerArm, -0.4, 0, 0, t);
      slerpJoint(j.rightLowerArm, -0.4, 0, 0, t);
    }
  }

  function applyRoarPose(elapsed, t) {
    const j = rig.joints;
    j.hips.position.y = THREE.MathUtils.lerp(j.hips.position.y, 1.05, t);
    slerpJoint(j.torso, -0.18, 0, 0, t);
    slerpJoint(
      j.head,
      -0.46 + Math.sin(elapsed * 18) * 0.04,
      Math.sin(elapsed * 14) * 0.08,
      Math.cos(elapsed * 12) * 0.05,
      t * 1.2
    );
    slerpJoint(j.leftUpperLeg, -0.08, 0, 0.08, t);
    slerpJoint(j.rightUpperLeg, 0.08, 0, -0.08, t);
    slerpJoint(j.leftLowerLeg, 0.14, 0, 0, t);
    slerpJoint(j.rightLowerLeg, 0.14, 0, 0, t);
    slerpJoint(j.leftUpperArm, -0.52, 0.25, -0.42, t);
    slerpJoint(j.rightUpperArm, -0.52, -0.25, 0.42, t);
    slerpJoint(j.leftLowerArm, -0.28, 0, 0, t);
    slerpJoint(j.rightLowerArm, -0.28, 0, 0, t);
  }

  function applyDoorsStalkingPose(elapsed, speedFactor, headLeadYaw, t) {
    const j = rig.joints;
    const stride = Math.sin(walkPhase) * strideStrength;
    const bob = Math.abs(stride) * 0.07;
    j.hips.position.y = THREE.MathUtils.lerp(j.hips.position.y, 1.02 + bob, t);

    slerpJoint(j.torso, 0.36, stride * 0.07, stride * 0.08, t);
    // Head leads the turn ~0.2s ahead of the body + subtle hunting sway
    slerpJoint(
      j.head,
      -0.14 + Math.sin(elapsed * 4.2) * 0.05,
      headLeadYaw + stride * 0.18,
      Math.cos(elapsed * 2.2) * 0.07,
      t
    );

    slerpJoint(j.leftUpperLeg, -stride * 0.62 * speedFactor, 0, 0.05, t);
    slerpJoint(j.rightUpperLeg, stride * 0.62 * speedFactor, 0, -0.05, t);
    slerpJoint(j.leftLowerLeg, Math.max(0, stride) * 0.85 * speedFactor, 0, 0, t);
    slerpJoint(j.rightLowerLeg, Math.max(0, -stride) * 0.85 * speedFactor, 0, 0, t);

    slerpJoint(j.leftUpperArm, stride * 0.65 * speedFactor, 0, -0.78, t);
    slerpJoint(j.rightUpperArm, -stride * 0.65 * speedFactor, 0, 0.78, t);
    slerpJoint(j.leftLowerArm, -0.44, 0, 0, t);
    slerpJoint(j.rightLowerArm, -0.44, 0, 0, t);
  }

  /**
   * Investigating (3.0s):
   * - Feet planted, upper body & head turn RIGHT then LEFT while probing with long arm.
   */
  function applyInvestigatingPose(timer, elapsed, t) {
    const j = rig.joints;
    j.hips.position.y = THREE.MathUtils.lerp(j.hips.position.y, 0.96, t);

    // Look right in first 1.5s, then left in next 1.5s
    const scanSide = timer < 1.5 ? -0.45 : 0.45;
    slerpJoint(j.torso, 0.52, scanSide * 0.55, 0, t);
    slerpJoint(j.head, -0.16, scanSide * 0.75, scanSide * 0.25, t);

    slerpJoint(j.leftUpperLeg, -0.26, 0, 0.08, t);
    slerpJoint(j.leftLowerLeg, 0.44, 0, 0, t);
    slerpJoint(j.rightUpperLeg, 0.18, 0, -0.08, t);
    slerpJoint(j.rightLowerLeg, 0.38, 0, 0, t);

    const probeSweep = Math.sin(elapsed * 2.4);
    slerpJoint(j.leftUpperArm, -1.22, scanSide * 0.3 + probeSweep * 0.24, -0.42, t);
    slerpJoint(j.leftLowerArm, -0.32, probeSweep * 0.32, 0, t);
    slerpJoint(j.rightUpperArm, 0.45, 0, 0.68, t);
    slerpJoint(j.rightLowerArm, -0.25, 0, 0, t);
  }

  applyChairSittingPose(0, 1);

  return {
    object3D: container,

    setChairAnchor({ seatPos, seatHeight, chairYaw, standExitPos }) {
      CHAIR_SEAT_POS.copy(seatPos);
      SEAT_HEIGHT = seatHeight;
      CHAIR_YAW = chairYaw;
      STAND_EXIT_POS.copy(standExitPos);
      if (state === 'CHAIR_SITTING_IDLE') {
        container.position.copy(CHAIR_SEAT_POS);
        container.rotation.y = CHAIR_YAW;
        applyChairSittingPose(0, 1);
      }
    },

    isAlertActive() {
      return state !== 'CHAIR_SITTING_IDLE';
    },

    triggerAlert(reason = 'button') {
      sound.playFigureScream();
      if (state === 'CHAIR_SITTING_IDLE' || state === 'SITTING_DOWN') {
        state = 'STANDING_UP';
        stateTimer = 0;
        segmentIndex = 0;
      } else if (state === 'RETURNING_TO_CHAIR') {
        state = 'STALKING';
        stateTimer = 0;
        segmentIndex = 0;
      }
      return reason;
    },

    update(delta, elapsed) {
      const smooth = 1 - Math.exp(-8.5 * delta);

      if (state === 'CHAIR_SITTING_IDLE') {
        container.position.lerp(CHAIR_SEAT_POS, smooth);
        smoothTurnToward(container, CHAIR_YAW, 3.8, delta);
        applyChairSittingPose(elapsed, smooth);
        return;
      }

      if (state === 'STANDING_UP') {
        stateTimer += delta;
        smoothTurnToward(container, CHAIR_YAW, 3.8, delta);
        // Smoothly step forward off the chair cushion during Phase 2 (0.4s - 1.0s)
        if (stateTimer >= 0.4) {
          const p = Math.min(1, (stateTimer - 0.4) / 0.6);
          container.position.lerpVectors(CHAIR_SEAT_POS, STAND_EXIT_POS, p);
        }
        applyStandingUpPose(stateTimer, smooth);
        if (stateTimer >= STAND_UP_DURATION) {
          container.position.copy(STAND_EXIT_POS);
          orbitAngle = Math.atan2(STAND_EXIT_POS.z, STAND_EXIT_POS.x);
          state = 'ROAR';
          stateTimer = 0;
        }
        return;
      }

      if (state === 'ROAR') {
        stateTimer += delta;
        // Turn head/body smoothly toward the circular orbit tangent before striding
        const tangentYaw = Math.atan2(-Math.sin(orbitAngle), Math.cos(orbitAngle));
        smoothTurnToward(container, tangentYaw, 3.8, delta);
        applyRoarPose(elapsed, smooth);
        if (stateTimer >= ROAR_AFTER_STAND_DURATION) {
          state = 'STALKING';
          stateTimer = 0;
        }
        return;
      }

      if (state === 'STALKING') {
        stateTimer += delta;
        // Advance smoothly along circular orbit around tree (counter-clockwise)
        const angularSpeed = 0.56;
        orbitAngle += angularSpeed * delta;
        targetPos.set(Math.cos(orbitAngle) * PATROL_RADIUS, 0, Math.sin(orbitAngle) * PATROL_RADIUS);

        const dx = targetPos.x - container.position.x;
        const dz = targetPos.z - container.position.z;
        const dist = Math.hypot(dx, dz);

        if (dist > 0.001) {
          const targetYaw = Math.atan2(dx, dz);
          const angleDiff = smoothTurnToward(container, targetYaw, 3.8, delta);
          const headLeadYaw = THREE.MathUtils.clamp(angleDiff * 0.45, -0.45, 0.45);

          const isPivoting = Math.abs(angleDiff) > 0.5;
          const stepFactor = isPivoting ? 0.35 : 1.0;
          container.position.lerp(targetPos, 1 - Math.exp(-5.5 * stepFactor * delta));

          strideStrength = THREE.MathUtils.damp(strideStrength, 1.0, 6.0, delta);
          walkPhase += delta * 7.2;

          const stepSign = Math.sin(walkPhase) >= 0 ? 1 : -1;
          if (stepSign !== lastStepSign) {
            lastStepSign = stepSign;
            sound.playHeavyFootstep(0.16);
          }
          applyDoorsStalkingPose(elapsed, 1.0, headLeadYaw, smooth);
        }

        if (stateTimer >= STALK_SEGMENT_DURATION) {
          state = 'INVESTIGATING';
          stateTimer = 0;
          if (typeof onInvestigate === 'function') {
            onInvestigate(segmentIndex);
          }
        }
        return;
      }

      if (state === 'INVESTIGATING') {
        stateTimer += delta;
        strideStrength = THREE.MathUtils.damp(strideStrength, 0, 9.0, delta);
        applyInvestigatingPose(stateTimer, elapsed, smooth);

        if (stateTimer >= INVESTIGATE_DURATION) {
          segmentIndex += 1;
          if (segmentIndex < 2) {
            state = 'STALKING';
            stateTimer = 0;
          } else {
            state = 'RETURNING_TO_CHAIR';
            stateTimer = 0;
          }
        }
        return;
      }

      if (state === 'RETURNING_TO_CHAIR') {
        const dist = container.position.distanceTo(STAND_EXIT_POS);
        if (dist > 0.22) {
          const dx = STAND_EXIT_POS.x - container.position.x;
          const dz = STAND_EXIT_POS.z - container.position.z;
          const targetYaw = Math.atan2(dx, dz);
          const angleDiff = smoothTurnToward(container, targetYaw, 3.8, delta);
          const headLeadYaw = THREE.MathUtils.clamp(angleDiff * 0.45, -0.45, 0.45);

          const isPivoting = Math.abs(angleDiff) > 0.45;
          const moveSpeed = isPivoting ? 2.6 * 0.25 : 2.6;
          moveDir.set(dx, 0, dz).normalize();
          container.position.addScaledVector(moveDir, Math.min(dist, delta * moveSpeed));

          strideStrength = THREE.MathUtils.damp(strideStrength, 0.9, 6.0, delta);
          walkPhase += delta * 6.0;

          const stepSign = Math.sin(walkPhase) >= 0 ? 1 : -1;
          if (stepSign !== lastStepSign) {
            lastStepSign = stepSign;
            sound.playHeavyFootstep(0.13);
          }
          applyDoorsStalkingPose(elapsed, 0.85, headLeadYaw, smooth);
        } else {
          container.position.copy(STAND_EXIT_POS);
          // Turn back to the chair (face CHAIR_YAW) before sitting down
          const angleDiff = smoothTurnToward(container, CHAIR_YAW, 3.8, delta);
          strideStrength = THREE.MathUtils.damp(strideStrength, 0, 8.0, delta);
          if (Math.abs(angleDiff) < 0.1) {
            state = 'SITTING_DOWN';
            stateTimer = 0;
          } else {
            walkPhase += delta * 4.5;
            applyDoorsStalkingPose(elapsed, 0.35, 0, smooth);
          }
        }
        return;
      }

      if (state === 'SITTING_DOWN') {
        stateTimer += delta;
        const p = Math.min(1, stateTimer / 1.0);
        container.position.lerpVectors(STAND_EXIT_POS, CHAIR_SEAT_POS, p);
        smoothTurnToward(container, CHAIR_YAW, 3.8, delta);
        applyChairSittingPose(elapsed, 1 - Math.exp(-5.0 * delta));
        if (stateTimer >= 1.0) {
          container.position.copy(CHAIR_SEAT_POS);
          state = 'CHAIR_SITTING_IDLE';
          stateTimer = 0;
        }
      }
    },
  };
}
