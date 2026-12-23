import { useState } from "react";
import { DayPicker } from "react-day-picker";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Clock,
  Moon,
  Package,
  RotateCcw,
  X,
} from "lucide-react";
import { formatBookingDate } from "./bookingTypes";

interface DatesStepProps {
  dateRange: { from?: Date; to?: Date };
  onSelectRange: (range: { from?: Date; to?: Date }) => void;
  nights: number;
  minNights: number;
  isPackageStepActive?: boolean;
  requiresMainPackageMin?: boolean;
  selectedPackageName?: string;
  onClearPackage?: () => void;
  onContinue: () => void;
}

const QUICK_PICKS = [
  { label: "1 Week", days: 7 },
  { label: "2 Weeks", days: 14 },
  { label: "3 Weeks", days: 21 },
];

export function DatesStep({
  dateRange,
  onSelectRange,
  nights,
  minNights,
  isPackageStepActive = false,
  requiresMainPackageMin = false,
  selectedPackageName,
  onClearPackage,
  onContinue,
}: DatesStepProps) {
  const [minStayWarning, setMinStayWarning] = useState(false);

  const effectiveMinNights = requiresMainPackageMin ? 7 : minNights;
  const checkInInfo = formatBookingDate(dateRange.from);
  const checkOutInfo = formatBookingDate(dateRange.to);
  const isValid = Boolean(
    dateRange.from && dateRange.to && nights >= effectiveMinNights,
  );

  const handleQuickPick = (days: number) => {
    setMinStayWarning(false);
    const start = dateRange.from ? new Date(dateRange.from) : new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + days);
    onSelectRange({ from: start, to: end });
  };

  const handleDaySelect = (
    r: { from?: Date; to?: Date } | undefined,
    triggerDate?: Date,
  ) => {
    // When booking a main package from Transparent Pricing matrix:
    // clicking a start date automatically selects 7 days, and attempting to
    // reduce the stay below 7 days shows the warning and preserves the 7-day minimum.
    if (requiresMainPackageMin && triggerDate) {
      const clicked = new Date(triggerDate);
      clicked.setHours(0, 0, 0, 0);

      if (dateRange.from) {
        const currentFrom = new Date(dateRange.from);
        currentFrom.setHours(0, 0, 0, 0);
        const diffFromStart = Math.round(
          (clicked.getTime() - currentFrom.getTime()) / 86400000,
        );

        if (diffFromStart > 0 && diffFromStart < 7) {
          // User tried to reduce the stay below 7 nights
          setMinStayWarning(true);
          const minTo = new Date(currentFrom);
          minTo.setDate(minTo.getDate() + 7);
          onSelectRange({ from: currentFrom, to: minTo });
          return;
        }

        if (diffFromStart >= 7) {
          // Valid 7+ night checkout date
          setMinStayWarning(false);
          onSelectRange({ from: currentFrom, to: clicked });
          return;
        }
      }

      // Fresh start date (or clicked on/before current start date): auto-select 7 days
      setMinStayWarning(false);
      const autoEnd = new Date(clicked);
      autoEnd.setDate(autoEnd.getDate() + 7);
      onSelectRange({ from: clicked, to: autoEnd });
      return;
    }

    // Standard non-matrix flow
    setMinStayWarning(false);
    if (!r?.from) {
      onSelectRange({});
      return;
    }
    if (!r.to || r.to <= r.from) {
      const minTo = new Date(r.from);
      minTo.setDate(minTo.getDate() + effectiveMinNights);
      onSelectRange({ from: r.from, to: minTo });
      return;
    }
    const diffDays = Math.round(
      (r.to.getTime() - r.from.getTime()) / 86400000,
    );
    if (diffDays < effectiveMinNights) {
      if (requiresMainPackageMin) setMinStayWarning(true);
      const minTo = new Date(r.from);
      minTo.setDate(minTo.getDate() + effectiveMinNights);
      onSelectRange({ from: r.from, to: minTo });
    } else {
      onSelectRange({ from: r.from, to: r.to });
    }
  };

  return (
    <div className="w-full max-w-5xl mx-auto">
      {/* Header */}
      <div className="text-center mb-8">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#1A6B8A] mb-2">
          — BOOKING · STEP 1 —
        </p>
        <h1 className="text-3xl sm:text-4xl font-serif font-black text-[#0B3D5E] tracking-tight">
          Select Your Dates
        </h1>
        <div className="w-10 h-1 rounded-full bg-gradient-to-r from-[#1A6B8A] to-[#4BBCCC] mx-auto mt-3" />
      </div>

      {/* Pre-selected Main Package Notice (when coming from Transparent Pricing Book Now) */}
      {requiresMainPackageMin && (
        <div className="mb-5 rounded-2xl bg-[#E8F8FA]/80 border-2 border-[#4BBCCC]/55 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#0B3D5E] text-white flex items-center justify-center shrink-0">
              <Package className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-extrabold text-[#0B3D5E]">
                {selectedPackageName
                  ? `Selected Package: ${selectedPackageName}`
                  : "Main Package Selected"}
              </p>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Tap any start date to automatically book a <strong>7-night</strong> stay (minimum 7 days required for main packages).
              </p>
            </div>
          </div>
          {onClearPackage && (
            <button
              type="button"
              onClick={() => {
                setMinStayWarning(false);
                onClearPackage();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white hover:bg-slate-50 border border-slate-200 text-[11px] font-bold text-slate-600 hover:text-[#0B3D5E] transition-colors shrink-0 cursor-pointer self-start sm:self-auto"
            >
              <X className="w-3.5 h-3.5" />
              <span>Book Room Only instead</span>
            </button>
          )}
        </div>
      )}

      {/* 7-Day Minimum Warning Banner (when user tries to reduce below 7 nights) */}
      {minStayWarning && (
        <div className="mb-5 rounded-2xl bg-amber-50 border-2 border-amber-300 px-5 py-4 flex items-start justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-amber-950">
                7 Days or More Required to Select a Main Package
              </p>
              <p className="text-xs text-amber-900/90 mt-0.5 leading-relaxed">
                Main surf &amp; retreat packages require a stay of at least{" "}
                <strong>7 nights</strong>. Your checkout date has been kept at{" "}
                <strong>7 nights</strong> — choose a later checkout date to extend, or switch to
                Room Only for shorter stays.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMinStayWarning(false)}
            aria-label="Dismiss warning"
            className="text-amber-700 hover:text-amber-950 p-1 rounded-lg cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Calendar Card */}
        <div className="lg:col-span-7 bg-white rounded-[1.75rem] border border-slate-200/80 shadow-[0_12px_40px_rgba(11,61,94,0.06)] p-5 sm:p-7">
          <div className="flex items-center justify-between gap-3 mb-5 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#0B3D5E] to-[#1A6B8A] text-white flex items-center justify-center shadow-sm shrink-0">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-[#0B3D5E] leading-tight">
                  Choose your stay
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {requiresMainPackageMin
                    ? "Tap a start date to auto-select 7 nights, or tap a later end date to extend."
                    : "Tap a start date, then an end date."}
                </p>
              </div>
            </div>
            {dateRange.from && (
              <button
                type="button"
                onClick={() => {
                  setMinStayWarning(false);
                  onSelectRange({});
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#1A6B8A] bg-[#E8F8FA] hover:bg-[#4BBCCC]/25 rounded-full transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            )}
          </div>

          <div className="flex justify-center overflow-x-auto pb-2">
            <DayPicker
              mode="range"
              weekStartsOn={1}
              selected={dateRange as any}
              onSelect={handleDaySelect}
              disabled={{ before: new Date(new Date().setHours(0, 0, 0, 0)) }}
              numberOfMonths={1}
              className="font-sans"
            />
          </div>

          {/* Quick Pick Bar */}
          <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col items-center gap-3">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mr-1">
                <Clock className="w-3 h-3 text-[#4BBCCC]" />
                QUICK PICK
              </span>
              {QUICK_PICKS.map((qp) => {
                const active = nights === qp.days;
                return (
                  <button
                    key={qp.days}
                    type="button"
                    onClick={() => handleQuickPick(qp.days)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                      active
                        ? "bg-[#0B3D5E] text-white border-[#0B3D5E] shadow-xs"
                        : "bg-white text-slate-700 border-slate-200 hover:border-[#4BBCCC] hover:text-[#0B3D5E]"
                    }`}
                  >
                    {qp.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-5 text-[11px] text-slate-500 font-medium">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#0B3D5E]" />
                Selected
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#4BBCCC]/35" />
                In range
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full border border-slate-300" />
                Today
              </span>
            </div>
          </div>
        </div>

        {/* Right: Check-In / Check-Out + Length of Stay + Trip Timeline + What's Next */}
        <div className="lg:col-span-5 space-y-3.5">
          {/* Check-in & Check-out */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white border border-[#4BBCCC]/45 px-4 py-3.5 shadow-[0_2px_12px_rgba(11,61,94,0.04)]">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#1A6B8A] mb-1">
                CHECK-IN
              </p>
              <p className="text-lg font-extrabold text-[#0B3D5E] leading-snug">
                {checkInInfo.formatted}
              </p>
              <p className="text-xs font-semibold text-slate-500 mt-0.5 min-h-[16px]">
                {checkInInfo.weekday || "Tap start"}
              </p>
            </div>

            <div className="rounded-2xl bg-white border border-[#4BBCCC]/45 px-4 py-3.5 shadow-[0_2px_12px_rgba(11,61,94,0.04)]">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#1A6B8A] mb-1">
                CHECK-OUT
              </p>
              <p className="text-lg font-extrabold text-[#0B3D5E] leading-snug">
                {checkOutInfo.formatted}
              </p>
              <p className="text-xs font-semibold text-slate-500 mt-0.5 min-h-[16px]">
                {checkOutInfo.weekday || "Tap end"}
              </p>
            </div>
          </div>

          {/* Length of Stay */}
          <div className="rounded-2xl bg-[#E8F8FA]/45 border border-[#4BBCCC]/45 px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-white border border-[#4BBCCC]/55 flex items-center justify-center text-[#1A6B8A] shrink-0">
                <Moon className="w-4 h-4" />
              </div>
              <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#0B3D5E]">
                LENGTH OF STAY
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-black text-[#0B3D5E] leading-none">
                {nights}
              </span>
              <span className="text-xs font-semibold text-slate-500">
                {nights === 1 ? "night" : "nights"}
              </span>
            </div>
          </div>

          {/* Trip Timeline */}
          <div className="rounded-2xl bg-white border border-slate-200/80 px-4 py-4 shadow-[0_4px_18px_rgba(11,61,94,0.05)]">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-500 mb-4">
              TRIP TIMELINE
            </p>
            <div className="flex items-center gap-3">
              <div className="flex flex-col items-center shrink-0">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#0B3D5E] to-[#1A6B8A] text-white font-extrabold text-[11px] flex items-center justify-center shadow-[0_6px_16px_rgba(11,61,94,0.28)]">
                  IN
                </div>
                <span className="text-xs font-bold text-slate-600 mt-1.5">
                  {checkInInfo.weekday || "--"}
                </span>
              </div>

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
                    {nights} {nights === 1 ? "night" : "nights"}
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-center shrink-0">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#1A6B8A] to-[#4BBCCC] text-white font-extrabold text-[11px] flex items-center justify-center shadow-[0_6px_16px_rgba(75,188,204,0.35)]">
                  OUT
                </div>
                <span className="text-xs font-bold text-slate-600 mt-1.5">
                  {checkOutInfo.weekday || "--"}
                </span>
              </div>
            </div>
          </div>

          {/* What's Next Card */}
          <div className="rounded-2xl bg-white border border-slate-200/80 px-5 py-4 shadow-[0_2px_12px_rgba(11,61,94,0.04)]">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#1A6B8A] mb-1">
              WHAT&apos;S NEXT
            </p>
            <p className="text-sm font-extrabold text-[#0B3D5E]">
              Pick your travellers &amp; rooms
            </p>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              {isPackageStepActive && nights >= 7
                ? "Great! Your 7+ night stay unlocks our curated Surf & Retreat Packages."
                : isPackageStepActive && requiresMainPackageMin
                  ? "Select a start date to set your 7+ night package stay."
                  : "Select your group size and choose rooms that fit your stay."}
            </p>
          </div>

          {/* Continue Button */}
          <button
            type="button"
            disabled={!isValid}
            onClick={onContinue}
            className="w-full h-12 rounded-full bg-gradient-to-r from-[#0B3D5E] to-[#1A6B8A] hover:from-[#07263B] hover:to-[#0B3D5E] disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-400 text-white font-bold text-sm shadow-lg shadow-[#0B3D5E]/20 disabled:shadow-none flex items-center justify-center gap-2 transition-all cursor-pointer disabled:cursor-not-allowed"
          >
            <span>Continue to Room Selection</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
