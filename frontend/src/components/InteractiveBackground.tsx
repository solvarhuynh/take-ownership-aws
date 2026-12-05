import { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  vx: number;
  vy: number;
  size: number;
  accent: string;
}

const BRAND_ACCENTS = ['#06D6A0', '#118AB2', '#FFC145', '#F78C6B'];

export function InteractiveBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const pointer = { x: -9999, y: -9999, active: false };
    let particles: Particle[] = [];

    const buildGrid = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const spacing = width < 768 ? 52 : 44;
      const cols = Math.ceil(width / spacing) + 1;
      const rows = Math.ceil(height / spacing) + 1;
      particles = [];

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const bx = c * spacing + (r % 2 === 0 ? 0 : spacing * 0.35);
          const by = r * spacing;
          particles.push({
            x: bx,
            y: by,
            baseX: bx,
            baseY: by,
            vx: 0,
            vy: 0,
            size: 1.5,
            accent: BRAND_ACCENTS[(r * 7 + c * 3) % BRAND_ACCENTS.length],
          });
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };

    const onPointerLeave = () => {
      pointer.active = false;
      pointer.x = -9999;
      pointer.y = -9999;
    };

    const INFLUENCE_RADIUS = 145;

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      const baseColor = isDark ? 'rgba(205, 216, 219, 0.14)' : 'rgba(7, 59, 76, 0.10)';

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const dist = Math.hypot(dx, dy);

        let proximity = 0;
        if (pointer.active && dist < INFLUENCE_RADIUS && dist > 0.01) {
          proximity = 1 - dist / INFLUENCE_RADIUS;
          const push = proximity * proximity * 18;
          p.vx += (dx / dist) * push * 0.12;
          p.vy += (dy / dist) * push * 0.12;
        }

        // Spring back toward home grid position
        p.vx += (p.baseX - p.x) * 0.075;
        p.vy += (p.baseY - p.y) * 0.075;
        p.vx *= 0.82;
        p.vy *= 0.82;
        p.x += p.vx;
        p.y += p.vy;

        const radius = p.size + proximity * 2.4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);

        if (proximity > 0.12) {
          ctx.fillStyle = p.accent;
          ctx.globalAlpha = Math.min(0.85, 0.25 + proximity * 0.65);
        } else {
          ctx.fillStyle = baseColor;
          ctx.globalAlpha = 1;
        }
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      rafId = window.requestAnimationFrame(render);
    };

    buildGrid();
    window.addEventListener('resize', buildGrid);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave);
    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', buildGrid);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  return <canvas ref={canvasRef} className="interactive-bg-canvas" aria-hidden="true" />;
}
