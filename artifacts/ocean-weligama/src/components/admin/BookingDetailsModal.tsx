import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Award,
  Calendar,
  Check,
  ChevronDown,
  Clock,
  CreditCard,
  Globe,
  Home,
  Mail,
  MessageSquare,
  Moon,
  Package,
  Phone,
  Plane,
  Tag,
  Users,
  X,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { normalizeAssetUrl } from "@/lib/assetUrl";

export interface ParsedBookingRequests {
  customizations: { packageName: string; changes: { from: string; to: string }[] }[];
  message: string;
}

export interface ClaimedOfferInfo {
  title?: string;
  discountType: string;
  discountValue: string;
}

interface BookingDetailsModalProps {
  booking: any | null;
  roomsList?: any[];
  servicesList?: any[];
  onClose: () => void;
  parseSpecialRequests: (text: string) => ParsedBookingRequests;
  parseClaimedOffer: (text?: string) => ClaimedOfferInfo | null;
  getUnitLabel: (unit: string | undefined, qty: number) => string;
}

const STATUS_BADGE_STYLES: Record<string, string> = {
  pending: "bg-amber-400/20 text-amber-100 border-amber-300/40",
  confirmed: "bg-emerald-400/20 text-emerald-100 border-emerald-300/40",
  checked_in: "bg-sky-400/20 text-sky-100 border-sky-300/40",
  checked_out: "bg-slate-400/20 text-slate-100 border-slate-300/40",
  cancelled: "bg-rose-400/20 text-rose-100 border-rose-300/40",
  no_show: "bg-orange-400/20 text-orange-100 border-orange-300/40",
};

const PAYMENT_BADGE_STYLES: Record<string, string> = {
  unpaid: "bg-rose-50 text-rose-700 border-rose-200",
  partial: "bg-amber-50 text-amber-800 border-amber-200",
  paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
  refunded: "bg-slate-100 text-slate-700 border-slate-200",
  failed: "bg-rose-100 text-rose-800 border-rose-300",
};

function parseLocalDate(dateStr?: string | null): Date | null {
  if (!dateStr) return null;
  const isoMatch = String(dateStr).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    return new Date(Number(y), Number(m) - 1, Number(d));
  }
  const parsed = new Date(dateStr);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatStayDate(dateStr?: string | null): { formatted: string; weekday: string } {
  const date = parseLocalDate(dateStr);
  if (!date) {
    return { formatted: dateStr || "N/A", weekday: "" };
  }
  const formatted = date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const weekday = date.toLocaleDateString("en-US", { weekday: "short" });
  return { formatted, weekday };
}

function resolveStayNights(checkIn?: string | null, checkOut?: string | null, explicitNights?: number | null): number {
  if (typeof explicitNights === "number" && explicitNights > 0) return explicitNights;
  const start = parseLocalDate(checkIn);
  const end = parseLocalDate(checkOut);
  if (start && end) {
    const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    if (diff > 0) return diff;
  }
  return 1;
}

export function BookingDetailsModal({
  booking,
  roomsList,
  servicesList,
  onClose,
  parseSpecialRequests,
  parseClaimedOffer,
  getUnitLabel,
}: BookingDetailsModalProps) {
  const [expandedPkgs, setExpandedPkgs] = useState<Record<string, boolean>>({});

  // Reset expanded toggles whenever a different booking is opened
  useEffect(() => {
    setExpandedPkgs({});
  }, [booking?.id]);

  // Close on Escape key & lock background scroll while open
  useEffect(() => {
    if (!booking) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [booking, onClose]);

  const parsed = booking ? parseSpecialRequests(booking.specialRequests) : null;
  const flightDetails = (() => {
    if (!booking?.flightDetails) return {};
    try {
      return typeof booking.flightDetails === "string"
        ? JSON.parse(booking.flightDetails)
        : booking.flightDetails;
    } catch {
      return {};
    }
  })();

  const roomIds: string[] = booking
    ? booking.roomIds?.length
      ? booking.roomIds
      : [booking.roomId]
    : [];

  return (
    <AnimatePresence>
      {booking && parsed && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Booking details for ${booking.guestFullName}`}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 antialiased"
        >
          {/* Crisp Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/65 backdrop-blur-sm"
          />

          {/* Flex-Centered Modal Shell (No sub-pixel translate blur, clean rounded corners) */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-5xl max-h-[88vh] flex flex-col bg-white rounded-[2rem] shadow-[0_32px_80px_-12px_rgba(7,38,59,0.45)] border border-slate-200/80 overflow-hidden"
          >
            {/* Golden Top Hairline Accent */}
            <div
              className="h-[3px] w-full shrink-0"
              style={{
                background:
                  "linear-gradient(90deg, #0B3D5E 0%, #FBBF24 50%, #0B3D5E 100%)",
              }}
            />

            {/* Sticky Ocean-Deep Header */}
            <div className="shrink-0 bg-gradient-to-br from-[#07263B] via-[#0B3D5E] to-[#114B70] px-6 py-5 sm:px-8 sm:py-6 text-white relative">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5 mb-2.5">
                    <span
                      className={`inline-flex items-center px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider border ${
                        STATUS_BADGE_STYLES[booking.status] ||
                        "bg-white/15 text-white border-white/25"
                      }`}
                    >
                      {String(booking.status || "pending").replace("_", " ")}
                    </span>
                    <span className="inline-flex items-center px-3 py-1 rounded-full bg-white/12 border border-white/20 font-mono text-xs font-semibold text-white tracking-wide">
                      Ref: {booking.reference}
                    </span>
                  </div>

                  <h2 className="text-2xl sm:text-3xl font-serif font-bold text-white tracking-tight leading-snug">
                    {booking.guestFullName}
                  </h2>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-sky-100 mt-3 font-medium">
                    <a
                      href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(booking.guestEmail)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-white hover:text-[#FBBF24] transition-colors underline underline-offset-4 decoration-white/40 hover:decoration-[#FBBF24]"
                      title={`Send email to ${booking.guestEmail} via Gmail`}
                    >
                      <Mail className="w-4 h-4 text-[#FBBF24] shrink-0" />
                      <span className="break-all">{booking.guestEmail}</span>
                    </a>
                    {booking.guestPhone && (
                      <div className="inline-flex items-center gap-1.5 text-sky-50">
                        <Phone className="w-4 h-4 text-[#FBBF24] shrink-0" />
                        <span>{booking.guestPhone}</span>
                      </div>
                    )}
                    {booking.guestNationality && (
                      <div className="inline-flex items-center gap-1.5 text-sky-50">
                        <Globe className="w-4 h-4 text-[#FBBF24] shrink-0" />
                        <span>{booking.guestNationality}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* High-Contrast Close Button */}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close booking details"
                  className="shrink-0 w-10 h-10 rounded-full bg-white/12 hover:bg-white/25 border border-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Independently Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-5 bg-[#F8FAFC]">
              {/* 1. Stay Details */}
              <section className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/90 shadow-xs">
                <div className="flex items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-100">
                  <h3 className="text-xs font-extrabold uppercase tracking-widest text-[#0B3D5E] flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-[#0B3D5E]/10 text-[#0B3D5E] flex items-center justify-center">
                      <Home className="w-4 h-4" />
                    </span>
                    Stay Details
                  </h3>
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-slate-100 px-3 py-1 rounded-full">
                    <Users className="w-3.5 h-3.5 text-[#0B3D5E]" />
                    {booking.guestCount}{" "}
                    {booking.guestCount === 1 ? "Guest" : "Guests"}
                  </span>
                </div>

                {/* Side-by-Side Layout: Rooms on Left, Check-in/Check-out + Length of Stay + Trip Timeline on Right */}
                {(() => {
                  const checkInInfo = formatStayDate(booking.checkIn);
                  const checkOutInfo = formatStayDate(booking.checkOut);
                  const stayNights = resolveStayNights(booking.checkIn, booking.checkOut, booking.nights);
                  const nightsLabel = stayNights === 1 ? "night" : "nights";

                  return (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                      {/* Left Column: Rooms List (Full Room Name Visible) */}
                      <div className="lg:col-span-5 flex flex-col gap-3">
                        {roomIds.map((rId: string, i: number) => {
                          const r = roomsList?.find((x) => x.id === rId);
                          const rawImg = r?.heroImageUrl || (r?.gallery && r.gallery[0]);
                          const img = rawImg ? normalizeAssetUrl(rawImg) : "";
                          const roomName = r?.name || booking.roomName || `Room ${i + 1}`;
                          return (
                            <div
                              key={`${rId}-${i}`}
                              className="flex gap-3.5 items-center bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80"
                            >
                              {img ? (
                                <img
                                  src={img}
                                  alt={roomName}
                                  className="w-16 h-16 object-cover rounded-xl border border-slate-200 shrink-0"
                                />
                              ) : (
                                <div className="w-16 h-16 rounded-xl bg-slate-200/70 flex items-center justify-center text-slate-500 shrink-0">
                                  <Home className="w-5 h-5" />
                                </div>
                              )}
                              <div className="min-w-0 flex-1">
                                <p className="text-[11px] text-[#1A6B8A] uppercase tracking-wider font-extrabold mb-0.5">
                                  Room {i + 1}
                                </p>
                                <p className="font-bold text-[#0B3D5E] text-sm sm:text-[15px] leading-snug break-words">
                                  {roomName}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Right Column: Check-In / Check-Out, Length of Stay & Trip Timeline */}
                      <div className="lg:col-span-7 space-y-3.5">
                        {/* Row 1: Check-In & Check-Out Cards */}
                        <div className="grid grid-cols-2 gap-3">
                          <div className="rounded-2xl bg-white border border-[#4BBCCC]/45 px-4 py-3.5 shadow-[0_2px_12px_rgba(11,61,94,0.04)]">
                            <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#1A6B8A] mb-1">
                              CHECK-IN
                            </p>
                            <p className="text-lg sm:text-xl font-extrabold text-[#0B3D5E] tracking-tight leading-snug">
                              {checkInInfo.formatted}
                            </p>
                            {checkInInfo.weekday && (
                              <p className="text-xs font-semibold text-slate-500 mt-0.5">
                                {checkInInfo.weekday}
                              </p>
                            )}
                          </div>

                          <div className="rounded-2xl bg-white border border-[#4BBCCC]/45 px-4 py-3.5 shadow-[0_2px_12px_rgba(11,61,94,0.04)]">
                            <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#1A6B8A] mb-1">
                              CHECK-OUT
                            </p>
                            <p className="text-lg sm:text-xl font-extrabold text-[#0B3D5E] tracking-tight leading-snug">
                              {checkOutInfo.formatted}
                            </p>
                            {checkOutInfo.weekday && (
                              <p className="text-xs font-semibold text-slate-500 mt-0.5">
                                {checkOutInfo.weekday}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Row 2: Length of Stay Bar */}
                        <div className="rounded-2xl bg-[#E8F8FA]/45 border border-[#4BBCCC]/45 px-4 py-3 flex items-center justify-between gap-3 shadow-[0_2px_10px_rgba(11,61,94,0.03)]">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-white border border-[#4BBCCC]/55 flex items-center justify-center text-[#1A6B8A] shadow-2xs shrink-0">
                              <Moon className="w-4 h-4" />
                            </div>
                            <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#0B3D5E]">
                              LENGTH OF STAY
                            </span>
                          </div>
                          <div className="flex items-baseline gap-1.5 shrink-0">
                            <span className="text-lg sm:text-xl font-black text-[#0B3D5E] leading-none">
                              {stayNights}
                            </span>
                            <span className="text-xs sm:text-sm font-semibold text-slate-500">
                              {nightsLabel}
                            </span>
                          </div>
                        </div>

                        {/* Row 3: Trip Timeline Card */}
                        <div className="rounded-2xl bg-white border border-slate-200/80 px-4 py-4 shadow-[0_4px_18px_rgba(11,61,94,0.05)]">
                          <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-500 mb-4">
                            TRIP TIMELINE
                          </p>

                          <div className="flex items-center gap-3">
                            {/* IN Node */}
                            <div className="flex flex-col items-center shrink-0">
                              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#0B3D5E] to-[#1A6B8A] text-white font-extrabold text-[11px] tracking-wider flex items-center justify-center shadow-[0_6px_16px_rgba(11,61,94,0.28)]">
                                IN
                              </div>
                              <span className="text-xs font-bold text-slate-600 mt-1.5">
                                {checkInInfo.weekday || "In"}
                              </span>
                            </div>

                            {/* Gradient Timeline Connector with Centered Nights Pill */}
                            <div className="flex-1 flex flex-col justify-center -mt-5">
                              <div className="relative flex items-center justify-center w-full">
                                <div
                                  className="h-1.5 w-full rounded-full"
                                  style={{
                                    background:
                                      "linear-gradient(90deg, #0B3D5E 0%, #1A6B8A 55%, #4BBCCC 100%)",
                                  }}
                                />
                                <span className="absolute bg-white px-2.5 py-0.5 rounded-full text-xs font-extrabold text-[#0B3D5E] border border-[#4BBCCC]/35 shadow-2xs whitespace-nowrap">
                                  {stayNights} {nightsLabel}
                                </span>
                              </div>
                            </div>

                            {/* OUT Node */}
                            <div className="flex flex-col items-center shrink-0">
                              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#1A6B8A] to-[#4BBCCC] text-white font-extrabold text-[11px] tracking-wider flex items-center justify-center shadow-[0_6px_16px_rgba(75,188,204,0.35)]">
                                OUT
                              </div>
                              <span className="text-xs font-bold text-slate-600 mt-1.5">
                                {checkOutInfo.weekday || "Out"}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </section>

              {/* 2. Add-Ons & Packages */}
              {booking.services && booking.services.length > 0 && (
                <section className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/90 shadow-xs">
                  <div className="flex items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-100">
                    <h3 className="text-xs font-extrabold uppercase tracking-widest text-emerald-800 flex items-center gap-2">
                      <span className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                        <Package className="w-4 h-4" />
                      </span>
                      Add-Ons &amp; Packages
                    </h3>
                    <span className="text-xs font-bold text-slate-600">
                      {booking.services.length} {booking.services.length === 1 ? "item" : "items"}
                    </span>
                  </div>

                  <div className="space-y-4">
                    {booking.services.map((s: any, idx: number) => {
                      const srv = servicesList?.find(
                        (x) =>
                          x.id === s.serviceId ||
                          x.name?.toLowerCase() === s.serviceName?.toLowerCase(),
                      );
                      const isPackage =
                        srv?.type === "main" ||
                        srv?.category?.toLowerCase()?.includes("package");
                      const srvIdKey = srv?.id || s.serviceId || `srv-${idx}`;

                      if (isPackage) {
                        const tag = srv?.category
                          ? srv.category.toLowerCase().includes("surf")
                            ? "SURF"
                            : srv.category.toUpperCase()
                          : "SURF";
                        const type = srv?.type ? srv.type.toUpperCase() : "MAIN";
                        const rawPkgImg = srv?.imageUrl || srv?.heroImageUrl;
                        const pkgImg = rawPkgImg ? normalizeAssetUrl(rawPkgImg) : "";

                        return (
                          <div key={idx} className="space-y-3">
                            <div className="bg-slate-50/70 rounded-2xl border border-slate-200/80 overflow-hidden flex flex-col md:flex-row gap-5 p-5">
                              {/* Left: Image */}
                              <div className="relative w-full md:w-44 h-44 md:h-36 shrink-0 rounded-xl overflow-hidden bg-emerald-50 border border-slate-200/70">
                                {pkgImg ? (
                                  <img
                                    src={pkgImg}
                                    alt={s.serviceName}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center">
                                    <Award className="w-10 h-10 text-emerald-400" />
                                  </div>
                                )}
                                <div className="absolute top-2 right-2 bg-white text-[#0B3D5E] font-extrabold text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full shadow-xs border border-slate-200">
                                  {tag} {type}
                                </div>
                              </div>

                              {/* Right: Content */}
                              <div className="flex-1 flex flex-col justify-between min-w-0">
                                <div>
                                  <h4 className="text-lg font-serif font-bold text-[#0B3D5E] leading-snug">
                                    {s.serviceName}
                                  </h4>
                                  <p className="text-xs text-slate-500 font-mono mt-0.5 mb-2.5">
                                    {srv?.slug || s.serviceName.toLowerCase().replace(/ /g, "-")}
                                  </p>

                                  {srv?.description && (
                                    <p className="text-xs text-slate-700 mb-3 leading-relaxed bg-white p-3 rounded-xl border border-slate-200/80">
                                      {srv.description}
                                    </p>
                                  )}

                                  {srv?.highlights && srv.highlights.length > 0 && (
                                    <div className="space-y-1.5 mt-2">
                                      {(() => {
                                        const isExpanded = expandedPkgs[srvIdKey];
                                        const visibleHighlights = isExpanded
                                          ? srv.highlights
                                          : srv.highlights.slice(0, 4);
                                        const hasMore = srv.highlights.length > 4;

                                        return (
                                          <>
                                            {visibleHighlights.map((hl: string, i: number) => (
                                              <div key={i} className="flex items-start gap-2">
                                                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                                                <span className="text-slate-700 font-medium text-xs leading-relaxed">
                                                  {hl}
                                                </span>
                                              </div>
                                            ))}

                                            {hasMore && (
                                              <button
                                                type="button"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  setExpandedPkgs((prev) => ({
                                                    ...prev,
                                                    [srvIdKey]: !prev[srvIdKey],
                                                  }));
                                                }}
                                                className="text-[#0B3D5E] hover:text-[#1A6B8A] font-bold text-xs hover:underline mt-1 inline-block cursor-pointer"
                                              >
                                                {isExpanded
                                                  ? "Show fewer highlights"
                                                  : `+ ${srv.highlights.length - 4} more highlights`}
                                              </button>
                                            )}
                                          </>
                                        );
                                      })()}
                                    </div>
                                  )}
                                </div>

                                <div className="mt-4 pt-3 border-t border-slate-200/70 flex items-center justify-between text-xs font-bold text-slate-700">
                                  <span>{getUnitLabel(srv?.unit, s.quantity)}</span>
                                  <Badge className="bg-emerald-100 text-emerald-800 border-0 font-bold">
                                    Main Package
                                  </Badge>
                                </div>
                              </div>
                            </div>

                            {/* Combined Rate Strip */}
                            <div className="bg-emerald-50 rounded-xl p-4 border border-emerald-200/80 flex items-center justify-between gap-4">
                              <div>
                                <p className="text-[11px] text-emerald-700 font-bold uppercase tracking-wider mb-0.5">
                                  Combined Room &amp; Package Rate
                                </p>
                                <p className="text-sm font-bold text-emerald-950">
                                  {booking.roomName || "Room"} + {s.serviceName}
                                </p>
                              </div>
                              <div className="text-right shrink-0">
                                <span className="text-[11px] text-emerald-700 font-bold uppercase tracking-wider block">
                                  Subtotal
                                </span>
                                <span className="text-xl font-black text-emerald-800">
                                  €{parseFloat(s.subtotal || "0").toFixed(2)}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      }

                      const rawAddOnImg = srv?.heroImageUrl || srv?.imageUrl;
                      const addOnImg = rawAddOnImg ? normalizeAssetUrl(rawAddOnImg) : "";

                      return (
                        <div
                          key={idx}
                          className="flex gap-4 p-4 rounded-xl bg-slate-50/70 border border-slate-200/80 items-center"
                        >
                          {addOnImg && (
                            <img
                              src={addOnImg}
                              alt={srv?.name || s.serviceName}
                              className="w-14 h-14 rounded-xl object-cover border border-slate-200 shrink-0"
                            />
                          )}
                          <div className="flex-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0">
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 text-sm">{s.serviceName}</p>
                              {srv?.shortDesc && (
                                <p className="text-xs text-slate-600 mt-0.5 line-clamp-1">
                                  {srv.shortDesc}
                                </p>
                              )}
                            </div>
                            <div className="flex items-center gap-4 shrink-0">
                              <div className="text-right">
                                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                                  Quantity
                                </span>
                                <span className="inline-block text-xs font-bold text-slate-800 bg-white border border-slate-200 px-2.5 py-0.5 rounded-lg mt-0.5">
                                  {getUnitLabel(srv?.unit, s.quantity)}
                                </span>
                              </div>
                              <div className="text-right">
                                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                                  Subtotal
                                </span>
                                <span className="text-base font-black text-emerald-700">
                                  €{parseFloat(s.subtotal || "0").toFixed(2)}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* 3. Airport Transfers */}
              {(booking.airportPickup || booking.airportDrop) && (
                <section className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/90 shadow-xs">
                  <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">
                    <h3 className="text-xs font-extrabold uppercase tracking-widest text-[#0B3D5E] flex items-center gap-2">
                      <span className="w-7 h-7 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center">
                        <Plane className="w-4 h-4" />
                      </span>
                      Airport Transfer Details
                    </h3>
                  </div>

                  <div className="grid md:grid-cols-2 gap-4">
                    {booking.airportPickup && (
                      <div className="p-4 rounded-xl bg-sky-50/70 border border-sky-200/80 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between mb-3">
                            <span className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                              <Plane className="w-4 h-4 text-sky-600" />
                              Airport Pick-up
                            </span>
                            <Badge className="bg-sky-100 text-sky-900 border border-sky-200 font-bold text-xs">
                              €{booking.airportPickupPrice}
                            </Badge>
                          </div>
                          <div className="space-y-2 text-xs text-slate-700">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-600">Flight Number</span>
                              <span className="font-mono bg-white border border-sky-200 px-2 py-0.5 rounded font-bold text-slate-900">
                                {flightDetails.flightNumber || "N/A"}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-600">Arrival Date</span>
                              <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
                                <Calendar className="w-3.5 h-3.5 text-sky-600" />
                                {flightDetails.flightDate || "N/A"}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-600">Arrival Time</span>
                              <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
                                <Clock className="w-3.5 h-3.5 text-sky-600" />
                                {flightDetails.flightTime || "N/A"}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="mt-4 pt-3 border-t border-sky-200/70 flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-700">Bringing Surfboard</span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full font-bold text-[11px] ${
                              flightDetails.bringingSurfboard
                                ? "bg-amber-100 text-amber-900 border border-amber-200"
                                : "bg-white text-slate-700 border border-slate-200"
                            }`}
                          >
                            {flightDetails.bringingSurfboard ? "Yes" : "No"}
                          </span>
                        </div>
                      </div>
                    )}

                    {booking.airportDrop && (
                      <div className="p-4 rounded-xl bg-indigo-50/60 border border-indigo-200/80 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between mb-3">
                            <span className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                              <Plane className="w-4 h-4 text-indigo-600 rotate-180" />
                              Airport Drop-off
                            </span>
                            <Badge className="bg-indigo-100 text-indigo-900 border border-indigo-200 font-bold text-xs">
                              €{booking.airportDropPrice}
                            </Badge>
                          </div>
                          <p className="text-xs text-slate-700 leading-relaxed">
                            Private transfer from Ocean Air Weligama to Bandaranaike International
                            Airport (CMB), scheduled to align with departure time.
                          </p>
                        </div>
                        <div className="mt-4 pt-3 border-t border-indigo-200/70 flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-700">Transfer Status</span>
                          <span className="font-bold text-emerald-700 inline-flex items-center gap-1">
                            <Check className="w-3.5 h-3.5" />
                            Booked
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              )}

              {/* 4. Requests & Customizations */}
              {(parsed.customizations?.length > 0 || parsed.message) && (
                <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
                  <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                    <h3 className="text-xs font-extrabold uppercase tracking-widest text-[#0B3D5E] flex items-center gap-2">
                      <span className="w-7 h-7 rounded-lg bg-violet-100 text-violet-700 flex items-center justify-center">
                        <Zap className="w-4 h-4" />
                      </span>
                      Requests &amp; Customizations
                    </h3>
                    <span className="text-xs font-medium text-slate-500">
                      Guest preferences
                    </span>
                  </div>

                  <div className="p-5 sm:p-6 space-y-4">
                    {parsed.customizations?.map((cust, idx) => {
                      const custKey = `cust-${idx}`;
                      const isOpen = expandedPkgs[custKey] !== false;
                      return (
                        <div
                          key={idx}
                          className="rounded-xl border border-emerald-200/80 overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedPkgs((prev) => ({ ...prev, [custKey]: !isOpen }))
                            }
                            className="w-full flex items-center justify-between px-4 py-3 bg-emerald-50/80 hover:bg-emerald-50 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                                <Award className="w-4 h-4" />
                              </div>
                              <div className="text-left">
                                <p className="font-bold text-slate-900 text-sm leading-tight">
                                  {cust.packageName}
                                </p>
                                <p className="text-xs text-emerald-800 font-medium mt-0.5">
                                  {cust.changes.length} modification
                                  {cust.changes.length !== 1 ? "s" : ""}
                                </p>
                              </div>
                            </div>
                            <ChevronDown
                              className={`w-4 h-4 text-emerald-700 transition-transform duration-200 ${
                                isOpen ? "rotate-180" : "rotate-0"
                              }`}
                            />
                          </button>

                          {isOpen && (
                            <div className="px-4 py-3 space-y-2 bg-white border-t border-emerald-100">
                              {cust.changes.map((ch, ci) => (
                                <div
                                  key={ci}
                                  className="flex items-center gap-3 px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200/70"
                                >
                                  <span className="text-xs text-slate-600 font-medium line-through decoration-slate-400 flex-1 min-w-0 truncate">
                                    {ch.from}
                                  </span>
                                  <div className="shrink-0 w-6 h-6 rounded-full bg-emerald-100 flex items-center justify-center">
                                    <ArrowRight className="w-3.5 h-3.5 text-emerald-700" />
                                  </div>
                                  <span className="text-xs font-bold text-emerald-800 flex-1 min-w-0 truncate text-right">
                                    {ch.to}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {parsed.message && (
                      <div className="rounded-xl border border-amber-200/90 overflow-hidden">
                        <div className="flex items-center gap-3 px-4 py-3 bg-amber-50/80 border-b border-amber-200/60">
                          <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
                            <MessageSquare className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="font-bold text-slate-900 text-sm leading-tight">
                              Guest Notes
                            </p>
                            <p className="text-xs text-amber-900 font-medium mt-0.5">
                              Additional requests from the guest
                            </p>
                          </div>
                        </div>
                        <div className="p-4 bg-white">
                          <p className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed font-medium">
                            {parsed.message}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              )}

              {/* 5. Payment Summary */}
              <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
                <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                  <h3 className="text-xs font-extrabold uppercase tracking-widest text-[#0B3D5E] flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-[#0B3D5E]/10 text-[#0B3D5E] flex items-center justify-center">
                      <CreditCard className="w-4 h-4" />
                    </span>
                    Payment Summary
                  </h3>
                  <Badge
                    variant="outline"
                    className={`capitalize font-bold text-xs px-3 py-0.5 ${
                      PAYMENT_BADGE_STYLES[booking.paymentStatus] ||
                      "bg-slate-100 text-slate-700 border-slate-200"
                    }`}
                  >
                    {booking.paymentStatus}
                  </Badge>
                </div>

                <div className="p-5 sm:p-6 space-y-3 text-sm">
                  {/* 1. Room / Main Package */}
                  {parseFloat(booking.roomRatePerNight || "0") === 0 &&
                  booking.services?.length > 0 ? (
                    (() => {
                      const mainPkg = booking.services.find((s: any) => {
                        const srv = servicesList?.find(
                          (x) => x.id === s.serviceId || x.name === s.serviceName,
                        );
                        return (
                          srv?.type === "main" ||
                          srv?.category?.toLowerCase()?.includes("package")
                        );
                      });
                      return mainPkg ? (
                        <div className="flex justify-between items-center gap-4">
                          <span className="text-slate-700 font-medium">
                            Room Price ({booking.nights} nights) + {mainPkg.serviceName}
                          </span>
                          <span className="font-bold text-slate-900 whitespace-nowrap">
                            €{parseFloat(mainPkg.subtotal || "0").toFixed(2)}
                          </span>
                        </div>
                      ) : null;
                    })()
                  ) : (
                    (() => {
                      const claimedOffer = parseClaimedOffer(booking.specialRequests);
                      const origRate = parseFloat(booking.roomRatePerNight || "0");
                      const origSubtotal = parseFloat(booking.roomSubtotal || "0");
                      let discountedRate = origRate;
                      let discountedSubtotal = origSubtotal;
                      if (claimedOffer) {
                        const dv = parseFloat(claimedOffer.discountValue);
                        discountedRate =
                          claimedOffer.discountType === "fixed"
                            ? Math.max(0, origRate - dv)
                            : Math.max(0, origRate - (origRate * dv) / 100);
                        discountedSubtotal = discountedRate * (booking.nights || 1);
                      }
                      return (
                        <div className="flex justify-between items-start gap-4">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-slate-700 font-medium">
                                Room Price ({booking.nights} nights)
                              </span>
                              {claimedOffer && (
                                <span className="inline-flex items-center gap-1 bg-rose-600 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full">
                                  <Tag className="w-3 h-3" />
                                  {claimedOffer.discountType === "percentage"
                                    ? `${parseFloat(claimedOffer.discountValue)}% OFF`
                                    : `€${parseFloat(claimedOffer.discountValue)} OFF`}
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500 font-medium mt-0.5">
                              {claimedOffer ? (
                                <>
                                  <span className="line-through text-slate-400">
                                    €{origRate.toFixed(2)}
                                  </span>
                                  {" → "}
                                  <span className="text-emerald-700 font-semibold">
                                    €{discountedRate.toFixed(2)}
                                  </span>
                                  {` × ${booking.nights} = `}
                                  <span className="text-emerald-700 font-bold">
                                    €{discountedSubtotal.toFixed(2)}
                                  </span>
                                </>
                              ) : (
                                `€${origRate.toFixed(2)} × ${booking.nights} = €${origSubtotal.toFixed(2)}`
                              )}
                            </div>
                          </div>
                          <span
                            className={`font-bold whitespace-nowrap ${
                              claimedOffer ? "text-emerald-700" : "text-slate-900"
                            }`}
                          >
                            €
                            {claimedOffer
                              ? discountedSubtotal.toFixed(2)
                              : origSubtotal.toFixed(2)}
                          </span>
                        </div>
                      );
                    })()
                  )}

                  {/* 2. Other Services / Add-ons */}
                  {booking.services?.map((s: any, idx: number) => {
                    const srv = servicesList?.find(
                      (x) => x.id === s.serviceId || x.name === s.serviceName,
                    );
                    const isMatrixMain =
                      parseFloat(booking.roomRatePerNight || "0") === 0 &&
                      (srv?.type === "main" ||
                        srv?.category?.toLowerCase()?.includes("package"));

                    if (isMatrixMain) {
                      const firstMain = booking.services.find((m: any) => {
                        const mSrv = servicesList?.find(
                          (x) => x.id === m.serviceId || x.name === m.serviceName,
                        );
                        return (
                          mSrv?.type === "main" ||
                          mSrv?.category?.toLowerCase()?.includes("package")
                        );
                      });
                      if (
                        firstMain?.serviceId === s.serviceId ||
                        firstMain?.serviceName === s.serviceName
                      ) {
                        return null;
                      }
                    }

                    return (
                      <div key={`addon-${idx}`} className="flex justify-between items-center gap-4">
                        <span className="text-slate-700 font-medium">
                          {s.serviceName}{" "}
                          <span className="text-[11px] ml-1.5 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md text-slate-600 font-semibold uppercase">
                            {getUnitLabel(srv?.unit, s.quantity)}
                          </span>
                        </span>
                        <span className="font-bold text-slate-900 whitespace-nowrap">
                          €{parseFloat(s.subtotal || "0").toFixed(2)}
                        </span>
                      </div>
                    );
                  })}

                  {/* 3. Airport Transfers */}
                  {parseFloat(booking.airportPickupPrice || "0") > 0 && (
                    <div className="flex justify-between items-center gap-4">
                      <span className="text-slate-700 font-medium">
                        Airport Pick-up Transfer
                      </span>
                      <span className="font-bold text-slate-900 whitespace-nowrap">
                        €{parseFloat(booking.airportPickupPrice).toFixed(2)}
                      </span>
                    </div>
                  )}
                  {parseFloat(booking.airportDropPrice || "0") > 0 && (
                    <div className="flex justify-between items-center gap-4">
                      <span className="text-slate-700 font-medium">
                        Airport Drop-off Transfer
                      </span>
                      <span className="font-bold text-slate-900 whitespace-nowrap">
                        €{parseFloat(booking.airportDropPrice).toFixed(2)}
                      </span>
                    </div>
                  )}

                  {/* 4. Cleaning Fee */}
                  {parseFloat(booking.cleaningFee || "0") > 0 && (
                    <div className="flex justify-between items-center gap-4">
                      <span className="text-slate-700 font-medium">Cleaning Fee</span>
                      <span className="font-bold text-slate-900 whitespace-nowrap">
                        €{parseFloat(booking.cleaningFee).toFixed(2)}
                      </span>
                    </div>
                  )}
                </div>

                {/* Total Footer Bar */}
                <div className="px-5 sm:px-6 py-4 bg-slate-50 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                      Total Amount
                    </p>
                    <p className="text-xs text-slate-500 font-medium">
                      Room + Packages + Experiences + Airport Transfer
                    </p>
                  </div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl sm:text-3xl font-serif font-black text-[#0B3D5E]">
                      €{parseFloat(booking.totalAmount || "0").toFixed(2)}
                    </span>
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                      EUR
                    </span>
                  </div>
                </div>
              </section>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
