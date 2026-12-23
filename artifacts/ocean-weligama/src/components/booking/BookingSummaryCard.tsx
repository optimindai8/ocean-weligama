import { BedDouble, Calendar, Check, Compass, Package, Receipt, X } from "lucide-react";
import { formatBookingDate } from "./bookingTypes";

interface BookingSummaryCardProps {
  dateRange: { from?: Date; to?: Date };
  selectedRooms: any[];
  selectedPackages?: any[];
  selectedExperiences?: any[];
  totalAmount?: string | number;
  guestCount?: number;
  nights?: number;
  serviceQuantities?: Record<string, number>;
  onRemoveRoom?: (roomId: string) => void;
}

export function BookingSummaryCard({
  dateRange,
  selectedRooms,
  selectedPackages = [],
  selectedExperiences = [],
  totalAmount,
  guestCount = 0,
  nights = 0,
  serviceQuantities = {},
  onRemoveRoom,
}: BookingSummaryCardProps) {
  const checkIn = formatBookingDate(dateRange.from);
  const checkOut = formatBookingDate(dateRange.to);

  return (
    <div className="bg-white rounded-2xl border-2 border-[#1A6B8A]/30 shadow-[0_8px_28px_rgba(11,61,94,0.08)] overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-3 bg-gradient-to-r from-[#E8F8FA]/40 to-white">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0B3D5E] to-[#1A6B8A] text-white flex items-center justify-center shadow-sm shrink-0">
          <Receipt className="w-4 h-4" />
        </div>
        <div>
          <h3 className="text-sm font-extrabold text-[#0B3D5E] leading-tight">Summary</h3>
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            YOUR BOOKING SO FAR
          </p>
        </div>
      </div>

      {/* Body */}
      <div className="p-5 space-y-4">
        {/* Dates */}
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#1A6B8A] flex items-center gap-1.5 mb-2">
            <Calendar className="w-3.5 h-3.5" />
            DATES
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block">CHECK-IN</span>
              <span className="text-xs sm:text-sm font-extrabold text-[#0B3D5E]">
                {checkIn.formatted}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block">CHECK-OUT</span>
              <span className="text-xs sm:text-sm font-extrabold text-[#0B3D5E]">
                {checkOut.formatted}
              </span>
            </div>
          </div>
          {nights > 0 && (
            <p className="text-[11px] font-semibold text-slate-500 mt-1.5">
              {nights} {nights === 1 ? "night" : "nights"}
              {guestCount > 0 ? ` · ${guestCount} ${guestCount === 1 ? "traveller" : "travellers"}` : ""}
            </p>
          )}
        </div>

        {/* Rooms */}
        {selectedRooms.length > 0 && (
          <div className="pt-3 border-t border-slate-100">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#1A6B8A] flex items-center gap-1.5 mb-2">
              <BedDouble className="w-3.5 h-3.5" />
              ROOMS
            </p>
            <div className="space-y-2">
              {selectedRooms.map((room) => (
                <div key={room.id} className="flex items-start justify-between gap-2 text-xs">
                  <div className="flex items-start gap-2 min-w-0">
                    <span className="px-1.5 py-0.5 mt-0.5 rounded bg-[#E8F8FA] text-[#0B3D5E] font-extrabold text-[10px] shrink-0">
                      x1
                    </span>
                    <span className="font-bold text-slate-800 leading-snug break-words">
                      {room.name}
                    </span>
                  </div>
                  {onRemoveRoom && (
                    <button
                      type="button"
                      onClick={() => onRemoveRoom(room.id)}
                      aria-label={`Remove ${room.name}`}
                      className="text-slate-400 hover:text-rose-600 p-0.5 rounded cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Packages */}
        {selectedPackages.length > 0 && (
          <div className="pt-3 border-t border-slate-100">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#1A6B8A] flex items-center gap-1.5 mb-2">
              <Package className="w-3.5 h-3.5" />
              PACKAGES
            </p>
            <div className="space-y-1.5">
              {selectedPackages.map((pkg) => {
                const qty = Math.max(1, serviceQuantities[pkg.id] || 1);
                return (
                  <div key={pkg.id} className="flex items-start gap-2 text-xs text-slate-800 font-semibold">
                    <span className="w-1.5 h-1.5 mt-1.5 rounded-full bg-[#1A6B8A] shrink-0" />
                    <span className="leading-snug break-words">
                      <span className="font-extrabold text-[#0B3D5E]">{qty} x</span> {pkg.name}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Add-on Experiences */}
        {selectedExperiences.length > 0 && (
          <div className="pt-3 border-t border-slate-100">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#1A6B8A] flex items-center gap-1.5 mb-2">
              <Compass className="w-3.5 h-3.5" />
              EXPERIENCES
            </p>
            <div className="space-y-1.5">
              {selectedExperiences.map((exp) => {
                const unitPrice = parseFloat((exp as any).adjustedPrice || exp.basePrice || "0");
                const qty =
                  typeof serviceQuantities[exp.id] === "number"
                    ? serviceQuantities[exp.id]
                    : exp.unit === "per_person"
                      ? Math.max(1, guestCount)
                      : exp.unit === "per_day"
                        ? Math.max(1, nights)
                        : 1;
                const lineTotal = unitPrice * qty;

                return (
                  <div key={exp.id} className="flex items-start justify-between gap-2 text-xs text-slate-700 font-semibold">
                    <div className="flex items-start gap-2 min-w-0">
                      <Check className="w-3.5 h-3.5 mt-0.5 text-[#4BBCCC] shrink-0" />
                      <span className="leading-snug break-words">{exp.name}</span>
                    </div>
                    {lineTotal > 0 && (
                      <span className="text-[11px] font-extrabold text-[#0B3D5E] shrink-0 tabular-nums">
                        €{lineTotal.toFixed(0)}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Total */}
        {totalAmount !== undefined && Number(totalAmount) > 0 && (
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                TOTAL
              </p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-serif font-black text-[#0B3D5E] leading-none">
                €{parseFloat(String(totalAmount)).toFixed(0)}
              </p>
              <p className="text-[10px] text-slate-400 font-medium mt-0.5">
                All travellers · whole stay
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
