import { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  vx: number;
  vy: number;
  size: number;
  accentIdx: number;
  phase: number;
  pulseSpeed: number;
  driftRadius: number;
  isFirefly: boolean;
}

const BRAND_ACCENTS = ['#06D6A0', '#FFC145', '#118AB2', '#F78C6B'];

function makeGlowSprite(hex: string): HTMLCanvasElement {
  const size = 36;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const gctx = off.getContext('2d');
  if (!gctx) return off;

  const half = size / 2;
  const grad = gctx.createRadialGradient(half, half, 0.5, half, half, half);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.22, hex);
  grad.addColorStop(0.55, `${hex}66`);
  grad.addColorStop(1, `${hex}00`);

  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, size, size);
  return off;
}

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

    const glowSprites = BRAND_ACCENTS.map(makeGlowSprite);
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

      // Denser particle grid for both Light & Dark modes
      const spacing = width < 768 ? 32 : 26;
      const cols = Math.ceil(width / spacing) + 1;
      const rows = Math.ceil(height / spacing) + 1;
      particles = [];

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const bx = c * spacing + (r % 2 === 0 ? 0 : spacing * 0.5);
          const by = r * spacing;
          const hash = (r * 31 + c * 17) % 100;
          particles.push({
            x: bx,
            y: by,
            baseX: bx,
            baseY: by,
            vx: 0,
            vy: 0,
            size: 1.45 + (hash % 3) * 0.35,
            accentIdx: (r * 7 + c * 3) % BRAND_ACCENTS.length,
            phase: (hash / 100) * Math.PI * 2,
            pulseSpeed: 0.0014 + (hash % 7) * 0.00035,
            driftRadius: 3.5 + (hash % 6) * 1.4,
            // ~34% of particles act as glowing fireflies in Dark Mode
            isFirefly: hash % 3 === 0,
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

    const INFLUENCE_RADIUS = 185;

    const render = (now: number) => {
      ctx.clearRect(0, 0, width, height);
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        // In Dark Mode, particles gently float like fireflies around their anchor
        const targetX = isDark
          ? p.baseX + Math.cos(now * p.pulseSpeed + p.phase) * p.driftRadius
          : p.baseX;
        const targetY = isDark
          ? p.baseY + Math.sin(now * p.pulseSpeed * 1.15 + p.phase) * p.driftRadius
          : p.baseY;

        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const dist = Math.hypot(dx, dy);

        let proximity = 0;
        if (pointer.active && dist < INFLUENCE_RADIUS && dist > 0.01) {
          proximity = 1 - dist / INFLUENCE_RADIUS;
          const push = proximity * proximity * 22;
          p.vx += (dx / dist) * push * 0.13;
          p.vy += (dy / dist) * push * 0.13;
        }

        p.vx += (targetX - p.x) * 0.072;
        p.vy += (targetY - p.y) * 0.072;
        p.vx *= 0.83;
        p.vy *= 0.83;
        p.x += p.vx;
        p.y += p.vy;

        if (isDark) {
          // Firefly mode: twinkling luminous glow halos + bright flare near cursor
          const twinkle = (Math.sin(now * p.pulseSpeed * 2.1 + p.phase) + 1) * 0.5;
          if (p.isFirefly || proximity > 0.08) {
            const glowAlpha = Math.min(
              0.95,
              (p.isFirefly ? 0.22 + twinkle * 0.52 : 0.08) + proximity * 0.72
            );
            const spriteSize = (p.isFirefly ? 12 + twinkle * 6 : 10) + proximity * 15;
            ctx.globalAlpha = glowAlpha;
            ctx.drawImage(
              glowSprites[p.accentIdx],
              p.x - spriteSize / 2,
              p.y - spriteSize / 2,
              spriteSize,
              spriteSize
            );
          } else {
            ctx.globalAlpha = 0.12 + twinkle * 0.1;
            ctx.fillStyle = '#CDD8DB';
            ctx.beginPath();
            ctx.arc(p.x, p.y, 1.15, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          // Light mode: dense crisp Antigravity dot matrix + vibrant cursor wave
          const radius = p.size + proximity * 2.7;
          ctx.beginPath();
          ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
          if (proximity > 0.08) {
            ctx.fillStyle = BRAND_ACCENTS[p.accentIdx];
            ctx.globalAlpha = Math.min(0.92, 0.3 + proximity * 0.68);
          } else {
            ctx.fillStyle = 'rgba(7, 59, 76, 0.16)';
            ctx.globalAlpha = 1;
          }
          ctx.fill();
        }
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
