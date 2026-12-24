import { useState, useMemo, useRef, useEffect } from "react";
import { geoNaturalEarth1, geoPath, geoGraticule10 } from "d3-geo";
import { feature } from "topojson-client";
import worldAtlasData from "world-atlas/countries-110m.json";
import { AdminOrbitLoader } from "./AdminOrbitLoader";
import { Globe, Plus, Minus, RotateCcw } from "lucide-react";
import {
  ISO_NUMERIC_TO_ALPHA2,
  NAME_FALLBACK_TO_ALPHA2,
  MICROSTATE_COORDS,
  COUNTRY_PIN_ANCHORS,
  getCountryDisplayName,
  normalizeCountryCode,
} from "./worldMapGeoData";

export interface CountryVisitorDatum {
  label: string;
  visitors: number;
  views: number;
}

interface WorldVisitorMapProps {
  countries: CountryVisitorDatum[];
  totalVisitors: number;
  isLoading: boolean;
  isFetching?: boolean;
  periodLabel: string;
}

interface MapCountryFeature {
  key: string;
  code: string;
  name: string;
  pathD: string;
  centroid: [number, number];
}

interface HoveredCountryInfo {
  code: string;
  name: string;
  visitors: number;
  views: number;
  sharePct: number;
  x: number;
  y: number;
}

const VIEW_WIDTH = 960;
const VIEW_HEIGHT = 480;
const MIN_ZOOM = 1;
const MAX_ZOOM = 4;

// Precompute Natural Earth 110m SVG paths once at module load for silky 60fps performance
const projection = geoNaturalEarth1()
  .scale(178)
  .translate([VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 24]);

const pathGenerator = geoPath(projection);
const graticulePathD = pathGenerator(geoGraticule10()) || "";

const WORLD_FEATURES: MapCountryFeature[] = (() => {
  try {
    const topo: any = worldAtlasData;
    const fc: any = feature(topo, topo.objects.countries);
    const list: MapCountryFeature[] = [];

    for (let idx = 0; idx < fc.features.length; idx++) {
      const f = fc.features[idx];
      const rawId = f.id !== undefined && f.id !== null ? String(f.id).padStart(3, "0") : "";
      const rawName = String(f.properties?.name || "");

      // Exclude Antarctica so inhabited world fills the viewport cleanly
      if (rawId === "010" || rawName === "Antarctica") continue;

      const alpha2 =
        ISO_NUMERIC_TO_ALPHA2[rawId] ||
        NAME_FALLBACK_TO_ALPHA2[rawName] ||
        rawId ||
        `F${idx}`;

      const d = pathGenerator(f);
      if (!d) continue;

      let centroid: [number, number];
      if (COUNTRY_PIN_ANCHORS[alpha2]) {
        const projected = projection(COUNTRY_PIN_ANCHORS[alpha2]);
        centroid = projected ? [projected[0], projected[1]] : (pathGenerator.centroid(f) as [number, number]);
      } else {
        const c = pathGenerator.centroid(f);
        centroid = Number.isFinite(c[0]) && Number.isFinite(c[1]) ? [c[0], c[1]] : [0, 0];
      }

      list.push({
        key: `${alpha2}-${idx}`,
        code: alpha2,
        name: getCountryDisplayName(alpha2, rawName),
        pathD: d,
        centroid,
      });
    }
    return list;
  } catch {
    return [];
  }
})();

const FEATURE_CODES_SET = new Set(WORLD_FEATURES.map((f) => f.code));

function MiniCountryFlag({ code, name }: { code: string; name: string }) {
  const [failed, setFailed] = useState(false);
  const clean = code.trim().toUpperCase();
  const lower = clean.toLowerCase();

  useEffect(() => {
    setFailed(false);
  }, [lower]);

  if (failed || !/^[a-z]{2}$/.test(lower)) {
    return (
      <span className="inline-flex items-center justify-center w-5 h-3.5 rounded-[3px] bg-white/15 border border-white/25 font-mono text-[9px] font-black text-white shrink-0">
        {clean}
      </span>
    );
  }

  return (
    <img
      src={`https://flagcdn.com/w40/${lower}.png`}
      srcSet={`https://flagcdn.com/w80/${lower}.png 2x`}
      alt={`${name} flag`}
      loading="lazy"
      onError={() => setFailed(true)}
      className="w-5 h-3.5 object-cover rounded-[3px] border border-slate-200/60 shadow-2xs shrink-0"
    />
  );
}

function getCountryFill(visitors: number, maxVisitors: number, isHighlighted: boolean): string {
  if (visitors <= 0) {
    return isHighlighted ? "#C2D5E4" : "#DCE7F0";
  }
  const ratio = maxVisitors > 0 ? visitors / maxVisitors : 1;
  if (ratio >= 0.85) return isHighlighted ? "#FBBF24" : "#F5A623"; // Top origin gold
  if (ratio >= 0.55) return isHighlighted ? "#0E4C75" : "#0B3D5E"; // Deep ocean navy
  if (ratio >= 0.25) return isHighlighted ? "#2282A6" : "#1A6B8A"; // Coastal teal
  return isHighlighted ? "#5ED1E0" : "#4BBCCC"; // Aqua accent
}

export function WorldVisitorMap({
  countries,
  totalVisitors,
  isLoading,
  isFetching = false,
  periodLabel,
}: WorldVisitorMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const [hovered, setHovered] = useState<HoveredCountryInfo | null>(null);
  const [pinnedCode, setPinnedCode] = useState<string | null>(null);

  // Merge normalized country counts cleanly
  const countryStatsMap = useMemo(() => {
    const map = new Map<string, { code: string; name: string; visitors: number; views: number }>();
    for (const row of countries || []) {
      const code = normalizeCountryCode(row.label);
      const existing = map.get(code);
      if (existing) {
        existing.visitors += Number(row.visitors || 0);
        existing.views += Number(row.views || 0);
      } else {
        map.set(code, {
          code,
          name: getCountryDisplayName(code),
          visitors: Number(row.visitors || 0),
          views: Number(row.views || 0),
        });
      }
    }
    return map;
  }, [countries]);

  const sortedActiveCountries = useMemo(
    () =>
      Array.from(countryStatsMap.values())
        .filter((c) => c.visitors > 0)
        .sort((a, b) => b.visitors - a.visitors || b.views - a.views || a.name.localeCompare(b.name)),
    [countryStatsMap],
  );

  const maxVisitors = sortedActiveCountries.length > 0 ? sortedActiveCountries[0].visitors : 0;
  const activeCountryCount = sortedActiveCountries.length;

  // Build accurate projected marker pins for EVERY active country (both polygon countries & micro-states)
  const activePins = useMemo(() => {
    const pins: Array<{
      code: string;
      name: string;
      visitors: number;
      views: number;
      cx: number;
      cy: number;
      isTop: boolean;
    }> = [];

    for (let i = 0; i < sortedActiveCountries.length; i++) {
      const stat = sortedActiveCountries[i];
      let coords: [number, number] | null = null;

      if (MICROSTATE_COORDS[stat.code] && !FEATURE_CODES_SET.has(stat.code)) {
        const proj = projection(MICROSTATE_COORDS[stat.code]);
        if (proj) coords = [proj[0], proj[1]];
      } else {
        const feat = WORLD_FEATURES.find((f) => f.code === stat.code);
        if (feat && feat.centroid[0] > 0 && feat.centroid[1] > 0) {
          coords = feat.centroid;
        } else if (MICROSTATE_COORDS[stat.code]) {
          const proj = projection(MICROSTATE_COORDS[stat.code]);
          if (proj) coords = [proj[0], proj[1]];
        }
      }

      if (coords) {
        pins.push({
          code: stat.code,
          name: stat.name,
          visitors: stat.visitors,
          views: stat.views,
          cx: coords[0],
          cy: coords[1],
          isTop: i < 3,
        });
      }
    }
    return pins;
  }, [sortedActiveCountries]);

  const clampPan = (nextX: number, nextY: number, z: number) => {
    const maxOffsetX = ((z - 1) * VIEW_WIDTH) / 2;
    const maxOffsetY = ((z - 1) * VIEW_HEIGHT) / 2;
    return {
      x: Math.max(-maxOffsetX, Math.min(maxOffsetX, nextX)),
      y: Math.max(-maxOffsetY, Math.min(maxOffsetY, nextY)),
    };
  };

  const handleZoomIn = () => {
    setZoom((prev) => {
      const next = Math.min(MAX_ZOOM, +(prev + 0.5).toFixed(2));
      setPan((p) => clampPan(p.x, p.y, next));
      return next;
    });
  };

  const handleZoomOut = () => {
    setZoom((prev) => {
      const next = Math.max(MIN_ZOOM, +(prev - 0.5).toFixed(2));
      setPan((p) => (next === 1 ? { x: 0, y: 0 } : clampPan(p.x, p.y, next)));
      return next;
    });
  };

  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setPinnedCode(null);
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (zoom <= 1) return;
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDragging || !dragStartRef.current || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const scaleX = VIEW_WIDTH / Math.max(1, rect.width);
    const scaleY = VIEW_HEIGHT / Math.max(1, rect.height);
    const dx = (e.clientX - dragStartRef.current.x) * scaleX;
    const dy = (e.clientY - dragStartRef.current.y) * scaleY;
    setPan(clampPan(dragStartRef.current.panX + dx, dragStartRef.current.panY + dy, zoom));
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const updateHoverFromPointer = (
    e: React.MouseEvent,
    code: string,
    fallbackName?: string,
  ) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const stat = countryStatsMap.get(code);
    const visitors = stat?.visitors || 0;
    const views = stat?.views || 0;
    const sharePct = totalVisitors > 0 ? Math.round((visitors / totalVisitors) * 100) : 0;

    setHovered({
      code,
      name: stat?.name || getCountryDisplayName(code, fallbackName),
      visitors,
      views,
      sharePct,
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  const focusCountryOnMap = (code: string) => {
    if (pinnedCode === code) {
      handleResetView();
      return;
    }
    const pin = activePins.find((p) => p.code === code);
    setPinnedCode(code);
    if (pin) {
      const targetZoom = 2.2;
      const offsetX = (VIEW_WIDTH / 2 - pin.cx) * targetZoom;
      const offsetY = (VIEW_HEIGHT / 2 - pin.cy) * targetZoom;
      setZoom(targetZoom);
      setPan(clampPan(offsetX, offsetY, targetZoom));
    }
  };

  const activeHighlightCode = hovered?.code || pinnedCode;

  return (
    <div className="rounded-3xl p-6 md:p-7 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between h-full">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-[#1A6B8A] shrink-0" />
            <h2 className="text-xl font-serif font-bold text-[#0B3D5E] dark:text-white truncate">
              Global Visitor Map
            </h2>
          </div>
          <div className="flex items-center gap-2 mt-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {isFetching && !isLoading ? "Syncing..." : "Live Auto-Sync"}
            </span>
            <span className="text-slate-300 dark:text-slate-600">•</span>
            <span className="text-[11px] font-semibold text-slate-500">
              {activeCountryCount} {activeCountryCount === 1 ? "country" : "countries"} ({periodLabel})
            </span>
          </div>
        </div>

        {/* Zoom Toolbar */}
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
          <button
            type="button"
            onClick={handleZoomIn}
            disabled={zoom >= MAX_ZOOM}
            title="Zoom in"
            aria-label="Zoom in map"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-[#0B3D5E] dark:text-white hover:bg-white dark:hover:bg-slate-700 disabled:opacity-35 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            disabled={zoom <= MIN_ZOOM}
            title="Zoom out"
            aria-label="Zoom out map"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-[#0B3D5E] dark:text-white hover:bg-white dark:hover:bg-slate-700 disabled:opacity-35 transition-colors cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            disabled={zoom === 1 && !pinnedCode}
            title="Reset map view"
            aria-label="Reset map view"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-[#0B3D5E] dark:text-white hover:bg-white dark:hover:bg-slate-700 disabled:opacity-35 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Interactive Geographic SVG Map Frame */}
      <div
        ref={containerRef}
        className="relative flex-1 min-h-[260px] rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-gradient-to-b from-[#EDF6FB] via-[#F4FAFD] to-[#E9F3F9] dark:from-[#071926] dark:via-[#0A2233] dark:to-[#071A27] select-none"
        onMouseLeave={() => setHovered(null)}
      >
        {isLoading ? (
          <AdminOrbitLoader
            variant="inline"
            size="md"
            label="loading"
            subtitle="Loading global visitor map..."
            className="min-h-[260px]"
          />
        ) : (
          <svg
            viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
            className={`w-full h-full block ${
              zoom > 1 ? (isDragging ? "cursor-grabbing" : "cursor-grab") : "cursor-default"
            }`}
            preserveAspectRatio="xMidYMid meet"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          >
            <defs>
              <filter id="ow-pin-glow" x="-60%" y="-60%" width="220%" height="220%">
                <feGaussianBlur stdDeviation="2.2" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            <g
              transform={`translate(${VIEW_WIDTH / 2 + pan.x}, ${VIEW_HEIGHT / 2 + pan.y}) scale(${zoom}) translate(${-VIEW_WIDTH / 2}, ${-VIEW_HEIGHT / 2})`}
              style={{
                transition: isDragging ? "none" : "transform 280ms cubic-bezier(0.16, 1, 0.3, 1)",
              }}
            >
              {/* Subtle Cartographic Graticule */}
              <path
                d={graticulePathD}
                fill="none"
                stroke="#0B3D5E"
                strokeOpacity={0.07}
                strokeWidth={0.6 / zoom}
              />

              {/* Real Natural Earth Country Polygons */}
              {WORLD_FEATURES.map((feat) => {
                const stat = countryStatsMap.get(feat.code);
                const visitors = stat?.visitors || 0;
                const isHighlighted = activeHighlightCode === feat.code;
                const fill = getCountryFill(visitors, maxVisitors, isHighlighted);

                return (
                  <path
                    key={feat.key}
                    d={feat.pathD}
                    fill={fill}
                    stroke={
                      isHighlighted
                        ? visitors > 0
                          ? "#071E2E"
                          : "#1A6B8A"
                        : visitors > 0
                          ? "#FFFFFF"
                          : "#F8FAFC"
                    }
                    strokeWidth={(isHighlighted ? 1.35 : 0.6) / zoom}
                    className="transition-[fill,stroke] duration-200 cursor-pointer"
                    onMouseMove={(e) => updateHoverFromPointer(e, feat.code, feat.name)}
                    onMouseEnter={(e) => updateHoverFromPointer(e, feat.code, feat.name)}
                    onClick={() => {
                      if (visitors > 0) focusCountryOnMap(feat.code);
                    }}
                  />
                );
              })}

              {/* Glowing Active Visitor Pins (including Micro-States like SG, MV, HK, MT) */}
              {activePins.map((pin) => {
                const isSelected = activeHighlightCode === pin.code;
                const baseR = pin.isTop ? 4.6 : 3.4;
                const r = (isSelected ? baseR + 1.4 : baseR) / Math.sqrt(zoom);

                return (
                  <g
                    key={`pin-${pin.code}`}
                    transform={`translate(${pin.cx}, ${pin.cy})`}
                    className="cursor-pointer"
                    onMouseMove={(e) => updateHoverFromPointer(e, pin.code, pin.name)}
                    onMouseEnter={(e) => updateHoverFromPointer(e, pin.code, pin.name)}
                    onClick={(e) => {
                      e.stopPropagation();
                      focusCountryOnMap(pin.code);
                    }}
                  >
                    {/* Animated Pulse Ring on Top / Selected Countries */}
                    {(pin.isTop || isSelected) && (
                      <circle
                        r={r * 2.1}
                        fill="none"
                        stroke={pin.visitors === maxVisitors ? "#F5A623" : "#4BBCCC"}
                        strokeWidth={1.2 / zoom}
                        opacity={0.75}
                      >
                        <animate
                          attributeName="r"
                          from={String(r)}
                          to={String(r * 3.1)}
                          dur="2.4s"
                          repeatCount="indefinite"
                        />
                        <animate
                          attributeName="opacity"
                          from="0.8"
                          to="0"
                          dur="2.4s"
                          repeatCount="indefinite"
                        />
                      </circle>
                    )}

                    {/* Solid Core Beacon */}
                    <circle
                      r={r}
                      fill={pin.visitors === maxVisitors ? "#FBBF24" : "#FFFFFF"}
                      stroke="#071E2E"
                      strokeWidth={1.2 / Math.sqrt(zoom)}
                      filter="url(#ow-pin-glow)"
                    />
                  </g>
                );
              })}
            </g>
          </svg>
        )}

        {/* Smart Non-Clipping Floating Tooltip */}
        {hovered && containerRef.current && (() => {
          const boxW = containerRef.current.clientWidth || 400;
          const boxH = containerRef.current.clientHeight || 260;
          const tipW = 196;
          const tipH = 92;
          const left =
            hovered.x + tipW + 18 > boxW
              ? Math.max(8, hovered.x - tipW - 14)
              : hovered.x + 14;
          const top =
            hovered.y + tipH + 16 > boxH
              ? Math.max(8, hovered.y - tipH - 12)
              : Math.max(8, hovered.y - 12);

          return (
            <div
              className="pointer-events-none absolute z-30 w-[196px] rounded-2xl bg-[#071E2E]/95 backdrop-blur-xl border border-[#F5A623]/35 shadow-[0_14px_34px_rgba(7,30,46,0.45)] p-3 text-white transition-[left,top] duration-75"
              style={{ left, top }}
            >
              <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-white/10">
                <div className="flex items-center gap-2 min-w-0">
                  <MiniCountryFlag code={hovered.code} name={hovered.name} />
                  <span className="text-xs font-extrabold truncate">{hovered.name}</span>
                </div>
                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-white/10 text-[#FBBF24] shrink-0">
                  {hovered.code}
                </span>
              </div>

              {hovered.visitors > 0 ? (
                <div className="space-y-1 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="text-white/70">Visitors</span>
                    <span className="font-serif font-black text-sm text-[#FBBF24] tabular-nums">
                      {hovered.visitors.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-white/70">Page Views</span>
                    <span className="font-bold text-[#4BBCCC] tabular-nums">
                      {hovered.views.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-white/70">Traffic Share</span>
                    <span className="font-mono font-bold text-emerald-300 tabular-nums">
                      {hovered.sharePct}%
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-white/65 font-medium">
                  No visitors recorded in this period.
                </p>
              )}
            </div>
          );
        })()}
      </div>

      {/* Footer: Intensity Legend + Interactive Top Countries Strip */}
      <div className="mt-3.5 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold text-slate-500">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#DCE7F0] border border-slate-300/80" />
              None
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#4BBCCC]" />
              Low
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#1A6B8A]" />
              Medium
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#0B3D5E]" />
              High
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#F5A623]" />
              Top Origin
            </span>
          </div>
          <span className="text-slate-400 font-medium hidden sm:inline">
            Click a country to zoom
          </span>
        </div>

        {/* Top Visiting Countries Quick Pills */}
        {sortedActiveCountries.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {sortedActiveCountries.slice(0, 5).map((c) => {
              const isSelected = pinnedCode === c.code;
              return (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => focusCountryOnMap(c.code)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                    isSelected
                      ? "bg-[#0B3D5E] text-white border-[#0B3D5E] shadow-xs"
                      : "bg-slate-50 dark:bg-slate-800/70 text-[#0B3D5E] dark:text-slate-200 border-slate-200/90 dark:border-slate-700 hover:border-[#1A6B8A]"
                  }`}
                >
                  <MiniCountryFlag code={c.code} name={c.name} />
                  <span className="truncate max-w-[95px]">{c.name}</span>
                  <span
                    className={`font-mono text-[10px] font-black px-1.5 py-0.2 rounded-full tabular-nums ${
                      isSelected
                        ? "bg-[#FBBF24] text-[#071E2E]"
                        : "bg-[#0B3D5E]/8 dark:bg-slate-700 text-[#0B3D5E] dark:text-white"
                    }`}
                  >
                    {c.visitors}
                  </span>
                </button>
              );
            })}
            {sortedActiveCountries.length > 5 && (
              <span className="text-[11px] font-semibold text-slate-400 px-1">
                +{sortedActiveCountries.length - 5} more
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
