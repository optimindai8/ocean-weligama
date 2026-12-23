import {
  BedDouble,
  Calendar,
  Check,
  Compass,
  Loader2,
  Mail,
  Package,
  Phone,
  Plane,
  ShieldCheck,
  User,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

export interface ConfirmRoomLineItem {
  id: string;
  name: string;
  nightlyRate: number;
  subtotal: number;
  includedInPackage: boolean;
}

export interface ConfirmPackageLineItem {
  id: string;
  name: string;
  qty: number;
  total: number;
}

interface BookingConfirmModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  dateFromLabel: string;
  dateToLabel: string;
  nights: number;
  guestCount: number;
  roomLineItems: ConfirmRoomLineItem[];
  packageLineItems: ConfirmPackageLineItem[];
  selectedExperiences: any[];
  serviceQuantities: Record<string, number>;
  airportPickup: boolean;
  airportDrop: boolean;
  airportTotal: number;
  grandTotal: string;
  isSubmitting: boolean;
  onConfirm: () => void;
}

export function BookingConfirmModal({
  open,
  onOpenChange,
  guestName,
  guestEmail,
  guestPhone,
  dateFromLabel,
  dateToLabel,
  nights,
  guestCount,
  roomLineItems,
  packageLineItems,
  selectedExperiences,
  serviceQuantities,
  airportPickup,
  airportDrop,
  airportTotal,
  grandTotal,
  isSubmitting,
  onConfirm,
}: BookingConfirmModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[94vw] max-w-[580px] p-0 gap-0 overflow-hidden rounded-[1.75rem] sm:rounded-[2rem] border border-slate-200/90 bg-white shadow-[0_28px_70px_rgba(11,61,94,0.28)] [&>button]:text-white/90 [&>button]:hover:text-white [&>button]:bg-white/10 [&>button]:hover:bg-white/20 [&>button]:rounded-full [&>button]:p-1.5 [&>button]:top-4 [&>button]:right-4">
        {/* Top Ocean Header */}
        <div className="bg-gradient-to-r from-[#0B3D5E] to-[#1A6B8A] px-6 py-5 text-white text-center relative">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center mb-3 shadow-sm">
            <Check className="w-6 h-6 text-[#4BBCCC]" />
          </div>
          <DialogTitle className="text-2xl font-serif font-bold text-white tracking-tight text-center">
            Confirm Your Journey
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm text-white/80 mt-1 text-center">
            Review your reservation summary below before finalizing.
          </DialogDescription>
        </div>

        {/* Crisp Scrollable Summary Body */}
        <div className="p-5 sm:p-6 space-y-4 max-h-[60vh] overflow-y-auto bg-white">
          {/* Guest & Dates 2-Col Grid */}
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-1.5">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#1A6B8A] flex items-center gap-1.5">
                <User className="w-3.5 h-3.5" />
                Guest Details
              </p>
              <p className="text-sm font-extrabold text-[#0B3D5E] leading-snug break-words">
                {guestName || "—"}
              </p>
              {guestEmail && (
                <p className="text-xs text-slate-600 flex items-center gap-1.5 break-all">
                  <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                  <span>{guestEmail}</span>
                </p>
              )}
              {guestPhone && (
                <p className="text-xs text-slate-600 flex items-center gap-1.5 tabular-nums">
                  <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                  <span>{guestPhone}</span>
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-1.5">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#1A6B8A] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                Stay &amp; Group
              </p>
              <p className="text-sm font-extrabold text-[#0B3D5E] leading-snug">
                {dateFromLabel} → {dateToLabel}
              </p>
              <p className="text-xs text-slate-600 font-semibold">
                {nights} {nights === 1 ? "night" : "nights"} · {guestCount}{" "}
                {guestCount === 1 ? "traveller" : "travellers"}
              </p>
            </div>
          </div>

          {/* Rooms List with Individual Room Prices */}
          {roomLineItems.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#1A6B8A] flex items-center gap-1.5">
                <BedDouble className="w-3.5 h-3.5" />
                Selected Rooms ({roomLineItems.length})
              </p>
              <div className="space-y-2">
                {roomLineItems.map((room) => (
                  <div
                    key={room.id}
                    className="flex items-start justify-between gap-3 text-xs bg-slate-50/80 border border-slate-100 rounded-xl px-3.5 py-2.5"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="px-1.5 py-0.5 rounded bg-[#E8F8FA] text-[#0B3D5E] font-extrabold text-[10px] shrink-0 mt-0.5">
                        x1
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold text-[#0B3D5E] leading-snug break-words">
                          {room.name}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5 font-medium">
                          {room.includedInPackage
                            ? "Included in package rate"
                            : `€${room.nightlyRate.toFixed(0)}/night × ${nights} ${nights === 1 ? "night" : "nights"}`}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0 pt-0.5">
                      {room.includedInPackage ? (
                        <span className="inline-flex px-2 py-0.5 rounded-full bg-[#E8F8FA] text-[#1A6B8A] text-[10px] font-extrabold">
                          Package
                        </span>
                      ) : (
                        <span className="text-sm font-black text-[#0B3D5E] tabular-nums">
                          €{room.subtotal.toFixed(0)}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Main Packages List */}
          {packageLineItems.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#1A6B8A] flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5" />
                Packages
              </p>
              <div className="space-y-1.5">
                {packageLineItems.map((pkg) => (
                  <div
                    key={pkg.id}
                    className="flex items-start justify-between gap-3 text-xs text-slate-800 font-semibold"
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <span className="px-1.5 py-0.5 rounded bg-[#E8F8FA] text-[#0B3D5E] font-extrabold text-[10px] shrink-0">
                        {pkg.qty} ×
                      </span>
                      <span className="leading-snug break-words">{pkg.name}</span>
                    </div>
                    {pkg.total > 0 && (
                      <span className="font-extrabold text-[#0B3D5E] shrink-0 tabular-nums">
                        €{pkg.total.toFixed(0)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Add-On Experiences List */}
          {selectedExperiences.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#1A6B8A] flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5" />
                Add-On Experiences
              </p>
              <div className="space-y-1.5">
                {selectedExperiences.map((exp) => {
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
                  return (
                    <div
                      key={exp.id}
                      className="flex items-start justify-between gap-3 text-xs text-slate-800 font-semibold"
                    >
                      <span className="leading-snug break-words">
                        {exp.name} (×{qty})
                      </span>
                      <span className="font-extrabold text-[#0B3D5E] shrink-0 tabular-nums">
                        €{(unitPrice * qty).toFixed(0)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Airport Transfer */}
          {(airportPickup || airportDrop) && airportTotal > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 font-bold text-[#0B3D5E]">
                <Plane className="w-3.5 h-3.5 text-[#1A6B8A]" />
                <span>
                  Airport Transfer (
                  {[airportPickup && "Pick-up", airportDrop && "Drop-off"]
                    .filter(Boolean)
                    .join(" + ")}
                  )
                </span>
              </div>
              <span className="font-extrabold text-[#0B3D5E] tabular-nums shrink-0">
                €{airportTotal}
              </span>
            </div>
          )}

          {/* Highlighted Total Price Box */}
          <div className="rounded-2xl bg-[#F4FBFD] border-2 border-[#4BBCCC]/55 px-5 py-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#0B3D5E]">
                Total Amount
              </p>
              <p className="text-[11px] text-slate-600 mt-0.5 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#1A6B8A] shrink-0" />
                <span>No immediate payment required</span>
              </p>
            </div>
            <p className="text-2xl sm:text-3xl font-serif font-black text-[#0B3D5E] tabular-nums shrink-0">
              €{parseFloat(grandTotal || "0").toFixed(2)}
            </p>
          </div>
        </div>

        {/* Clean Action Footer */}
        <div className="px-5 sm:px-6 py-4 bg-slate-50 border-t border-slate-200/80 flex flex-col-reverse sm:flex-row items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
            className="w-full sm:w-auto px-6 h-11 rounded-full border-2 border-slate-300 bg-white hover:bg-slate-100 text-slate-700 hover:text-[#0B3D5E] text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-50"
          >
            Edit Details
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={isSubmitting}
            className="w-full sm:w-auto px-7 h-11 rounded-full bg-gradient-to-r from-[#0B3D5E] to-[#1A6B8A] hover:from-[#07263B] hover:to-[#0B3D5E] text-white text-sm font-extrabold shadow-lg shadow-[#0B3D5E]/20 transition-all inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Confirming...</span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                <span>Yes, Confirm Booking</span>
              </>
            )}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
