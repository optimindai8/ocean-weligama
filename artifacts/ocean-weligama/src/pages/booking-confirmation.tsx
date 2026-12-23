import { useState } from "react";
import { Link } from "wouter";
import {
  useGetBookingByReference,
  getGetBookingByReferenceQueryKey,
  useListRooms,
  useListServices,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { normalizeAssetUrl } from "@/lib/assetUrl";
import {
  ArrowRight,
  Award,
  BedDouble,
  Calendar,
  Check,
  Clock,
  Compass,
  CreditCard,
  Mail,
  MessageCircle,
  MessageSquare,
  Moon,
  Package,
  Phone,
  Plane,
  ShieldCheck,
  User,
  Users,
} from "lucide-react";

function getUnitLabel(unit: string | undefined, qty: number) {
  if (unit === "per_day") return `${qty} Day${qty > 1 ? "s" : ""}`;
  if (unit === "per_tour") return `${qty} Tour${qty > 1 ? "s" : ""}`;
  if (unit === "per_trip") return `${qty} Trip${qty > 1 ? "s" : ""}`;
  if (unit === "per_lesson") return `${qty} Lesson${qty > 1 ? "s" : ""}`;
  if (unit === "per_session") return `${qty} Session${qty > 1 ? "s" : ""}`;
  return `Qty: ${qty}`;
}

function parseSpecialRequests(text: string) {
  if (!text) {
    return {
      customizations: [] as {
        packageName: string;
        changes: { from: string; to: string }[];
      }[],
      travellers: [] as string[],
      message: "",
    };
  }

  const customizations: {
    packageName: string;
    changes: { from: string; to: string }[];
  }[] = [];
  const travellers: string[] = [];
  const lines = text.split("\n");
  const remainingLines: string[] = [];

  let mode: "none" | "custom" | "travellers" = "none";
  let currentCustomPkg: {
    packageName: string;
    changes: { from: string; to: string }[];
  } | null = null;

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();

    if (trimmed.startsWith("[Package Customization:")) {
      mode = "custom";
      const nameMatch = trimmed.match(/\[Package Customization:\s*(.+)\]/);
      currentCustomPkg = {
        packageName: nameMatch ? nameMatch[1] : "Package",
        changes: [],
      };
      customizations.push(currentCustomPkg);
      continue;
    }

    if (trimmed === "[Traveller Assignments]") {
      mode = "travellers";
      continue;
    }

    if (trimmed.startsWith("[Claimed Offer:")) {
      continue;
    }

    if (mode === "custom") {
      const arrowMatch = trimmed.match(/^(.+?)\s*→\s*(.+)$/);
      if (arrowMatch && currentCustomPkg) {
        currentCustomPkg.changes.push({
          from: arrowMatch[1].trim(),
          to: arrowMatch[2].trim(),
        });
        continue;
      } else {
        mode = "none";
        currentCustomPkg = null;
      }
    }

    if (mode === "travellers") {
      if (trimmed.startsWith("Person ") || trimmed.startsWith("Traveller ")) {
        travellers.push(trimmed);
        continue;
      } else if (trimmed === "") {
        mode = "none";
        continue;
      } else {
        mode = "none";
      }
    }

    if (mode === "none") {
      if (
        trimmed !== "" ||
        (remainingLines.length > 0 &&
          remainingLines[remainingLines.length - 1] !== "")
      ) {
        remainingLines.push(lines[i]);
      }
    }
  }

  return { customizations, travellers, message: remainingLines.join("\n").trim() };
}

function parseClaimedOffer(
  text: string | null | undefined,
): { title: string; discountType: string; discountValue: string } | null {
  if (!text) return null;
  const match = text.match(/\[Claimed Offer: ({.+?})\]/);
  if (!match) return null;
  try {
    return JSON.parse(match[1]);
  } catch {
    return null;
  }
}

export default function BookingConfirmationPage() {
  const ref = new URLSearchParams(window.location.search).get("ref") ?? "";

  const { data: booking, isLoading } = useGetBookingByReference(ref, {
    query: {
      enabled: !!ref,
      queryKey: getGetBookingByReferenceQueryKey(ref),
    },
  });

  const { data: roomsResponse } = useListRooms();
  const { data: servicesResponse } = useListServices();
  const roomsList = roomsResponse as any[] | undefined;
  const servicesList = servicesResponse as any[] | undefined;
  const [expandedPkgs, setExpandedPkgs] = useState<Record<string, boolean>>({});

  if (!ref) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F8FB] pt-28 px-4">
        <div className="text-center bg-white border-2 border-[#1A6B8A]/25 rounded-[1.75rem] p-10 max-w-md w-full shadow-sm">
          <p className="text-slate-700 font-semibold mb-5">
            No booking reference found.
          </p>
          <Link href="/book?new=1">
            <Button className="rounded-full bg-[#0B3D5E] hover:bg-[#1A6B8A] text-white px-7">
              Start a New Booking
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F8FB] pt-32 px-4">
        <div className="text-center space-y-4 max-w-lg w-full">
          <Skeleton className="h-14 w-14 rounded-2xl mx-auto" />
          <Skeleton className="h-8 w-56 mx-auto" />
          <Skeleton className="h-64 w-full rounded-[2rem]" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F2F8FB] via-[#F7FAFC] to-white pt-32 sm:pt-36 pb-20 px-4">
      <div className="max-w-5xl mx-auto">
        {/* Crisp Hero Confirmation Header */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#0B3D5E] to-[#1A6B8A] text-white flex items-center justify-center mx-auto mb-4 shadow-[0_12px_28px_rgba(11,61,94,0.22)] border-2 border-[#4BBCCC]/50">
            <Check className="w-8 h-8 text-[#4BBCCC]" />
          </div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#1A6B8A] mb-1.5">
            RESERVATION CONFIRMED
          </p>
          <h1 className="text-3xl sm:text-4xl font-serif font-black text-[#0B3D5E] tracking-tight">
            You&apos;re Booked!
          </h1>
          <div className="w-12 h-1 rounded-full bg-gradient-to-r from-[#1A6B8A] to-[#4BBCCC] mx-auto mt-3 mb-3" />
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            A confirmation email with your full itinerary is on its way to you.
          </p>
        </div>

        {/* Main Framed Voucher Card */}
        {booking &&
          (() => {
            const parsed = parseSpecialRequests(booking.specialRequests || "");
            const claimedOffer = parseClaimedOffer(booking.specialRequests);
            const roomIds: string[] = (booking as any).roomIds?.length
              ? (booking as any).roomIds
              : [booking.roomId];
            const bookingNights = booking.nights || 1;
            const roomSubtotalVal = parseFloat(booking.roomSubtotal || "0");
            const mainServices = (booking.services || []).filter((s: any) => {
              const srv = servicesList?.find((x: any) => x.id === s.serviceId);
              return (
                srv?.type === "main" ||
                srv?.category?.toLowerCase()?.includes("package")
              );
            });
            const addonServices = (booking.services || []).filter((s: any) => {
              const srv = servicesList?.find((x: any) => x.id === s.serviceId);
              return !(
                srv?.type === "main" ||
                srv?.category?.toLowerCase()?.includes("package")
              );
            });
            const isMatrixBookingView =
              roomSubtotalVal === 0 && mainServices.length > 0;

            const roomEntries = roomIds.map((rId: string, i: number) => {
              const r = roomsList?.find((x) => x.id === rId);
              const rawImg = r?.heroImageUrl || (r?.gallery && r.gallery[0]);
              const img = rawImg ? normalizeAssetUrl(rawImg) : null;
              const roomName = r?.name || booking.roomName || `Room ${i + 1}`;
              let roomNightly = r
                ? parseFloat((r as any).adjustedPrice || r.basePricePerNight || "0")
                : parseFloat(booking.roomRatePerNight || "0");
              if (claimedOffer && roomNightly > 0) {
                const dv = parseFloat(claimedOffer.discountValue || "0");
                roomNightly =
                  claimedOffer.discountType === "fixed"
                    ? Math.max(0, roomNightly - dv)
                    : Math.max(0, roomNightly - (roomNightly * dv) / 100);
              }
              const roomStaySubtotal = roomNightly * bookingNights;
              return {
                id: rId || String(i),
                index: i + 1,
                img,
                roomName,
                roomNightly,
                roomStaySubtotal,
              };
            });

            return (
              <div className="rounded-[2rem] border-2 border-[#1A6B8A]/30 bg-white shadow-[0_20px_60px_rgba(11,61,94,0.10)] overflow-hidden">
                {/* Top Ocean Reference Band */}
                <div className="bg-gradient-to-r from-[#0B3D5E] to-[#1A6B8A] px-6 sm:px-8 py-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#4BBCCC]">
                      Booking Reference
                    </p>
                    <p
                      className="font-mono font-black text-2xl sm:text-3xl tracking-wide text-white mt-0.5"
                      data-testid="text-booking-reference"
                    >
                      {booking.reference}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-emerald-400/20 border border-emerald-300/50 text-emerald-100 text-xs font-extrabold uppercase tracking-wider">
                      <Check className="w-3.5 h-3.5" />
                      Confirmed
                    </span>
                  </div>
                </div>

                {/* 4-Column Crisp Stay Overview Bar */}
                <div className="bg-[#F4FBFD] border-b border-slate-200/90 px-6 sm:px-8 py-5">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
                    <div className="rounded-xl bg-white border border-[#1A6B8A]/20 px-4 py-3 shadow-2xs">
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#1A6B8A] flex items-center gap-1 mb-1">
                        <Calendar className="w-3 h-3" /> Check-In
                      </p>
                      <p className="text-sm sm:text-base font-extrabold text-[#0B3D5E] tabular-nums">
                        {booking.checkIn}
                      </p>
                    </div>

                    <div className="rounded-xl bg-white border border-[#1A6B8A]/20 px-4 py-3 shadow-2xs">
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#1A6B8A] flex items-center gap-1 mb-1">
                        <Calendar className="w-3 h-3" /> Check-Out
                      </p>
                      <p className="text-sm sm:text-base font-extrabold text-[#0B3D5E] tabular-nums">
                        {booking.checkOut}
                      </p>
                    </div>

                    <div className="rounded-xl bg-white border border-[#1A6B8A]/20 px-4 py-3 shadow-2xs">
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#1A6B8A] flex items-center gap-1 mb-1">
                        <Moon className="w-3 h-3" /> Length of Stay
                      </p>
                      <p className="text-sm sm:text-base font-extrabold text-[#0B3D5E]">
                        {bookingNights} {bookingNights === 1 ? "Night" : "Nights"}
                      </p>
                    </div>

                    <div className="rounded-xl bg-white border border-[#1A6B8A]/20 px-4 py-3 shadow-2xs">
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#1A6B8A] flex items-center gap-1 mb-1">
                        <Users className="w-3 h-3" /> Group &amp; Rooms
                      </p>
                      <p className="text-sm sm:text-base font-extrabold text-[#0B3D5E]">
                        {booking.guestCount}{" "}
                        {booking.guestCount === 1 ? "Guest" : "Guests"} ·{" "}
                        {roomIds.length}{" "}
                        {roomIds.length === 1 ? "Room" : "Rooms"}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Main 2-Column Content Grid */}
                <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
                  {/* Left Column (7 cols): Guest Info, Rooms, Packages, Add-Ons, Transfers, Notes */}
                  <div className="lg:col-span-7 space-y-5">
                    {/* Guest Contact Card */}
                    {(booking.guestFullName || booking.guestEmail || booking.guestPhone) && (
                      <div className="rounded-2xl border-2 border-slate-200 bg-white p-5">
                        <h2 className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#1A6B8A] flex items-center gap-1.5 mb-3">
                          <User className="w-3.5 h-3.5" />
                          Primary Guest
                        </h2>
                        <div className="grid sm:grid-cols-3 gap-3 text-xs">
                          <div>
                            <span className="text-[10px] font-bold uppercase text-slate-400 block">
                              Full Name
                            </span>
                            <span className="font-extrabold text-[#0B3D5E] text-sm">
                              {booking.guestFullName || "—"}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] font-bold uppercase text-slate-400 block">
                              Email
                            </span>
                            <span className="font-semibold text-slate-800 break-all inline-flex items-center gap-1">
                              <Mail className="w-3 h-3 text-[#1A6B8A] shrink-0" />
                              {booking.guestEmail || "—"}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] font-bold uppercase text-slate-400 block">
                              Phone
                            </span>
                            <span className="font-semibold text-slate-800 tabular-nums inline-flex items-center gap-1">
                              <Phone className="w-3 h-3 text-[#1A6B8A] shrink-0" />
                              {booking.guestPhone || "—"}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Selected Rooms Card */}
                    <div className="rounded-2xl border-2 border-slate-200 bg-white p-5 space-y-3.5">
                      <h2 className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#1A6B8A] flex items-center gap-1.5">
                        <BedDouble className="w-4 h-4" />
                        Selected Rooms ({roomEntries.length})
                      </h2>

                      <div className="space-y-3">
                        {roomEntries.map((rm) => (
                          <div
                            key={rm.id}
                            className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                          >
                            <div className="flex items-center gap-3.5 min-w-0">
                              {rm.img ? (
                                <img
                                  src={rm.img}
                                  alt={rm.roomName}
                                  className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0"
                                />
                              ) : (
                                <div className="w-16 h-16 rounded-xl bg-[#E8F8FA] border border-[#4BBCCC]/40 flex items-center justify-center shrink-0">
                                  <BedDouble className="w-6 h-6 text-[#1A6B8A]" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#1A6B8A]">
                                  Room {rm.index}
                                </p>
                                <p className="text-sm font-extrabold text-[#0B3D5E] leading-snug break-words">
                                  {rm.roomName}
                                </p>
                                {!isMatrixBookingView && rm.roomNightly > 0 && (
                                  <p className="text-xs text-slate-600 font-medium mt-0.5">
                                    €{rm.roomNightly.toFixed(0)}/night ×{" "}
                                    {bookingNights}{" "}
                                    {bookingNights === 1 ? "night" : "nights"}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              {isMatrixBookingView ? (
                                <span className="inline-flex px-2.5 py-1 rounded-full bg-[#E8F8FA] border border-[#4BBCCC]/50 text-[#0B3D5E] text-[10px] font-extrabold">
                                  Included in Package
                                </span>
                              ) : rm.roomStaySubtotal > 0 ? (
                                <p className="text-base font-black text-[#0B3D5E] tabular-nums">
                                  €{rm.roomStaySubtotal.toFixed(0)}
                                </p>
                              ) : null}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Main Packages */}
                    {mainServices.length > 0 && (
                      <div className="rounded-2xl border-2 border-slate-200 bg-white p-5 space-y-3.5">
                        <h2 className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#1A6B8A] flex items-center gap-1.5">
                          <Package className="w-4 h-4" />
                          Main Packages
                        </h2>
                        <div className="space-y-3">
                          {mainServices.map((s: any, idx: number) => {
                            const srv = servicesList?.find(
                              (x) =>
                                x.id === s.serviceId ||
                                x.name?.toLowerCase() ===
                                  s.serviceName?.toLowerCase(),
                            );
                            const isExpanded = expandedPkgs[idx.toString()];
                            const highlights = Array.isArray(srv?.highlights)
                              ? srv.highlights
                              : [];
                            const visibleHighlights = isExpanded
                              ? highlights
                              : highlights.slice(0, 4);

                            return (
                              <div
                                key={idx}
                                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <div>
                                    <span className="inline-flex px-2.5 py-0.5 rounded-full bg-[#E8F8FA] text-[#0B3D5E] text-[10px] font-extrabold uppercase tracking-wider mb-1">
                                      Main Package
                                    </span>
                                    <h3 className="text-base font-serif font-extrabold text-[#0B3D5E]">
                                      {s.serviceName}
                                    </h3>
                                  </div>
                                  {parseFloat(s.subtotal || "0") > 0 && (
                                    <span className="text-base font-black text-[#0B3D5E] shrink-0 tabular-nums">
                                      €{parseFloat(s.subtotal).toFixed(2)}
                                    </span>
                                  )}
                                </div>

                                {visibleHighlights.length > 0 && (
                                  <div className="grid sm:grid-cols-2 gap-1.5 pt-2 border-t border-slate-200/70">
                                    {visibleHighlights.map(
                                      (hl: string, hi: number) => (
                                        <div
                                          key={hi}
                                          className="flex items-start gap-1.5 text-xs text-slate-700"
                                        >
                                          <Check className="w-3.5 h-3.5 text-[#1A6B8A] shrink-0 mt-0.5" />
                                          <span>{hl}</span>
                                        </div>
                                      ),
                                    )}
                                  </div>
                                )}

                                {highlights.length > 4 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedPkgs((prev) => ({
                                        ...prev,
                                        [idx.toString()]: !prev[idx.toString()],
                                      }))
                                    }
                                    className="text-xs font-bold text-[#1A6B8A] hover:text-[#0B3D5E] hover:underline cursor-pointer"
                                  >
                                    {isExpanded
                                      ? "Show fewer highlights"
                                      : `+ ${highlights.length - 4} more highlights`}
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Add-On Experiences */}
                    {addonServices.length > 0 && (
                      <div className="rounded-2xl border-2 border-slate-200 bg-white p-5 space-y-3">
                        <h2 className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#1A6B8A] flex items-center gap-1.5">
                          <Compass className="w-4 h-4" />
                          Add-On Experiences
                        </h2>
                        <div className="space-y-2.5">
                          {addonServices.map((s: any, idx: number) => {
                            const srv = servicesList?.find(
                              (x) =>
                                x.id === s.serviceId ||
                                x.name?.toLowerCase() ===
                                  s.serviceName?.toLowerCase(),
                            );
                            return (
                              <div
                                key={idx}
                                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3"
                              >
                                <div className="min-w-0">
                                  <p className="text-sm font-bold text-[#0B3D5E] leading-snug break-words">
                                    {s.serviceName}
                                  </p>
                                  <p className="text-xs text-slate-600 font-medium mt-0.5">
                                    {getUnitLabel(srv?.unit, s.quantity)}
                                  </p>
                                </div>
                                <span className="text-sm font-black text-[#0B3D5E] shrink-0 tabular-nums">
                                  €{parseFloat(s.subtotal || "0").toFixed(2)}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Airport Transfers */}
                    {((booking as any).airportPickup ||
                      (booking as any).airportDrop) && (
                      <div className="rounded-2xl border-2 border-slate-200 bg-white p-5 space-y-3.5">
                        <h2 className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#1A6B8A] flex items-center gap-1.5">
                          <Plane className="w-4 h-4" />
                          Airport Transfer Details
                        </h2>

                        <div className="grid sm:grid-cols-2 gap-3.5">
                          {(booking as any).airportPickup &&
                            (() => {
                              let details: any = {};
                              try {
                                details = (booking as any).flightDetails
                                  ? JSON.parse((booking as any).flightDetails)
                                  : {};
                              } catch {
                                details = {};
                              }
                              return (
                                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5 text-xs">
                                  <div className="flex items-center justify-between">
                                    <span className="font-extrabold text-[#0B3D5E] flex items-center gap-1.5">
                                      <Plane className="w-3.5 h-3.5 text-[#1A6B8A]" />
                                      Airport Pick-up
                                    </span>
                                    <span className="font-black text-[#0B3D5E] bg-[#E8F8FA] px-2.5 py-0.5 rounded-full tabular-nums">
                                      €{(booking as any).airportPickupPrice}
                                    </span>
                                  </div>
                                  <div className="space-y-1.5 text-slate-700 font-medium">
                                    <div className="flex justify-between">
                                      <span className="text-slate-500">Flight:</span>
                                      <span className="font-mono font-bold text-[#0B3D5E]">
                                        {details.flightNumber || "N/A"}
                                      </span>
                                    </div>
                                    <div className="flex justify-between">
                                      <span className="text-slate-500">Arrival:</span>
                                      <span className="font-bold text-[#0B3D5E] flex items-center gap-1">
                                        {details.flightDate || "N/A"}
                                        <Clock className="w-3 h-3 text-[#1A6B8A] ml-1" />
                                        {details.flightTime || "N/A"}
                                      </span>
                                    </div>
                                    <div className="flex justify-between">
                                      <span className="text-slate-500">Surfboard:</span>
                                      <span className="font-bold text-[#0B3D5E]">
                                        {details.bringingSurfboard ? "Yes" : "No"}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              );
                            })()}

                          {(booking as any).airportDrop && (
                            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5 text-xs flex flex-col justify-between">
                              <div className="flex items-center justify-between">
                                <span className="font-extrabold text-[#0B3D5E] flex items-center gap-1.5">
                                  <Plane className="w-3.5 h-3.5 text-[#1A6B8A] rotate-180" />
                                  Airport Drop-off
                                </span>
                                <span className="font-black text-[#0B3D5E] bg-[#E8F8FA] px-2.5 py-0.5 rounded-full tabular-nums">
                                  €{(booking as any).airportDropPrice}
                                </span>
                              </div>
                              <p className="text-slate-600 leading-relaxed">
                                Private transfer to Bandaranaike International Airport (CMB) scheduled to match your departure flight.
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Package Customizations */}
                    {parsed.customizations.length > 0 && (
                      <div className="rounded-2xl border-2 border-slate-200 bg-white p-5 space-y-3">
                        <h2 className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#1A6B8A] flex items-center gap-1.5">
                          <Award className="w-4 h-4" />
                          Package Customizations
                        </h2>
                        {parsed.customizations.map((cust, idx) => (
                          <div
                            key={idx}
                            className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2"
                          >
                            <p className="font-bold text-[#0B3D5E] text-xs">
                              {cust.packageName}
                            </p>
                            {cust.changes.map((ch, ci) => (
                              <div
                                key={ci}
                                className="flex items-center justify-between text-xs bg-white px-3 py-1.5 rounded-lg border border-slate-100"
                              >
                                <span className="text-slate-600">{ch.from}</span>
                                <span className="font-bold text-[#0B3D5E] flex items-center gap-1">
                                  <ArrowRight className="w-3 h-3 text-[#1A6B8A]" />{" "}
                                  {ch.to}
                                </span>
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Special Requests */}
                    {parsed.message && (
                      <div className="rounded-2xl border-2 border-amber-200/80 bg-amber-50/40 p-5 space-y-2.5">
                        <h2 className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-amber-800 flex items-center gap-1.5">
                          <MessageSquare className="w-4 h-4" />
                          Special Requests &amp; Notes
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-800 whitespace-pre-wrap leading-relaxed bg-white p-4 rounded-xl border border-amber-200/70">
                          {parsed.message}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Right Column (5 cols): Payment Summary + Actions */}
                  <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-4">
                    <div className="rounded-2xl border-2 border-[#1A6B8A]/30 bg-white shadow-[0_10px_32px_rgba(11,61,94,0.08)] overflow-hidden">
                      <div className="px-5 py-4 bg-[#F4FBFD] border-b border-slate-200/80 flex items-center justify-between gap-2">
                        <h2 className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#0B3D5E] flex items-center gap-1.5">
                          <CreditCard className="w-4 h-4 text-[#1A6B8A]" />
                          Payment Summary
                        </h2>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border ${
                            booking.paymentStatus === "paid"
                              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                              : "bg-amber-50 text-amber-800 border-amber-200"
                          }`}
                        >
                          {booking.paymentStatus || "unpaid"}
                        </span>
                      </div>

                      <div className="p-5 space-y-3.5 text-xs">
                        {isMatrixBookingView ? (
                          mainServices.map((ms: any, i: number) => (
                            <div
                              key={i}
                              className="flex items-start justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="font-bold text-[#0B3D5E] leading-snug break-words">
                                  {ms.serviceName}
                                </p>
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                  Room &amp; package included ({bookingNights} nights)
                                </p>
                              </div>
                              <span className="font-extrabold text-[#0B3D5E] shrink-0 tabular-nums">
                                €{parseFloat(ms.subtotal || "0").toFixed(2)}
                              </span>
                            </div>
                          ))
                        ) : (
                          <>
                            {roomEntries.map((rm) => (
                              <div
                                key={rm.id}
                                className="flex items-start justify-between gap-3"
                              >
                                <div className="min-w-0">
                                  <p className="font-bold text-[#0B3D5E] leading-snug break-words">
                                    {rm.roomName}
                                  </p>
                                  <p className="text-[11px] text-slate-500 mt-0.5">
                                    €{rm.roomNightly.toFixed(0)}/night ×{" "}
                                    {bookingNights}{" "}
                                    {bookingNights === 1 ? "night" : "nights"}
                                  </p>
                                </div>
                                <span className="font-extrabold text-[#0B3D5E] shrink-0 tabular-nums">
                                  €{rm.roomStaySubtotal.toFixed(2)}
                                </span>
                              </div>
                            ))}

                            {claimedOffer && (
                              <div className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                                {claimedOffer.discountType === "percentage"
                                  ? `${parseFloat(claimedOffer.discountValue)}% OFF Applied`
                                  : `€${parseFloat(claimedOffer.discountValue)} OFF Applied`}
                              </div>
                            )}
                          </>
                        )}

                        {addonServices.length > 0 && (
                          <div className="pt-3 border-t border-slate-100 space-y-2.5">
                            {addonServices.map((s: any, idx: number) => {
                              const srv = servicesList?.find(
                                (x) => x.id === s.serviceId,
                              );
                              return (
                                <div
                                  key={idx}
                                  className="flex items-start justify-between gap-3"
                                >
                                  <div className="min-w-0">
                                    <p className="font-semibold text-slate-800 leading-snug break-words">
                                      {s.serviceName}
                                    </p>
                                    <p className="text-[11px] text-slate-500">
                                      {getUnitLabel(srv?.unit, s.quantity)}
                                    </p>
                                  </div>
                                  <span className="font-extrabold text-[#0B3D5E] shrink-0 tabular-nums">
                                    €{parseFloat(s.subtotal || "0").toFixed(2)}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {((booking as any).airportPickup ||
                          (booking as any).airportDrop ||
                          parseFloat(booking.cleaningFee || "0") > 0) && (
                          <div className="pt-3 border-t border-slate-100 space-y-2">
                            {(booking as any).airportPickup && (
                              <div className="flex items-center justify-between gap-3">
                                <span className="text-slate-700 font-semibold">
                                  Airport Pick-up Transfer
                                </span>
                                <span className="font-extrabold text-[#0B3D5E] tabular-nums">
                                  €
                                  {parseFloat(
                                    (booking as any).airportPickupPrice || "0",
                                  ).toFixed(2)}
                                </span>
                              </div>
                            )}

                            {(booking as any).airportDrop && (
                              <div className="flex items-center justify-between gap-3">
                                <span className="text-slate-700 font-semibold">
                                  Airport Drop-off Transfer
                                </span>
                                <span className="font-extrabold text-[#0B3D5E] tabular-nums">
                                  €
                                  {parseFloat(
                                    (booking as any).airportDropPrice || "0",
                                  ).toFixed(2)}
                                </span>
                              </div>
                            )}

                            {parseFloat(booking.cleaningFee || "0") > 0 && (
                              <div className="flex items-center justify-between gap-3">
                                <span className="text-slate-700 font-semibold">
                                  Cleaning Fee
                                </span>
                                <span className="font-extrabold text-[#0B3D5E] tabular-nums">
                                  €
                                  {parseFloat(booking.cleaningFee || "0").toFixed(
                                    2,
                                  )}
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Highlighted Total Footer Band */}
                      <div className="bg-gradient-to-r from-[#0B3D5E] to-[#1A6B8A] px-5 py-4 text-white flex items-end justify-between gap-4">
                        <div>
                          <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#4BBCCC]">
                            Total Amount
                          </p>
                          <p className="text-[11px] text-white/80 mt-0.5 flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5 text-[#4BBCCC] shrink-0" />
                            <span>All items included</span>
                          </p>
                        </div>
                        <span className="font-serif font-black text-3xl text-[#FBBF24] leading-none tabular-nums whitespace-nowrap">
                          €{parseFloat(booking.totalAmount || "0").toFixed(2)}
                        </span>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="space-y-2.5">
                      <a
                        href="https://wa.me/94771234567"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full h-12 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 transition-colors"
                        data-testid="link-whatsapp-confirm"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>WhatsApp Us</span>
                      </a>

                      <Link href="/">
                        <button
                          type="button"
                          className="w-full h-11 rounded-full bg-white hover:bg-slate-50 border-2 border-[#1A6B8A]/30 text-[#0B3D5E] text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer mt-2.5"
                          data-testid="button-home-confirm"
                        >
                          <span>Back to Home</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
      </div>
    </div>
  );
}
