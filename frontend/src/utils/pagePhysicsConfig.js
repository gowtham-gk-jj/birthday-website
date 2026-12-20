/**
 * Central Physics Configuration for the Consistent-60fps Physical Page-Curl Engine.
 * Critically damped spring: damping = 2 * sqrt(springStrength).
 * With springStrength = 180 -> critical damping ≈ 26.8 (settles cleanly in ~520–620 ms).
 */
export const PAGE_PHYSICS_CONFIG = {
  // Paper deformation properties
  stiffness: 0.85,
  curlIntensity: 0.56,
  gravityInfluence: 0.028,
  dragResistance: 0.94,
  maxBendAngle: Math.PI * 0.95,
  curlRadius: 0.18,
  pageThickness: 0.0035,

  // Crisp critically damped spring (zero overshoot, zero sluggish tail)
  springStrength: 180,
  damping: 26.8,
  releaseDistanceThreshold: 0.22,
  releaseVelocityThreshold: 0.85,
  settlingDurationMs: 580,
  pointerFollowRate: 30,

  // Optimized mesh resolution
  meshSegmentsX: 24,
  meshSegmentsY: 16,

  // Texture prewarm cache size (holds current + next + previous spreads safely)
  maxCachedTextures: 10,

  // Lighting & dynamic fold shadows
  ambientLightIntensity: 0.8,
  directionalLightIntensity: 0.82,
  castShadowMaxOpacity: 0.42,
  foldShadowIntensity: 0.32,
};
