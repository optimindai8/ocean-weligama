import React, { useRef, useEffect, useMemo, useCallback } from 'react';
import { motion, type Variants } from 'framer-motion';
import { ChevronLeft, ChevronRight, Compass } from 'lucide-react';
import { EXPERIENCE_ICONS } from '@/data/experienceIcons';

/* ─── Motion Variants for Header ─────────────────────────────────────────── */
const badgeVariants: Variants = {
  hidden: { opacity: 0, x: 40, transition: { duration: 0.25, ease: "easeOut" } },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.7, delay: 0.08, ease: [0.16, 1, 0.3, 1] },
  },
};

const wordsContainerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1, delayChildren: 0.12 },
  },
};

const wordItemVariants: Variants = {
  hidden: { opacity: 0, x: -30, transition: { duration: 0.2, ease: "easeOut" } },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.65, ease: [0.16, 1, 0.3, 1] },
  },
};

const descVariants: Variants = {
  hidden: { opacity: 0, x: 40, transition: { duration: 0.25, ease: "easeOut" } },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.75, delay: 0.32, ease: [0.16, 1, 0.3, 1] },
  },
};

export function ExperienceCarousel() {
  const trackRef = useRef<HTMLDivElement>(null);
  const offsetRef = useRef(0);
  const nudgeRemainingRef = useRef(0);
  const isPausedRef = useRef(false);
  const isDraggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragStartOffsetRef = useRef(0);
  const singleSetWidthRef = useRef(0);

  // Triple the items for a gapless, seamless infinite continuous loop
  const displayIcons = useMemo(
    () => [...EXPERIENCE_ICONS, ...EXPERIENCE_ICONS, ...EXPERIENCE_ICONS],
    [],
  );

  // Measure exact width of one full set (including flex gap) for seamless wrap-around
  const measureSetWidth = useCallback(() => {
    const track = trackRef.current;
    if (!track || track.children.length < EXPERIENCE_ICONS.length * 2) return;
    const first = track.children[0] as HTMLElement;
    const secondSetFirst = track.children[EXPERIENCE_ICONS.length] as HTMLElement;
    const span = secondSetFirst.offsetLeft - first.offsetLeft;
    if (span > 0) {
      singleSetWidthRef.current = span;
    } else if (track.scrollWidth > 0) {
      singleSetWidthRef.current = track.scrollWidth / 3;
    }
  }, []);

  // Continuous GPU-accelerated translate3d glide (immune to integer scrollLeft rounding)
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    measureSetWidth();
    window.addEventListener("resize", measureSetWidth, { passive: true });

    let frameId = 0;
    let lastTime = performance.now();
    let isHidden = document.visibilityState === "hidden";
    const speedPxPerSec = 36; // Smooth, consistent linear glide

    const wrapOffset = (val: number, span: number) => {
      if (span <= 0) return val;
      let next = val % span;
      if (next < 0) next += span;
      return next;
    };

    const loop = (now: number) => {
      if (isHidden) return;

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (singleSetWidthRef.current <= 0) {
        measureSetWidth();
      }

      if (!prefersReducedMotion && !isPausedRef.current && !isDraggingRef.current) {
        offsetRef.current += speedPxPerSec * dt;
      }

      // Smoothly apply any arrow-button nudge without jumping
      if (Math.abs(nudgeRemainingRef.current) > 0.25) {
        const step = nudgeRemainingRef.current * (1 - Math.exp(-10 * dt));
        offsetRef.current += step;
        nudgeRemainingRef.current -= step;
      } else if (nudgeRemainingRef.current !== 0) {
        offsetRef.current += nudgeRemainingRef.current;
        nudgeRemainingRef.current = 0;
      }

      if (singleSetWidthRef.current > 0) {
        offsetRef.current = wrapOffset(offsetRef.current, singleSetWidthRef.current);
      }

      track.style.transform = `translate3d(${-offsetRef.current}px, 0, 0)`;
      frameId = requestAnimationFrame(loop);
    };

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        isHidden = true;
        if (frameId) cancelAnimationFrame(frameId);
      } else {
        isHidden = false;
        lastTime = performance.now();
        frameId = requestAnimationFrame(loop);
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    if (!isHidden) {
      frameId = requestAnimationFrame(loop);
    }

    return () => {
      window.removeEventListener("resize", measureSetWidth);
      document.removeEventListener("visibilitychange", handleVisibility);
      if (frameId) cancelAnimationFrame(frameId);
    };
  }, [measureSetWidth]);

  // Smooth arrow navigation nudges
  const handleScrollLeft = () => {
    nudgeRemainingRef.current -= 180;
  };

  const handleScrollRight = () => {
    nudgeRemainingRef.current += 180;
  };

  // Pointer / touch drag support for manual gliding
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Allow clicking buttons without initiating drag
    if ((e.target as HTMLElement).closest("button")) return;
    isDraggingRef.current = true;
    dragStartXRef.current = e.clientX;
    dragStartOffsetRef.current = offsetRef.current;
    nudgeRemainingRef.current = 0;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    const dx = e.clientX - dragStartXRef.current;
    const span = singleSetWidthRef.current;
    let next = dragStartOffsetRef.current - dx;
    if (span > 0) {
      next = next % span;
      if (next < 0) next += span;
    }
    offsetRef.current = next;
  };

  const handlePointerUp = () => {
    isDraggingRef.current = false;
  };

  return (
    <section className="py-8 sm:py-12 relative overflow-hidden w-full border-t border-[#0B3D5E]/5 bg-gradient-to-b from-[#F5F9FC] via-[#FFFDF8] to-[#FFFFFF]">
      {/* Ambient background halos matching logo yellow and ocean deep */}
      <div className="absolute top-1/4 -right-24 w-80 h-80 bg-[#FBBF24]/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 w-80 h-80 bg-[#0B3D5E]/05 rounded-full blur-3xl pointer-events-none" />

      <div className="container mx-auto px-3 sm:px-6 lg:px-8 max-w-[1440px] relative z-10">

        {/* ── Section Header (Decreased & Refined Size) ─────────────── */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
          className="text-center max-w-2xl mx-auto mb-6 sm:mb-8 space-y-2"
        >
          {/* Eyebrow badge matching brand styling */}
          <motion.div
            variants={badgeVariants}
            style={{ willChange: "transform, opacity" }}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-[0.22em] text-[#0B3D5E] bg-[#FBBF24]/20 border border-[#FBBF24]/50 shadow-sm"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#FBBF24] shadow-[0_0_6px_rgba(251,191,36,0.9)] shrink-0" />
            <Compass className="w-3 h-3 text-[#0B3D5E]" />
            <span>Curated Coastal Activities</span>
          </motion.div>

          {/* Heading */}
          <motion.h2
            variants={wordsContainerVariants}
            className="text-2xl sm:text-3xl md:text-4xl font-serif font-black text-[#0B3D5E] leading-tight tracking-tight flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5"
          >
            <motion.span variants={wordItemVariants} style={{ willChange: "transform, opacity" }} className="inline-block">
              CURATED
            </motion.span>
            <motion.span
              variants={wordItemVariants}
              style={{ willChange: "transform, opacity" }}
              className="inline-block text-transparent bg-clip-text bg-gradient-to-r from-[#D97706] via-[#FBBF24] to-[#F59E0B] drop-shadow-[0_2px_12px_rgba(251,191,36,0.35)]"
            >
              COASTAL EXPERIENCES
            </motion.span>
          </motion.h2>

          {/* Subtle Golden Accent Flourish */}
          <motion.div
            variants={{
              hidden: { scaleX: 0, opacity: 0 },
              visible: {
                scaleX: 1,
                opacity: 1,
                transition: { delay: 0.32, duration: 0.55, ease: [0.16, 1, 0.3, 1] },
              },
            }}
            style={{ willChange: "transform, opacity" }}
            className="w-12 h-0.5 rounded-full bg-gradient-to-r from-transparent via-[#FBBF24] to-transparent mx-auto mb-1.5"
          />

          {/* Subtitle description */}
          <motion.p
            variants={descVariants}
            style={{ willChange: "transform, opacity" }}
            className="text-slate-500 font-medium text-xs sm:text-sm leading-relaxed px-4"
          >
            Surf coaching, beachfront yoga, wild national park safaris, vintage scooter rides, whale expeditions &amp; culinary cooking.
          </motion.p>
        </motion.div>

        {/* ── Compact Showcase Box with Smooth Continuous Moving Track ── */}
        <motion.div
          initial={{ opacity: 0, y: 25 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
          onMouseEnter={() => { isPausedRef.current = true; }}
          onMouseLeave={() => { isPausedRef.current = false; isDraggingRef.current = false; }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="relative rounded-[1.6rem] sm:rounded-[2rem] md:rounded-[2.4rem] border border-white/90 shadow-[0_16px_50px_rgba(11,61,94,0.06),0_0_0_1px_rgba(251,191,36,0.18)_inset] bg-white/90 backdrop-blur-2xl p-2.5 sm:p-4 overflow-hidden touch-pan-y"
        >
          {/* Subtle top golden accent hairline */}
          <div
            className="absolute top-0 left-8 right-8 h-[2px]"
            style={{ background: 'linear-gradient(90deg, transparent, rgba(251,191,36,0.85), transparent)' }}
          />

          {/* Left Arrow Button */}
          <button
            type="button"
            onClick={handleScrollLeft}
            aria-label="Previous experiences"
            className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 z-30 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/95 backdrop-blur-md shadow-[0_4px_16px_rgba(11,61,94,0.12)] border border-slate-200 flex items-center justify-center text-[#0B3D5E] hover:bg-[#FBBF24] hover:text-[#0B3D5E] hover:border-[#FBBF24] hover:scale-105 transition-all duration-300 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4 sm:w-4.5 sm:h-4.5" strokeWidth={2.5} />
          </button>

          {/* Right Arrow Button */}
          <button
            type="button"
            onClick={handleScrollRight}
            aria-label="Next experiences"
            className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 z-30 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/95 backdrop-blur-md shadow-[0_4px_16px_rgba(11,61,94,0.12)] border border-slate-200 flex items-center justify-center text-[#0B3D5E] hover:bg-[#FBBF24] hover:text-[#0B3D5E] hover:border-[#FBBF24] hover:scale-105 transition-all duration-300 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4 sm:w-4.5 sm:h-4.5" strokeWidth={2.5} />
          </button>

          {/* Overflow Clipping Viewport */}
          <div className="overflow-hidden px-6 sm:px-9">
            {/* Continuous GPU-Accelerated Gliding Track */}
            <div
              ref={trackRef}
              style={{ willChange: 'transform' }}
              className="flex items-center gap-3 sm:gap-4 py-1.5 select-none w-max"
            >
              {displayIcons.map((item, i) => (
                <div
                  key={`${item.id}-${i}`}
                  className="group relative flex-shrink-0 p-2 sm:p-2.5 rounded-2xl border border-slate-100/90 bg-white/80 hover:bg-white hover:border-[#FBBF24] hover:shadow-[0_10px_24px_rgba(251,191,36,0.2)] transition-all duration-300 flex items-center justify-center cursor-pointer hover:-translate-y-1"
                >
                  {/* Ambient Golden Glow on Hover */}
                  <div className="absolute inset-0 rounded-2xl bg-[#FBBF24]/10 opacity-0 group-hover:opacity-100 blur-lg transition-opacity duration-300 pointer-events-none" />

                  {/* Icon Image Container */}
                  <div className="w-16 h-16 sm:w-18 sm:h-18 md:w-20 md:h-20 rounded-xl flex items-center justify-center p-2 bg-gradient-to-br from-amber-50/50 via-white to-amber-50/30 border border-slate-100 group-hover:border-[#FBBF24]/60 group-hover:shadow-[0_6px_16px_rgba(251,191,36,0.22)] transition-all duration-300 relative z-10">
                    <img
                      src={item.path}
                      alt={item.alt}
                      draggable={false}
                      className="w-full h-full object-contain filter drop-shadow-sm group-hover:scale-110 transition-transform duration-300"
                      loading="eager"
                      decoding="async"
                      onLoad={measureSetWidth}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
