import { useEffect, useRef } from 'react';

interface GridDot {
  bx: number;
  by: number;
  ox: number;
  oy: number;
  vx: number;
  vy: number;
  energy: number;
}

interface ShockwaveRing {
  x: number;
  y: number;
  startTime: number;
  duration: number;
  maxRadius: number;
}

const MAGNET_RADIUS = 148;
const MAGNET_RADIUS_SQ = MAGNET_RADIUS * MAGNET_RADIUS;
const MAX_PUSH_PX = 21;
const BASE_DOT_RADIUS = 1.4;
const ACTIVE_RADIUS_BOOST = 2.8;
const LINK_DISTANCE = 68;
const MAX_LINK_DOTS = 24;
const PAUSE_FADE_DELAY_MS = 260;
const SHOCKWAVE_DURATION_MS = 700;
const SHOCKWAVE_MAX_RADIUS = 290;
const SHOCKWAVE_BAND_WIDTH = 50;
const ACCENT_R = 220;
const ACCENT_G = 38;
const ACCENT_B = 38;

export function MagneticDotGrid() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prefersReducedMotion = reducedMotionQuery.matches;
    let isDark = document.documentElement.classList.contains('dark');

    let vw = window.innerWidth;
    let vh = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let dots: GridDot[] = [];
    const shockwaves: ShockwaveRing[] = [];

    let pointerX = -9999;
    let pointerY = -9999;
    let pointerInside = false;
    let lastMoveTime = 0;
    let pointerStrength = 0;

    let rafId: number | null = null;
    let lastFrameTime = 0;
    let pauseTimerId: number | null = null;

    const buildGrid = () => {
      vw = Math.max(1, window.innerWidth);
      vh = Math.max(1, window.innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);

      canvas.width = Math.round(vw * dpr);
      canvas.height = Math.round(vh * dpr);

      const spacing = vw < 640 ? 34 : 40;
      const cols = Math.floor(vw / spacing) + 1;
      const rows = Math.floor(vh / spacing) + 1;
      const offsetX = (vw - (cols - 1) * spacing) * 0.5;
      const offsetY = (vh - (rows - 1) * spacing) * 0.5;

      const nextDots: GridDot[] = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          nextDots.push({
            bx: offsetX + c * spacing,
            by: offsetY + r * spacing,
            ox: 0,
            oy: 0,
            vx: 0,
            vy: 0,
            energy: 0,
          });
        }
      }
      dots = nextDots;
    };

    const drawStaticGrid = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, vh);

      const fill = isDark ? 'rgba(245, 245, 245, 0.16)' : 'rgba(5, 5, 5, 0.16)';
      ctx.fillStyle = fill;
      ctx.beginPath();
      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        ctx.moveTo(d.bx + BASE_DOT_RADIUS, d.by);
        ctx.arc(d.bx, d.by, BASE_DOT_RADIUS, 0, Math.PI * 2);
      }
      ctx.fill();
    };

    const scheduleLoop = () => {
      if (prefersReducedMotion || rafId !== null) return;
      lastFrameTime = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    const tick = (now: number) => {
      rafId = null;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
      lastFrameTime = now;

      // Remove expired shockwaves
      for (let s = shockwaves.length - 1; s >= 0; s--) {
        if (now - shockwaves[s].startTime >= shockwaves[s].duration) {
          shockwaves.splice(s, 1);
        }
      }

      // Smoothly activate while moving, fade back to quiet resting state when paused or outside
      const isMovingRecently =
        pointerInside && now - lastMoveTime < PAUSE_FADE_DELAY_MS;
      const targetPointerStrength = isMovingRecently ? 1 : 0;
      const pointerLambda = isMovingRecently ? 14 : 4.8;
      pointerStrength += (targetPointerStrength - pointerStrength) * (1 - Math.exp(-pointerLambda * dt));
      if (pointerStrength < 0.004 && targetPointerStrength === 0) {
        pointerStrength = 0;
      }

      const stiffness = 135;
      const damping = 14;
      const baseR = isDark ? 245 : 5;
      const baseG = isDark ? 245 : 5;
      const baseB = isDark ? 245 : 5;
      const baseAlpha = isDark ? 0.16 : 0.16;

      let anyActive = pointerStrength > 0 || shockwaves.length > 0;
      const activeForLines: Array<{ x: number; y: number; energy: number; distSq: number }> = [];

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, vh);

      // Update dot physics
      for (let i = 0; i < dots.length; i++) {
        const dot = dots[i];
        let targetOx = 0;
        let targetOy = 0;
        let targetEnergy = 0;

        // Magnetic repulsion around pointer
        if (pointerStrength > 0.005) {
          const dx = dot.bx - pointerX;
          const dy = dot.by - pointerY;
          const distSq = dx * dx + dy * dy;
          if (distSq < MAGNET_RADIUS_SQ) {
            const dist = Math.sqrt(distSq) || 0.001;
            const norm = 1 - dist / MAGNET_RADIUS;
            const eased = norm * norm * (3 - 2 * norm);
            const push = eased * MAX_PUSH_PX * pointerStrength;
            targetOx += (dx / dist) * push;
            targetOy += (dy / dist) * push;
            targetEnergy = Math.max(targetEnergy, eased * pointerStrength);
          }
        }

        // Expanding click shockwave rings
        if (shockwaves.length > 0) {
          for (let s = 0; s < shockwaves.length; s++) {
            const sw = shockwaves[s];
            const p = (now - sw.startTime) / sw.duration;
            if (p <= 0 || p >= 1) continue;
            const invP = 1 - p;
            const easedP = 1 - invP * invP * invP;
            const ringRadius = easedP * sw.maxRadius;
            const outerR = ringRadius + SHOCKWAVE_BAND_WIDTH;
            const innerR = Math.max(0, ringRadius - SHOCKWAVE_BAND_WIDTH);

            const dx = dot.bx - sw.x;
            const dy = dot.by - sw.y;
            const distSq = dx * dx + dy * dy;
            if (distSq > outerR * outerR || distSq < innerR * innerR) continue;
            const dist = Math.sqrt(distSq) || 0.001;
            const band = Math.abs(dist - ringRadius);
            const bf = 1 - band / SHOCKWAVE_BAND_WIDTH;
            const bandFactor = bf * bf;
            const wavePower = bandFactor * invP;
            const push = wavePower * 22;
            targetOx += (dx / dist) * push;
            targetOy += (dy / dist) * push;
            targetEnergy = Math.max(targetEnergy, Math.min(1, wavePower * 1.15));
          }
        }

        // Semi-implicit spring integration back to resting lattice
        const ax = (targetOx - dot.ox) * stiffness - dot.vx * damping;
        const ay = (targetOy - dot.oy) * stiffness - dot.vy * damping;
        dot.vx += ax * dt;
        dot.vy += ay * dt;
        dot.ox += dot.vx * dt;
        dot.oy += dot.vy * dt;

        const energyLambda = targetEnergy > dot.energy ? 16 : 6.5;
        dot.energy += (targetEnergy - dot.energy) * (1 - Math.exp(-energyLambda * dt));

        if (
          Math.abs(dot.ox) < 0.03 &&
          Math.abs(dot.oy) < 0.03 &&
          Math.abs(dot.vx) < 0.05 &&
          Math.abs(dot.vy) < 0.05 &&
          dot.energy < 0.008 &&
          targetEnergy === 0
        ) {
          dot.ox = 0;
          dot.oy = 0;
          dot.vx = 0;
          dot.vy = 0;
          dot.energy = 0;
        } else {
          anyActive = true;
        }

        if (dot.energy > 0.22 && pointerStrength > 0.05) {
          const px = dot.bx + dot.ox;
          const py = dot.by + dot.oy;
          const dpx = px - pointerX;
          const dpy = py - pointerY;
          const dSq = dpx * dpx + dpy * dpy;
          if (dSq < MAGNET_RADIUS_SQ * 1.15) {
            activeForLines.push({ x: px, y: py, energy: dot.energy, distSq: dSq });
          }
        }
      }

      // Draw ultra-subtle expanding hairline ring for active click shockwaves
      for (let s = 0; s < shockwaves.length; s++) {
        const sw = shockwaves[s];
        const p = (now - sw.startTime) / sw.duration;
        if (p <= 0 || p >= 1) continue;
        const easedP = 1 - Math.pow(1 - p, 2.4);
        const ringRadius = easedP * sw.maxRadius;
        const ringAlpha = (1 - p) * (1 - p) * 0.22;
        if (ringAlpha > 0.005) {
          ctx.beginPath();
          ctx.arc(sw.x, sw.y, ringRadius, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(${ACCENT_R}, ${ACCENT_G}, ${ACCENT_B}, ${ringAlpha.toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      // Draw fine geometric drafting web connecting closest active dots around cursor
      if (activeForLines.length > 1) {
        if (activeForLines.length > MAX_LINK_DOTS) {
          activeForLines.sort((a, b) => a.distSq - b.distSq);
          activeForLines.length = MAX_LINK_DOTS;
        }
        const linkDistSq = LINK_DISTANCE * LINK_DISTANCE;
        ctx.lineWidth = 0.75;
        for (let i = 0; i < activeForLines.length; i++) {
          const a = activeForLines[i];
          for (let j = i + 1; j < activeForLines.length; j++) {
            const b = activeForLines[j];
            const dx = a.x - b.x;
            const dy = a.y - b.y;
            const dSq = dx * dx + dy * dy;
            if (dSq < linkDistSq) {
              const distRatio = 1 - Math.sqrt(dSq) / LINK_DISTANCE;
              const strength = Math.min(a.energy, b.energy) * distRatio;
              const lineAlpha = strength * (isDark ? 0.36 : 0.32);
              if (lineAlpha > 0.01) {
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(b.x, b.y);
                ctx.strokeStyle = `rgba(${ACCENT_R}, ${ACCENT_G}, ${ACCENT_B}, ${lineAlpha.toFixed(3)})`;
                ctx.stroke();
              }
            }
          }
        }
      }

      // Batch resting dots in a single path for minimal draw calls
      ctx.fillStyle = `rgba(${baseR}, ${baseG}, ${baseB}, ${baseAlpha})`;
      ctx.beginPath();
      for (let i = 0; i < dots.length; i++) {
        const dot = dots[i];
        if (dot.energy > 0.01) continue;
        const x = dot.bx + dot.ox;
        const y = dot.by + dot.oy;
        ctx.moveTo(x + BASE_DOT_RADIUS, y);
        ctx.arc(x, y, BASE_DOT_RADIUS, 0, Math.PI * 2);
      }
      ctx.fill();

      // Draw active energized dots shifting from neutral ink -> red and growing larger
      for (let i = 0; i < dots.length; i++) {
        const dot = dots[i];
        if (dot.energy <= 0.01) continue;
        const e = dot.energy > 1 ? 1 : dot.energy;
        const colorMix = e * (1.25 - 0.25 * e);
        const r = Math.round(baseR + (ACCENT_R - baseR) * colorMix);
        const g = Math.round(baseG + (ACCENT_G - baseG) * colorMix);
        const b = Math.round(baseB + (ACCENT_B - baseB) * colorMix);
        const alpha = baseAlpha + (0.88 - baseAlpha) * colorMix;
        const radius = BASE_DOT_RADIUS + ACTIVE_RADIUS_BOOST * e;

        ctx.fillStyle = `rgba(${r},${g},${b},${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(dot.bx + dot.ox, dot.by + dot.oy, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      if (anyActive) {
        scheduleLoop();
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (prefersReducedMotion) return;
      if (e.pointerType && e.pointerType === 'touch') return;
      pointerX = e.clientX;
      pointerY = e.clientY;
      pointerInside = true;
      lastMoveTime = performance.now();

      if (pauseTimerId !== null) {
        window.clearTimeout(pauseTimerId);
      }
      pauseTimerId = window.setTimeout(() => {
        pauseTimerId = null;
        scheduleLoop();
      }, PAUSE_FADE_DELAY_MS + 16);

      scheduleLoop();
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (prefersReducedMotion) return;
      shockwaves.push({
        x: e.clientX,
        y: e.clientY,
        startTime: performance.now(),
        duration: SHOCKWAVE_DURATION_MS,
        maxRadius: SHOCKWAVE_MAX_RADIUS,
      });
      if (shockwaves.length > 5) {
        shockwaves.shift();
      }
      scheduleLoop();
    };

    const handlePointerLeave = () => {
      pointerInside = false;
      scheduleLoop();
    };

    const handleResize = () => {
      buildGrid();
      drawStaticGrid();
      if (!prefersReducedMotion && (pointerStrength > 0 || shockwaves.length > 0)) {
        scheduleLoop();
      }
    };

    const handleMotionPrefChange = (e: MediaQueryListEvent) => {
      prefersReducedMotion = e.matches;
      if (prefersReducedMotion) {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        shockwaves.length = 0;
        pointerStrength = 0;
        for (let i = 0; i < dots.length; i++) {
          dots[i].ox = 0;
          dots[i].oy = 0;
          dots[i].vx = 0;
          dots[i].vy = 0;
          dots[i].energy = 0;
        }
        drawStaticGrid();
      }
    };

    const themeObserver = new MutationObserver(() => {
      const nextDark = document.documentElement.classList.contains('dark');
      if (nextDark !== isDark) {
        isDark = nextDark;
        if (rafId === null) {
          drawStaticGrid();
        }
      }
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    buildGrid();
    drawStaticGrid();

    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    document.addEventListener('mouseleave', handlePointerLeave);
    window.addEventListener('blur', handlePointerLeave);
    if (typeof reducedMotionQuery.addEventListener === 'function') {
      reducedMotionQuery.addEventListener('change', handleMotionPrefChange);
    }

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (pauseTimerId !== null) window.clearTimeout(pauseTimerId);
      themeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('mouseleave', handlePointerLeave);
      window.removeEventListener('blur', handlePointerLeave);
      if (typeof reducedMotionQuery.removeEventListener === 'function') {
        reducedMotionQuery.removeEventListener('change', handleMotionPrefChange);
      }
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full will-change-transform [contain:strict]"
    />
  );
}
