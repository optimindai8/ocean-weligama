import { motion } from "framer-motion";
import { useState } from "react";
import {
  useAdminListBookings,
  useAdminUpdateBooking,
  useAdminDeleteBooking,
  getAdminListBookingsQueryKey,
  useAdminListRooms,
  useAdminListServices,
  useAdminMarkNotificationsRead,
  getAdminGetNotificationCountsQueryKey,
} from "@workspace/api-client-react";
import { AdminLayout } from "@/components/admin-layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AdminOrbitLoader } from "@/components/admin/AdminOrbitLoader";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight, ChevronDown, Filter, Trash2, Eye, User, Phone, Mail, Globe, Home, Calendar, Package, CreditCard, MessageSquare, Clock, Check, Award, Plane, Search, RefreshCw, Info, ArrowRight, Zap, Loader2 } from "lucide-react";
import { BookingDetailsModal } from "@/components/admin/BookingDetailsModal";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { AlertTriangle } from "lucide-react";

const STATUS_CONFIG: Record<string, { label: string; dotColor: string; badgeBg: string; textColor: string; desc: string }> = {
  pending: {
    label: "Pending",
    dotColor: "bg-amber-400",
    badgeBg: "bg-amber-50/90 border-amber-200 text-amber-800 hover:bg-amber-100/80 hover:border-amber-300",
    textColor: "text-amber-800",
    desc: "Awaiting confirmation",
  },
  confirmed: {
    label: "Confirmed",
    dotColor: "bg-emerald-500",
    badgeBg: "bg-emerald-50/90 border-emerald-200 text-emerald-800 hover:bg-emerald-100/80 hover:border-emerald-300",
    textColor: "text-emerald-800",
    desc: "Approved & reserved",
  },
  checked_in: {
    label: "Checked In",
    dotColor: "bg-sky-500",
    badgeBg: "bg-sky-50/90 border-sky-200 text-sky-800 hover:bg-sky-100/80 hover:border-sky-300",
    textColor: "text-sky-800",
    desc: "Currently at property",
  },
  checked_out: {
    label: "Checked Out",
    dotColor: "bg-slate-400",
    badgeBg: "bg-slate-100/90 border-slate-200 text-slate-700 hover:bg-slate-200/70 hover:border-slate-300",
    textColor: "text-slate-700",
    desc: "Stay completed",
  },
  cancelled: {
    label: "Cancelled",
    dotColor: "bg-rose-500",
    badgeBg: "bg-rose-50/90 border-rose-200 text-rose-800 hover:bg-rose-100/80 hover:border-rose-300",
    textColor: "text-rose-800",
    desc: "Booking cancelled",
  },
  no_show: {
    label: "No Show",
    dotColor: "bg-orange-500",
    badgeBg: "bg-orange-50/90 border-orange-200 text-orange-800 hover:bg-orange-100/80 hover:border-orange-300",
    textColor: "text-orange-800",
    desc: "Guest did not arrive",
  },
};

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800 border-yellow-200",
  confirmed: "bg-blue-100 text-blue-800 border-blue-200",
  checked_in: "bg-green-100 text-green-800 border-green-200",
  checked_out: "bg-gray-100 text-gray-800 border-gray-200",
  cancelled: "bg-red-100 text-red-800 border-red-200",
  no_show: "bg-orange-100 text-orange-800 border-orange-200",
};

const PAYMENT_COLORS: Record<string, string> = {
  unpaid: "bg-red-50 text-red-700",
  partial: "bg-yellow-50 text-yellow-700",
  paid: "bg-green-50 text-green-700",
  refunded: "bg-gray-50 text-gray-700",
  failed: "bg-red-100 text-red-800",
};

const STATUSES = ["", "pending", "confirmed", "checked_in", "checked_out", "cancelled"];

function parseSpecialRequests(text: string) {
  if (!text) return { customizations: [] as { packageName: string; changes: { from: string; to: string }[] }[], message: "" };
  const customizations: { packageName: string; changes: { from: string; to: string }[] }[] = [];
  const lines = text.split("\n");
  const remainingLines: string[] = [];
  
  let inCustomSection = false;
  let currentCustomPkg: { packageName: string; changes: { from: string; to: string }[] } | null = null;
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    if (line.startsWith("[Package Customization:")) {
      inCustomSection = true;
      const nameMatch = line.match(/\[Package Customization:\s*(.+)\]/);
      currentCustomPkg = { packageName: nameMatch ? nameMatch[1] : "Package", changes: [] };
      customizations.push(currentCustomPkg);
      continue;
    }

    if (inCustomSection) {
      const arrowMatch = line.match(/^(.+?)\s*→\s*(.+)$/);
      if (arrowMatch && currentCustomPkg) {
        currentCustomPkg.changes.push({ from: arrowMatch[1].trim(), to: arrowMatch[2].trim() });
        continue;
      } else {
        inCustomSection = false;
        currentCustomPkg = null;
      }
    }
    
    if (!inCustomSection) {
      if (line.startsWith("[Claimed Offer:")) {
        continue;
      }
      if (line !== "" || (remainingLines.length > 0 && remainingLines[remainingLines.length - 1] !== "")) {
        remainingLines.push(lines[i]);
      }
    }
  }
  
  return { customizations, message: remainingLines.join("\n").trim() };
}

function getUnitLabel(unit: string | undefined, qty: number) {
  if (unit === 'per_day') return `${qty} Day${qty > 1 ? 's' : ''}`;
  if (unit === 'per_tour') return `${qty} Tour${qty > 1 ? 's' : ''}`;
  if (unit === 'per_trip') return `${qty} Trip${qty > 1 ? 's' : ''}`;
  if (unit === 'per_lesson') return `${qty} Lesson${qty > 1 ? 's' : ''}`;
  if (unit === 'per_session') return `${qty} Session${qty > 1 ? 's' : ''}`;
  return `Quantity: ${qty}`;
}

function parseClaimedOffer(text: string | null | undefined): { title: string; discountType: string; discountValue: string } | null {
  if (!text) return null;
  const match = text.match(/\[Claimed Offer: ({.+?})\]/);
  if (!match) return null;
  try { return JSON.parse(match[1]); } catch { return null; }
}

export default function AdminBookings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("pending");
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const [selectedBooking, setSelectedBooking] = useState<any | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);



  const params = { page, limit: 20, ...(statusFilter ? { status: statusFilter } : {}) };
  const { data, isLoading } = useAdminListBookings(params, {
    query: { queryKey: getAdminListBookingsQueryKey(params) },
  });

  const { data: roomsResponse } = useAdminListRooms();
  const { data: servicesResponse } = useAdminListServices();
  const roomsList = roomsResponse as any[] | undefined;
  const servicesList = servicesResponse as any[] | undefined;

  const updateBooking = useAdminUpdateBooking();
  const deleteBooking = useAdminDeleteBooking();

  const bookingsData = data as {
    bookings: Array<{
      id: string;
      reference: string;
      guestFullName: string;
      guestEmail: string;
      guestPhone: string;
      guestNationality: string;
      specialRequests: string;
      roomId: string;
      roomName: string;
      checkIn: string;
      checkOut: string;
      nights: number;
      guestCount: number;
      status: string;
      paymentStatus: string;
      roomRatePerNight: string;
      roomSubtotal: string;
      servicesSubtotal: string;
      cleaningFee: string;
      totalAmount: string;
      currency: string;
      airportPickupPrice?: string;
      airportDropPrice?: string;
      airportPickup?: boolean;
      airportDrop?: boolean;
      flightDetails?: string;
      createdAt: string;
      services: Array<{
        serviceName: string;
        quantity: number;
        subtotal: string;
      }>;
    }>;
    total: number;
    page: number;
    limit: number;
  } | undefined;

  function handleStatusChange(id: string, status: string) {
    setUpdatingId(id);
    updateBooking.mutate(
      { id, data: { status } },
      {
        onSuccess: () => {
          toast({ title: "Status updated successfully" });
          queryClient.invalidateQueries({ queryKey: getAdminListBookingsQueryKey(params) });
          queryClient.invalidateQueries({ queryKey: getAdminGetNotificationCountsQueryKey() });
          setSelectedBookingId(null);
          setUpdatingId(null);
        },
        onError: () => {
          toast({ variant: "destructive", title: "Update failed" });
          setUpdatingId(null);
        },
      }
    );
  }

  function confirmDelete() {
    if (!deleteId) return;
    deleteBooking.mutate(
      { id: deleteId },
      {
        onSuccess: () => {
          toast({ title: "Booking deleted successfully" });
          queryClient.invalidateQueries({ queryKey: getAdminListBookingsQueryKey(params) });
          setDeleteId(null);
        },
        onError: () => toast({ variant: "destructive", title: "Failed to delete booking" }),
      }
    );
  }

  const { data: allBookingsRes } = useAdminListBookings({ limit: 1000 }, {
    query: { queryKey: getAdminListBookingsQueryKey({ limit: 1000 }) },
  });
  const allBookings = (allBookingsRes as any)?.bookings || [];
  const getCount = (s: string) => {
    if (!s) return (allBookingsRes as any)?.total || allBookings.length;
    return allBookings.filter((b: any) => b.status === s).length;
  };

  const totalPages = Math.ceil((bookingsData?.total ?? 0) / 20);

  const filteredBookings = bookingsData?.bookings?.filter((b) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return b.reference.toLowerCase().includes(q) || 
           b.guestFullName.toLowerCase().includes(q) || 
           b.guestEmail.toLowerCase().includes(q);
  });

  return (
    <AdminLayout>
      <div className="p-8 md:p-12 max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <h1 className="text-4xl font-serif font-black text-[#0B3D5E]">Bookings</h1>
            <p className="text-slate-500 font-medium mt-2 text-sm">{bookingsData?.total ?? 0} total bookings managed here.</p>
          </motion.div>

          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input 
                type="text" 
                placeholder="Search reference, name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary w-64 shadow-sm"
              />
            </div>
            <Button 
              variant="outline" 
              className="bg-white border-slate-200 text-slate-600 hover:text-primary hover:bg-slate-50 shadow-sm rounded-xl h-9"
              onClick={() => {
                queryClient.invalidateQueries({ queryKey: getAdminListBookingsQueryKey(params) });
                queryClient.invalidateQueries({ queryKey: getAdminGetNotificationCountsQueryKey() });
                toast({ title: "Bookings refreshed", description: "Latest data has been loaded." });
              }}
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              Refresh
            </Button>
          </div>
        </div>

        <motion.div 
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-blue-50 border border-blue-100 rounded-2xl p-4 mb-8 flex items-start gap-4 shadow-sm"
        >
          <div className="bg-blue-100 p-2 rounded-full mt-0.5 shrink-0">
            <Info className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <h4 className="font-bold text-blue-900 mb-1 text-sm">How to manage bookings</h4>
            <ul className="text-xs text-blue-800/80 space-y-1 list-disc pl-4 mt-1">
              <li><strong>View Details:</strong> Click anywhere on a specific booking row to see full details, payment info, and add-ons.</li>
              <li><strong>Change Status:</strong> Use the dropdown menu in the "Actions" column to instantly update a booking's status.</li>
              <li><strong>Delete:</strong> Click the red trash icon to permanently remove a booking.</li>
            </ul>
          </div>
        </motion.div>

        {/* Filters */}
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="flex gap-2 mb-8 flex-wrap items-center bg-white p-2 rounded-2xl border border-slate-100 shadow-sm w-max"
        >
          <div className="px-3">
            <Filter className="w-4 h-4 text-slate-400" />
          </div>
          <div className="w-px h-6 bg-slate-100 mx-1"></div>
          {STATUSES.map((s) => (
            <button
              key={s}
              onClick={() => { setStatusFilter(s); setPage(1); }}
              data-testid={`filter-status-${s || "all"}`}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all capitalize tracking-wide ${
                statusFilter === s ? "bg-[#0B3D5E] text-white shadow-md shadow-[#0B3D5E]/20" : "bg-transparent text-slate-500 hover:bg-slate-50 hover:text-[#0B3D5E]"
              }`}
            >
              <span>{s.replace("_", " ") || "All"}</span>
              <span className={`flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[10px] transition-colors ${statusFilter === s ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500 group-hover:bg-slate-200"}`}>
                {getCount(s)}
              </span>
            </button>
          ))}
        </motion.div>

        {/* Table */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-white rounded-[2rem] border border-slate-100 shadow-lg shadow-slate-200/50 overflow-hidden"
        >
          {isLoading ? (
            <div className="p-6">
              <AdminOrbitLoader
                variant="inline"
                size="lg"
                label="loading"
                subtitle="Loading reservation records..."
                className="min-h-[320px]"
              />
            </div>
          ) : filteredBookings && filteredBookings.length > 0 ? (
            <div className="overflow-x-auto max-h-[60vh] overflow-y-auto relative">
              <table className="w-full text-sm relative">
                <thead className="border-b border-slate-100 bg-slate-50/95 backdrop-blur sticky top-0 z-10 shadow-sm">
                  <tr>
                    {["Reference", "Guest", "Contact", "Check-in", "Check-out", "Nights", "Status", "Total", "Actions"].map((h) => (
                      <th
                        key={h}
                        className={cn(
                          "py-4 font-black text-slate-400 text-[10px] uppercase tracking-widest whitespace-nowrap",
                          h === "Actions"
                            ? "text-right pr-6 px-4"
                            : h === "Nights"
                            ? "text-center px-2"
                            : h === "Check-in" || h === "Check-out" || h === "Status" || h === "Total"
                            ? "text-left px-3"
                            : "text-left px-4"
                        )}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredBookings.map((b) => {
                    const rowTotal = (parseFloat(b.totalAmount || "0")).toFixed(2);
                    return (
                      <tr 
                      key={b.id} 
                      className={`transition-colors cursor-pointer group ${
                        b.status === "pending" 
                          ? "bg-blue-50/30 hover:bg-blue-50/60" 
                          : b.status === "confirmed"
                          ? "bg-emerald-50/20 hover:bg-emerald-50/50"
                          : "hover:bg-slate-50"
                      }`}
                      onClick={() => setSelectedBooking(b)}
                      data-testid={`row-booking-${b.id}`}
                    >
                      <td className="px-4 py-4 font-mono text-xs font-bold text-[#4BBCCC] whitespace-nowrap">
                        <div className="flex flex-col gap-1.5">
                          <span>{b.reference}</span>
                          {b.status === "pending" && (
                            <span className="w-max px-2 py-0.5 rounded-md text-[9px] uppercase tracking-wider font-black bg-blue-500 text-white shadow-sm">
                              New
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <p className="font-bold text-[#0B3D5E] group-hover:text-sky-700 transition-colors">{b.guestFullName}</p>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex flex-col gap-0.5 text-xs">
                          <span className="text-slate-600 font-medium">{b.guestEmail}</span>
                          {b.guestPhone && <span className="text-slate-400">{b.guestPhone}</span>}
                        </div>
                      </td>
                      <td className="px-3 py-4 text-slate-600 font-medium whitespace-nowrap text-xs">{b.checkIn}</td>
                      <td className="px-3 py-4 text-slate-600 font-medium whitespace-nowrap text-xs">{b.checkOut}</td>
                      <td className="px-2 py-4 text-center font-bold text-slate-400 text-xs">{b.nights}n</td>
                      <td className="px-3 py-4 whitespace-nowrap">
                        <span className={cn(
                          "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] uppercase tracking-widest font-black border",
                          STATUS_CONFIG[b.status]?.badgeBg || "bg-slate-100 border-slate-200 text-slate-600"
                        )}>
                          <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", STATUS_CONFIG[b.status]?.dotColor || "bg-slate-400")} />
                          {STATUS_CONFIG[b.status]?.label || b.status.replace("_", " ")}
                        </span>
                      </td>
                      <td className="px-3 py-4 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="font-black text-[#0B3D5E]">€{rowTotal}</span>
                          <span className="text-[10px] text-slate-400 font-medium">
                            Room: €{b.roomSubtotal}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-4 pr-6 whitespace-nowrap text-right">
                        <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button
                                type="button"
                                disabled={updatingId === b.id}
                                className={cn(
                                  "group/btn inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all duration-200 border cursor-pointer select-none outline-none focus:ring-2 focus:ring-[#0B3D5E]/20 shadow-xs",
                                  STATUS_CONFIG[b.status]?.badgeBg || "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100",
                                  updatingId === b.id && "opacity-70 cursor-wait"
                                )}
                                data-testid={`action-status-btn-${b.id}`}
                                title="Change status"
                              >
                                {updatingId === b.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0B3D5E]" />
                                ) : (
                                  <span
                                    className={cn(
                                      "w-2 h-2 rounded-full shrink-0 shadow-xs",
                                      STATUS_CONFIG[b.status]?.dotColor || "bg-slate-400"
                                    )}
                                  />
                                )}
                                <span className="tracking-wide">
                                  {STATUS_CONFIG[b.status]?.label || b.status.replace("_", " ")}
                                </span>
                                <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover/btn:text-slate-600 transition-transform duration-200 group-data-[state=open]/btn:rotate-180" />
                              </button>
                            </DropdownMenuTrigger>

                            <DropdownMenuContent
                              align="end"
                              sideOffset={6}
                              className="w-64 p-1.5 rounded-2xl bg-white border border-slate-200/90 shadow-[0_20px_45px_rgba(11,61,94,0.14)] z-50 animate-in fade-in-0 zoom-in-95"
                            >
                              <DropdownMenuLabel className="px-3 py-2 text-[10px] font-black uppercase tracking-wider text-slate-400 flex items-center justify-between">
                                <span>Change Booking Status</span>
                                <span className="font-mono text-[9px] text-[#4BBCCC] font-bold">{b.reference}</span>
                              </DropdownMenuLabel>
                              <DropdownMenuSeparator className="my-1 bg-slate-100" />
                              <div className="space-y-0.5">
                                {(["pending", "confirmed", "checked_in", "checked_out", "cancelled", "no_show"] as const).map((s) => {
                                  const cfg = STATUS_CONFIG[s];
                                  const isSelected = b.status === s;
                                  return (
                                    <DropdownMenuItem
                                      key={s}
                                      onSelect={() => {
                                        if (b.status !== s) {
                                          handleStatusChange(b.id, s);
                                        }
                                      }}
                                      className={cn(
                                        "flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors duration-150 outline-none",
                                        isSelected
                                          ? "bg-[#0B3D5E]/8 text-[#0B3D5E] font-bold"
                                          : "text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                                      )}
                                      data-testid={`status-option-${s}-${b.id}`}
                                    >
                                      <div className="flex items-center gap-2.5">
                                        <span className={cn("w-2 h-2 rounded-full shrink-0", cfg.dotColor)} />
                                        <div className="flex flex-col">
                                          <span className="leading-tight">{cfg.label}</span>
                                          <span className="text-[10px] font-normal text-slate-400 leading-tight">
                                            {cfg.desc}
                                          </span>
                                        </div>
                                      </div>
                                      {isSelected && (
                                        <Check className="w-4 h-4 text-[#0B3D5E] stroke-[2.5]" />
                                      )}
                                    </DropdownMenuItem>
                                  );
                                })}
                              </div>
                            </DropdownMenuContent>
                          </DropdownMenu>

                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 rounded-xl text-slate-400 hover:text-[#0B3D5E] hover:bg-[#0B3D5E]/8 transition-colors shrink-0"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedBooking(b);
                            }}
                            title="View Details"
                            data-testid={`view-booking-${b.id}`}
                          >
                            <Eye className="w-4 h-4" />
                          </Button>

                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 rounded-xl text-rose-400 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0"
                            onClick={(e) => { e.stopPropagation(); setDeleteId(b.id); }}
                            disabled={deleteBooking.isPending}
                            title="Delete Booking"
                            data-testid={`delete-booking-${b.id}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-64 text-slate-400 bg-slate-50/50">
              <Calendar className="w-12 h-12 mb-4 text-slate-300" />
              <p className="text-base font-bold text-[#0B3D5E]">No bookings found</p>
              <p className="text-sm">Try adjusting your filters</p>
            </div>
          )}
        </motion.div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-8 px-4">
            <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">
              Page {page} of {totalPages}
            </p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="rounded-xl border-slate-200 hover:bg-slate-50" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} data-testid="button-prev-page">
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button variant="outline" size="sm" className="rounded-xl border-slate-200 hover:bg-slate-50" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} data-testid="button-next-page">
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}

        {/* Detailed Booking Modal */}
        <BookingDetailsModal
          booking={selectedBooking}
          roomsList={roomsList}
          servicesList={servicesList}
          onClose={() => setSelectedBooking(null)}
          parseSpecialRequests={parseSpecialRequests}
          parseClaimedOffer={parseClaimedOffer}
          getUnitLabel={getUnitLabel}
        />

        {/* Delete Confirm Dialog */}
        <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
          <AlertDialogContent className="rounded-[2rem] p-8 border border-border shadow-2xl max-w-sm">
            <AlertDialogHeader>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-12 h-12 rounded-2xl bg-red-100 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-6 h-6 text-red-500" />
                </div>
                <div>
                  <AlertDialogTitle className="text-xl font-bold text-foreground">Delete Booking?</AlertDialogTitle>
                  <AlertDialogDescription className="text-xs font-bold text-red-500/80 uppercase tracking-widest mt-1">
                    Cannot be undone
                  </AlertDialogDescription>
                </div>
              </div>
              <p className="text-sm text-muted-foreground mt-4 leading-relaxed">
                This booking will be permanently removed from the system. This action cannot be reversed.
              </p>
            </AlertDialogHeader>
            <AlertDialogFooter className="mt-8 flex gap-3 sm:space-x-0">
              <AlertDialogCancel className="flex-1 py-6 rounded-xl border border-border text-foreground font-semibold text-sm hover:bg-muted transition-colors m-0">
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={confirmDelete}
                className="flex-1 py-6 rounded-xl bg-red-500 text-white font-bold text-sm hover:bg-red-600 transition-colors m-0"
              >
                {deleteBooking.isPending ? "Deleting..." : "Yes, Delete"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </AdminLayout>
  );
}
