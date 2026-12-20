import * as THREE from 'three';
import { PAGE_PHYSICS_CONFIG } from './pagePhysicsConfig';

export const PAGE_WIDTH = 1.0;
export const PAGE_HEIGHT = 1.5; // Exact 2:3 comic book aspect ratio

const smoothstep = (edge0, edge1, x) => {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

/**
 * Create a single reusable subdivided PlaneGeometry anchored at the spine (x = 0 -> x = PAGE_WIDTH).
 */
export const createPageCurlGeometry = (
  segX = PAGE_PHYSICS_CONFIG.meshSegmentsX,
  segY = PAGE_PHYSICS_CONFIG.meshSegmentsY
) => {
  const geom = new THREE.PlaneGeometry(PAGE_WIDTH, PAGE_HEIGHT, segX, segY);
  geom.translate(PAGE_WIDTH / 2, 0, 0);

  const pos = geom.attributes.position;
  const basePositions = new Float32Array(pos.array.length);
  basePositions.set(pos.array);
  geom.userData.basePositions = basePositions;

  // Store normalized UVs once for zero-allocation deformation
  const normU = new Float32Array(pos.count);
  const normV = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i += 1) {
    normU[i] = basePositions[i * 3] / PAGE_WIDTH;
    normV[i] = (basePositions[i * 3 + 1] + PAGE_HEIGHT / 2) / PAGE_HEIGHT;
  }
  geom.userData.normU = normU;
  geom.userData.normV = normV;

  return geom;
};

/**
 * C2-continuous, zero-discontinuity physical page-curl deformation.
 * Sweeps seamlessly from flat right (p = 0) through a curved, diagonally curling arch
 * across the spine (p = 0.5) to flat left (p = 1) with NO snapping or sudden flattening.
 *
 * Updates vertex positions in-place with ZERO heap allocations per frame.
 */
export const deformPageGeometry = (
  geom,
  progress,
  gripY = 0.25,
  mirrorX = false
) => {
  const p = Math.max(0, Math.min(1, progress));
  const pos = geom.attributes.position;
  const arr = pos.array;
  const base = geom.userData.basePositions;
  const normU = geom.userData.normU;
  const normV = geom.userData.normV;

  const { curlIntensity, gravityInfluence, stiffness } = PAGE_PHYSICS_CONFIG;

  // Smooth bell curve peaking at p = 0.5 and strictly 0 at p = 0 and p = 1
  const bell = Math.sin(p * Math.PI);
  const softBell = bell * bell; // Even smoother lift-in and settle-out at endpoints

  // Continuous spine rotation 0 -> PI across the FULL [0, 1] range (no discontinuity!)
  const spineAngle = p * Math.PI;
  const cosA = Math.cos(spineAngle);
  const sinA = Math.sin(spineAngle);

  // Diagonal corner twist controlled by vertical grip point (0 = bottom, 1 = top)
  const gripBias = (0.5 - gripY) * 0.42;

  // Paper curl arch strength (higher curl when less stiff)
  const archAmp = curlIntensity * (1.28 - stiffness * 0.45) * 0.52;

  const count = pos.count;
  for (let i = 0; i < count; i += 1) {
    const i3 = i * 3;
    const bx = base[i3];
    const by = base[i3 + 1];
    const u = normU[i];
    const v = normV[i];

    // Smooth spine clamping so the binding edge stays firmly anchored
    const flex = u * u * (3 - 2 * u); // smoothstep(0, 1, u)

    // Progressive lag across the sheet: free edge lags/curls smoothly behind spine angle
    const cornerLag = gripBias * (v - 0.5) * u * bell;
    const lagAngle = -archAmp * Math.sin(u * Math.PI * 0.85) * bell + cornerLag;
    const localAngle = Math.max(0, Math.min(Math.PI, spineAngle + lagAngle * flex));

    // Radial arc position around spine (preserves sheet width without rubbery stretching)
    const cosL = Math.cos(localAngle);
    const sinL = Math.sin(localAngle);

    // Subtle S-curve curl at the leading free edge
    const curlLift =
      archAmp * 0.28 * bell * smoothstep(0.35, 1.0, u) * Math.sin((u - 0.35) * Math.PI * 1.15);

    // Gravity-like downward sag on the raised center/edge
    const sag = gravityInfluence * softBell * u * (1.0 - Math.abs(v - 0.5) * 0.5);

    let wx = bx * cosL + curlLift * (cosA * 0.5 - sinA * 0.35);
    let wz = Math.max(0.002, bx * sinL + curlLift * 0.65 - sag);

    // Keep spine edge (u = 0) completely flat on the binding plane
    const spinePin = smoothstep(0.0, 0.05, u);
    wz = 0.002 + (wz - 0.002) * spinePin;

    // Gentle organic vertical taper from corner lift
    const wy = by + 0.012 * bell * (v - 0.5) * flex;

    if (mirrorX) {
      wx = -wx;
    }

    arr[i3] = wx;
    arr[i3 + 1] = wy;
    arr[i3 + 2] = wz;
  }

  pos.needsUpdate = true;
  geom.computeVertexNormals();
};
