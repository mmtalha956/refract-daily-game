import React, { useEffect, useImperativeHandle, useRef } from 'react';

export interface ParticleBurstHandle {
  burst: (nx: number, ny: number, color: string, count?: number, ring?: boolean) => void;
  celebrate: () => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  decay: number;
}

interface ShockRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  alpha: number;
}

export const ParticleCanvas = React.forwardRef<ParticleBurstHandle>((_, ref) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const ringsRef = useRef<ShockRing[]>([]);
  const rafRef = useRef<number | null>(null);

  const startLoop = () => {
    if (rafRef.current !== null) return;
    const tick = () => {
      const canvas = canvasRef.current;
      if (!canvas) {
        rafRef.current = null;
        return;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafRef.current = null;
        return;
      }

      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && (canvas.width !== Math.round(rect.width * dpr) || canvas.height !== Math.round(rect.height * dpr))) {
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, rect.width, rect.height);

      // Update & draw shockwave rings
      const nextRings: ShockRing[] = [];
      for (const r of ringsRef.current) {
        r.radius += (r.maxRadius - r.radius) * 0.18 + 0.6;
        r.alpha -= 0.045;
        if (r.alpha > 0.02) {
          ctx.beginPath();
          ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
          ctx.strokeStyle = r.color;
          ctx.globalAlpha = Math.max(0, r.alpha);
          ctx.lineWidth = 2;
          ctx.stroke();
          nextRings.push(r);
        }
      }
      ringsRef.current = nextRings;

      // Update & draw sparks
      const nextParticles: Particle[] = [];
      for (const p of particlesRef.current) {
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.alpha -= p.decay;
        if (p.alpha > 0.02) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.fill();
          nextParticles.push(p);
        }
      }
      particlesRef.current = nextParticles;
      ctx.restore();

      if (particlesRef.current.length > 0 || ringsRef.current.length > 0) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };
    rafRef.current = window.requestAnimationFrame(tick);
  };

  useImperativeHandle(ref, () => ({
    burst(nx: number, ny: number, color: string, count = 14, ring = false) {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0) return;

      const px = nx * rect.width;
      const py = ny * rect.height;

      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
        const speed = 1.2 + Math.random() * 2.8;
        particlesRef.current.push({
          x: px,
          y: py,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: 1.4 + Math.random() * 2,
          color,
          alpha: 1,
          decay: 0.032 + Math.random() * 0.022,
        });
      }

      if (ring) {
        ringsRef.current.push({
          x: px,
          y: py,
          radius: 6,
          maxRadius: Math.min(rect.width, rect.height) * 0.14,
          color,
          alpha: 0.85,
        });
      }

      startLoop();
    },
    celebrate() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0) return;
      const colors = ['#FF4500', '#10B981', '#F59E0B', '#38BDF8', '#A78BFA'];
      for (let i = 0; i < 42; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.8 + Math.random() * 4.5;
        particlesRef.current.push({
          x: rect.width * (0.2 + Math.random() * 0.6),
          y: rect.height * (0.2 + Math.random() * 0.6),
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.6,
          radius: 1.8 + Math.random() * 2.4,
          color: colors[i % colors.length],
          alpha: 1,
          decay: 0.02 + Math.random() * 0.018,
        });
      }
      startLoop();
    },
  }));

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-2 w-[calc(100%-1rem)] h-[calc(100%-1rem)] pointer-events-none z-30"
    />
  );
});

ParticleCanvas.displayName = 'ParticleCanvas';
