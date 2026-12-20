import { useEffect, useRef } from 'react';
import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';

const BALLOONS = [
  { left: '6%', color: 'radial-gradient(circle at 32% 30%, #ffd6e0, #f43f5e)', delay: '0s', dur: '11s' },
  { left: '18%', color: 'radial-gradient(circle at 32% 30%, #fef08a, #eab308)', delay: '2.2s', dur: '13s' },
  { left: '78%', color: 'radial-gradient(circle at 32% 30%, #ddd6fe, #7c3aed)', delay: '1.1s', dur: '12s' },
  { left: '90%', color: 'radial-gradient(circle at 32% 30%, #bae6fd, #0284c7)', delay: '3.4s', dur: '14s' },
  { left: '42%', color: 'radial-gradient(circle at 32% 30%, #fbcfe8, #ec4899)', delay: '5.5s', dur: '13.5s' },
  { left: '64%', color: 'radial-gradient(circle at 32% 30%, #bbf7d0, #16a34a)', delay: '4.2s', dur: '12.5s' },
];

const PETALS = [
  { left: '10%', bg: '#ffb3d9', delay: '0s', dur: '9s' },
  { left: '26%', bg: '#ffe066', delay: '1.8s', dur: '11s' },
  { left: '48%', bg: '#f472b6', delay: '0.6s', dur: '10s' },
  { left: '69%', bg: '#fde047', delay: '2.7s', dur: '9.5s' },
  { left: '84%', bg: '#d8b4fe', delay: '1.2s', dur: '12s' },
];

/**
 * Lightweight GPU-friendly particle canvas (golden glowing particles, stars, and soft sparkles)
 * plus layered CSS balloons, petals, and butterflies. Respects prefers-reduced-motion.
 */
export default function BirthdayEffects({ intensify = false }) {
  const canvasRef = useRef(null);
  const reducedMotion = useReducedMotionPref();

  useEffect(() => {
    if (reducedMotion) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const isMobile = width < 640;
    const count = intensify ? (isMobile ? 55 : 95) : isMobile ? 32 : 58;
    const colors = ['#ffd700', '#fff3b0', '#ffb3d9', '#c4b5fd', '#7dd3fc'];

    const particles = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * (intensify ? 3.2 : 2.3) + 0.9,
      vx: (Math.random() - 0.5) * 0.4,
      vy: -Math.random() * (intensify ? 0.85 : 0.45) - 0.12,
      alpha: Math.random() * 0.75 + 0.25,
      twinkle: Math.random() * Math.PI * 2,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));

    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    const tick = () => {
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.twinkle += 0.035;
        if (p.y < -12) {
          p.y = height + 12;
          p.x = Math.random() * width;
        }
        if (p.x < -12) p.x = width + 12;
        if (p.x > width + 12) p.x = -12;

        const a = p.alpha * (0.55 + 0.45 * Math.sin(p.twinkle));
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = a;
        ctx.shadowBlur = 10;
        ctx.shadowColor = p.color;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [intensify, reducedMotion]);

  return (
    <>
      <div className="bw-ambient-glow" aria-hidden="true" />
      <canvas ref={canvasRef} className="bw-canvas" aria-hidden="true" />

      {!reducedMotion && (
        <div className="bw-balloon-layer" aria-hidden="true">
          {BALLOONS.map((b, i) => (
            <div
              key={i}
              className="bw-balloon"
              style={{
                left: b.left,
                background: b.color,
                animationDelay: b.delay,
                animationDuration: b.dur,
              }}
            />
          ))}
          {PETALS.map((p, i) => (
            <div
              key={`p-${i}`}
              className="bw-petal"
              style={{
                left: p.left,
                background: p.bg,
                animationDelay: p.delay,
                animationDuration: p.dur,
              }}
            />
          ))}
          {intensify && (
            <>
              <span className="bw-butterfly" style={{ top: '22%', left: '14%' }}>🦋</span>
              <span className="bw-butterfly" style={{ top: '26%', right: '16%', animationDelay: '2.1s' }}>🦋</span>
            </>
          )}
        </div>
      )}
    </>
  );
}
