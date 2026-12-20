import { motion } from 'framer-motion';
import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';

const FLOWER_PALETTES = [
  ['#ffd700', '#ffaa00', '#fff3b0'], // Golden marigold
  ['#f472b6', '#fbcfe8', '#fde047'], // Pink rose
  ['#c084fc', '#e9d5ff', '#ffd700'], // Lavender lotus
  ['#fb7185', '#fecdd3', '#fef08a'], // Coral camellia
  ['#38bdf8', '#bae6fd', '#fde047'], // Celestial blue bloom
];

/**
 * Animated SVG flower bud that smoothly opens and spreads petals outward
 * behind each nickname transition.
 */
export default function FlowerBloom({ variantIndex = 0 }) {
  const reducedMotion = useReducedMotionPref();
  const [outer, inner, core] = FLOWER_PALETTES[variantIndex % FLOWER_PALETTES.length];
  const petals = [0, 45, 90, 135, 180, 225, 270, 315];

  return (
    <motion.svg
      className="bw-flower-bloom"
      viewBox="-100 -100 200 200"
      aria-hidden="true"
      initial={reducedMotion ? { opacity: 0.4, scale: 1 } : { opacity: 0, scale: 0.18, rotate: -35 }}
      animate={reducedMotion ? { opacity: 0.4, scale: 1 } : { opacity: [0, 0.85, 0.3], scale: [0.18, 1.12, 1.38], rotate: 18 }}
      exit={{ opacity: 0, scale: 1.5 }}
      transition={{ duration: reducedMotion ? 0.2 : 1.55, ease: [0.22, 1, 0.36, 1] }}
    >
      {petals.map((deg) => (
        <ellipse
          key={`o-${deg}`}
          cx="0"
          cy="-44"
          rx="18"
          ry="34"
          fill={outer}
          fillOpacity="0.48"
          transform={`rotate(${deg})`}
        />
      ))}
      {petals.map((deg) => (
        <ellipse
          key={`i-${deg}`}
          cx="0"
          cy="-28"
          rx="11"
          ry="22"
          fill={inner}
          fillOpacity="0.62"
          transform={`rotate(${deg + 22.5})`}
        />
      ))}
      <circle cx="0" cy="0" r="14" fill={core} fillOpacity="0.88" />
    </motion.svg>
  );
}
