import { useEffect, useRef, useState } from "react";

interface RigLayerSpec {
  id: string;
  src: string;
  leftPct: number;
  topPct: number;
  widthPct: number;
  heightPct: number;
  originXPct: number;
  originYPct: number;
  animClass?: string;
}

const RIG_LAYERS: readonly RigLayerSpec[] = [
  // Back reindeer legs + front reindeer far front leg (rendered behind body)
  {
    id: "leg-back-fl",
    src: "/images/santa/leg-back-fl.webp",
    leftPct: 2.5789,
    topPct: 69.1333,
    widthPct: 11.9474,
    heightPct: 18.8667,
    originXPct: 71.806,
    originYPct: 13.428,
    animClass: "santa-leg-back-fl",
  },
  {
    id: "leg-back-fr",
    src: "/images/santa/leg-back-fr.webp",
    leftPct: 11.4211,
    topPct: 69.2667,
    widthPct: 8.4737,
    heightPct: 19.2,
    originXPct: 60.87,
    originYPct: 14.236,
    animClass: "santa-leg-back-fr",
  },
  {
    id: "leg-back-hl",
    src: "/images/santa/leg-back-hl.webp",
    leftPct: 29.2632,
    topPct: 75.0667,
    widthPct: 4.4211,
    heightPct: 14.0667,
    originXPct: 61.905,
    originYPct: 7.583,
    animClass: "santa-leg-back-hl",
  },
  {
    id: "leg-front-fl",
    src: "/images/santa/leg-front-fl.webp",
    leftPct: 18.2105,
    topPct: 70.7333,
    widthPct: 9.0526,
    heightPct: 20.9333,
    originXPct: 63.372,
    originYPct: 14.013,
    animClass: "santa-leg-front-fl",
  },
  // Main sleigh, Santa, gifts, and reindeer bodies
  {
    id: "body",
    src: "/images/santa/body.webp",
    leftPct: 2.6316,
    topPct: 7.2,
    widthPct: 96.2105,
    heightPct: 86.6,
    originXPct: 49.234,
    originYPct: 47.883,
  },
  // Foreground reindeer legs (rendered above body with seamless feathered joints)
  {
    id: "leg-front-fr",
    src: "/images/santa/leg-front-fr.webp",
    leftPct: 24.5263,
    topPct: 71.2667,
    widthPct: 8.3684,
    heightPct: 25.1333,
    originXPct: 62.893,
    originYPct: 12.202,
    animClass: "santa-leg-front-fr",
  },
  {
    id: "leg-front-hl",
    src: "/images/santa/leg-front-hl.webp",
    leftPct: 35.3684,
    topPct: 72.4,
    widthPct: 8.1053,
    heightPct: 19.8,
    originXPct: 67.532,
    originYPct: 13.468,
    animClass: "santa-leg-front-hl",
  },
  {
    id: "leg-front-hr",
    src: "/images/santa/leg-front-hr.webp",
    leftPct: 44.6842,
    topPct: 71.1333,
    widthPct: 8.5789,
    heightPct: 20.7333,
    originXPct: 32.515,
    originYPct: 13.183,
    animClass: "santa-leg-front-hr",
  },
  // Santa's raised waving right hand (tucked behind cuff-front rim)
  {
    id: "hand",
    src: "/images/santa/hand.webp",
    leftPct: 48.3158,
    topPct: 4.0667,
    widthPct: 8.6842,
    heightPct: 12.1333,
    originXPct: 56.97,
    originYPct: 85.165,
    animClass: "santa-limb-hand",
  },
  // Front lip of Santa's fur cuff overlapping the waving wrist seamlessly
  {
    id: "cuff-front",
    src: "/images/santa/cuff-front.webp",
    leftPct: 49.0,
    topPct: 12.4,
    widthPct: 8.7895,
    heightPct: 9.4667,
    originXPct: 46.108,
    originYPct: 45.07,
  },
];

const STARDUST_SPARKS = [
  { top: "64%", right: "2%", size: 5, delay: "0s", color: "#FDE68A" },
  { top: "71%", right: "5%", size: 3.5, delay: "0.22s", color: "#FFFFFF" },
  { top: "59%", right: "6%", size: 4, delay: "0.45s", color: "#FBBF24" },
  { top: "76%", right: "9%", size: 3, delay: "0.68s", color: "#FEF3C7" },
  { top: "67%", right: "1%", size: 4.5, delay: "0.9s", color: "#FFFFFF" },
  { top: "73%", right: "3%", size: 3, delay: "1.1s", color: "#FDE68A" },
] as const;

const FLIGHT_DURATION_MS = 13_500;
const INITIAL_ARRIVAL_DELAY_MS = 1_200;
const REPEAT_INTERVAL_MS = 60_000;

/**
 * Returns true only during December (month index 11 in JS Date).
 */
function isDecemberMonth(date: Date = new Date()): boolean {
  return date.getMonth() === 11;
}

/**
 * DecemberSantaFlyby
 *
 * Articulated Santa & galloping reindeer sleigh flyby moving gracefully from
 * right to left across the upper viewport alongside DecemberSnowfall.
 * - Triggers shortly after initial arrival, then repeats every 1 minute.
 * - Articulated galloping reindeer legs + Santa waving his hand smoothly.
 * - Automatically active only in December and stops cleanly when December ends.
 * - Zero pointer interference and GPU-only transforms for low energy usage.
 */
export function DecemberSantaFlyby() {
  const [isDecember, setIsDecember] = useState<boolean>(() => isDecemberMonth());
  const [assetsReady, setAssetsReady] = useState<boolean>(false);
  const [flightKey, setFlightKey] = useState<number>(0);
  const [isFlying, setIsFlying] = useState<boolean>(false);

  const nextFlightTimerRef = useRef<number | null>(null);
  const endFlightTimerRef = useRef<number | null>(null);
  const isFlyingRef = useRef<boolean>(false);

  // Automatically track December month boundaries (activates Dec 1, stops Jan 1)
  useEffect(() => {
    const checkMonth = () => {
      const dec = isDecemberMonth();
      setIsDecember((prev) => (prev !== dec ? dec : prev));
    };
    checkMonth();
    const interval = window.setInterval(checkMonth, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  // Preload all tiny WebP rig layers before first flyby so every limb appears together
  useEffect(() => {
    if (!isDecember) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    let cancelled = false;
    Promise.all(
      RIG_LAYERS.map(
        (layer) =>
          new Promise<void>((resolve) => {
            const img = new Image();
            img.onload = () => resolve();
            img.onerror = () => resolve();
            img.src = layer.src;
          }),
      ),
    ).then(() => {
      if (!cancelled) setAssetsReady(true);
    });

    return () => {
      cancelled = true;
    };
  }, [isDecember]);

  // Flight scheduler: launch upon arrival, then every 60 seconds after each flight
  useEffect(() => {
    if (!isDecember || !assetsReady) {
      setIsFlying(false);
      isFlyingRef.current = false;
      return;
    }

    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const clearTimers = () => {
      if (nextFlightTimerRef.current !== null) {
        window.clearTimeout(nextFlightTimerRef.current);
        nextFlightTimerRef.current = null;
      }
      if (endFlightTimerRef.current !== null) {
        window.clearTimeout(endFlightTimerRef.current);
        endFlightTimerRef.current = null;
      }
    };

    const scheduleNextFlight = (delayMs: number) => {
      if (nextFlightTimerRef.current !== null) {
        window.clearTimeout(nextFlightTimerRef.current);
      }
      nextFlightTimerRef.current = window.setTimeout(() => {
        nextFlightTimerRef.current = null;
        if (document.visibilityState === "hidden") return;
        if (!isDecemberMonth()) {
          setIsDecember(false);
          return;
        }
        launchFlight();
      }, delayMs);
    };

    const launchFlight = () => {
      isFlyingRef.current = true;
      setFlightKey((k) => k + 1);
      setIsFlying(true);

      if (endFlightTimerRef.current !== null) {
        window.clearTimeout(endFlightTimerRef.current);
      }
      endFlightTimerRef.current = window.setTimeout(() => {
        endFlightTimerRef.current = null;
        isFlyingRef.current = false;
        setIsFlying(false);
        scheduleNextFlight(REPEAT_INTERVAL_MS);
      }, FLIGHT_DURATION_MS + 250);
    };

    // Launch initial flight shortly after visitor arrives
    if (document.visibilityState !== "hidden") {
      scheduleNextFlight(INITIAL_ARRIVAL_DELAY_MS);
    }

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        clearTimers();
        isFlyingRef.current = false;
        setIsFlying(false);
      } else if (!isFlyingRef.current && nextFlightTimerRef.current === null) {
        scheduleNextFlight(REPEAT_INTERVAL_MS);
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      clearTimers();
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [isDecember, assetsReady]);

  if (!isDecember || !isFlying) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-x-0 top-[96px] sm:top-[112px] md:top-[116px] z-[46] pointer-events-none select-none overflow-hidden h-[225px] sm:h-[255px]"
    >
      <div
        key={flightKey}
        className="santa-fly-track absolute top-7 left-0 w-[148px] sm:w-[184px] md:w-[218px]"
      >
        <div
          className="santa-sleigh-rig relative w-full"
          style={{ aspectRatio: "1900 / 1500" }}
        >
          {/* Trailing golden stardust drifting off the sleigh runners */}
          {STARDUST_SPARKS.map((spark, idx) => (
            <span
              key={idx}
              className="santa-stardust-particle absolute rounded-full pointer-events-none"
              style={{
                top: spark.top,
                right: spark.right,
                width: `${spark.size}px`,
                height: `${spark.size}px`,
                backgroundColor: spark.color,
                boxShadow: `0 0 8px 1.5px ${spark.color}`,
                animationDelay: spark.delay,
              }}
            />
          ))}

          {/* Articulated Rig Layers: back legs -> body -> front legs -> waving hand -> fur cuff */}
          {RIG_LAYERS.map((layer) => (
            <img
              key={layer.id}
              src={layer.src}
              alt=""
              draggable={false}
              decoding="async"
              className={`absolute block max-w-none pointer-events-none ${layer.animClass ?? ""}`}
              style={{
                left: `${layer.leftPct}%`,
                top: `${layer.topPct}%`,
                width: `${layer.widthPct}%`,
                height: `${layer.heightPct}%`,
                transformOrigin: `${layer.originXPct}% ${layer.originYPct}%`,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
