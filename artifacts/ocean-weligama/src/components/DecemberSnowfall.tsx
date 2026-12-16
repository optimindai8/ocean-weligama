import { useEffect, useRef, useState } from "react";

type ParticleKind = "speck" | "bokeh" | "crystal";

interface SnowParticle {
  kind: ParticleKind;
  x: number;
  y: number;
  radius: number;
  speedY: number;
  speedX: number;
  swayAmp: number;
  swayFreq: number;
  swayPhase: number;
  opacity: number;
  rotation: number;
  rotationSpeed: number;
  spriteIndex: number;
}

/**
 * Returns true only during December (month index 11 in JS Date).
 */
function isDecemberMonth(date: Date = new Date()): boolean {
  return date.getMonth() === 11;
}

/**
 * Pre-renders a delicate 6-pointed dendritic crystalline snowflake onto an
 * offscreen canvas for ultra-fast, smooth 60/120fps rendering.
 */
function createCrystalSprite(size: number, variant: number): HTMLCanvasElement {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const canvas = document.createElement("canvas");
  canvas.width = size * dpr;
  canvas.height = size * dpr;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  ctx.scale(dpr, dpr);
  const cx = size / 2;
  const cy = size / 2;
  const armLen = size * 0.42;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.shadowColor = "rgba(220, 238, 255, 0.65)";
  ctx.shadowBlur = 2.5;

  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);

    // Main crystal spine
    ctx.lineWidth = Math.max(0.8, size * 0.045);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -armLen);
    ctx.stroke();

    // Outer branches
    const b1Y = -armLen * 0.62;
    const b1Len = armLen * 0.34;
    ctx.lineWidth = Math.max(0.65, size * 0.036);
    ctx.beginPath();
    ctx.moveTo(0, b1Y);
    ctx.lineTo(-b1Len * 0.72, b1Y - b1Len * 0.68);
    ctx.moveTo(0, b1Y);
    ctx.lineTo(b1Len * 0.72, b1Y - b1Len * 0.68);
    ctx.stroke();

    // Inner branches
    const b2Y = -armLen * 0.34;
    const b2Len = armLen * 0.24;
    ctx.beginPath();
    ctx.moveTo(0, b2Y);
    ctx.lineTo(-b2Len * 0.75, b2Y - b2Len * 0.65);
    ctx.moveTo(0, b2Y);
    ctx.lineTo(b2Len * 0.75, b2Y - b2Len * 0.65);
    ctx.stroke();

    // Subtle tip chevron on variant 1
    if (variant === 1) {
      const tipY = -armLen * 0.84;
      const tipLen = armLen * 0.16;
      ctx.beginPath();
      ctx.moveTo(0, tipY);
      ctx.lineTo(-tipLen * 0.7, tipY - tipLen * 0.65);
      ctx.moveTo(0, tipY);
      ctx.lineTo(tipLen * 0.7, tipY - tipLen * 0.65);
      ctx.stroke();
    }

    ctx.restore();
  }

  // Tiny hexagonal core
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0.9, size * 0.055), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  return canvas;
}

function createParticle(width: number, height: number, randomY: boolean): SnowParticle {
  const roll = Math.random();
  // Balanced distribution matching the reference image:
  // ~56% fine specks, ~30% soft bokeh orbs, ~14% delicate crystalline snowflakes
  const kind: ParticleKind = roll < 0.56 ? "speck" : roll < 0.86 ? "bokeh" : "crystal";

  if (kind === "bokeh") {
    const radius = 5 + Math.random() * 7.5;
    return {
      kind,
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -radius * 2 - Math.random() * 40,
      radius,
      speedY: 22 + Math.random() * 18,
      speedX: (Math.random() - 0.5) * 8,
      swayAmp: 10 + Math.random() * 14,
      swayFreq: 0.35 + Math.random() * 0.45,
      swayPhase: Math.random() * Math.PI * 2,
      opacity: 0.14 + Math.random() * 0.2,
      rotation: 0,
      rotationSpeed: 0,
      spriteIndex: 0,
    };
  }

  if (kind === "crystal") {
    const radius = 6.5 + Math.random() * 5.5;
    return {
      kind,
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -radius * 2 - Math.random() * 40,
      radius,
      speedY: 24 + Math.random() * 16,
      speedX: (Math.random() - 0.5) * 7,
      swayAmp: 12 + Math.random() * 16,
      swayFreq: 0.4 + Math.random() * 0.5,
      swayPhase: Math.random() * Math.PI * 2,
      opacity: 0.38 + Math.random() * 0.32,
      rotation: Math.random() * Math.PI * 2,
      rotationSpeed: (Math.random() - 0.5) * 0.45,
      spriteIndex: Math.random() < 0.5 ? 0 : 1,
    };
  }

  // Fine powdery snow speck
  const radius = 1.0 + Math.random() * 1.5;
  return {
    kind,
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -radius * 2 - Math.random() * 30,
    radius,
    speedY: 16 + Math.random() * 20,
    speedX: (Math.random() - 0.5) * 6,
    swayAmp: 6 + Math.random() * 12,
    swayFreq: 0.45 + Math.random() * 0.65,
    swayPhase: Math.random() * Math.PI * 2,
    opacity: 0.35 + Math.random() * 0.4,
    rotation: 0,
    rotationSpeed: 0,
    spriteIndex: 0,
  };
}

/**
 * DecemberSnowfall
 *
 * Renders an atmospheric, hardware-accelerated December snowfall overlay
 * featuring soft bokeh snow orbs, delicate 6-pointed crystalline snowflakes,
 * and fine drifting snow specks.
 *
 * Automatically activates only during December (month 12) and stops cleanly
 * as soon as December ends.
 */
export function DecemberSnowfall() {
  const [isActive, setIsActive] = useState<boolean>(() => isDecemberMonth());
  const [visible, setVisible] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Automatically check month boundaries (starts Dec 1, stops Jan 1)
  useEffect(() => {
    const checkMonth = () => {
      const dec = isDecemberMonth();
      setIsActive((prev) => (prev !== dec ? dec : prev));
    };
    checkMonth();
    const interval = window.setInterval(checkMonth, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!isActive) {
      setVisible(false);
      return;
    }

    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const sprites = [createCrystalSprite(32, 0), createCrystalSprite(32, 1)];

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const getTargetCount = (w: number, h: number) =>
      Math.min(68, Math.max(26, Math.round((w * h) / 28000)));

    let particles: SnowParticle[] = [];

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const target = getTargetCount(width, height);
      if (particles.length === 0) {
        particles = Array.from({ length: target }, () => createParticle(width, height, true));
      } else if (particles.length < target) {
        while (particles.length < target) {
          particles.push(createParticle(width, height, true));
        }
      } else if (particles.length > target) {
        particles = particles.slice(0, target);
      }
    };

    resize();
    window.addEventListener("resize", resize, { passive: true });

    // Trigger gentle fade-in
    const fadeTimer = window.setTimeout(() => setVisible(true), 60);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsedTotal = 0;
    let isPaused = document.visibilityState === "hidden";

    const renderFrame = (now: number) => {
      if (isPaused) return;

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsedTotal += dt;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        p.y += p.speedY * dt;
        const swayOffset = Math.sin(elapsedTotal * p.swayFreq + p.swayPhase) * p.swayAmp * dt;
        p.x += p.speedX * dt + swayOffset;
        p.rotation += p.rotationSpeed * dt;

        // Wrap horizontally
        if (p.x < -30) p.x = width + 30;
        if (p.x > width + 30) p.x = -30;

        // Recycle at bottom
        if (p.y > height + 30) {
          particles[i] = createParticle(width, height, false);
          continue;
        }

        // Smooth edge fade at top & bottom
        let edgeAlpha = 1;
        if (p.y < 36) {
          edgeAlpha = Math.max(0, p.y / 36);
        } else if (p.y > height - 64) {
          edgeAlpha = Math.max(0, (height - p.y) / 64);
        }

        const alpha = p.opacity * edgeAlpha;
        if (alpha <= 0.01) continue;

        if (p.kind === "bokeh") {
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius);
          grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
          grad.addColorStop(0.45, `rgba(235, 245, 255, ${alpha * 0.55})`);
          grad.addColorStop(1, "rgba(255, 255, 255, 0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === "crystal") {
          const sprite = sprites[p.spriteIndex];
          const drawSize = p.radius * 2.2;
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
          ctx.restore();
        } else {
          // Fine snow speck
          ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        isPaused = true;
        if (rafId) window.cancelAnimationFrame(rafId);
      } else {
        isPaused = false;
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    if (!isPaused) {
      rafId = window.requestAnimationFrame(renderFrame);
    }

    return () => {
      window.clearTimeout(fadeTimer);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", handleVisibility);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isActive]);

  if (!isActive) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`fixed inset-0 z-[45] pointer-events-none select-none transition-opacity duration-1000 ease-out ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    />
  );
}
