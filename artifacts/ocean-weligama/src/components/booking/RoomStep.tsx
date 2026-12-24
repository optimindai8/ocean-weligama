import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Check,
  ChevronLeft,
  ChevronRight,
  Info,
  Lock,
  Minus,
  Plus,
  RotateCcw,
  Users,
} from "lucide-react";
import { normalizeAssetUrl } from "@/lib/assetUrl";
import { BookingSummaryCard } from "./BookingSummaryCard";
import { OrbitLoader } from "@/components/OrbitLoader";

interface RoomStepProps {
  guestCount: number;
  onChangeGuestCount: (next: number) => void;
  rooms: any[];
  allRooms?: any[];
  isLoading: boolean;
  selectedRoomIds: string[];
  onToggleRoom: (roomId: string) => void;
  onRemoveRoom: (roomId: string) => void;
  dateRange: { from?: Date; to?: Date };
  nights: number;
  totalAmount: string;
  claimedOffer?: any;
  nextStepLabel?: string;
  onBack: () => void;
  onContinue: () => void;
}

function StepRoomCard({
  room,
  isSelected,
  isLocked,
  isBookedForDates = false,
  onToggle,
  claimedOffer,
}: {
  room: any;
  isSelected: boolean;
  isLocked: boolean;
  isBookedForDates?: boolean;
  onToggle: () => void;
  claimedOffer?: any;
}) {
  const [imgIdx, setImgIdx] = useState(0);

  const images = useMemo(() => {
    const list: string[] = [];
    const addUrl = (raw?: string | null) => {
      if (!raw || typeof raw !== "string") return;
      const normalized = normalizeAssetUrl(raw.trim());
      if (normalized && !list.includes(normalized)) {
        list.push(normalized);
      }
    };
    addUrl(room.heroImageUrl);
    if (Array.isArray(room.images)) {
      room.images.forEach((img: any) => {
        if (typeof img === "string") {
          addUrl(img);
        } else if (img && img.mediaType !== "video") {
          addUrl(img.url || img.thumbnailUrl);
        }
      });
    }
    if (Array.isArray(room.gallery)) {
      room.gallery.forEach((g: any) => {
        if (typeof g === "string") {
          addUrl(g);
        } else if (g && g.mediaType !== "video") {
          addUrl(g.url || g.thumbnailUrl);
        }
      });
    }
    return list;
  }, [room]);

  const safeImgIdx = images.length > 0 ? imgIdx % images.length : 0;

  const handlePrevPhoto = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (images.length <= 1) return;
    setImgIdx((prev) => (prev - 1 + images.length) % images.length);
  };

  const handleNextPhoto = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (images.length <= 1) return;
    setImgIdx((prev) => (prev + 1) % images.length);
  };

  const maxGuests = room.maxGuests || 1;
  const hasOffer =
    claimedOffer &&
    Array.isArray(claimedOffer.roomIds) &&
    claimedOffer.roomIds.includes(room.id);

  return (
    <div
      onClick={() => {
        if (!isLocked || isSelected) onToggle();
      }}
      role="button"
      tabIndex={isLocked && !isSelected ? -1 : 0}
      aria-disabled={isLocked && !isSelected}
      className={`group relative rounded-[1.45rem] p-[2px] transition-all duration-300 ${
        isSelected
          ? "bg-gradient-to-br from-[#0B3D5E] via-[#1A6B8A] to-[#FBBF24] shadow-[0_18px_42px_-10px_rgba(11,61,94,0.28),0_0_0_3px_rgba(75,188,204,0.22)] -translate-y-0.5 cursor-pointer"
          : isLocked
            ? "bg-slate-200/90 opacity-55 cursor-not-allowed"
            : "bg-gradient-to-br from-[#0B3D5E]/35 via-[#4BBCCC]/55 to-[#FBBF24]/50 hover:from-[#0B3D5E] hover:via-[#1A6B8A] hover:to-[#FBBF24] shadow-[0_10px_28px_-10px_rgba(11,61,94,0.14)] hover:shadow-[0_20px_44px_-10px_rgba(11,61,94,0.22),0_0_18px_rgba(251,191,36,0.18)] hover:-translate-y-0.5 cursor-pointer"
      }`}
    >
      <div className="relative h-full rounded-[calc(1.45rem-2px)] overflow-hidden flex flex-col bg-white ring-1 ring-inset ring-white/90">
        {/* Top Luminous Hairline Accent */}
        <div
          className={`pointer-events-none absolute top-0 inset-x-6 h-[2px] z-30 transition-opacity duration-300 ${
            isSelected
              ? "bg-gradient-to-r from-transparent via-[#FBBF24] to-transparent opacity-100"
              : "bg-gradient-to-r from-transparent via-[#4BBCCC]/80 to-transparent opacity-60 group-hover:opacity-100"
          }`}
        />

      {/* Image Container */}
      <div className="relative w-full h-48 bg-slate-100 overflow-hidden select-none border-b border-[#0B3D5E]/10">
        {images.length > 0 ? (
          <img
            key={images[safeImgIdx]}
            src={images[safeImgIdx]}
            alt={`${room.name} - Photo ${safeImgIdx + 1}`}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-slate-300">
            <BedDouble className="w-10 h-10" />
          </div>
        )}

        {/* Top-Right Capacity Tag */}
        <div className="absolute top-3 right-3 z-20 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 backdrop-blur-sm border border-slate-200/80 shadow-sm text-xs font-extrabold text-[#0B3D5E] pointer-events-none">
          <Users className="w-3.5 h-3.5 text-[#1A6B8A]" />
          <span>
            {maxGuests} {maxGuests === 1 ? "person" : "people"}
          </span>
        </div>

        {/* Top-Left Selected / Booked / Locked / Offer Tag */}
        {isSelected ? (
          <div className="absolute top-3 left-3 z-20 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0B3D5E] text-white text-[11px] font-bold shadow-md pointer-events-none">
            <Check className="w-3.5 h-3.5 text-[#4BBCCC]" />
            <span>Selected</span>
          </div>
        ) : isBookedForDates ? (
          <div className="absolute top-3 left-3 z-20 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-700/90 text-white text-[11px] font-bold shadow-md pointer-events-none">
            <Lock className="w-3 h-3" />
            <span>Booked</span>
          </div>
        ) : isLocked ? (
          <div className="absolute top-3 left-3 z-20 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-800/85 text-white text-[11px] font-bold shadow-md pointer-events-none">
            <Lock className="w-3 h-3" />
            <span>Locked</span>
          </div>
        ) : hasOffer ? (
          <div className="absolute top-3 left-3 z-20 px-2.5 py-1 rounded-full bg-rose-600 text-white text-[10px] font-bold shadow-md pointer-events-none">
            {claimedOffer.discountType === "percentage"
              ? `${parseFloat(claimedOffer.discountValue)}% OFF`
              : `€${parseFloat(claimedOffer.discountValue)} OFF`}
          </div>
        ) : null}

        {/* Image Carousel Arrows & Indicator */}
        {images.length > 1 && (
          <>
            <button
              type="button"
              onMouseDown={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={handlePrevPhoto}
              aria-label="Previous room photo"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-[#0B3D5E] flex items-center justify-center shadow-md border border-slate-200/70 z-30 cursor-pointer transition-transform hover:scale-110 active:scale-95"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={handleNextPhoto}
              aria-label="Next room photo"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-[#0B3D5E] flex items-center justify-center shadow-md border border-slate-200/70 z-30 cursor-pointer transition-transform hover:scale-110 active:scale-95"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-sm">
              {images.slice(0, 6).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onMouseDown={(e) => e.stopPropagation()}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setImgIdx(idx);
                  }}
                  aria-label={`View photo ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    safeImgIdx === idx ? "w-4 bg-white" : "w-1.5 bg-white/55 hover:bg-white/80"
                  }`}
                />
              ))}
            </div>

            <div className="absolute bottom-2.5 right-2.5 z-20 px-2 py-0.5 rounded-full bg-black/55 backdrop-blur-sm text-[10px] font-bold text-white pointer-events-none tabular-nums">
              {safeImgIdx + 1} / {images.length}
            </div>
          </>
        )}
      </div>

      {/* Room Content */}
      <div className="p-4 sm:p-5 flex flex-col flex-1 justify-between gap-3">
        <div>
          <h3 className="text-lg font-serif font-bold text-[#0B3D5E] leading-snug">
            {room.name}
          </h3>
          {room.shortDesc && (
            <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
              {room.shortDesc}
            </p>
          )}
        </div>

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <div>
            <span className="text-base font-extrabold text-[#0B3D5E]">
              €{parseFloat((room as any).adjustedPrice || room.basePricePerNight || "0").toFixed(0)}
            </span>
            <span className="text-xs text-slate-500 font-medium"> / night</span>
          </div>

          {isSelected ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggle();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Undo
            </button>
          ) : (
            <span
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold ${
                isBookedForDates
                  ? "bg-rose-50 text-rose-600 border border-rose-200/80"
                  : isLocked
                    ? "bg-slate-100 text-slate-400"
                    : "bg-[#E8F8FA] text-[#0B3D5E] group-hover:bg-[#0B3D5E] group-hover:text-white transition-colors"
              }`}
            >
              {isBookedForDates ? "Unavailable" : isLocked ? "Capacity Full" : "Select Room"}
            </span>
          )}
        </div>
      </div>
      </div>
    </div>
  );
}

export function RoomStep({
  guestCount,
  onChangeGuestCount,
  rooms,
  isLoading,
  selectedRoomIds,
  onToggleRoom,
  onRemoveRoom,
  dateRange,
  nights,
  totalAmount,
  claimedOffer,
  nextStepLabel = "Continue to Package Selection",
  onBack,
  onContinue,
}: RoomStepProps) {
  const allActiveRooms = Array.isArray(rooms) ? rooms : [];

  const selectedRooms = useMemo(
    () => allActiveRooms.filter((r) => selectedRoomIds.includes(r.id)),
    [allActiveRooms, selectedRoomIds],
  );

  // Total guest capacity covered by currently selected rooms
  const totalSelectedCapacity = useMemo(
    () => selectedRooms.reduce((sum, r) => sum + (r.maxGuests || 1), 0),
    [selectedRooms],
  );

  const assignedCount = guestCount > 0 ? Math.min(guestCount, totalSelectedCapacity) : 0;
  const remainingGuests = Math.max(0, guestCount - assignedCount);
  const isAllAssigned = guestCount > 0 && selectedRooms.length > 0 && remainingGuests === 0;
  const progressPercent =
    guestCount > 0 ? Math.min(100, Math.round((assignedCount / guestCount) * 100)) : 0;

  // Filter ALL active rooms strictly by capacity (maxGuests <= guestCount)
  // Availability is checked manually after booking, so no rooms are hidden as booked.
  const filteredRooms = useMemo(() => {
    if (guestCount <= 0 || allActiveRooms.length === 0) return [];
    const matched = allActiveRooms.filter(
      (r) => (r.maxGuests || 1) <= guestCount || selectedRoomIds.includes(r.id),
    );
    const list = matched.length > 0 ? matched : allActiveRooms;
    return [...list].sort((a, b) => {
      const aCap = a.maxGuests || 1;
      const bCap = b.maxGuests || 1;
      if (guestCount >= 2 && aCap !== bCap) return bCap - aCap;
      return 0;
    });
  }, [allActiveRooms, guestCount, selectedRoomIds]);

  return (
    <div className="w-full max-w-5xl mx-auto">
      {/* Header */}
      <div className="text-center mb-8">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#1A6B8A] mb-2">
          — BOOKING · STEP 2 —
        </p>
        <h1 className="text-3xl sm:text-4xl font-serif font-black text-[#0B3D5E] tracking-tight">
          Choose Your Room
        </h1>
        <div className="w-10 h-1 rounded-full bg-gradient-to-r from-[#1A6B8A] to-[#4BBCCC] mx-auto mt-3 mb-3" />
        <p className="text-sm text-slate-500 max-w-md mx-auto">
          Tell us how many people are travelling, then pick the room mix that fits your group.
        </p>
      </div>

      {/* 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Travellers Counter + Filtered Rooms */}
        <div className="lg:col-span-8 space-y-5">
          {/* Travellers Stepper Card */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_6px_24px_rgba(11,61,94,0.05)] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#0B3D5E] to-[#1A6B8A] text-white flex items-center justify-center shadow-sm shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#1A6B8A]">
                  TRAVELLERS
                </p>
                <p className="text-sm font-bold text-[#0B3D5E]">
                  How many people are staying?
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 bg-slate-50 border border-slate-200/80 rounded-full p-1.5 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => onChangeGuestCount(Math.max(0, guestCount - 1))}
                disabled={guestCount <= 0}
                aria-label="Decrease travellers"
                className="w-9 h-9 rounded-full bg-white border border-slate-200 text-[#0B3D5E] hover:bg-slate-100 flex items-center justify-center transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-9 text-center text-xl font-black text-[#0B3D5E] tabular-nums">
                {guestCount}
              </span>
              <button
                type="button"
                onClick={() => onChangeGuestCount(Math.min(20, guestCount + 1))}
                aria-label="Increase travellers"
                className="w-9 h-9 rounded-full bg-gradient-to-br from-[#0B3D5E] to-[#1A6B8A] text-white hover:opacity-90 flex items-center justify-center shadow-sm transition-opacity cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Empty State when guestCount === 0 */}
          {guestCount === 0 ? (
            <div className="bg-white rounded-[1.75rem] border border-slate-200/80 shadow-xs p-10 text-center">
              <div className="w-12 h-12 rounded-full bg-[#E8F8FA] border border-[#4BBCCC]/40 text-[#1A6B8A] flex items-center justify-center mx-auto mb-4">
                <BedDouble className="w-6 h-6" />
              </div>
              <h3 className="text-base font-extrabold text-[#0B3D5E] mb-1.5">
                Tell us your group size
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                Use the + button above to add travellers. Room options will appear here based on your group size.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Available Rooms Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div>
                  <h2 className="text-lg font-extrabold text-[#0B3D5E]">
                    Available Rooms ({filteredRooms.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Pick rooms to cover all {guestCount}{" "}
                    {guestCount === 1 ? "person" : "people"}.
                  </p>
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border ${
                    isAllAssigned
                      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                      : "bg-amber-50 text-amber-800 border-amber-200"
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isAllAssigned ? "bg-emerald-500" : "bg-amber-500"
                    }`}
                  />
                  {assignedCount} / {guestCount} assigned
                </span>
              </div>

              {/* Rooms Grid */}
              {isLoading ? (
                <OrbitLoader
                  variant="inline"
                  size="lg"
                  label="loading"
                  subtitle="Finding available rooms for your group..."
                  className="min-h-[300px]"
                />
              ) : (
                <div className="grid sm:grid-cols-2 gap-4">
                  {filteredRooms.map((room) => {
                    const isSelected = selectedRoomIds.includes(room.id);
                    const isLocked = isAllAssigned && !isSelected;
                    return (
                      <StepRoomCard
                        key={room.id}
                        room={room}
                        isSelected={isSelected}
                        isLocked={isLocked}
                        onToggle={() => onToggleRoom(room.id)}
                        claimedOffer={claimedOffer}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Assignment Progress + Summary + Navigation */}
        <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
          {/* Assignment Progress Bar Card */}
          {guestCount > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-3">
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span className="uppercase tracking-wider text-[#0B3D5E]">
                  ASSIGNMENT
                </span>
                <span className="text-[#0B3D5E]">
                  {assignedCount} / {guestCount}
                </span>
              </div>

              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-400 ${
                    isAllAssigned
                      ? "bg-gradient-to-r from-emerald-500 to-teal-500"
                      : "bg-gradient-to-r from-[#0B3D5E] to-[#4BBCCC]"
                  }`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              {isAllAssigned ? (
                <p className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
                  <Check className="w-4 h-4 shrink-0" />
                  All {guestCount} {guestCount === 1 ? "person" : "people"} assigned!
                </p>
              ) : (
                <p className="text-xs font-semibold text-amber-700 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  Assign {remainingGuests} more{" "}
                  {remainingGuests === 1 ? "person" : "people"} to continue.
                </p>
              )}
            </div>
          )}

          {/* Summary Card */}
          <BookingSummaryCard
            dateRange={dateRange}
            selectedRooms={selectedRooms}
            nights={nights}
            guestCount={guestCount}
            totalAmount={totalAmount}
            onRemoveRoom={onRemoveRoom}
          />

          {guestCount === 0 && (
            <div className="rounded-xl bg-[#E8F8FA]/70 border border-[#4BBCCC]/35 px-4 py-3 flex items-center gap-2.5 text-xs font-medium text-[#0B3D5E]">
              <Info className="w-4 h-4 text-[#1A6B8A] shrink-0" />
              <span>Pick the number of travellers to see room options.</span>
            </div>
          )}

          {/* Action Buttons */}
          <button
            type="button"
            disabled={!isAllAssigned}
            onClick={onContinue}
            className="w-full h-12 rounded-full bg-gradient-to-r from-[#0B3D5E] to-[#1A6B8A] hover:from-[#07263B] hover:to-[#0B3D5E] text-white font-bold text-sm shadow-lg shadow-[#0B3D5E]/20 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-40 disabled:bg-slate-200 disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-500 disabled:shadow-none disabled:cursor-not-allowed"
          >
            <span>{nextStepLabel}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onBack}
            className="w-full py-2.5 rounded-full text-xs font-bold text-slate-500 hover:text-[#0B3D5E] hover:bg-slate-100 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Dates</span>
          </button>
        </div>
      </div>
    </div>
  );
}
