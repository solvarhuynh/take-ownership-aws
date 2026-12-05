import { useEffect, useRef } from 'react';

interface CapsuleParticle {
  baseX: number;
  baseY: number;
  phase: number;
  speed: number;
  colorOffset: number;
  lengthScale: number;
}

type Rgb = readonly [number, number, number];

// Light mode: crisp, saturated Antigravity spectrum (Cobalt -> Indigo -> Crimson -> Amber -> Sea Green -> Cerulean)
const LIGHT_PALETTE: readonly Rgb[] = [
  [37, 99, 235],   // Cobalt Blue
  [99, 102, 241],  // Indigo Violet
  [239, 71, 111],  // Raspberry Red
  [247, 140, 107], // Coral
  [245, 158, 11],  // Amber Marigold
  [6, 214, 160],   // Sea Green
  [17, 138, 178],  // Cerulean
];

// Dark mode: luminous glowing spectrum against Midnight (#04232E)
const DARK_PALETTE: readonly Rgb[] = [
  [96, 165, 250],  // Luminous Sky Blue
  [167, 139, 250], // Glowing Violet
  [255, 117, 143], // Luminous Rose Coral
  [255, 209, 102], // Firefly Gold
  [6, 214, 160],   // Neon Sea Green
  [45, 212, 191],  // Bright Aqua
];

function samplePalette(palette: readonly Rgb[], t: number): string {
  const n = palette.length;
  const wrapped = ((t % n) + n) % n;
  const idx = Math.floor(wrapped);
  const frac = wrapped - idx;
  const c0 = palette[idx];
  const c1 = palette[(idx + 1) % n];
  const r = Math.round(c0[0] + (c1[0] - c0[0]) * frac);
  const g = Math.round(c0[1] + (c1[1] - c0[1]) * frac);
  const b = Math.round(c0[2] + (c1[2] - c0[2]) * frac);
  return `rgb(${r}, ${g}, ${b})`;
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

    // Starts inactive (0) so before pointer enters/moves, only clean solid page background shows
    const pointer = {
      targetX: width * 0.5,
      targetY: height * 0.5,
      x: width * 0.5,
      y: height * 0.5,
      active: false,
      initialized: false,
    };
    let auraPresence = 0;
    let particles: CapsuleParticle[] = [];

    const buildSparseField = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Sparse Antigravity spacing with deterministic organic jitter
      const spacing = width < 768 ? 46 : 42;
      const cols = Math.ceil(width / spacing) + 2;
      const rows = Math.ceil(height / spacing) + 2;
      particles = [];

      for (let r = -1; r < rows; r++) {
        for (let c = -1; c < cols; c++) {
          const seed = Math.abs(r * 131 + c * 73 + r * c * 19);
          const jitterX = (((seed * 37) % 100) / 100 - 0.5) * spacing * 0.36;
          const jitterY = (((seed * 53) % 100) / 100 - 0.5) * spacing * 0.36;
          const bx = c * spacing + (r % 2 === 0 ? 0 : spacing * 0.5) + jitterX;
          const by = r * spacing + jitterY;

          particles.push({
            baseX: bx,
            baseY: by,
            phase: ((seed % 360) / 360) * Math.PI * 2,
            speed: 0.85 + ((seed % 40) / 100),
            colorOffset: (seed % 100) / 100,
            lengthScale: 0.82 + ((seed % 45) / 100),
          });
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!pointer.initialized) {
        pointer.x = e.clientX;
        pointer.y = e.clientY;
        pointer.initialized = true;
      }
      pointer.targetX = e.clientX;
      pointer.targetY = e.clientY;
      pointer.active = true;
    };

    const onMouseOut = (e: MouseEvent) => {
      if (e.relatedTarget === null) {
        pointer.active = false;
      }
    };

    const onWindowBlur = () => {
      pointer.active = false;
    };

    const render = (now: number) => {
      ctx.clearRect(0, 0, width, height);

      const targetPresence = pointer.active ? 1 : 0;
      auraPresence += (targetPresence - auraPresence) * (pointer.active ? 0.065 : 0.045);

      // Pure solid background when cursor hasn't entered or has faded out
      if (auraPresence < 0.004) {
        rafId = window.requestAnimationFrame(render);
        return;
      }

      // Smooth spring follow for the aura center
      pointer.x += (pointer.targetX - pointer.x) * 0.09;
      pointer.y += (pointer.targetY - pointer.y) * 0.09;

      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      const palette = isDark ? DARK_PALETTE : LIGHT_PALETTE;
      const auraRadius = Math.min(470, Math.max(320, width * 0.34));
      const colorTime = now * 0.00135;

      ctx.lineCap = 'round';

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const dx = p.baseX - pointer.x;
        const dy = p.baseY - pointer.y;

        // Fast bounding-box cull outside the cursor aura
        if (Math.abs(dx) > auraRadius || Math.abs(dy) > auraRadius) continue;

        const dist = Math.hypot(dx, dy);
        if (dist >= auraRadius || dist < 6) continue;

        const u = 1 - dist / auraRadius;
        const smoothFalloff = u * u * (3 - 2 * u);
        // Gentle inner taper right under the cursor tip, like Google Antigravity
        const innerTaper = dist < 44 ? dist / 44 : 1;
        const envelope = smoothFalloff * innerTaper * auraPresence;
        if (envelope < 0.015) continue;

        // Continuous radial wave + tangential drift (keeps moving even when pointer stands still)
        const wave = Math.sin(dist * 0.032 - now * 0.0036 * p.speed + p.phase);
        const swirl = Math.cos(now * 0.0024 * p.speed + p.phase * 1.4) * 5.2 * envelope;
        const radialPush = (wave * 9.5 + 8.0 * smoothFalloff) * envelope;

        const invDist = 1 / dist;
        const ux = dx * invDist;
        const uy = dy * invDist;

        const px = p.baseX + ux * radialPush - uy * swirl;
        const py = p.baseY + uy * radialPush + ux * swirl;

        // Capsule orientation: radial from cursor center with gentle continuous oscillation
        const baseAngle = Math.atan2(dy, dx);
        const wobble = Math.sin(now * 0.0028 * p.speed + p.phase) * 0.2;
        const angle = baseAngle + wobble;
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);

        // Mini-cylinder length & thickness
        const waveBoost = (wave + 1) * 0.5;
        const halfLen = (1.6 + envelope * 2.8 + waveBoost * 1.35) * p.lengthScale;
        const thickness = 1.85 + envelope * 0.95;

        // Continuous color cycling across angle + distance + time
        const angularNorm = (baseAngle + Math.PI) / (Math.PI * 2);
        const palettePos =
          angularNorm * palette.length +
          colorTime +
          dist * 0.0025 +
          p.colorOffset * 0.55;
        const strokeColor = samplePalette(palette, palettePos);

        const x1 = px - cosA * halfLen;
        const y1 = py - sinA * halfLen;
        const x2 = px + cosA * halfLen;
        const y2 = py + sinA * halfLen;

        if (isDark) {
          // Soft luminous outer halo for dark mode firefly-cylinder feel
          ctx.strokeStyle = strokeColor;
          ctx.globalAlpha = Math.min(0.32, envelope * (0.16 + waveBoost * 0.14));
          ctx.lineWidth = thickness * 2.35;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }

        ctx.strokeStyle = strokeColor;
        ctx.globalAlpha = Math.min(
          isDark ? 0.96 : 0.88,
          envelope * (0.58 + waveBoost * 0.42)
        );
        ctx.lineWidth = thickness;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }

      ctx.globalAlpha = 1;
      rafId = window.requestAnimationFrame(render);
    };

    buildSparseField();
    window.addEventListener('resize', buildSparseField);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('mouseout', onMouseOut);
    window.addEventListener('blur', onWindowBlur);
    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', buildSparseField);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('mouseout', onMouseOut);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, []);

  return <canvas ref={canvasRef} className="interactive-bg-canvas" aria-hidden="true" />;
}
