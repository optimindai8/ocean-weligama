import { cn } from "@/lib/utils";

export interface OrbitLoaderProps {
  /** Text rendered inside the orbital rings (defaults to "loading") */
  label?: string;
  /** Optional contextual status message rendered beneath the rings */
  subtitle?: string;
  /** Ring diameter preset: sm (108px), md (152px), lg (190px full size) */
  size?: "sm" | "md" | "lg";
  /** Presentation mode: card (standalone section stage), inline (inside an existing box), overlay (full viewport) */
  variant?: "card" | "inline" | "overlay";
  /** Text tone: dark (Ocean Navy #0b3d5e for light surfaces) or light (white for dark surfaces) */
  tone?: "dark" | "light";
  /** Additional classes for outer wrapper */
  className?: string;
}

/**
 * Unified 3D 4-ring orbital loading indicator shared across the main website
 * and admin panel. Always renders on a clean transparent background with
 * GPU-accelerated CSS transforms and scoped classes (safe for multiple instances).
 */
export function OrbitLoader({
  label = "loading",
  subtitle,
  size = "lg",
  variant = "card",
  tone,
  className,
}: OrbitLoaderProps) {
  const isOverlay = variant === "overlay";
  const resolvedTone = tone ?? (isOverlay ? "light" : "dark");
  const isLightText = resolvedTone === "light";

  const sizeClass =
    size === "sm"
      ? "admin-orbit-container--sm"
      : size === "md"
        ? "admin-orbit-container--md"
        : "";

  const orbitCore = (
    <div className="flex flex-col items-center justify-center gap-5">
      <div className="admin-orbit-page">
        <div className={cn("admin-orbit-container", sizeClass)}>
          <div className="admin-orbit-ring" />
          <div className="admin-orbit-ring" />
          <div className="admin-orbit-ring" />
          <div className="admin-orbit-ring" />
          <div className={cn("admin-orbit-label", isLightText && "admin-orbit-label--light")}>
            {label}
          </div>
        </div>
      </div>
      {subtitle && (
        <p
          className={cn(
            "text-xs sm:text-sm font-semibold tracking-wide text-center max-w-xs",
            isLightText ? "text-white/90" : "text-[#0B3D5E]/75",
          )}
        >
          {subtitle}
        </p>
      )}
    </div>
  );

  if (isOverlay) {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label={subtitle || label}
        className={cn(
          "fixed inset-0 z-[100] flex items-center justify-center bg-transparent backdrop-blur-sm p-6",
          className,
        )}
      >
        {orbitCore}
      </div>
    );
  }

  if (variant === "inline") {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label={subtitle || label}
        className={cn(
          "w-full h-full min-h-[220px] flex items-center justify-center bg-transparent px-6 py-8",
          className,
        )}
      >
        {orbitCore}
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={subtitle || label}
      className={cn(
        "w-full min-h-[300px] flex items-center justify-center bg-transparent px-6 py-12",
        className,
      )}
    >
      {orbitCore}
    </div>
  );
}
