import { useMemo } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Calendar,
  Check,
  Compass,
  Info,
  Lock,
  RotateCcw,
  Star,
  Waves,
} from "lucide-react";
import { BookingSummaryCard } from "./BookingSummaryCard";

interface PackageStepProps {
  stepNumber?: number;
  packages: any[];
  matrixPrices: any[];
  selectedServiceIds: string[];
  serviceQuantities: Record<string, number>;
  roomPackageCounts: Record<string, number>;
  onSelectRoomPackage: (roomId: string, pkgId: string | null) => void;
  nights: number;
  dateRange: { from?: Date; to?: Date };
  selectedRooms: any[];
  guestCount: number;
  totalAmount: string;
  onChangeDates: () => void;
  onBack: () => void;
  onContinue: () => void;
}

function getPackageIcon(name: string, idx: number) {
  const lower = (name || "").toLowerCase();
  if (lower.includes("yoga") || lower.includes("retreat")) {
    return <Compass className="w-5 h-5" />;
  }
  if (lower.includes("advance") || lower.includes("expert")) {
    return <Award className="w-5 h-5" />;
  }
  if (idx === 1) return <Award className="w-5 h-5" />;
  if (idx === 2) return <Compass className="w-5 h-5" />;
  return <Waves className="w-5 h-5" />;
}

function getPackageTag(pkg: any, idx: number) {
  if (pkg.isFeatured) return "MOST POPULAR";
  const lower = (pkg.name || "").toLowerCase();
  if (lower.includes("yoga") || lower.includes("retreat")) return "MIND & BODY";
  if (lower.includes("starter") || lower.includes("beginner")) return "PERFECT START";
  if (idx === 0) return "PERFECT START";
  if (idx === 2) return "MIND & BODY";
  return "CURATED";
}

export function PackageStep({
  stepNumber = 3,
  packages,
  matrixPrices,
  selectedServiceIds,
  serviceQuantities,
  roomPackageCounts,
  onSelectRoomPackage,
  nights,
  dateRange,
  selectedRooms,
  guestCount,
  totalAmount,
  onChangeDates,
  onBack,
  onContinue,
}: PackageStepProps) {
  const isEligible = nights >= 7;

  const getMatrixEntry = (roomId: string, packageId: string) => {
    const entry = matrixPrices.find(
      (p: any) => p.roomId === roomId && p.packageId === packageId,
    );
    if (!entry) return { price: 0, originalPrice: 0 };
    const raw =
      entry.adjustedDailyPrice || entry.originalDailyPrice || entry.dailyPrice || "0";
    const origRaw = entry.originalDailyPrice || entry.dailyPrice || "0";
    return {
      price: parseFloat(String(raw)) || 0,
      originalPrice: parseFloat(String(origRaw)) || 0,
    };
  };

  // Rooms that have at least one active priced (> 0) package in the matrix
  const pricedRooms = useMemo(
    () =>
      selectedRooms.filter((room) =>
        packages.some((pkg) => getMatrixEntry(room.id, pkg.id).price > 0),
      ),
    [selectedRooms, packages, matrixPrices],
  );

  const totalRoomsCount = pricedRooms.length > 0 ? pricedRooms.length : selectedRooms.length;

  // Map each selected room -> its chosen packageId (at most 1 priced package per room)
  const roomSelectedPkgMap = useMemo(() => {
    const map: Record<string, string | null> = {};
    for (const room of selectedRooms) {
      let chosen: string | null = null;
      if (isEligible) {
        for (const pkg of packages) {
          if (
            (roomPackageCounts[`${room.id}::${pkg.id}`] || 0) > 0 &&
            getMatrixEntry(room.id, pkg.id).price > 0
          ) {
            chosen = pkg.id;
            break;
          }
        }
      }
      map[room.id] = chosen;
    }
    return map;
  }, [isEligible, selectedRooms, packages, roomPackageCounts, matrixPrices]);

  const roomsWithPackage = useMemo(
    () => selectedRooms.filter((r) => Boolean(roomSelectedPkgMap[r.id])).length,
    [selectedRooms, roomSelectedPkgMap],
  );

  const remainingRooms = Math.max(0, totalRoomsCount - roomsWithPackage);
  const isAllRoomsMatched =
    isEligible && totalRoomsCount > 0 && roomsWithPackage >= totalRoomsCount;
  const progressPct =
    totalRoomsCount > 0
      ? Math.min(100, Math.round((roomsWithPackage / totalRoomsCount) * 100))
      : 0;

  const selectedPackages = packages.filter((p) => selectedServiceIds.includes(p.id));

  return (
    <div className="w-full max-w-6xl mx-auto">
      {/* Header */}
      <div className="text-center mb-8">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#1A6B8A] mb-2">
          — BOOKING · STEP {stepNumber} —
        </p>
        <h1 className="text-3xl sm:text-4xl font-serif font-black text-[#0B3D5E] tracking-tight">
          Select Your Package
        </h1>
        <div className="w-10 h-1 rounded-full bg-gradient-to-r from-[#1A6B8A] to-[#4BBCCC] mx-auto mt-3 mb-3" />
        <p className="text-sm text-slate-600 max-w-xl mx-auto">
          Choose <strong>1 package per room</strong> for your selected{" "}
          {totalRoomsCount === 1 ? "room" : `${totalRoomsCount} rooms`}. Main packages unlock on
          stays of 7 nights or more.
        </p>
      </div>

      {/* 7-Night Minimum Warning Banner */}
      {!isEligible && (
        <div className="mb-6 rounded-2xl bg-amber-50 border border-amber-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-amber-950">
                7 Nights or More Required to Select a Main Package
              </h3>
              <p className="text-xs text-amber-900/85 mt-1 leading-relaxed">
                Your current stay is{" "}
                <strong>
                  {nights} {nights === 1 ? "night" : "nights"}
                </strong>
                . Main packages are only activated for stays of <strong>7 days or more</strong>. You
                can extend your dates to unlock packages or continue with Room Only.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onChangeDates}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0 transition-colors cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5" />
            Change Dates
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Matrix Table (Selected Rooms x Main Packages — 1 package per room) */}
        <div className="lg:col-span-8">
          <div className="rounded-[1.75rem] border-2 border-[#1A6B8A]/25 bg-white shadow-[0_14px_40px_rgba(11,61,94,0.08)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[660px] border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/80">
                    {/* Left Header: Room Type */}
                    <th className="p-5 sm:p-6 text-left align-bottom bg-white w-[30%]">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FEF3C7]/70 border border-[#F59E0B]/30 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#0B3D5E] mb-3">
                        <Star className="w-3 h-3 text-[#F59E0B] fill-[#F59E0B]" />
                        <span>Transparent Rates</span>
                      </div>
                      <div className="text-xl font-serif font-black text-[#0B3D5E] leading-tight">
                        Room Type
                      </div>
                      <div className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-400 mt-1">
                        Select 1 Package Per Room
                      </div>
                    </th>

                    {/* Package Column Headers */}
                    {packages.map((pkg, idx) => {
                      const isPopular = !!pkg.isFeatured;
                      const tagLabel = getPackageTag(pkg, idx);
                      const colCount = isEligible
                        ? selectedRooms.filter((r) => roomSelectedPkgMap[r.id] === pkg.id).length
                        : 0;

                      return (
                        <th
                          key={pkg.id}
                          className={`p-4 sm:p-5 text-center align-top relative transition-colors ${
                            !isEligible ? "opacity-75" : ""
                          } ${
                            colCount > 0
                              ? "bg-[#E8F8FA]/75 border-t-4 border-t-[#0B3D5E]"
                              : isPopular
                                ? "bg-[#FFFBEB]/85 border-t-4 border-t-[#F59E0B]"
                                : "bg-white"
                          }`}
                        >
                          {isPopular && (
                            <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] text-[#0B3D5E] text-[9px] font-black uppercase tracking-wider shadow-xs mb-2.5">
                              <Star className="w-2.5 h-2.5 fill-[#0B3D5E]" />
                              <span>Most Popular</span>
                            </div>
                          )}

                          <div
                            className={`w-11 h-11 rounded-2xl mx-auto mb-2.5 flex items-center justify-center border shadow-xs transition-colors ${
                              colCount > 0
                                ? "bg-[#0B3D5E] text-white border-[#0B3D5E]"
                                : isPopular
                                  ? "bg-[#FEF3C7] text-[#B45309] border-[#F59E0B]/40"
                                  : "bg-slate-50 text-[#1A6B8A] border-slate-200/80"
                            }`}
                          >
                            {!isEligible ? (
                              <Lock className="w-4 h-4 text-slate-400" />
                            ) : (
                              getPackageIcon(pkg.name, idx)
                            )}
                          </div>

                          <div className="text-sm font-serif font-bold text-[#0B3D5E] leading-snug mb-1.5 px-1">
                            {pkg.name}
                          </div>

                          <div>
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wider border ${
                                isPopular
                                  ? "bg-[#FEF3C7]/80 text-[#92400E] border-[#F59E0B]/40"
                                  : "bg-slate-100 text-slate-600 border-slate-200"
                              }`}
                            >
                              {tagLabel}
                            </span>
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {selectedRooms.length === 0 ? (
                    <tr>
                      <td
                        colSpan={packages.length + 1}
                        className="p-8 text-center text-sm text-slate-500"
                      >
                        No rooms selected yet. Go back to Room Selection to choose your room.
                      </td>
                    </tr>
                  ) : (
                    selectedRooms.map((room, rIdx) => {
                      const roomNightly = parseFloat(
                        (room as any).adjustedPrice || room.basePricePerNight || "0",
                      );
                      const chosenPkgId = roomSelectedPkgMap[room.id];
                      const roomHasPackage = Boolean(chosenPkgId);

                      return (
                        <tr key={room.id} className="group">
                          {/* Selected Room Name */}
                          <td className="p-5 sm:p-6 bg-white align-middle">
                            <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#1A6B8A] mb-0.5">
                              Room {rIdx + 1}
                            </p>
                            <div className="font-serif font-bold text-sm sm:text-base text-[#0B3D5E] leading-snug">
                              {room.name}
                            </div>
                            <div className="text-[11px] text-slate-600 mt-1 font-medium">
                              Up to {room.maxGuests || 1}{" "}
                              {(room.maxGuests || 1) === 1 ? "person" : "people"} · Room only €
                              {roomNightly.toFixed(0)}/night
                            </div>
                            {isEligible && (
                              <div className="mt-2">
                                <span
                                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                                    roomHasPackage
                                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                      : "bg-slate-50 text-slate-500 border-slate-200"
                                  }`}
                                >
                                  {roomHasPackage ? (
                                    <>
                                      <Check className="w-3 h-3" />
                                      Package Selected
                                    </>
                                  ) : (
                                    "Choose 1 package"
                                  )}
                                </span>
                              </div>
                            )}
                          </td>

                          {/* Matrix Rate Cells: 1 package per room */}
                          {packages.map((pkg) => {
                            const isSelectedCell = isEligible && chosenPkgId === pkg.id;
                            const isLockedCell = isEligible && roomHasPackage && !isSelectedCell;
                            const isPopular = !!pkg.isFeatured;
                            const { price, originalPrice } = getMatrixEntry(room.id, pkg.id);
                            const hasPrice = price > 0;

                            return (
                              <td
                                key={pkg.id}
                                className={`p-4 sm:p-5 text-center align-middle transition-colors ${
                                  isSelectedCell
                                    ? "bg-[#E8F8FA]/80"
                                    : isPopular
                                      ? "bg-[#FFFBEB]/55"
                                      : "bg-white"
                                }`}
                              >
                                <div className="flex flex-col items-center justify-center gap-2.5">
                                  {/* Matrix Price Display (stays — while 0 / not yet arranged) */}
                                  <div className="flex flex-col items-center justify-center">
                                    {hasPrice ? (
                                      <>
                                        {originalPrice > price && (
                                          <span className="text-[11px] text-slate-400 line-through">
                                            €{originalPrice.toFixed(0)}
                                          </span>
                                        )}
                                        <span className="text-xl font-serif font-black text-[#0B3D5E] tracking-tight leading-none">
                                          €{price.toFixed(0)}
                                        </span>
                                        <span className="text-[9px] font-bold uppercase tracking-widest text-slate-400 mt-1">
                                          PER WEEK
                                        </span>
                                      </>
                                    ) : (
                                      <>
                                        <span className="text-lg font-serif font-bold text-slate-300 leading-none select-none">
                                          —
                                        </span>
                                        <span className="text-[9px] font-bold uppercase tracking-widest text-slate-400 mt-1">
                                          PER WEEK
                                        </span>
                                      </>
                                    )}
                                  </div>

                                  {/* Action Button: ADD / Added + Undo / Locked / Unavailable */}
                                  {!hasPrice ? (
                                    <button
                                      type="button"
                                      disabled
                                      className="inline-flex items-center justify-center gap-1 px-4 py-1.5 rounded-full bg-slate-100 text-slate-400 border border-slate-200/80 text-[10px] font-extrabold uppercase tracking-wider cursor-not-allowed"
                                    >
                                      <span>Unavailable</span>
                                    </button>
                                  ) : !isEligible ? (
                                    <button
                                      type="button"
                                      disabled
                                      className="inline-flex items-center justify-center gap-1 px-4 py-1.5 rounded-full bg-slate-100 text-slate-400 text-[10px] font-extrabold uppercase tracking-wider cursor-not-allowed"
                                    >
                                      <Lock className="w-3 h-3" />
                                      <span>7+ Nights</span>
                                    </button>
                                  ) : isSelectedCell ? (
                                    <div className="flex flex-col items-center gap-1.5">
                                      <span className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-emerald-600 text-white text-[11px] font-extrabold shadow-xs">
                                        <Check className="w-3.5 h-3.5" />
                                        <span>
                                          Added · €{((price * nights) / 7).toFixed(0)}
                                        </span>
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => onSelectRoomPackage(room.id, null)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-bold transition-colors cursor-pointer"
                                      >
                                        <RotateCcw className="w-3 h-3" />
                                        <span>Undo</span>
                                      </button>
                                    </div>
                                  ) : isLockedCell ? (
                                    <button
                                      type="button"
                                      disabled
                                      className="inline-flex items-center justify-center gap-1 px-4 py-2 rounded-full bg-slate-100 text-slate-400 border border-slate-200 text-[11px] font-extrabold uppercase tracking-wider cursor-not-allowed"
                                    >
                                      <Lock className="w-3 h-3" />
                                      <span>Locked</span>
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => onSelectRoomPackage(room.id, pkg.id)}
                                      className="inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-[#0B3D5E] hover:bg-[#1A6B8A] text-white shadow-sm hover:shadow-md transition-all cursor-pointer active:scale-95"
                                    >
                                      <span>Add</span>
                                      <ArrowRight className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right: Per-Room Package Progress Bar + Summary + Navigation */}
        <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
          {/* Room Packages Progress Bar Card */}
          <div className="bg-white rounded-2xl border-2 border-[#1A6B8A]/25 shadow-xs p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#1A6B8A]">
                ROOM PACKAGES
              </span>
              <span className="text-xs font-black text-[#0B3D5E] tabular-nums">
                {roomsWithPackage} / {totalRoomsCount}{" "}
                {totalRoomsCount === 1 ? "room" : "rooms"}
              </span>
            </div>

            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isAllRoomsMatched
                    ? "bg-gradient-to-r from-emerald-500 to-teal-500"
                    : "bg-gradient-to-r from-[#0B3D5E] to-[#4BBCCC]"
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {!isEligible ? (
              <div className="flex items-start gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200/80 rounded-xl p-2.5">
                <Lock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span className="font-semibold">
                  Stay 7+ nights to unlock main packages.
                </span>
              </div>
            ) : isAllRoomsMatched ? (
              <div className="flex items-start gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-2.5">
                <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span className="font-bold">
                  All {totalRoomsCount} {totalRoomsCount === 1 ? "room" : "rooms"} matched! Click{" "}
                  <strong>Undo</strong> on any room to change its package.
                </span>
              </div>
            ) : roomsWithPackage > 0 ? (
              <div className="flex items-start gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200/80 rounded-xl p-2.5">
                <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span className="font-semibold">
                  Select a package for the remaining {remainingRooms}{" "}
                  {remainingRooms === 1 ? "room" : "rooms"}, or continue now.
                </span>
              </div>
            ) : (
              <div className="flex items-start gap-2 text-xs text-[#0B3D5E] bg-[#E8F8FA]/65 border border-[#4BBCCC]/40 rounded-xl p-2.5">
                <Info className="w-4 h-4 text-[#1A6B8A] shrink-0 mt-0.5" />
                <span className="font-medium">
                  Select 1 package per room using the <strong>Add</strong> buttons, or continue
                  with Room Only.
                </span>
              </div>
            )}
          </div>

          <BookingSummaryCard
            dateRange={dateRange}
            selectedRooms={selectedRooms}
            selectedPackages={selectedPackages}
            serviceQuantities={serviceQuantities}
            nights={nights}
            guestCount={guestCount}
            totalAmount={totalAmount}
          />

          <button
            type="button"
            onClick={onContinue}
            className="w-full h-12 rounded-full bg-gradient-to-r from-[#0B3D5E] to-[#1A6B8A] hover:from-[#07263B] hover:to-[#0B3D5E] text-white font-bold text-sm shadow-lg shadow-[#0B3D5E]/20 flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <span>
              {isEligible && selectedPackages.length === 0
                ? "Continue Without Package"
                : "Continue to Experiences"}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onBack}
            className="w-full py-2.5 rounded-full text-xs font-bold text-slate-500 hover:text-[#0B3D5E] hover:bg-slate-100 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Room Selection</span>
          </button>
        </div>
      </div>
    </div>
  );
}
