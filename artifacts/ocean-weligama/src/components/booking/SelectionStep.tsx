import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Calendar,
  Check,
  ChevronDown,
  Compass,
  Info,
  Package,
  Receipt,
  User,
  Users,
  Waves,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { BookingSummaryCard } from "./BookingSummaryCard";
import {
  formatBookingDate,
  SURF_LEVELS,
  type TravellerAssignment,
} from "./bookingTypes";

interface SelectionStepProps {
  stepNumber?: number;
  isPackageStepActive?: boolean;
  assignments: TravellerAssignment[];
  onUpdateAssignment: (
    id: string,
    patch: Partial<
      Pick<TravellerAssignment, "packageId" | "firstName" | "lastName" | "surfLevel">
    >,
  ) => void;
  packages: any[];
  selectedMainPackages: any[];
  experiences: any[];
  serviceQuantities: Record<string, number>;
  claimedOffer?: any;
  nights: number;
  dateRange: { from?: Date; to?: Date };
  selectedRooms: any[];
  guestCount: number;
  totalAmount: string;
  cleaningFeeTotal: number;
  onEditPackages: () => void;
  onEditExperiences: () => void;
  onBack: () => void;
  onContinue: () => void;
}

export function SelectionStep({
  stepNumber = 5,
  isPackageStepActive = true,
  assignments,
  onUpdateAssignment,
  packages,
  selectedMainPackages,
  experiences,
  serviceQuantities,
  claimedOffer,
  nights,
  dateRange,
  selectedRooms,
  guestCount,
  totalAmount,
  cleaningFeeTotal,
  onEditPackages,
  onEditExperiences,
  onBack,
  onContinue,
}: SelectionStepProps) {
  const [guideOpen, setGuideOpen] = useState(false);

  const isEligibleForPackage = isPackageStepActive && nights >= 7;
  const hasSelectedMainPackages =
    isEligibleForPackage && selectedMainPackages.length > 0;

  // ── MODE A: NO MAIN PACKAGES SELECTED -> FULL-SCREEN BOOKING SUMMARY ───────
  if (!hasSelectedMainPackages) {
    const checkIn = formatBookingDate(dateRange.from);
    const checkOut = formatBookingDate(dateRange.to);

    let roomsSubtotal = 0;
    const roomRows = selectedRooms.map((room) => {
      let nightly = (room as any).adjustedPrice
        ? parseFloat((room as any).adjustedPrice)
        : parseFloat(room.basePricePerNight || "0");
      const baseNightly = nightly;
      const hasOffer =
        claimedOffer &&
        Array.isArray(claimedOffer.roomIds) &&
        claimedOffer.roomIds.includes(room.id);
      if (hasOffer) {
        const discountVal = parseFloat(claimedOffer.discountValue || "0");
        nightly =
          claimedOffer.discountType === "fixed"
            ? Math.max(0, nightly - discountVal)
            : Math.max(0, nightly - (nightly * discountVal) / 100);
      }
      const subtotal = nightly * Math.max(1, nights);
      roomsSubtotal += subtotal;
      return { room, baseNightly, nightly, subtotal, hasOffer };
    });

    let experiencesSubtotal = 0;
    const experienceRows = experiences.map((exp) => {
      const unitPrice = parseFloat(
        (exp as any).adjustedPrice || exp.basePrice || "0",
      );
      const qty =
        typeof serviceQuantities[exp.id] === "number"
          ? serviceQuantities[exp.id]
          : exp.unit === "per_person"
            ? Math.max(1, guestCount)
            : exp.unit === "per_day"
              ? Math.max(1, nights)
              : 1;
      const lineTotal = unitPrice * qty;
      experiencesSubtotal += lineTotal;
      return { exp, unitPrice, qty, lineTotal };
    });

    return (
      <div className="w-full max-w-5xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#1A6B8A] mb-2">
            — BOOKING · STEP {stepNumber} —
          </p>
          <h1 className="text-3xl sm:text-4xl font-serif font-black text-[#0B3D5E] tracking-tight">
            Your Booking Summary
          </h1>
          <div className="w-10 h-1 rounded-full bg-gradient-to-r from-[#1A6B8A] to-[#4BBCCC] mx-auto mt-3 mb-3" />
          <p className="text-sm text-slate-600 max-w-xl mx-auto">
            {isPackageStepActive
              ? "No main surf package was selected. Review all your selected dates, rooms, add-on experiences, and pricing below before continuing."
              : "Review all your selected dates, rooms, add-on experiences, and pricing below before continuing."}
          </p>
        </div>

        {/* Full-Width Summary Card */}
        <div className="rounded-[1.75rem] border-2 border-[#1A6B8A]/25 bg-white shadow-[0_14px_40px_rgba(11,61,94,0.08)] overflow-hidden">
          {/* Top Bar: Stay Dates & Group Size */}
          <div className="p-6 bg-gradient-to-r from-[#E8F8FA]/55 via-white to-[#E8F8FA]/35 border-b border-slate-200/80">
            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0B3D5E] to-[#1A6B8A] text-white flex items-center justify-center shadow-sm">
                <Receipt className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-[#0B3D5E] leading-tight">
                  Complete Stay Overview
                </h2>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Room Only Booking
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="rounded-xl bg-white border border-slate-200/80 p-3.5">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#1A6B8A] flex items-center gap-1 mb-1">
                  <Calendar className="w-3 h-3" /> Check-In
                </span>
                <p className="text-sm font-extrabold text-[#0B3D5E]">
                  {checkIn.formatted}
                </p>
                {checkIn.weekday && (
                  <p className="text-[11px] text-slate-500 font-medium">
                    {checkIn.weekday}
                  </p>
                )}
              </div>

              <div className="rounded-xl bg-white border border-slate-200/80 p-3.5">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#1A6B8A] flex items-center gap-1 mb-1">
                  <Calendar className="w-3 h-3" /> Check-Out
                </span>
                <p className="text-sm font-extrabold text-[#0B3D5E]">
                  {checkOut.formatted}
                </p>
                {checkOut.weekday && (
                  <p className="text-[11px] text-slate-500 font-medium">
                    {checkOut.weekday}
                  </p>
                )}
              </div>

              <div className="rounded-xl bg-white border border-slate-200/80 p-3.5">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#1A6B8A] block mb-1">
                  Length of Stay
                </span>
                <p className="text-sm font-extrabold text-[#0B3D5E]">
                  {nights} {nights === 1 ? "Night" : "Nights"}
                </p>
                <p className="text-[11px] text-slate-500 font-medium">
                  {isPackageStepActive && nights >= 7 ? "Package eligible" : "Room stay"}
                </p>
              </div>

              <div className="rounded-xl bg-white border border-slate-200/80 p-3.5">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#1A6B8A] flex items-center gap-1 mb-1">
                  <Users className="w-3 h-3" /> Travellers
                </span>
                <p className="text-sm font-extrabold text-[#0B3D5E]">
                  {guestCount} {guestCount === 1 ? "Person" : "People"}
                </p>
                <p className="text-[11px] text-slate-500 font-medium">
                  {selectedRooms.length}{" "}
                  {selectedRooms.length === 1 ? "Room" : "Rooms"} selected
                </p>
              </div>
            </div>
          </div>

          {/* Middle Grid: Rooms + Packages (Left) & Experiences (Right) */}
          <div className="grid md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200/80">
            {/* Left: Selected Rooms & Main Package Status */}
            <div className="p-6 space-y-6">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#1A6B8A] flex items-center gap-1.5 mb-3">
                  <BedDouble className="w-4 h-4" />
                  Selected Rooms
                </p>
                <div className="space-y-3">
                  {roomRows.map(({ room, baseNightly, nightly, subtotal, hasOffer }) => (
                    <div
                      key={room.id}
                      className="rounded-xl border border-slate-200/90 bg-slate-50/50 p-4 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-serif font-extrabold text-[#0B3D5E] leading-snug">
                          {room.name}
                        </p>
                        <p className="text-xs text-slate-600 mt-1">
                          Up to {room.maxGuests || 1}{" "}
                          {(room.maxGuests || 1) === 1 ? "person" : "people"} ·{" "}
                          {hasOffer && (
                            <span className="line-through text-slate-400 mr-1">
                              €{baseNightly.toFixed(0)}
                            </span>
                          )}
                          <span className="font-bold text-[#0B3D5E]">
                            €{nightly.toFixed(0)}
                          </span>
                          /night × {nights}n
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-base font-black text-[#0B3D5E] tabular-nums">
                          €{subtotal.toFixed(0)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {isPackageStepActive && (
                <div className="pt-4 border-t border-slate-100">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#1A6B8A] flex items-center gap-1.5">
                      <Package className="w-4 h-4" />
                      Main Packages
                    </p>
                    {isEligibleForPackage && (
                      <button
                        type="button"
                        onClick={onEditPackages}
                        className="text-xs font-bold text-[#1A6B8A] hover:text-[#0B3D5E] hover:underline cursor-pointer"
                      >
                        + Add Package
                      </button>
                    )}
                  </div>
                  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-4 py-3 text-xs text-slate-600 font-medium">
                    Room Only — No main surf package selected
                    {!isEligibleForPackage && " (main packages require 7+ nights)."}
                  </div>
                </div>
              )}
            </div>

            {/* Right: Selected Add-On Experiences */}
            <div className="p-6 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#1A6B8A] flex items-center gap-1.5">
                    <Compass className="w-4 h-4" />
                    Add-On Experiences
                  </p>
                  <button
                    type="button"
                    onClick={onEditExperiences}
                    className="text-xs font-bold text-[#1A6B8A] hover:text-[#0B3D5E] hover:underline cursor-pointer"
                  >
                    Edit Add-Ons
                  </button>
                </div>

                {experienceRows.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-4 py-6 text-center text-xs text-slate-600 font-medium">
                    No add-on experiences selected.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {experienceRows.map(({ exp, unitPrice, qty, lineTotal }) => (
                      <div
                        key={exp.id}
                        className="rounded-xl border border-slate-200/90 bg-slate-50/50 p-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#0B3D5E] leading-snug">
                            {exp.name}
                          </p>
                          <p className="text-xs text-slate-600 mt-0.5">
                            €{unitPrice.toFixed(0)} × {qty}
                          </p>
                        </div>
                        <p className="text-sm font-black text-[#0B3D5E] shrink-0 tabular-nums">
                          €{lineTotal.toFixed(0)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Subtotals Summary Box */}
              <div className="rounded-xl bg-[#F4FBFD] border border-[#4BBCCC]/40 p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between text-slate-700 font-semibold">
                  <span>Rooms ({nights} nights)</span>
                  <span className="font-extrabold text-[#0B3D5E] tabular-nums">
                    €{roomsSubtotal.toFixed(0)}
                  </span>
                </div>
                {cleaningFeeTotal > 0 && (
                  <div className="flex items-center justify-between text-slate-700 font-semibold">
                    <span>Cleaning Fee</span>
                    <span className="font-extrabold text-[#0B3D5E] tabular-nums">
                      €{cleaningFeeTotal.toFixed(0)}
                    </span>
                  </div>
                )}
                {experiencesSubtotal > 0 && (
                  <div className="flex items-center justify-between text-slate-700 font-semibold">
                    <span>Add-On Experiences</span>
                    <span className="font-extrabold text-[#0B3D5E] tabular-nums">
                      €{experiencesSubtotal.toFixed(0)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Bottom Grand Total Bar */}
          <div className="px-6 py-5 bg-gradient-to-r from-[#0B3D5E] to-[#1A6B8A] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#4BBCCC]">
                Estimated Total
              </p>
              <p className="text-xs text-white/80 mt-0.5">
                All travellers · whole {nights}-night stay (excluding optional airport transfer)
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-3xl font-serif font-black tracking-tight tabular-nums">
                €{parseFloat(String(totalAmount || "0")).toFixed(0)}
              </p>
            </div>
          </div>
        </div>

        {/* Navigation Footer */}
        <div className="mt-6 flex flex-col-reverse sm:flex-row items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="w-full sm:w-auto px-6 py-3 rounded-full text-xs font-bold text-slate-600 hover:text-[#0B3D5E] hover:bg-slate-100 border border-slate-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Experiences</span>
          </button>

          <button
            type="button"
            onClick={onContinue}
            className="w-full sm:w-auto px-8 h-12 rounded-full bg-gradient-to-r from-[#0B3D5E] to-[#1A6B8A] hover:from-[#07263B] hover:to-[#0B3D5E] text-white font-bold text-sm shadow-lg shadow-[#0B3D5E]/20 flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <span>Continue to Airport Transfer</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // ── MODE B: MAIN PACKAGES SELECTED -> ROOM NAME HEADER + PACKAGE, PERSON NAME & SURF LEVEL ──
  const isTravellerComplete = (t: TravellerAssignment) => {
    if (!t.packageId) return true; // Room-only traveller does not require surf package details
    return (
      t.firstName.trim().length > 0 &&
      t.lastName.trim().length > 0 &&
      t.surfLevel.trim().length > 0
    );
  };

  const packageTravellers = assignments.filter((a) => Boolean(a.packageId));
  const requiredCount = packageTravellers.length;
  const completedRequiredCount = packageTravellers.filter(isTravellerComplete).length;
  const remainingCount = Math.max(0, requiredCount - completedRequiredCount);
  const allComplete = requiredCount > 0 && remainingCount === 0;
  const progressPct =
    requiredCount > 0
      ? Math.round((completedRequiredCount / requiredCount) * 100)
      : 0;

  // Group traveller slots by selected room (matching screenshot: ROOM 01 / Room Name -> Travellers)
  const roomGroups = selectedRooms.map((room, rIdx) => {
    const slots = assignments.filter((a) => a.roomId === room.id);
    return {
      room,
      roomNumber: String(rIdx + 1).padStart(2, "0"),
      slots,
    };
  });

  // Options for the package dropdown: prioritize selected main packages from Step 3
  const selectablePackages =
    selectedMainPackages.length > 0 ? selectedMainPackages : packages;

  return (
    <div className="w-full max-w-6xl mx-auto">
      {/* Header */}
      <div className="text-center mb-8">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#1A6B8A] mb-2">
          — BOOKING · STEP {stepNumber} —
        </p>
        <h1 className="text-3xl sm:text-4xl font-serif font-black text-[#0B3D5E] tracking-tight">
          Match Travellers
        </h1>
        <div className="w-10 h-1 rounded-full bg-gradient-to-r from-[#1A6B8A] to-[#4BBCCC] mx-auto mt-3 mb-3" />
        <p className="text-sm text-slate-600 max-w-lg mx-auto">
          Assign a package, add the name, and choose a surf level for each person in every room.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Surf Level Guide + Per-Room Traveller Cards */}
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between gap-3 px-1">
            <h2 className="text-lg font-extrabold text-[#0B3D5E]">Your Rooms</h2>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border ${
                allComplete
                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                  : "bg-amber-50 text-amber-800 border-amber-200"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  allComplete ? "bg-emerald-500" : "bg-amber-500"
                }`}
              />
              {completedRequiredCount} / {requiredCount} complete
            </span>
          </div>

          {/* Collapsible Surf Level Guide */}
          <div className="bg-white rounded-2xl border-2 border-[#1A6B8A]/20 shadow-xs overflow-hidden">
            <button
              type="button"
              onClick={() => setGuideOpen((prev) => !prev)}
              className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#0B3D5E] to-[#1A6B8A] text-white flex items-center justify-center shrink-0">
                  <Waves className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-extrabold text-[#0B3D5E]">
                    Surf Level Guide
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Not sure which level to choose? Read the descriptions here, then pick a level for each traveller below.
                  </p>
                </div>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-200 ${
                  guideOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {guideOpen && (
              <div className="px-5 pb-5 pt-2 border-t border-slate-100 grid sm:grid-cols-2 gap-3 bg-slate-50/50">
                {SURF_LEVELS.map((lvl) => (
                  <div
                    key={lvl.value}
                    className="rounded-xl bg-white border border-slate-200/80 p-3.5"
                  >
                    <p className="text-xs font-extrabold text-[#0B3D5E] mb-1">
                      {lvl.label}
                    </p>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      {lvl.desc}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Room Cards with Package + Person Name + Surf Level Rows */}
          {roomGroups.map(({ room, roomNumber, slots }) => (
            <div
              key={room.id}
              className="bg-white rounded-[1.5rem] border-2 border-[#1A6B8A]/25 shadow-[0_8px_28px_rgba(11,61,94,0.06)] overflow-hidden"
            >
              {/* Room Name Header */}
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 bg-gradient-to-r from-[#E8F8FA]/40 to-white">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#0B3D5E] to-[#1A6B8A] text-white flex items-center justify-center shrink-0">
                    <BedDouble className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#1A6B8A]">
                      ROOM {roomNumber}
                    </p>
                    <h3 className="text-base font-extrabold text-[#0B3D5E] leading-tight">
                      {room.name}
                    </h3>
                  </div>
                </div>

                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-600 shrink-0">
                  <Users className="w-3.5 h-3.5 text-[#1A6B8A]" />
                  {slots.length} {slots.length === 1 ? "PERSON" : "PEOPLE"}
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {slots.map((traveller, tIdx) => {
                  const hasPkg = Boolean(traveller.packageId);
                  const done = hasPkg && isTravellerComplete(traveller);

                  return (
                    <div key={traveller.id} className="p-5 space-y-4">
                      {/* Row 1: Traveller Number + Package + Full Name */}
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
                        {/* Traveller Badge */}
                        <div className="md:col-span-3 flex items-center gap-2.5 pb-1">
                          <span
                            className={`w-7 h-7 rounded-full text-xs font-extrabold flex items-center justify-center shrink-0 ${
                              done
                                ? "bg-emerald-600 text-white"
                                : hasPkg
                                  ? "bg-[#E8F8FA] text-[#0B3D5E] border border-[#4BBCCC]/60"
                                  : "bg-slate-100 text-slate-500 border border-slate-200"
                            }`}
                          >
                            {done ? <Check className="w-3.5 h-3.5" /> : tIdx + 1}
                          </span>
                          <div>
                            <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                              TRAVELLER
                            </p>
                            <p className="text-xs font-extrabold text-[#0B3D5E]">
                              Person {tIdx + 1}
                            </p>
                          </div>
                        </div>

                        {/* Package Selector */}
                        <div className="md:col-span-4">
                          <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600 block mb-1.5">
                            PACKAGE
                          </label>
                          <div className="relative">
                            <Package className="w-3.5 h-3.5 text-[#1A6B8A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <select
                              value={traveller.packageId}
                              onChange={(e) =>
                                onUpdateAssignment(traveller.id, {
                                  packageId: e.target.value,
                                })
                              }
                              className="w-full h-10 pl-8 pr-7 rounded-xl border border-[#4BBCCC]/60 bg-white text-xs font-bold text-[#0B3D5E] focus:outline-none focus:ring-2 focus:ring-[#4BBCCC]/40 appearance-none cursor-pointer"
                            >
                              <option value="">No Package (Room Only)</option>
                              {selectablePackages.map((pkg) => (
                                <option key={pkg.id} value={pkg.id}>
                                  {pkg.name}
                                </option>
                              ))}
                            </select>
                            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          </div>
                        </div>

                        {/* Full Name */}
                        <div className="md:col-span-5">
                          <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600 block mb-1.5">
                            FULL NAME{" "}
                            {!hasPkg && <span className="text-slate-400">(OPTIONAL)</span>}
                          </label>
                          <div className="grid grid-cols-2 gap-2">
                            <div className="relative">
                              <User className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <Input
                                value={traveller.firstName}
                                onChange={(e) =>
                                  onUpdateAssignment(traveller.id, {
                                    firstName: e.target.value,
                                  })
                                }
                                placeholder="First Name"
                                className="h-10 pl-8 rounded-xl border-slate-300 text-xs font-medium text-slate-900"
                              />
                            </div>
                            <Input
                              value={traveller.lastName}
                              onChange={(e) =>
                                onUpdateAssignment(traveller.id, {
                                  lastName: e.target.value,
                                })
                              }
                              placeholder="Last Name"
                              className="h-10 rounded-xl border-slate-300 text-xs font-medium text-slate-900"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Row 2: Surf Level */}
                      {hasPkg ? (
                        <div>
                          <div className="flex items-center gap-2 mb-1.5">
                            <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600">
                              SURF LEVEL
                            </label>
                            <button
                              type="button"
                              onClick={() => setGuideOpen(true)}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1A6B8A] hover:underline cursor-pointer"
                            >
                              <Info className="w-3 h-3" />
                              Which level?
                            </button>
                          </div>
                          <div className="relative">
                            <Waves className="w-4 h-4 text-[#1A6B8A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <select
                              value={traveller.surfLevel}
                              onChange={(e) =>
                                onUpdateAssignment(traveller.id, {
                                  surfLevel: e.target.value,
                                })
                              }
                              className="w-full h-10 pl-9 pr-8 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#4BBCCC]/40 appearance-none cursor-pointer"
                            >
                              <option value="">Select Surf Level</option>
                              {SURF_LEVELS.map((lvl) => (
                                <option key={lvl.value} value={lvl.value}>
                                  {lvl.label}
                                </option>
                              ))}
                            </select>
                            <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          </div>
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-500 font-medium bg-slate-50 rounded-xl px-3.5 py-2 border border-slate-200/70">
                          This traveller is set to Room Only — select a package above if they want surf/retreat lessons.
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Right Column: Progress + Summary + CTA */}
        <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
          {/* Travellers Completion Progress Card */}
          <div className="bg-white rounded-2xl border-2 border-[#1A6B8A]/25 shadow-xs p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#1A6B8A]">
                TRAVELLERS
              </span>
              <span className="text-xs font-black text-[#0B3D5E] tabular-nums">
                {completedRequiredCount} / {requiredCount}
              </span>
            </div>

            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  allComplete
                    ? "bg-gradient-to-r from-emerald-500 to-teal-500"
                    : "bg-gradient-to-r from-[#0B3D5E] to-[#4BBCCC]"
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {requiredCount === 0 ? (
              <div className="flex items-start gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200/80 rounded-xl p-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span className="font-semibold">
                  Assign a package to at least 1 traveller to continue.
                </span>
              </div>
            ) : !allComplete ? (
              <div className="flex items-start gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200/80 rounded-xl p-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span className="font-semibold">
                  Finish {remainingCount} more{" "}
                  {remainingCount === 1 ? "traveller" : "travellers"} to continue.
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-2.5">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-bold">All package travellers matched!</span>
              </div>
            )}
          </div>

          <BookingSummaryCard
            dateRange={dateRange}
            selectedRooms={selectedRooms}
            selectedPackages={selectedMainPackages}
            selectedExperiences={experiences}
            serviceQuantities={serviceQuantities}
            nights={nights}
            guestCount={guestCount}
            totalAmount={totalAmount}
          />

          <button
            type="button"
            disabled={!allComplete}
            onClick={onContinue}
            className="w-full h-12 rounded-full bg-gradient-to-r from-[#0B3D5E] to-[#1A6B8A] hover:from-[#07263B] hover:to-[#0B3D5E] disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-400 disabled:shadow-none text-white font-bold text-sm shadow-lg shadow-[#0B3D5E]/20 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:cursor-not-allowed"
          >
            <span>Continue to Airport Transfer</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onBack}
            className="w-full py-2.5 rounded-full text-xs font-bold text-slate-500 hover:text-[#0B3D5E] hover:bg-slate-100 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Experiences</span>
          </button>
        </div>
      </div>
    </div>
  );
}
