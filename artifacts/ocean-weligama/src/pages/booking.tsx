import { useState, useEffect, useMemo, type ReactNode } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { DayPicker } from "react-day-picker";
import "react-day-picker/style.css";
import {
  useListRooms,
  useListServices,
  useCheckAvailabilityAndPrice,
  useCreateBooking,
  useGetAirportPricing,
  getGetAirportPricingQueryKey,
  useGetMatrixPricing,
  getGetMatrixPricingQueryKey,
} from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { OrbitLoader } from "@/components/OrbitLoader";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  Check,
  Users,
  CreditCard,
  Sun,
  ShieldCheck,
  Waves,
  ArrowRight,
  Award,
  Ship,
  Compass,
  Utensils,
  Bike,
  Plane,
  Calendar,
  ChevronLeft,
  Phone,
  ChevronRight,
  ChevronDown,
  Home,
  RotateCcw,
  HeartHandshake,
  Clock,
} from "lucide-react";
import { BookingFloatingNavbar } from "@/components/booking/BookingFloatingNavbar";
import { sendBookingNotification } from "@/lib/notifications";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Globe, Mail, Tag, User } from "lucide-react";
import {
  BOOKING_FLOW,
  COUNTRIES,
  getActiveBookingSteps,
  getEffectiveMatrixPrice,
  type BookingStepId,
  type TravellerAssignment,
} from "@/components/booking/bookingTypes";
import { BookingBottomStepper } from "@/components/booking/BookingBottomStepper";
import { BookingConfirmModal } from "@/components/booking/BookingConfirmModal";
import { BookingSummaryCard } from "@/components/booking/BookingSummaryCard";
import { CountrySelect } from "@/components/booking/CountrySelect";
import { DatesStep } from "@/components/booking/DatesStep";
import { RoomStep } from "@/components/booking/RoomStep";
import { PackageStep } from "@/components/booking/PackageStep";
import { SelectionStep } from "@/components/booking/SelectionStep";

// ─────────────────────────────────────────────────────────────────────────────
// Schema
// ─────────────────────────────────────────────────────────────────────────────
const guestSchema = z
  .object({
    guestFullName: z.string().min(2, "Full name required"),
    guestEmail: z.string().email("Valid email required"),
    guestPhone: z.string().min(5, "Phone required"),
    guestNationality: z.string().optional(),
    specialRequests: z.string().optional(),
    paymentMethod: z.enum(["bank_transfer", "cash", "online_card"]),
    agreeTerms: z.literal(true, { errorMap: () => ({ message: "You must accept the terms" }) }),
    airportPickup: z.boolean().optional(),
    airportDrop: z.boolean().optional(),
    bringingSurfboard: z.boolean().optional(),
    flightNumber: z.string().optional(),
    flightDate: z.string().optional(),
    flightTime: z.string().optional(),
  })
  .superRefine((d, ctx) => {
    if (d.airportPickup) {
      if (!d.flightNumber?.trim()) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Flight number required", path: ["flightNumber"] });
      if (!d.flightDate?.trim()) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Arrival date required", path: ["flightDate"] });
      if (!d.flightTime?.trim()) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Arrival time required", path: ["flightTime"] });
    }
  });

type GuestForm = z.infer<typeof guestSchema>;

// ─────────────────────────────────────────────────────────────────────────────
// Static data
// ─────────────────────────────────────────────────────────────────────────────
const TAG_COLORS: Record<string, string> = {
  Adventure: "bg-sky-100 text-sky-700",
  Wellness: "bg-purple-100 text-purple-700",
  Nature: "bg-emerald-100 text-emerald-700",
  Culture: "bg-amber-100 text-amber-700",
};

function getServiceIcon(name: string) {
  const n = name.toLowerCase();
  if (n.includes('surf') || n.includes('package')) return Award;
  if (n.includes('lesson')) return Waves;
  if (n.includes('yoga')) return Sun;
  if (n.includes('whale')) return Ship;
  if (n.includes('safari')) return Compass;
  if (n.includes('cook')) return Utensils;
  if (n.includes('scooter') || n.includes('bike')) return Bike;
  return Compass;
}

function getServiceTag(category?: string | null) {
  return category || "Adventure";
}

function getUnitLabel(unit: string | undefined, qty: number) {
  if (unit === 'per_day') return `${qty > 1 ? 'Days' : 'Day'}`;
  if (unit === 'per_tour') return `${qty > 1 ? 'Tours' : 'Tour'}`;
  if (unit === 'per_trip') return `${qty > 1 ? 'Trips' : 'Trip'}`;
  if (unit === 'per_lesson') return `${qty > 1 ? 'Lessons' : 'Lesson'}`;
  if (unit === 'per_session') return `${qty > 1 ? 'Sessions' : 'Session'}`;
  if (unit === 'per_person') return `${qty > 1 ? 'Persons' : 'Person'}`;
  return ``;
}

function getUnitInputLabel(unit: string | undefined) {
  if (unit === 'per_day') return 'Number of Days';
  if (unit === 'per_tour') return 'Number of Tours';
  if (unit === 'per_trip') return 'Number of Trips';
  if (unit === 'per_lesson') return 'Number of Lessons';
  if (unit === 'per_session') return 'Number of Sessions';
  if (unit === 'per_person') return 'Number of Persons';
  return 'Quantity';
}

const ALL_STEPS = {
  room: { id: "room", label: "Room", icon: Home },
  dates: { id: "dates", label: "Dates", icon: Calendar },
  guests: { id: "guests", label: "Guests", icon: Users },
  experiences: { id: "experiences", label: "Experiences", icon: Compass },
  airport: { id: "airport", label: "Airport", icon: Plane },
  confirm: { id: "confirm", label: "Confirm", icon: CreditCard },
};

// ─────────────────────────────────────────────────────────────────────────────
// Default fallback airport prices (used while API data loads)
// ─────────────────────────────────────────────────────────────────────────────
const DEFAULT_AIRPORT_PRICING = {
  pickupPrice: "87.00",
  pickupPriceGroup: "87.00",
  dropPrice: "87.00",
  dropPriceGroup: "87.00",
  groupThreshold: 4,
};

// Slide variants — direction-aware
const slide: any = {
  enter: (d: number) => ({ x: d * 70, opacity: 0, scale: 0.97 }),
  center: {
    x: 0, opacity: 1, scale: 1,
    transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
  },
  exit: (d: number) => ({
    x: d * -70, opacity: 0, scale: 0.97,
    transition: { duration: 0.26, ease: "easeIn" },
  }),
};

// ─────────────────────────────────────────────────────────────────────────────
// Shared sub-components (defined outside BookingPage to avoid re-mount)
// ─────────────────────────────────────────────────────────────────────────────
function StepHeader({
  n, icon, iconBg, title, sub,
}: {
  n: number; icon: ReactNode; iconBg: string; title: string; sub: string;
}) {
  return (
    <motion.div
      className="text-center mb-10"
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay: 0.06 }}
    >
      <motion.div
        initial={{ scale: 0, rotate: -12 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", bounce: 0.45, delay: 0.05 }}
        className={`w-20 h-20 rounded-3xl ${iconBg} flex items-center justify-center mx-auto mb-5 shadow-lg`}
      >
        {icon}
      </motion.div>
      <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground mb-2">
        Step {n} of 7
      </p>
      <h1 className="text-3xl md:text-5xl font-serif font-bold italic text-foreground mb-3 px-2">
        {title}
      </h1>
      <p className="text-muted-foreground text-base max-w-sm mx-auto">{sub}</p>
    </motion.div>
  );
}

function StepNav({
  onBack, onContinue, continueLabel = "Continue",
  disabled = false, loading = false, skipLabel, onSkip,
}: {
  onBack: (() => void) | null;
  onContinue: () => void;
  continueLabel?: string;
  disabled?: boolean;
  loading?: boolean;
  skipLabel?: string;
  onSkip?: () => void;
}) {
  return (
    <div className="flex flex-col-reverse sm:flex-row justify-between items-center mt-10 pt-6 gap-4 sm:gap-0">
      {onBack ? (
        <button
          onClick={onBack}
          className="flex items-center justify-center gap-2 text-sm font-bold text-muted-foreground hover:text-foreground transition-colors px-5 py-3 rounded-full hover:bg-muted w-full sm:w-auto"
        >
          <ChevronLeft className="w-4 h-4" /> Back
        </button>
      ) : <div className="hidden sm:block" />}

      <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
        {skipLabel && onSkip && (
          <button
            onClick={onSkip}
            className="text-sm font-bold text-muted-foreground hover:text-foreground px-5 py-3 rounded-full hover:bg-muted transition-colors w-full sm:w-auto text-center"
          >
            {skipLabel}
          </button>
        )}
        <button
          onClick={onContinue}
          disabled={disabled || loading}
          className="flex items-center justify-center gap-2.5 bg-primary hover:bg-primary/90 text-white font-bold px-8 py-4 rounded-full shadow-xl shadow-primary/20 hover:scale-105 transition-all duration-300 disabled:opacity-50 disabled:scale-100 disabled:cursor-not-allowed w-full sm:w-auto"
        >
          {loading ? (
            <>
              <span className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Checking…
            </>
          ) : (
            <>{continueLabel} <ArrowRight className="w-4 h-4" /></>
          )}
        </button>
      </div>
    </div>
  );
}

function RoomCard({ room, isSelected, onClick, claimedOffer }: { room: any, isSelected: boolean, onClick: () => void, claimedOffer?: any }) {
  const [currentImgIdx, setCurrentImgIdx] = useState(0);

  const allImages = useMemo(() => {
    const imgs: string[] = [];
    if (room.heroImageUrl) imgs.push(room.heroImageUrl);

    // API returning room.images array of objects
    if (Array.isArray(room.images)) {
      room.images.forEach((img: any) => {
        if (img.url && img.url !== room.heroImageUrl) {
          imgs.push(img.url);
        }
      });
    }

    // API returning room.gallery array of strings
    if (Array.isArray(room.gallery)) {
      room.gallery.forEach((url: string) => {
        if (typeof url === 'string' && url !== room.heroImageUrl && !imgs.includes(url)) {
          imgs.push(url);
        }
      });
    }
    return imgs;
  }, [room]);

  const nextImg = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setCurrentImgIdx(prev => (prev + 1) % allImages.length);
  };

  const prevImg = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setCurrentImgIdx(prev => (prev - 1 + allImages.length) % allImages.length);
  };

  return (
    <div
      onClick={onClick}
      role="button"
      tabIndex={0}
      className={`cursor-pointer text-left p-6 md:p-8 rounded-[2rem] border-2 transition-all duration-400 relative overflow-hidden ${isSelected
        ? "border-primary bg-white shadow-2xl shadow-primary/10 scale-[1.02] z-10"
        : "border-transparent bg-slate-50/70 shadow-sm hover:bg-white hover:border-amber-200 hover:shadow-xl hover:scale-[1.01]"
        }`}
    >
      {isSelected && (
        <motion.div
          initial={{ scale: 0 }} animate={{ scale: 1 }}
          className="absolute top-5 right-5 w-7 h-7 bg-primary rounded-full flex items-center justify-center shadow-lg z-30"
        >
          <Check className="w-4 h-4 text-white" />
        </motion.div>
      )}

      {allImages.length > 0 && (
        <div className="w-full h-52 mb-5 rounded-2xl overflow-hidden bg-muted relative">
          {/* Stacked images with crossfade */}
          <AnimatePresence mode="wait">
            <motion.img
              key={allImages[currentImgIdx]}
              src={allImages[currentImgIdx]}
              alt={`${room.name} image ${currentImgIdx + 1}`}
              className="w-full h-full object-cover absolute inset-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4, ease: "easeInOut" }}
            />
          </AnimatePresence>

          {/* Arrow Controls — always visible when multiple images */}
          {allImages.length > 1 && (
            <>
              <button
                type="button"
                onClick={prevImg}
                className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/80 hover:bg-white text-slate-700 flex items-center justify-center z-20 shadow-lg backdrop-blur-sm transition-all duration-200 hover:scale-110"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={nextImg}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/80 hover:bg-white text-slate-700 flex items-center justify-center z-20 shadow-lg backdrop-blur-sm transition-all duration-200 hover:scale-110"
              >
                <ChevronRight className="w-5 h-5" />
              </button>

              {/* Dot indicators */}
              <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1.5 z-20">
                {allImages.map((_, idx) => (
                  <button
                    type="button"
                    key={idx}
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); setCurrentImgIdx(idx); }}
                    className={`rounded-full transition-all duration-300 ${idx === currentImgIdx ? 'bg-white w-4 h-2 shadow-md' : 'bg-white/50 w-2 h-2 hover:bg-white/80'}`}
                  />
                ))}
              </div>

              {/* Image counter badge */}
              <div className="absolute top-3 left-3 bg-black/50 text-white text-[10px] font-bold px-2.5 py-1 rounded-full z-20 backdrop-blur-sm">
                {currentImgIdx + 1} / {allImages.length}
              </div>
              {/* Claimed Offer Badge */}
              {claimedOffer && claimedOffer.roomIds && claimedOffer.roomIds.includes(room.id) && (
                <div className="absolute top-3 right-3 bg-gradient-to-r from-red-600 to-orange-500 text-white text-xs font-bold px-3 py-1.5 rounded-full z-20 shadow-lg animate-pulse">
                  🎁 Claimed Offer: {claimedOffer.discountType === "percentage" ? `${parseFloat(claimedOffer.discountValue)}% OFF` : `€${parseFloat(claimedOffer.discountValue)} OFF`}
                </div>
              )}
            </>
          )}
        </div>
      )}

      <h3 className="text-2xl font-serif font-bold text-foreground mb-3">{room.name}</h3>
      {room.shortDesc && (
        <p className="text-sm text-muted-foreground mb-5 line-clamp-2">{room.shortDesc}</p>
      )}
      <div className="flex items-end justify-between">
        <div>
          <p className="text-[9px] font-black uppercase tracking-widest text-amber-400 mb-1">Capacity</p>
          <p className="text-sm font-bold text-muted-foreground">{room.maxGuests} Guests</p>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main component
// ─────────────────────────────────────────────────────────────────────────────
export default function BookingPage() {
  const [location, setLocation] = useLocation();
  const { toast } = useToast();

  if (typeof window !== 'undefined' && window.location.search.includes('new=1')) {
    ['stepId', 'guestCount', 'dateRange', 'roomIds', 'serviceIds', 'serviceQuantities', 'roomPackageCounts', 'priceData', 'formData', 'highlightCustom', 'matrixPrice', 'travellerAssignments', 'countryCode', 'phoneLocal'].forEach(k => {
      localStorage.removeItem(`booking_${k}`);
    });
    const url = new URL(window.location.href);
    url.searchParams.delete('new');
    window.history.replaceState({}, '', url.toString());
  }

  const loadState = (key: string, def: any) => {
    if (typeof window === 'undefined') return def;
    try {
      const val = localStorage.getItem(`booking_${key}`);
      return val ? JSON.parse(val) : def;
    } catch { return def; }
  };
  const saveState = (key: string, val: any) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(`booking_${key}`, JSON.stringify(val));
    }
  };
  const clearState = () => {
    if (typeof window !== 'undefined') {
      ['stepId', 'guestCount', 'dateRange', 'roomIds', 'serviceIds', 'serviceQuantities', 'roomPackageCounts', 'priceData', 'formData', 'highlightCustom', 'matrixPrice', 'travellerAssignments', 'countryCode', 'phoneLocal'].forEach(k => {
        localStorage.removeItem(`booking_${k}`);
      });
      localStorage.removeItem("claimedOffer");
      sessionStorage.removeItem("claimedOffer");
    }
  };

  const [stepId, setStepId] = useState<BookingStepId>(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const urlStep = sp.get('step') as BookingStepId | null;
      if (urlStep && BOOKING_FLOW.includes(urlStep)) return urlStep;
      if (sp.get('room')) return "dates";
    }
    const saved = loadState("stepId", "dates") as BookingStepId;
    return BOOKING_FLOW.includes(saved) ? saved : "dates";
  });
  const [maxReachedStepIndex, setMaxReachedStepIndex] = useState<number>(0);

  const [dir, setDir] = useState(1);

  // Booking state
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [formDataForSubmit, setFormDataForSubmit] = useState<GuestForm | null>(null);
  const [showUnavailablePopup, setShowUnavailablePopup] = useState(false);

  const [guestCount, setGuestCount] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('room')) return loadState("guestCount", 1) || 1;
    }
    return loadState("guestCount", 0);
  });
  const [dateRange, setDateRange] = useState<{ from?: Date; to?: Date }>(() => {
    const dr = loadState("dateRange", {});
    return {
      from: dr.from ? new Date(dr.from) : undefined,
      to: dr.to ? new Date(dr.to) : undefined,
    };
  });
  const [selectedRoomIds, setSelectedRoomIds] = useState<string[]>(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const urlRoom = sp.get('room');
      if (urlRoom) return [urlRoom];
    }
    return loadState("roomIds", []);
  });
  const [selectedDbServiceIds, setSelectedDbServiceIds] = useState<string[]>(() => loadState("serviceIds", []));
  const [serviceQuantities, setServiceQuantities] = useState<Record<string, number>>(() => loadState("serviceQuantities", {}));
  const [roomPackageCounts, setRoomPackageCounts] = useState<Record<string, number>>(() => loadState("roomPackageCounts", {}));
  const [expandedPkgs, setExpandedPkgs] = useState<Record<string, boolean>>({});
  const [highlightCustomizations, setHighlightCustomizations] = useState<Record<string, Record<number, number>>>(() => loadState("highlightCustom", {}));
  const [matrixPrice, setMatrixPrice] = useState<any>(() => loadState("matrixPrice", null));
  const [travellerAssignments, setTravellerAssignments] = useState<TravellerAssignment[]>(() => loadState("travellerAssignments", []));
  const [selectedCountryCode, setSelectedCountryCode] = useState<string>(() => loadState("countryCode", ""));
  const [phoneLocal, setPhoneLocal] = useState<string>(() => loadState("phoneLocal", ""));
  const [dialCode, setDialCode] = useState<string>("");

  // Sync with incoming URL search parameters (e.g., direct booking links from room cards)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    const roomParam = sp.get('room');
    const stepParam = sp.get('step') as BookingStepId | null;
    if (roomParam) {
      setSelectedRoomIds([roomParam]);
      saveState("roomIds", [roomParam]);
      if (guestCount === 0) setGuestCount(1);
    }
    if (stepParam && BOOKING_FLOW.includes(stepParam)) {
      setStepId(stepParam);
      saveState("stepId", stepParam);
    } else if (roomParam && !stepParam) {
      setStepId("dates");
      saveState("stepId", "dates");
    }
  }, [location]);


  useEffect(() => { saveState("stepId", stepId); }, [stepId]);
  useEffect(() => { saveState("guestCount", guestCount); }, [guestCount]);
  useEffect(() => { saveState("dateRange", dateRange); }, [dateRange]);
  useEffect(() => { saveState("roomIds", selectedRoomIds); }, [selectedRoomIds]);
  useEffect(() => { saveState("serviceIds", selectedDbServiceIds); }, [selectedDbServiceIds]);
  useEffect(() => { saveState("serviceQuantities", serviceQuantities); }, [serviceQuantities]);
  useEffect(() => { saveState("roomPackageCounts", roomPackageCounts); }, [roomPackageCounts]);
  useEffect(() => { saveState("highlightCustom", highlightCustomizations); }, [highlightCustomizations]);
  useEffect(() => { saveState("matrixPrice", matrixPrice); }, [matrixPrice]);
  useEffect(() => { saveState("travellerAssignments", travellerAssignments); }, [travellerAssignments]);
  useEffect(() => { saveState("countryCode", selectedCountryCode); }, [selectedCountryCode]);
  useEffect(() => { saveState("phoneLocal", phoneLocal); }, [phoneLocal]);

  const nights = dateRange.from && dateRange.to
    ? Math.round((dateRange.to.getTime() - dateRange.from.getTime()) / 86400000) : 0;

  const toStrSafe = (d: Date) => {
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  };

  const listRoomsParams: any = {};
  if (dateRange.from && dateRange.to) {
    listRoomsParams.checkIn = toStrSafe(dateRange.from);
    listRoomsParams.checkOut = toStrSafe(dateRange.to);
  }
  const { data: rooms, isLoading: roomsLoading } = useListRooms(listRoomsParams);
  const { data: allRooms, isLoading: allRoomsLoading } = useListRooms({});
  const { data: services } = useListServices();
  const { data: matrixData, isLoading: matrixLoading } = useGetMatrixPricing({
    query: {
      queryKey: getGetMatrixPricingQueryKey(),
      staleTime: 0,
      refetchOnMount: "always",
      refetchOnWindowFocus: true,
    },
  });
  const matrixPrices = useMemo(() => matrixData?.prices || [], [matrixData]);

  // Automatic Package step activation:
  // Active ONLY when at least one active main package has a configured matrix price (> 0).
  // Once rooms are selected, also requires at least one selected room to have a priced (> 0) package.
  const hasAnyPricedMatrixEntry = useMemo(() => {
    if (!Array.isArray(matrixPrices) || matrixPrices.length === 0) return false;
    const activePkgIds = new Set(
      (matrixData?.packages && matrixData.packages.length > 0
        ? matrixData.packages
        : Array.isArray(services)
          ? services.filter((s: any) => s.type === "main")
          : []
      )
        .map((p: any) => p.id)
        .filter(Boolean),
    );
    const activeRoomIds = new Set(
      (matrixData?.rooms && matrixData.rooms.length > 0
        ? matrixData.rooms
        : Array.isArray(allRooms)
          ? allRooms
          : []
      )
        .map((r: any) => r.id)
        .filter(Boolean),
    );
    return matrixPrices.some((entry: any) => {
      if (activePkgIds.size > 0 && !activePkgIds.has(entry.packageId)) return false;
      if (activeRoomIds.size > 0 && !activeRoomIds.has(entry.roomId)) return false;
      return getEffectiveMatrixPrice(entry) > 0;
    });
  }, [matrixPrices, matrixData?.packages, matrixData?.rooms, services, allRooms]);

  const hasPricedPackageForSelectedRooms = useMemo(() => {
    if (!hasAnyPricedMatrixEntry) return false;
    if (selectedRoomIds.length === 0) return true;
    const activePkgIds = new Set(
      (matrixData?.packages && matrixData.packages.length > 0
        ? matrixData.packages
        : Array.isArray(services)
          ? services.filter((s: any) => s.type === "main")
          : []
      )
        .map((p: any) => p.id)
        .filter(Boolean),
    );
    const pickedSet = new Set(selectedRoomIds);
    return matrixPrices.some((entry: any) => {
      if (!pickedSet.has(entry.roomId)) return false;
      if (activePkgIds.size > 0 && !activePkgIds.has(entry.packageId)) return false;
      return getEffectiveMatrixPrice(entry) > 0;
    });
  }, [hasAnyPricedMatrixEntry, selectedRoomIds, matrixPrices, matrixData?.packages, services]);

  const isPackageStepActive =
    hasAnyPricedMatrixEntry && hasPricedPackageForSelectedRooms;

  const activeSteps = useMemo(
    () => getActiveBookingSteps(isPackageStepActive),
    [isPackageStepActive],
  );
  const flow = useMemo(() => activeSteps.map((s) => s.id), [activeSteps]);
  const currentStepIndex = Math.max(0, flow.indexOf(stepId));
  const currentStepNumber = currentStepIndex + 1;

  // Keep maxReachedStepIndex synchronized when active steps expand (6 <-> 7) or stepId advances
  useEffect(() => {
    const idx = flow.indexOf(stepId);
    if (idx >= 0) {
      setMaxReachedStepIndex((prev) => Math.min(flow.length - 1, Math.max(prev, idx)));
    }
  }, [flow, stepId]);

  // When Package step is inactive (all package prices are 0), skip it seamlessly and clear any stale package state
  useEffect(() => {
    if (matrixLoading || isPackageStepActive) return;

    if (stepId === "package") {
      setStepId(selectedRoomIds.length > 0 ? "experiences" : "room");
    }

    if (matrixPrice !== null) {
      setMatrixPrice(null);
    }
    if (Object.keys(roomPackageCounts).length > 0) {
      setRoomPackageCounts({});
    }
    if (Array.isArray(services)) {
      const mainIds = new Set(
        services.filter((s: any) => s.type === "main").map((s: any) => s.id),
      );
      setSelectedDbServiceIds((prev) => {
        const filtered = prev.filter((id) => !mainIds.has(id));
        return filtered.length !== prev.length ? filtered : prev;
      });
      setServiceQuantities((prev) => {
        const hasMain = Object.keys(prev).some((id) => mainIds.has(id));
        if (!hasMain) return prev;
        const cleaned: Record<string, number> = {};
        for (const [id, q] of Object.entries(prev)) {
          if (!mainIds.has(id)) cleaned[id] = q;
        }
        return cleaned;
      });
    }
  }, [matrixLoading, isPackageStepActive, stepId, selectedRoomIds.length, services]);

  const claimedOffer = useMemo(() => {
    if (typeof window === 'undefined') return null;
    try {
      const val =
        sessionStorage.getItem("claimedOffer") ||
        localStorage.getItem("claimedOffer");
      return val ? JSON.parse(val) : null;
    } catch { return null; }
  }, []);

  // Helper to get effective nightly room rate (after global adjustment & claimed offer)
  const getRoomEffectiveNightly = (room: any) => {
    let rate = (room as any).adjustedPrice
      ? parseFloat((room as any).adjustedPrice)
      : parseFloat(room.basePricePerNight || "0");
    if (claimedOffer && claimedOffer.roomIds && claimedOffer.roomIds.includes(room.id)) {
      const discountVal = parseFloat(claimedOffer.discountValue || "0");
      if (claimedOffer.discountType === "fixed") {
        rate = Math.max(0, rate - discountVal);
      } else {
        rate = Math.max(0, rate - (rate * discountVal) / 100);
      }
    }
    return rate;
  };

  // Helper to get weekly matrix price for (roomId, packageId) — returns 0 if unconfigured
  const getMatrixWeeklyPrice = (roomId: string, packageId: string) => {
    const entry: any = matrixPrices.find(
      (p: any) => p.roomId === roomId && p.packageId === packageId,
    );
    return getEffectiveMatrixPrice(entry);
  };

  // Derive priceData across ALL selected rooms & per-person/per-room matrix package quantities
  const priceData = useMemo(() => {
    if (selectedRoomIds.length === 0 || !Array.isArray(allRooms)) return null;
    const pickedRooms = allRooms.filter((r) => selectedRoomIds.includes(r.id));
    if (pickedRooms.length === 0) return null;

    let totalEffectiveRoomRate = 0;
    let totalCleaningFee = 0;
    let matrixCoveredSubtotal = 0;
    let roomOnlySubtotal = 0;
    let hasAnyMatrixApplied = false;

    const mainServices = Array.isArray(services)
      ? services.filter((s: any) => s.type === "main")
      : [];
    const mainIdsSet = new Set(mainServices.map((s: any) => s.id));
    const weeks = nights / 7;

    for (const room of pickedRooms) {
      const roomNightly = getRoomEffectiveNightly(room);
      totalEffectiveRoomRate += roomNightly;
      totalCleaningFee += parseFloat(room.cleaningFee || "0");

      // Collect selected main packages & quantities for this specific room
      const roomEntries: { pkgId: string; qty: number; mWeekly: number }[] = [];
      if (nights >= 7) {
        for (const [k, rawQty] of Object.entries(roomPackageCounts)) {
          const [rId, pId] = k.split("::");
          if (rId === room.id && pId && mainIdsSet.has(pId) && rawQty > 0) {
            roomEntries.push({
              pkgId: pId,
              qty: rawQty,
              mWeekly: getMatrixWeeklyPrice(room.id, pId),
            });
          }
        }
      }

      const hasPricedMatrixForRoom = roomEntries.some((e) => e.mWeekly > 0);

      if (hasPricedMatrixForRoom) {
        // Matrix price is configured (> 0) for this room: replace room base rate with matrix package rate
        hasAnyMatrixApplied = true;
        for (const entry of roomEntries) {
          if (entry.mWeekly > 0) {
            matrixCoveredSubtotal += entry.mWeekly * weeks * entry.qty;
          }
        }
      } else {
        // Either Room Only OR matrix price is not yet arranged (0):
        // Keep the room's nightly rate completely unchanged and do NOT add standalone package price.
        roomOnlySubtotal += roomNightly * nights;
      }
    }

    const combinedStaySubtotal = roomOnlySubtotal + matrixCoveredSubtotal;
    const effectiveNightlyDisplay =
      nights > 0 ? combinedStaySubtotal / nights : totalEffectiveRoomRate;

    return {
      available: true,
      roomRatePerNight: effectiveNightlyDisplay.toString(),
      originalRoomRatePerNight: null,
      roomSubtotal: combinedStaySubtotal.toString(),
      cleaningFee: totalCleaningFee.toString(),
      isMatrixBooking: hasAnyMatrixApplied,
    };
  }, [
    allRooms,
    selectedRoomIds,
    matrixPrices,
    roomPackageCounts,
    selectedDbServiceIds,
    serviceQuantities,
    services,
    guestCount,
    nights,
    claimedOffer,
  ]);
  const checkAvail = useCheckAvailabilityAndPrice();
  const createBook = useCreateBooking();

  const minNights = 2;

  const computedTotal = (() => {
    if (!priceData) return "0.00";
    // priceData.roomSubtotal already includes room rates + all main packages (matrix or fallback)
    let t = parseFloat(priceData.roomSubtotal) + parseFloat(priceData.cleaningFee || "0");
    if (Array.isArray(services)) {
      for (const svcId of selectedDbServiceIds) {
        const svc = services.find((s) => s.id === svcId);
        // Main packages are already accurately accounted for in priceData.roomSubtotal
        if (svc && (svc as any).type !== "main") {
          const price = parseFloat((svc as any).adjustedPrice || svc.basePrice || "0");
          let qty = 1;
          if (serviceQuantities && typeof serviceQuantities[svcId] === "number") {
            qty = serviceQuantities[svcId];
          } else if (svc.unit === "per_person") {
            qty = Math.max(1, guestCount);
          } else if (svc.unit === "per_day") {
            qty = Math.max(1, nights);
          }
          t += price * qty;
        }
      }
    }
    return t.toFixed(2);
  })();

  const form = useForm<GuestForm>({
    resolver: zodResolver(guestSchema),
    defaultValues: loadState("formData", {
      guestFullName: "", guestEmail: "", guestPhone: "",
      guestNationality: "", specialRequests: "",
      paymentMethod: "bank_transfer", agreeTerms: undefined,
      airportPickup: false, airportDrop: false, bringingSurfboard: false,
      flightNumber: "", flightDate: "", flightTime: "",
    }),
  });

  useEffect(() => {
    const subscription = form.watch((value) => {
      saveState("formData", value);
    });
    return () => subscription.unsubscribe();
  }, [form.watch]);

  const watchPickup = form.watch("airportPickup");
  const watchDrop = form.watch("airportDrop");
  const watchSurfboard = form.watch("bringingSurfboard");


  // ── Dynamic airport pricing from API ─────────────────────────────────────
  const { data: airportPricingData } = useGetAirportPricing({
    query: { queryKey: getGetAirportPricingQueryKey(), staleTime: 60_000 },
  });
  const apData = airportPricingData ?? DEFAULT_AIRPORT_PRICING;
  const apThreshold = Number(apData.groupThreshold) || 4;
  const isGroupRate = guestCount >= apThreshold;
  const ap = {
    pickup: parseFloat(isGroupRate ? apData.pickupPriceGroup : apData.pickupPrice),
    drop: parseFloat(isGroupRate ? apData.dropPriceGroup : apData.dropPrice),
  };
  const airportTotal = (watchPickup ? ap.pickup : 0) + (watchDrop ? ap.drop : 0);

  // Grand total = room + packages + experiences + airport transfer
  const grandTotal = priceData
    ? (parseFloat(String(computedTotal)) + airportTotal).toFixed(2)
    : "0.00";

  const selectedRooms = Array.isArray(allRooms) ? allRooms.filter(r => selectedRoomIds.includes(r.id)) : [];

  // Max guest capacity is the sum of maxGuests across all selected rooms
  const maxGuestCapacity = selectedRooms.length > 0
    ? selectedRooms.reduce((sum, r) => sum + (r.maxGuests || 2), 0)
    : 50;

  const [showMaxGuestWarn, setShowMaxGuestWarn] = useState(false);

  // ── Navigation helpers ─────────────────────────────────────────────────────
  function goToStep(id: BookingStepId) {
    const targetId: BookingStepId =
      id === "package" && !isPackageStepActive ? "experiences" : id;
    const nextIdx = flow.indexOf(targetId);
    const currIdx = flow.indexOf(stepId);
    setDir(nextIdx >= currIdx ? 1 : -1);
    setStepId(targetId);
    if (nextIdx >= 0) {
      setMaxReachedStepIndex((prev) => Math.max(prev, nextIdx));
    }
  }

  function fmt(d?: Date) {
    return d?.toLocaleDateString("en-GB", { day: "numeric", month: "short" }) ?? "";
  }
  function toStr(d: Date) { return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }

  // ── Toggle helpers ─────────────────────────────────────────────────────────
  function toggleService(id: string) {
    setSelectedDbServiceIds(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id]);
  }

  function getServiceCustomizations() {
    const customizations: Record<string, { extraLessons: number, extraSessions: number }> = {};
    if (Array.isArray(services)) {
      Object.entries(highlightCustomizations).forEach(([pkgId, overrides]) => {
        const svc = services.find(s => s.id === pkgId);
        if (svc && svc.highlights) {
          let extraLessons = 0;
          let extraSessions = 0;
          Object.entries(overrides).forEach(([indexStr, newCount]) => {
            const i = parseInt(indexStr);
            const hl = svc.highlights![i];
            if (hl) {
              const _lNum = hl.match(/^(\d+)\s+(.+)/);
              const _eNum = !_lNum ? hl.match(/^(.+?)\s(\d+)\s(.+)/) : null;
              const isLesson = /(lesson)/i.test(hl);
              const isSession = /(session|class)/i.test(hl);
              const _orig = _lNum ? parseInt(_lNum[1]) : _eNum ? parseInt(_eNum[2]) : (isLesson || isSession ? 1 : null);
              if (_orig !== null) {
                const diff = newCount - _orig;
                if (diff > 0) {
                  if (isLesson) {
                    extraLessons += diff;
                  } else if (isSession) {
                    extraSessions += diff;
                  }
                }
              }
            }
          });
          if (extraLessons > 0 || extraSessions > 0) {
            customizations[pkgId] = { extraLessons, extraSessions };
          }
        }
      });
    }
    return customizations;
  }

  // ── Auto-clear airport transfers when guest count exceeds 3 ─────────────
  useEffect(() => {
    if (guestCount > 3) {
      form.setValue("airportPickup", false);
      form.setValue("airportDrop", false);
    }
  }, [guestCount]);

  // Enforce 7+ nights rule: clear main packages if stay is under 7 nights
  useEffect(() => {
    if (nights > 0 && nights < 7 && Array.isArray(services)) {
      const mainIds = new Set(
        services.filter((s: any) => s.type === "main").map((s: any) => s.id),
      );
      setSelectedDbServiceIds((prev) => {
        const filtered = prev.filter((id) => !mainIds.has(id));
        return filtered.length !== prev.length ? filtered : prev;
      });
      setMatrixPrice(null);
      setRoomPackageCounts({});
    }
  }, [nights, services]);

  // Keep roomPackageCounts valid if selected rooms or guestCount shrinks
  useEffect(() => {
    if (Object.keys(roomPackageCounts).length === 0) return;
    const validRoomIds = new Set(selectedRoomIds);
    const nextCounts: Record<string, number> = {};
    let total = 0;
    let changed = false;

    for (const [k, rawQty] of Object.entries(roomPackageCounts)) {
      const [rId] = k.split("::");
      if (!validRoomIds.has(rId) || rawQty <= 0) {
        changed = true;
        continue;
      }
      const allowed = Math.max(0, Math.min(rawQty, Math.max(0, guestCount) - total));
      if (allowed > 0) {
        nextCounts[k] = allowed;
        total += allowed;
      }
      if (allowed !== rawQty) changed = true;
    }

    if (changed) {
      setRoomPackageCounts(nextCounts);
      if (Array.isArray(services)) {
        const mainIds = new Set(
          services.filter((s: any) => s.type === "main").map((s: any) => s.id),
        );
        const pkgTotals: Record<string, number> = {};
        for (const [k, qty] of Object.entries(nextCounts)) {
          const [, pId] = k.split("::");
          if (pId && qty > 0) pkgTotals[pId] = (pkgTotals[pId] || 0) + qty;
        }
        setSelectedDbServiceIds((prev) => [
          ...prev.filter((id) => !mainIds.has(id)),
          ...Object.keys(pkgTotals),
        ]);
        setServiceQuantities((prev) => {
          const cleaned: Record<string, number> = {};
          for (const [id, q] of Object.entries(prev)) {
            if (!mainIds.has(id)) cleaned[id] = q;
          }
          return { ...cleaned, ...pkgTotals };
        });
      }
    }
  }, [selectedRoomIds.join(","), guestCount]);

  // Sync per-traveller assignments per room from roomPackageCounts
  const roomPkgSignature = useMemo(() => {
    if (nights < 7) return "";
    return Object.entries(roomPackageCounts)
      .filter(([, q]) => q > 0)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, q]) => `${k}=${q}`)
      .join("|");
  }, [roomPackageCounts, nights]);

  useEffect(() => {
    if (guestCount <= 0 || selectedRooms.length === 0) {
      if (travellerAssignments.length > 0) setTravellerAssignments([]);
      return;
    }

    const selectedMainIds =
      Array.isArray(services) && nights >= 7
        ? selectedDbServiceIds.filter((id) => {
          const svc = services.find((s: any) => s.id === id);
          return svc && (svc as any).type === "main";
        })
        : [];

    setTravellerAssignments((prev) => {
      const next: TravellerAssignment[] = [];
      let assigned = 0;

      for (const room of selectedRooms) {
        const cap = Math.max(1, room.maxGuests || 1);
        const take = Math.min(cap, guestCount - assigned);

        // Each room selects 1 package, which applies to all travellers staying in that room
        let roomPkgId = "";
        if (nights >= 7) {
          for (const [k, qty] of Object.entries(roomPackageCounts)) {
            const [rId, pId] = k.split("::");
            if (rId === room.id && qty > 0 && selectedMainIds.includes(pId)) {
              roomPkgId = pId;
              break;
            }
          }
        }

        for (let slot = 0; slot < take; slot++) {
          const id = `${room.id}-${slot}`;
          const existing = prev.find((p) => p.id === id);
          const resolvedPkgId = nights >= 7 ? roomPkgId : "";

          next.push({
            id,
            roomId: room.id,
            roomName: room.name || "Room",
            slotIndex: assigned,
            packageId: resolvedPkgId,
            firstName: existing?.firstName || "",
            lastName: existing?.lastName || "",
            surfLevel: existing?.surfLevel || "",
          });
          assigned++;
        }
        if (assigned >= guestCount) break;
      }
      return next;
    });
  }, [guestCount, selectedRoomIds.join(","), roomPkgSignature, nights, selectedRooms.length]);

  // Sync Country & Phone fields into React Hook Form
  useEffect(() => {
    if (selectedCountryCode) {
      const found = COUNTRIES.find((c) => c.code === selectedCountryCode);
      if (found) {
        form.setValue("guestNationality", found.name, { shouldValidate: true });
        if (!dialCode) setDialCode(found.dialCode);
      }
    }
  }, [selectedCountryCode]);

  useEffect(() => {
    const cleanLocal = phoneLocal.trim();
    const combined = cleanLocal ? `${dialCode} ${cleanLocal}`.trim() : "";
    form.setValue("guestPhone", combined, { shouldValidate: combined.length > 0 });
  }, [dialCode, phoneLocal]);

  // Keep selectedRooms valid when guestCount is changed (including downgrading travellers count)
  const handleGuestCountChange = (nextCount: number) => {
    setGuestCount(nextCount);
    if (nextCount === 0) {
      setSelectedRoomIds([]);
      return;
    }
    if (nextCount < guestCount && Array.isArray(allRooms)) {
      // Drop any selected rooms whose capacity exceeds the downgraded traveller count
      // or excess rooms once capacity already covers nextCount
      setSelectedRoomIds((prev) => {
        const kept: string[] = [];
        let covered = 0;
        for (const rId of prev) {
          const room = allRooms.find((r) => r.id === rId);
          if (!room) continue;
          const cap = room.maxGuests || 1;
          if (cap > nextCount) continue;
          if (covered >= nextCount) continue;
          kept.push(rId);
          covered += cap;
        }
        return kept;
      });
    }
    setShowMaxGuestWarn(false);
  };

  const handleToggleRoom = (roomId: string) => {
    setSelectedRoomIds((prev) =>
      prev.includes(roomId) ? prev.filter((id) => id !== roomId) : [...prev, roomId],
    );
  };

  // Select or remove the single package for a specific room (1 package per room)
  const handleSelectRoomPackage = (roomId: string, pkgId: string | null) => {
    if (nights < 7 || !Array.isArray(services) || !isPackageStepActive) return;
    if (pkgId && getMatrixWeeklyPrice(roomId, pkgId) <= 0) return;

    const updatedCounts: Record<string, number> = {};
    for (const [k, q] of Object.entries(roomPackageCounts)) {
      if (!k.startsWith(`${roomId}::`) && q > 0) {
        updatedCounts[k] = q;
      }
    }
    if (pkgId) {
      updatedCounts[`${roomId}::${pkgId}`] = 1;
    }

    setRoomPackageCounts(updatedCounts);

    // Sync selectedDbServiceIds and serviceQuantities for main packages (count = number of rooms using each package)
    const mainIds = new Set(
      services.filter((s: any) => s.type === "main").map((s: any) => s.id),
    );
    const pkgTotals: Record<string, number> = {};
    for (const [k, qty] of Object.entries(updatedCounts)) {
      const [, pId] = k.split("::");
      if (pId && qty > 0) pkgTotals[pId] = (pkgTotals[pId] || 0) + qty;
    }

    setSelectedDbServiceIds((prev) => [
      ...prev.filter((id) => !mainIds.has(id)),
      ...Object.keys(pkgTotals),
    ]);
    setServiceQuantities((prev) => {
      const cleaned: Record<string, number> = {};
      for (const [id, q] of Object.entries(prev)) {
        if (!mainIds.has(id)) cleaned[id] = q;
      }
      return { ...cleaned, ...pkgTotals };
    });

    // Sync legacy matrixPrice metadata ONLY if a configured matrix rate (> 0) exists
    const firstPkgId = Object.keys(pkgTotals)[0];
    if (firstPkgId && selectedRooms.length > 0) {
      const val = getMatrixWeeklyPrice(selectedRooms[0].id, firstPkgId);
      if (val > 0) {
        const pkg = services.find((s: any) => s.id === firstPkgId);
        setMatrixPrice({
          roomId: selectedRooms[0].id,
          packageId: firstPkgId,
          dailyPrice: String(val),
          packageName: pkg?.name || "",
          roomName: selectedRooms[0].name || "",
        });
      } else {
        setMatrixPrice(null);
      }
    } else {
      setMatrixPrice(null);
    }
  };

  // ── Submit ─────────────────────────────────────────────────────────────────
  function onPreSubmit(data: GuestForm) {
    setFormDataForSubmit(data);
    setIsConfirmOpen(true);
  }

  async function executeBooking() {
    if (!formDataForSubmit) return;
    const data = formDataForSubmit;
    if (selectedRoomIds.length === 0 || !dateRange.from || !dateRange.to) return;
    const lines: string[] = [];
    const flightDetailsObj = data.airportPickup ? {
      flightNumber: data.flightNumber,
      flightDate: data.flightDate,
      flightTime: data.flightTime,
      bringingSurfboard: data.bringingSurfboard
    } : null;
    const flightDetailsStr = flightDetailsObj ? JSON.stringify(flightDetailsObj) : null;

    // Include highlight customizations (lessons/sessions adjustments)
    Object.entries(highlightCustomizations).forEach(([pkgId, overrides]) => {
      const pkg = Array.isArray(services) ? services.find((s: any) => s.id === pkgId) : null;
      if (!pkg || !pkg.highlights) return;
      const customLines: string[] = [];
      Object.entries(overrides).forEach(([idxStr, newCount]) => {
        const hlIdx = parseInt(idxStr);
        const originalHl = pkg.highlights![hlIdx];
        if (!originalHl) return;
        const _lNum = originalHl.match(/^(\d+)\s+(.+)/);
        const _eNum = !_lNum ? originalHl.match(/^(.+?)\s(\d+)\s(.+)/) : null;
        const isLesson = /(lesson)/i.test(originalHl);
        const isSession = /(session|class)/i.test(originalHl);
        const originalCount = _lNum ? parseInt(_lNum[1]) : _eNum ? parseInt(_eNum[2]) : (isLesson || isSession ? 1 : null);

        if (originalCount !== null && newCount !== originalCount) {
          const restText = _lNum ? _lNum[2] : _eNum ? _eNum[3] : originalHl;
          const prefix = _eNum ? _eNum[1] + " " : "";
          customLines.push(`  ${originalHl} → ${prefix}${newCount} ${restText}`);
        }
      });
      if (customLines.length > 0) {
        lines.push(`[Package Customization: ${pkg.name}]`);
        customLines.forEach(l => lines.push(l));
      }
    });

    let sr = data.specialRequests || "";
    const filledTravellers = travellerAssignments.filter(
      (t) =>
        Boolean(t.packageId) &&
        (t.firstName.trim().length > 0 ||
          t.lastName.trim().length > 0 ||
          t.surfLevel.trim().length > 0),
    );
    if (filledTravellers.length > 0) {
      const travellerLines = filledTravellers.map((t, idx) => {
        const pkgObj = Array.isArray(services)
          ? services.find((s: any) => s.id === t.packageId)
          : null;
        const pkgLabel = pkgObj ? pkgObj.name : "Package";
        return `  Traveller ${idx + 1} (${t.roomName}): ${t.firstName.trim()} ${t.lastName.trim()} | Package: ${pkgLabel} | Surf Level: ${t.surfLevel}`;
      });
      sr = `[Traveller Assignments]\n${travellerLines.join("\n")}` + (sr ? "\n" + sr : "");
    }
    if (lines.length) sr = lines.join("\n") + (sr ? "\n" + sr : "");

    // Append claimed offer tag so confirmation/admin pages can parse and display it
    if (claimedOffer && claimedOffer.roomIds && selectedRoomIds.some((id: string) => claimedOffer.roomIds.includes(id))) {
      const offerTag = `[Claimed Offer: ${JSON.stringify({
        title: claimedOffer.title,
        discountType: claimedOffer.discountType,
        discountValue: claimedOffer.discountValue,
      })}]`;
      sr = offerTag + (sr ? "\n" + sr : "");
    }
    try {
      const bk = await createBook.mutateAsync({
        data: {
          ...data, specialRequests: sr,
          airportPickupPrice: data.airportPickup ? ap.pickup : 0,
          airportDropPrice: data.airportDrop ? ap.drop : 0,
          flightDetails: flightDetailsStr,
          roomId: selectedRoomIds[0],
          roomIds: selectedRoomIds,
          checkIn: toStr(dateRange.from), checkOut: toStr(dateRange.to),
          guestCount, serviceIds: selectedDbServiceIds,
          serviceQuantities,
          serviceCustomizations: getServiceCustomizations(),
          isMatrixBooking: !!matrixPrice,
        } as any,
      });

      // Dispatch EmailJS booking notification to hotel owner inbox and wait (bounded) before redirect
      const formatEur = (value: number) => `EUR ${value.toFixed(2)}`;
      const roomNames = selectedRooms.map((r) => r.name).join(", ");
      const parsedFinalTotal =
        parseFloat(String((bk as any).totalAmount || grandTotal || "0")) || 0;
      const finalTotal = formatEur(parsedFinalTotal);
      const calculatedPricePerNight =
        nights > 0 ? formatEur(parsedFinalTotal / nights) : finalTotal;
      const resolvedPhone =
        data.guestPhone?.trim() ||
        (dialCode && phoneLocal.trim() ? `${dialCode} ${phoneLocal.trim()}` : "Not provided");
      const resolvedCountry =
        data.guestNationality?.trim() ||
        COUNTRIES.find((c) => c.code === selectedCountryCode)?.name ||
        "Not specified";
      const resolvedPaymentMethod =
        data.paymentMethod === "online_card"
          ? "Card Payment"
          : data.paymentMethod === "cash"
            ? "Pay at Property (Cash)"
            : "Bank Transfer (to be arranged on confirmation)";

      const mainServicesList = Array.isArray(services)
        ? services.filter((s: any) => s.type === "main")
        : [];
      const mainIdsSet = new Set(mainServicesList.map((s: any) => s.id));
      const stayWeeks = nights / 7;

      // 1. Per-room breakdown with accurate individual rates
      const roomsSummaryLines: string[] = [];
      const packageSummaryLines: string[] = [];

      for (const room of selectedRooms) {
        const roomPkgEntries: { pkgId: string; qty: number; mWeekly: number }[] = [];
        if (nights >= 7) {
          for (const [k, rawQty] of Object.entries(roomPackageCounts)) {
            const [rId, pId] = k.split("::");
            if (rId === room.id && pId && mainIdsSet.has(pId) && rawQty > 0) {
              roomPkgEntries.push({
                pkgId: pId,
                qty: rawQty,
                mWeekly: getMatrixWeeklyPrice(room.id, pId),
              });
            }
          }
        }

        const pricedEntries = roomPkgEntries.filter((e) => e.mWeekly > 0);
        if (pricedEntries.length > 0) {
          for (const entry of pricedEntries) {
            const pkgObj = mainServicesList.find((s: any) => s.id === entry.pkgId);
            const pkgName = pkgObj?.name || "Package";
            const lineTotal = entry.mWeekly * stayWeeks * entry.qty;
            roomsSummaryLines.push(
              `- ${room.name} (${pkgName}${entry.qty > 1 ? ` x${entry.qty}` : ""}) - ${formatEur(lineTotal)} (${formatEur(entry.mWeekly)}/week)`,
            );
            packageSummaryLines.push(
              `- ${room.name}: ${pkgName}${entry.qty > 1 ? ` (x${entry.qty})` : ""}`,
            );
          }
        } else {
          const roomNightly = getRoomEffectiveNightly(room);
          const roomLineTotal = roomNightly * nights;
          const cap = room.maxGuests || 1;
          roomsSummaryLines.push(
            `- ${room.name} (Up to ${cap} guest${cap > 1 ? "s" : ""}) - ${formatEur(roomLineTotal)} (${formatEur(roomNightly)}/night x ${nights} night${nights > 1 ? "s" : ""})`,
          );
          for (const entry of roomPkgEntries) {
            const pkgObj = mainServicesList.find((s: any) => s.id === entry.pkgId);
            if (pkgObj) {
              packageSummaryLines.push(
                `- ${room.name}: ${pkgObj.name}${entry.qty > 1 ? ` (x${entry.qty})` : ""}`,
              );
            }
          }
        }
      }

      if (lines.length > 0) {
        lines.forEach((l) => packageSummaryLines.push(l.replace(/^\[|\]$/g, "")));
      }
      if (filledTravellers.length > 0) {
        filledTravellers.forEach((t, idx) => {
          const pkgObj = Array.isArray(services)
            ? services.find((s: any) => s.id === t.packageId)
            : null;
          const pkgLabel = pkgObj ? pkgObj.name : "Package";
          packageSummaryLines.push(
            `- Traveller ${idx + 1} (${t.roomName}): ${t.firstName.trim()} ${t.lastName.trim()} | Package: ${pkgLabel} | Surf Level: ${t.surfLevel || "Not specified"}`,
          );
        });
      }

      // 2. Experiences / Optional add-ons with exact quantities and line totals
      const addonSummaryLines: string[] = [];
      let addonsSubtotalNum = 0;
      if (Array.isArray(services) && selectedDbServiceIds.length > 0) {
        for (const svcId of selectedDbServiceIds) {
          const svc = services.find((s: any) => s.id === svcId);
          if (svc && (svc as any).type !== "main") {
            const unitPrice = parseFloat((svc as any).adjustedPrice || svc.basePrice || "0") || 0;
            let qty = 1;
            if (serviceQuantities && typeof serviceQuantities[svcId] === "number") {
              qty = serviceQuantities[svcId];
            } else if (svc.unit === "per_person") {
              qty = Math.max(1, guestCount);
            } else if (svc.unit === "per_day") {
              qty = Math.max(1, nights);
            }
            const lineTotal = unitPrice * qty;
            addonsSubtotalNum += lineTotal;
            addonSummaryLines.push(
              `- ${svc.name} (x${qty} @ ${formatEur(unitPrice)}) - ${formatEur(lineTotal)}`,
            );
          }
        }
      }

      // 3. Airport transfer & flight details
      const airportSummaryLines: string[] = [];
      if (data.airportPickup) {
        airportSummaryLines.push(`Pick-up: Included (${formatEur(ap.pickup)})`);
      }
      if (data.airportDrop) {
        airportSummaryLines.push(`Drop-off: Included (${formatEur(ap.drop)})`);
      }
      if (data.airportPickup || data.airportDrop) {
        if (data.flightNumber) {
          const flightMeta = [
            `Flight ${data.flightNumber}`,
            data.flightDate ? `Date: ${data.flightDate}` : "",
            data.flightTime ? `Time: ${data.flightTime}` : "",
          ]
            .filter(Boolean)
            .join(" | ");
          airportSummaryLines.push(flightMeta);
        }
        airportSummaryLines.push(
          `Surfboard Luggage: ${data.bringingSurfboard ? "Yes" : "No"}`,
        );
      }

      // 4. Special offer / discount applied
      const hasApplicableOffer =
        claimedOffer &&
        claimedOffer.roomIds &&
        selectedRoomIds.some((id: string) => claimedOffer.roomIds.includes(id));
      const offerSummaryText = hasApplicableOffer
        ? `${claimedOffer.title} (${
            claimedOffer.discountType === "fixed"
              ? `EUR ${claimedOffer.discountValue} off per night`
              : `${claimedOffer.discountValue}% discount`
          })`
        : "None";

      const roomSubtotalNum = parseFloat(priceData?.roomSubtotal || "0") || 0;
      const cleaningFeeNum = parseFloat(priceData?.cleaningFee || "0") || 0;
      const pureGuestRequests = (data.specialRequests || "").trim() || "None";

      await Promise.race([
        sendBookingNotification({
          reference: (bk as any).reference || "PENDING",
          guestFullName: data.guestFullName,
          guestEmail: data.guestEmail,
          guestPhone: resolvedPhone,
          guestCountry: resolvedCountry,
          paymentMethod: resolvedPaymentMethod,
          roomName: roomNames || "Selected Room",
          roomsSummary: roomsSummaryLines.join("\n") || roomNames || "Selected Room",
          packagesSummary:
            packageSummaryLines.join("\n") || "Room Only (No main package selected)",
          addonsSummary: addonSummaryLines.join("\n") || "None selected",
          airportSummary: airportSummaryLines.join("\n") || "Not requested",
          offerSummary: offerSummaryText,
          checkIn: toStr(dateRange.from),
          checkOut: toStr(dateRange.to),
          nights,
          guestCount,
          roomSubtotal: formatEur(roomSubtotalNum),
          addonsSubtotal: formatEur(addonsSubtotalNum),
          airportSubtotal: formatEur(airportTotal),
          cleaningFee: formatEur(cleaningFeeNum),
          totalPrice: finalTotal,
          pricePerNight: calculatedPricePerNight,
          specialRequests: pureGuestRequests,
        }),
        new Promise((resolve) => setTimeout(resolve, 6000)),
      ]);

      clearState();
      setLocation(`/book/confirmation?ref=${(bk as any).reference}`);
    } catch {
      toast({ variant: "destructive", title: "Booking failed", description: "Please try again." });
    } finally {
      setIsConfirmOpen(false);
    }
  }

  const packages = useMemo(
    () =>
      Array.isArray(services)
        ? services.filter((s: any) => s.type === "main").slice(0, 3)
        : [],
    [services],
  );
  const experiences = useMemo(
    () =>
      Array.isArray(services)
        ? services.filter(
          (s: any) =>
            (s.type === "optional" && !s.category?.toLowerCase().includes("package")) ||
            (s.type !== "main" && s.type !== "optional" && s.category?.toLowerCase() !== "package"),
        )
        : [],
    [services],
  );

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <BookingFloatingNavbar
        currentStepId={stepId}
        steps={activeSteps}
        isPackageStepActive={isPackageStepActive}
      />

      {/* ── MAIN CONTENT ────────────────────────────────────────────────── */}
      <main className="flex-1 pt-24 sm:pt-28 pb-28 sm:pb-32 px-4">
        <div className="container mx-auto">
          <div className="w-full max-w-6xl mx-auto bg-white/95 backdrop-blur-3xl rounded-[2.5rem] shadow-[0_20px_60px_-15px_rgba(11,61,94,0.07)] border border-slate-200/70 p-5 sm:p-8 md:p-10 relative min-h-[60vh] flex flex-col justify-center">
            <Form {...form}>
              <AnimatePresence mode="wait" custom={dir}>

                {/* ══════════════════════════════════════════════════════════════
                STEP 1 — Dates Selection
            ══════════════════════════════════════════════════════════════ */}
                {stepId === "dates" && (
                  <motion.div
                    key="dates" custom={dir} variants={slide}
                    initial="enter" animate="center" exit="exit"
                    className="w-full"
                  >
                    <DatesStep
                      dateRange={dateRange}
                      onSelectRange={setDateRange}
                      nights={nights}
                      minNights={minNights}
                      isPackageStepActive={isPackageStepActive}
                      requiresMainPackageMin={
                        isPackageStepActive && Boolean(matrixPrice?.packageId)
                      }
                      selectedPackageName={
                        isPackageStepActive ? matrixPrice?.packageName : undefined
                      }
                      onClearPackage={() => {
                        setMatrixPrice(null);
                        setRoomPackageCounts({});
                        if (Array.isArray(services)) {
                          const mainIds = new Set(
                            services
                              .filter((s: any) => s.type === "main")
                              .map((s: any) => s.id),
                          );
                          setSelectedDbServiceIds((prev) =>
                            prev.filter((id) => !mainIds.has(id)),
                          );
                          setServiceQuantities((prev) => {
                            const cleaned: Record<string, number> = {};
                            for (const [id, q] of Object.entries(prev)) {
                              if (!mainIds.has(id)) cleaned[id] = q;
                            }
                            return cleaned;
                          });
                        }
                      }}
                      onContinue={() => goToStep("room")}
                    />
                  </motion.div>
                )}

                {/* ══════════════════════════════════════════════════════════════
                STEP 2 — Travellers & Room Selection
            ══════════════════════════════════════════════════════════════ */}
                {stepId === "room" && (
                  <motion.div
                    key="room" custom={dir} variants={slide}
                    initial="enter" animate="center" exit="exit"
                    className="w-full"
                  >
                    <RoomStep
                      guestCount={guestCount}
                      onChangeGuestCount={handleGuestCountChange}
                      rooms={Array.isArray(allRooms) ? allRooms : []}
                      isLoading={allRoomsLoading}
                      selectedRoomIds={selectedRoomIds}
                      onToggleRoom={handleToggleRoom}
                      onRemoveRoom={(id) => setSelectedRoomIds((prev) => prev.filter((x) => x !== id))}
                      dateRange={dateRange}
                      nights={nights}
                      totalAmount={String(computedTotal)}
                      claimedOffer={claimedOffer}
                      nextStepLabel={
                        isPackageStepActive
                          ? "Continue to Package Selection"
                          : "Continue to Experiences"
                      }
                      onBack={() => goToStep("dates")}
                      onContinue={() =>
                        goToStep(isPackageStepActive ? "package" : "experiences")
                      }
                    />
                  </motion.div>
                )}

                {/* ══════════════════════════════════════════════════════════════
                STEP 3 — Main Packages (Auto-Activated when Matrix Prices > 0)
            ══════════════════════════════════════════════════════════════ */}
                {isPackageStepActive && stepId === "package" && (
                  <motion.div
                    key="package" custom={dir} variants={slide}
                    initial="enter" animate="center" exit="exit"
                    className="w-full"
                  >
                    <PackageStep
                      stepNumber={currentStepNumber}
                      packages={packages}
                      matrixPrices={matrixPrices}
                      selectedServiceIds={selectedDbServiceIds}
                      serviceQuantities={serviceQuantities}
                      roomPackageCounts={roomPackageCounts}
                      onSelectRoomPackage={handleSelectRoomPackage}
                      nights={nights}
                      dateRange={dateRange}
                      selectedRooms={selectedRooms}
                      guestCount={guestCount}
                      totalAmount={String(computedTotal)}
                      onChangeDates={() => goToStep("dates")}
                      onBack={() => goToStep("room")}
                      onContinue={() => goToStep("experiences")}
                    />
                  </motion.div>
                )}

                {/* ══════════════════════════════════════════════════════════════
                Add-On Experiences
            ══════════════════════════════════════════════════════════════ */}
                {stepId === "experiences" && (
                  <motion.div
                    key="experiences" custom={dir} variants={slide}
                    initial="enter" animate="center" exit="exit"
                    className="w-full max-w-6xl mx-auto"
                  >
                    <div className="text-center mb-8">
                      <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#1A6B8A] mb-2">
                        — BOOKING · STEP {currentStepNumber} —
                      </p>
                      <h1 className="text-3xl sm:text-4xl font-serif font-black text-[#0B3D5E] tracking-tight">
                        Add-On Experiences
                      </h1>
                      <div className="w-10 h-1 rounded-full bg-gradient-to-r from-[#1A6B8A] to-[#4BBCCC] mx-auto mt-3 mb-3" />
                      <p className="text-sm text-slate-500 max-w-md mx-auto">
                        Enhance your stay with surf lessons, yoga, and island adventures — all optional.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                      {/* Left: Add-On Experiences Only */}
                      <div className="lg:col-span-8">
                        {experiences.length === 0 ? (
                          <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center">
                            <Compass className="w-8 h-8 text-[#1A6B8A] mx-auto mb-3" />
                            <p className="text-sm font-bold text-[#0B3D5E]">
                              No add-on experiences available right now.
                            </p>
                            <p className="text-xs text-slate-500 mt-1">
                              {isPackageStepActive
                                ? "Continue to the next step to match travellers."
                                : "Continue to review your booking summary."}
                            </p>
                          </div>
                        ) : (
                          <div className="grid sm:grid-cols-2 gap-4">
                            {experiences.map((exp, idx) => {
                              const isSel = selectedDbServiceIds.includes(exp.id);
                              const unitPrice = parseFloat(
                                (exp as any).adjustedPrice || exp.basePrice || "0",
                              );
                              const defaultQty =
                                exp.unit === "per_person"
                                  ? Math.max(1, guestCount)
                                  : exp.unit === "per_day"
                                    ? Math.max(1, nights)
                                    : 1;
                              const qty = serviceQuantities[exp.id] ?? defaultQty;
                              const unitSuffix =
                                exp.unit === "per_person"
                                  ? "/ person"
                                  : exp.unit === "per_day"
                                    ? "/ day"
                                    : "flat rate";

                              return (
                                <div
                                  key={exp.id}
                                  onClick={() => toggleService(exp.id)}
                                  role="button"
                                  tabIndex={0}
                                  className={`group text-left rounded-2xl border-2 transition-all duration-200 relative overflow-hidden flex flex-col cursor-pointer p-5 ${isSel
                                    ? "border-[#0B3D5E] bg-[#F4FBFD] shadow-[0_14px_34px_rgba(11,61,94,0.15)] ring-2 ring-[#4BBCCC]/35"
                                    : "border-[#1A6B8A]/25 bg-white hover:border-[#1A6B8A] shadow-[0_6px_22px_rgba(11,61,94,0.06)] hover:shadow-[0_14px_30px_rgba(11,61,94,0.12)]"
                                    }`}
                                >
                                  <div className="flex items-start justify-between gap-3 mb-3.5">
                                    <div
                                      className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${isSel
                                        ? "bg-[#0B3D5E] text-white border-[#0B3D5E]"
                                        : "bg-[#E8F8FA] text-[#0B3D5E] border-[#4BBCCC]/40"
                                        }`}
                                    >
                                      <Compass className="w-5 h-5" />
                                    </div>

                                    <div className="text-right">
                                      <span className="inline-flex items-baseline gap-1 px-3 py-1 rounded-full bg-[#E8F8FA] border border-[#1A6B8A]/25 text-[#0B3D5E] text-xs font-black">
                                        €{unitPrice.toFixed(0)}
                                        <span className="text-[10px] font-bold text-[#1A6B8A]">
                                          {unitSuffix}
                                        </span>
                                      </span>
                                    </div>
                                  </div>

                                  <h3 className="text-lg font-serif font-extrabold text-[#0B3D5E] mb-2 leading-snug tracking-tight">
                                    {exp.name}
                                  </h3>

                                  <p className="text-[13px] text-slate-700 font-normal leading-relaxed mb-4 flex-1">
                                    {exp.description || exp.highlights?.[0] || "Enhance your stay in Weligama."}
                                  </p>

                                  {isSel && exp.unit !== "flat_rate" && (
                                    <div
                                      className="mb-3 pt-3 border-t border-slate-100 flex items-center justify-between"
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      <span className="text-xs font-bold text-[#0B3D5E]">
                                        {getUnitInputLabel(exp.unit)}
                                      </span>
                                      <div className="flex items-center gap-2 bg-slate-50 rounded-full border border-slate-200 px-2 py-0.5">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setServiceQuantities((p) => ({
                                              ...p,
                                              [exp.id]: Math.max(1, qty - 1),
                                            }))
                                          }
                                          className="w-6 h-6 flex items-center justify-center rounded-full bg-white border border-slate-200 text-[#0B3D5E] font-bold hover:bg-slate-100 cursor-pointer"
                                        >
                                          -
                                        </button>
                                        <span className="text-xs font-extrabold text-[#0B3D5E] min-w-[28px] text-center tabular-nums">
                                          {qty}
                                          {getUnitLabel(exp.unit, qty) ? ` ${getUnitLabel(exp.unit, qty)}` : ""}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setServiceQuantities((p) => ({
                                              ...p,
                                              [exp.id]: qty + 1,
                                            }))
                                          }
                                          className="w-6 h-6 flex items-center justify-center rounded-full bg-[#0B3D5E] text-white font-bold hover:bg-[#1A6B8A] cursor-pointer"
                                        >
                                          +
                                        </button>
                                      </div>
                                    </div>
                                  )}

                                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                                    <span
                                      className={`inline-flex items-center gap-1.5 text-xs font-bold ${isSel ? "text-emerald-700" : "text-[#1A6B8A]"
                                        }`}
                                    >
                                      {isSel ? (
                                        <>
                                          <Check className="w-3.5 h-3.5" />
                                          Added (€{(unitPrice * qty).toFixed(0)})
                                        </>
                                      ) : (
                                        "Click to add"
                                      )}
                                    </span>
                                    <span
                                      className={`px-3 py-1 rounded-full text-[11px] font-bold ${isSel
                                        ? "bg-emerald-600 text-white"
                                        : "bg-[#E8F8FA] text-[#0B3D5E] group-hover:bg-[#0B3D5E] group-hover:text-white transition-colors"
                                        }`}
                                    >
                                      {isSel ? "Selected" : "Add"}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Right: Summary + Navigation */}
                      <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
                        <BookingSummaryCard
                          dateRange={dateRange}
                          selectedRooms={selectedRooms}
                          selectedPackages={packages.filter((p) =>
                            selectedDbServiceIds.includes(p.id),
                          )}
                          selectedExperiences={experiences.filter((e) =>
                            selectedDbServiceIds.includes(e.id),
                          )}
                          serviceQuantities={serviceQuantities}
                          guestCount={guestCount}
                          nights={nights}
                          totalAmount={String(computedTotal)}
                        />

                        <button
                          type="button"
                          onClick={() => goToStep("selection")}
                          className="w-full h-12 rounded-full bg-gradient-to-r from-[#0B3D5E] to-[#1A6B8A] hover:from-[#07263B] hover:to-[#0B3D5E] text-white font-bold text-sm shadow-lg shadow-[#0B3D5E]/20 flex items-center justify-center gap-2 transition-all cursor-pointer"
                        >
                          <span>
                            {experiences.some((e) => selectedDbServiceIds.includes(e.id))
                              ? isPackageStepActive
                                ? "Continue to Match Travellers"
                                : "Continue to Booking Summary"
                              : isPackageStepActive
                                ? "Skip & Match Travellers"
                                : "Skip & View Summary"}
                          </span>
                          <ArrowRight className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            goToStep(isPackageStepActive ? "package" : "room")
                          }
                          className="w-full py-2.5 rounded-full text-xs font-bold text-slate-500 hover:text-[#0B3D5E] hover:bg-slate-100 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                          <span>
                            {isPackageStepActive
                              ? "Back to Package Selection"
                              : "Back to Room Selection"}
                          </span>
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* ══ MATCH TRAVELLERS / FULL SUMMARY (SELECTION) ═══════════ */}
                {stepId === "selection" && (
                  <SelectionStep
                    stepNumber={currentStepNumber}
                    isPackageStepActive={isPackageStepActive}
                    assignments={travellerAssignments}
                    onUpdateAssignment={(id, patch) => {
                      const nextAssignments = travellerAssignments.map((t) =>
                        t.id === id ? { ...t, ...patch } : t,
                      );
                      setTravellerAssignments(nextAssignments);

                      // If user changed a traveller's package in Step 5, keep roomPackageCounts (1 per room) & service totals in sync
                      if (patch.packageId !== undefined && Array.isArray(services)) {
                        const target = nextAssignments.find((t) => t.id === id);
                        const syncedAssignments = target
                          ? nextAssignments.map((t) =>
                              t.roomId === target.roomId
                                ? { ...t, packageId: patch.packageId || "" }
                                : t,
                            )
                          : nextAssignments;
                        setTravellerAssignments(syncedAssignments);

                        const nextRoomCounts: Record<string, number> = {};
                        const nextPkgTotals: Record<string, number> = {};
                        const seenRooms = new Set<string>();
                        for (const t of syncedAssignments) {
                          if (t.packageId && !seenRooms.has(t.roomId)) {
                            seenRooms.add(t.roomId);
                            nextRoomCounts[`${t.roomId}::${t.packageId}`] = 1;
                            nextPkgTotals[t.packageId] =
                              (nextPkgTotals[t.packageId] || 0) + 1;
                          }
                        }
                        setRoomPackageCounts(nextRoomCounts);
                        const mainIds = new Set(
                          services
                            .filter((s: any) => s.type === "main")
                            .map((s: any) => s.id),
                        );
                        setSelectedDbServiceIds((prev) => [
                          ...prev.filter((sid) => !mainIds.has(sid)),
                          ...Object.keys(nextPkgTotals),
                        ]);
                        setServiceQuantities((prev) => {
                          const cleaned: Record<string, number> = {};
                          for (const [sid, q] of Object.entries(prev)) {
                            if (!mainIds.has(sid)) cleaned[sid] = q;
                          }
                          return { ...cleaned, ...nextPkgTotals };
                        });
                      }
                    }}
                    packages={packages}
                    selectedMainPackages={packages.filter((p: any) =>
                      selectedDbServiceIds.includes(p.id),
                    )}
                    experiences={experiences.filter((e: any) =>
                      selectedDbServiceIds.includes(e.id),
                    )}
                    serviceQuantities={serviceQuantities}
                    claimedOffer={claimedOffer}
                    nights={nights}
                    dateRange={dateRange}
                    selectedRooms={selectedRooms}
                    guestCount={guestCount}
                    totalAmount={String(computedTotal)}
                    cleaningFeeTotal={parseFloat(priceData?.cleaningFee || "0")}
                    onEditPackages={() => goToStep("package")}
                    onEditExperiences={() => goToStep("experiences")}
                    onBack={() => goToStep("experiences")}
                    onContinue={() => goToStep("airport")}
                  />
                )}

                {/* ══════════════════════════════════════════════════════════════
                STEP 5 — Airport Transfer
            ══════════════════════════════════════════════════════════════ */}
                {stepId === "airport" && (
                  <motion.div
                    key="airport" custom={dir} variants={slide}
                    initial="enter" animate="center" exit="exit"
                    className="w-full max-w-4xl mx-auto"
                  >
                    <StepHeader
                      n={currentStepNumber} iconBg="bg-rose-100"
                      icon={<Plane className="w-9 h-9 text-rose-500" />}
                      title="Airport Transfer"
                      sub="Optional — let us handle your journey to and from Bandaranaike International Airport."
                    />

                    <motion.div
                      initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.1 }}
                      className="space-y-5"
                    >
                      {/* ── Airport Transfer limit warning ── */}
                      {guestCount > 3 && (
                        <motion.div
                          initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
                          className="bg-sky-50 border border-sky-200 rounded-2xl p-5 flex items-start gap-4 shadow-sm"
                        >
                          <div className="w-10 h-10 bg-sky-100 rounded-xl flex items-center justify-center shrink-0 shadow-inner">
                            <HeartHandshake className="w-5 h-5 text-sky-600" />
                          </div>
                          <div>
                            <p className="font-serif font-bold text-sky-900 text-[15px]">Traveling with a larger group?</p>
                            <p className="text-xs text-sky-800 mt-1.5 leading-relaxed">
                              We noticed you have a wonderful group of <strong>{guestCount} guests</strong>! Our standard online airport transfers are designed for up to 3 people.
                              However, we’d love to arrange a comfortable and spacious vehicle just for your group.
                              <strong> If you need to choose this option you need to ask it in the Hotel</strong>, and we will handle all your special transfer needs personally.
                            </p>
                          </div>
                        </motion.div>
                      )}

                      {/* ── Pickup card ── */}
                      <div className={`rounded-[2rem] border-2 transition-all duration-400 overflow-hidden ${guestCount > 3 ? "opacity-60 border-transparent bg-slate-50/70" : watchPickup ? "border-primary bg-white shadow-xl shadow-primary/8 z-10" : "border-transparent bg-slate-50/70 shadow-sm hover:bg-white"}`}>
                        <button
                          type="button"
                          onClick={() => {
                            if (guestCount > 3) {
                              toast({ variant: "destructive", title: "Transfer Unavailable", description: "This option is available online for up to 3 guests. Please contact the hotel for larger groups." });
                              return;
                            }
                            form.setValue("airportPickup", !watchPickup);
                          }}
                          className="w-full text-left p-5 md:p-7 flex items-start gap-4 md:gap-5"
                        >
                          <div className={`mt-1 w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${watchPickup ? "bg-primary border-primary" : "border-muted-foreground/30"
                            }`}>
                            {watchPickup && <Check className="w-3.5 h-3.5 text-white" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="flex items-center gap-3">
                                <div className={`w-11 h-11 rounded-2xl flex items-center justify-center ${watchPickup ? "bg-primary text-white" : "bg-sky-100 text-sky-600"}`}>
                                  <Plane className="w-5 h-5" />
                                </div>
                                <div>
                                  <p className="font-bold text-foreground">Airport Pick-up</p>
                                  <p className="text-xs text-muted-foreground">Airport → Surf Camp</p>
                                </div>
                              </div>
                              <div className="text-right">
                                <p className={`text-2xl font-bold ${watchPickup ? "text-primary" : "text-muted-foreground"}`}>
                                  €{ap.pickup}
                                </p>
                                <p className="text-[9px] text-muted-foreground uppercase font-black tracking-widest">Pay on Arrival</p>
                              </div>
                            </div>
                            <p className="text-xs text-muted-foreground mt-3 leading-relaxed">
                              Transfer from Bandaranaike International Airport to the Surf Camp.{" "}
                              <span className="font-semibold text-foreground/70">
                                Up to 3 people: €{parseFloat(apData.pickupPrice).toFixed(0)}.
                              </span>
                            </p>
                          </div>
                        </button>

                        {/* Expanded: surfboard + flight info */}
                        {watchPickup && (
                          <div className="border-t border-border/30">
                            <div className="p-5 md:p-7 space-y-6">
                              {/* Surfboard */}
                              <div className="flex items-center justify-between bg-sky-50 border border-sky-100 rounded-2xl p-5">
                                <div>
                                  <p className="font-bold text-foreground text-sm">Bringing a surfboard?</p>
                                  <p className="text-xs text-muted-foreground mt-0.5">We'll arrange extra space in the vehicle</p>
                                </div>
                                <div className="flex gap-2">
                                  {["No", "Yes"].map(v => (
                                    <button
                                      key={v}
                                      type="button"
                                      onClick={() => form.setValue("bringingSurfboard", v === "Yes")}
                                      className={`px-5 py-2 rounded-full text-sm font-bold border-2 transition-all duration-200 ${(v === "Yes" ? watchSurfboard === true : watchSurfboard === false)
                                        ? "bg-primary border-primary text-white shadow-md"
                                        : "bg-white border-muted text-muted-foreground hover:border-primary/30"
                                        }`}
                                    >
                                      {v}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              {/* Flight details */}
                              <div>
                                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-4 flex items-center gap-2">
                                  <span className="w-0.5 h-4 bg-primary rounded-full inline-block" />
                                  Arrival Information
                                </p>
                                <div className="grid sm:grid-cols-3 gap-4">
                                  <FormField control={form.control} name="flightNumber" render={({ field }) => (
                                    <FormItem>
                                      <FormLabel className="text-[10px] font-black uppercase tracking-widest flex items-center gap-1">
                                        <Plane className="w-2.5 h-2.5" /> Flight No.
                                      </FormLabel>
                                      <FormControl>
                                        <Input placeholder="QR 654" className="h-12 rounded-xl border-muted bg-muted/20 font-mono px-4" {...field} />
                                      </FormControl>
                                      <FormMessage />
                                    </FormItem>
                                  )} />
                                  <FormField control={form.control} name="flightDate" render={({ field }) => (
                                    <FormItem>
                                      <FormLabel className="text-[10px] font-black uppercase tracking-widest flex items-center gap-1">
                                        <Calendar className="w-2.5 h-2.5" /> Date
                                      </FormLabel>
                                      <FormControl>
                                        <Input type="date" min={new Date().toISOString().slice(0, 10)} className="h-12 rounded-xl border-muted bg-muted/20 px-4" {...field} value={field.value || ""} />
                                      </FormControl>
                                      <FormMessage />
                                    </FormItem>
                                  )} />
                                  <FormField control={form.control} name="flightTime" render={({ field }) => (
                                    <FormItem>
                                      <FormLabel className="text-[10px] font-black uppercase tracking-widest flex items-center gap-1">
                                        <Clock className="w-2.5 h-2.5" /> Time
                                      </FormLabel>
                                      <FormControl>
                                        <Input type="time" className="h-12 rounded-xl border-muted bg-muted/20 px-4" {...field} value={field.value || ""} />
                                      </FormControl>
                                      <FormMessage />
                                    </FormItem>
                                  )} />
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* ── Drop card ── */}
                      <div className={`rounded-[2rem] border-2 transition-all duration-400 ${guestCount > 3 ? "opacity-60 border-transparent bg-slate-50/70" : watchDrop ? "border-primary bg-white shadow-xl shadow-primary/8 z-10" : "border-transparent bg-slate-50/70 shadow-sm hover:bg-white"}`}>
                        <button
                          type="button"
                          onClick={() => {
                            if (guestCount > 3) {
                              toast({ variant: "destructive", title: "Transfer Unavailable", description: "This option is available online for up to 3 guests. Please contact the hotel for larger groups." });
                              return;
                            }
                            form.setValue("airportDrop", !watchDrop);
                          }}
                          className="w-full text-left p-5 md:p-7 flex items-start gap-4 md:gap-5"
                        >
                          <div className={`mt-1 w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${watchDrop ? "bg-primary border-primary" : "border-muted-foreground/30"
                            }`}>
                            {watchDrop && <Check className="w-3.5 h-3.5 text-white" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="flex items-center gap-3">
                                <div className={`w-11 h-11 rounded-2xl flex items-center justify-center ${watchDrop ? "bg-primary text-white" : "bg-emerald-100 text-emerald-600"}`}>
                                  <Plane className="w-5 h-5 rotate-90" />
                                </div>
                                <div>
                                  <p className="font-bold text-foreground">Airport Drop</p>
                                  <p className="text-xs text-muted-foreground">Surf Camp → Airport</p>
                                </div>
                              </div>
                              <div className="text-right">
                                <p className={`text-2xl font-bold ${watchDrop ? "text-primary" : "text-muted-foreground"}`}>
                                  €{ap.drop}
                                </p>
                                <p className="text-[9px] text-muted-foreground uppercase font-black tracking-widest">Pay on Arrival</p>
                              </div>
                            </div>
                            <p className="text-xs text-muted-foreground mt-3 leading-relaxed">
                              Transfer from the Surf Camp to Bandaranaike International Airport.{" "}
                              <span className="font-semibold text-foreground/70">
                                Up to 3 people: €{parseFloat(apData.dropPrice).toFixed(0)}.
                              </span>
                            </p>
                          </div>
                        </button>
                      </div>

                      {/* Transfer total chip */}
                      <AnimatePresence>
                        {(watchPickup || watchDrop) && (
                          <motion.div
                            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}
                            className="bg-primary/5 border border-primary/15 rounded-2xl px-6 py-5 flex items-center justify-between"
                          >
                            <div>
                              <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground">Transfer Total</p>
                              <p className="text-xs text-muted-foreground mt-0.5">
                                {[watchPickup && "Pick-up", watchDrop && "Drop"].filter(Boolean).join(" + ")}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="text-2xl font-bold text-primary">€{airportTotal}</p>
                              <p className="text-[9px] text-muted-foreground uppercase font-black tracking-widest">Pay on Arrival</p>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>

                    <StepNav
                      onBack={() => goToStep("selection")}
                      onContinue={async () => {
                        const valid = await form.trigger(["flightNumber", "flightDate", "flightTime"]);
                        if (valid) goToStep("confirm");
                      }}
                      continueLabel="Continue to Information"
                      skipLabel="No Transfer Needed"
                      onSkip={() => {
                        form.setValue("airportPickup", false);
                        form.setValue("airportDrop", false);
                        goToStep("confirm");
                      }}
                    />
                  </motion.div>
                )}

                {/* ══════════════════════════════════════════════════════════════
                STEP 7 — Information & Confirm
            ══════════════════════════════════════════════════════════════ */}
                {stepId === "confirm" && (
                  <motion.div
                    key="confirm" custom={dir} variants={slide}
                    initial="enter" animate="center" exit="exit"
                    className="w-full max-w-6xl mx-auto"
                  >
                    {/* Clean Consistent Header */}
                    <div className="text-center mb-8">
                      <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#1A6B8A] mb-2">
                        — BOOKING · STEP {currentStepNumber} —
                      </p>
                      <h1 className="text-3xl sm:text-4xl font-serif font-black text-[#0B3D5E] tracking-tight">
                        Your Information
                      </h1>
                      <div className="w-10 h-1 rounded-full bg-gradient-to-r from-[#1A6B8A] to-[#4BBCCC] mx-auto mt-3 mb-3" />
                      <p className="text-sm text-slate-600 max-w-md mx-auto">
                        Complete your contact details and review your journey before confirming.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
                      {/* ── Left: Clean Multi-Section Information Form ── */}
                      <div className="lg:col-span-7 space-y-5">
                        <form className="space-y-5">
                          {/* Card 1: STEP 01 Contact Details */}
                          <div className="rounded-[1.75rem] border-2 border-[#1A6B8A]/25 bg-white p-6 sm:p-7 shadow-[0_8px_28px_rgba(11,61,94,0.06)] space-y-5">
                            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                              <div>
                                <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#1A6B8A]">
                                  STEP 01
                                </p>
                                <h3 className="text-base font-extrabold text-[#0B3D5E] mt-0.5">
                                  Contact Details
                                </h3>
                              </div>
                              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                Required
                              </span>
                            </div>

                            <div className="grid sm:grid-cols-2 gap-4">
                              <FormField
                                control={form.control}
                                name="guestFullName"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600 ml-0.5">
                                      Full Name
                                    </FormLabel>
                                    <FormControl>
                                      <div className="relative">
                                        <User className="w-4 h-4 text-[#1A6B8A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                        <Input
                                          placeholder="Maria Santos"
                                          className="h-12 rounded-xl border-slate-300 bg-white pl-10 pr-4 text-sm font-medium text-slate-900 focus:border-[#0B3D5E] focus:ring-2 focus:ring-[#4BBCCC]/30"
                                          {...field}
                                        />
                                      </div>
                                    </FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />

                              <FormField
                                control={form.control}
                                name="guestEmail"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600 ml-0.5">
                                      Email Address
                                    </FormLabel>
                                    <FormControl>
                                      <div className="relative">
                                        <Mail className="w-4 h-4 text-[#1A6B8A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                        <Input
                                          type="email"
                                          placeholder="maria@example.com"
                                          className="h-12 rounded-xl border-slate-300 bg-white pl-10 pr-4 text-sm font-medium text-slate-900 focus:border-[#0B3D5E] focus:ring-2 focus:ring-[#4BBCCC]/30"
                                          {...field}
                                        />
                                      </div>
                                    </FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />
                            </div>
                          </div>

                          {/* Card 2: STEP 02 Country & Phone (Searchable with All Countries & Flags) */}
                          <div className="rounded-[1.75rem] border-2 border-[#1A6B8A]/25 bg-white p-6 sm:p-7 shadow-[0_8px_28px_rgba(11,61,94,0.06)] space-y-5">
                            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                              <div>
                                <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#1A6B8A]">
                                  STEP 02
                                </p>
                                <h3 className="text-base font-extrabold text-[#0B3D5E] mt-0.5">
                                  Country &amp; Phone
                                </h3>
                              </div>
                              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                WhatsApp / Mobile
                              </span>
                            </div>

                            <div className="grid sm:grid-cols-12 gap-3.5 items-start">
                              <div className="sm:col-span-6">
                                <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600 ml-0.5 block mb-1.5">
                                  Country
                                </label>
                                <CountrySelect
                                  value={selectedCountryCode}
                                  onChange={(country) => {
                                    setSelectedCountryCode(country.code);
                                    setDialCode(country.dialCode);
                                  }}
                                  placeholder="Select country"
                                />
                              </div>

                              <div className="sm:col-span-2">
                                <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600 ml-0.5 block mb-1.5">
                                  Code
                                </label>
                                <div className="relative">
                                  <input
                                    type="text"
                                    value={dialCode}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setDialCode(val);
                                      const clean = val.trim();
                                      if (clean.length >= 2) {
                                        const exact = COUNTRIES.filter(
                                          (c) =>
                                            c.dialCode === clean ||
                                            c.dialCode === `+${clean}`,
                                        );
                                        if (exact.length === 1) {
                                          setSelectedCountryCode(exact[0].code);
                                        }
                                      }
                                    }}
                                    placeholder="+94"
                                    className="w-full h-12 rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-[#0B3D5E] text-center outline-none focus:border-[#0B3D5E] focus:ring-2 focus:ring-[#4BBCCC]/30 tabular-nums"
                                  />
                                </div>
                              </div>

                              <div className="sm:col-span-4">
                                <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600 ml-0.5 block mb-1.5">
                                  Phone
                                </label>
                                <div className="relative">
                                  <Phone className="w-4 h-4 text-[#1A6B8A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                  <input
                                    type="tel"
                                    value={phoneLocal}
                                    onChange={(e) => setPhoneLocal(e.target.value)}
                                    placeholder="712345678"
                                    className="w-full h-12 rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 text-sm font-medium text-slate-900 outline-none focus:border-[#0B3D5E] focus:ring-2 focus:ring-[#4BBCCC]/30 tabular-nums"
                                  />
                                </div>
                              </div>
                            </div>

                            {selectedCountryCode && phoneLocal.trim().length > 0 && (
                              <div className="flex items-center justify-between text-xs bg-[#F4FBFD] border border-[#4BBCCC]/40 rounded-xl px-4 py-2.5 text-[#0B3D5E]">
                                <span className="font-semibold text-slate-600">
                                  Formatted Contact Number
                                </span>
                                <span className="font-extrabold tabular-nums">
                                  {dialCode} {phoneLocal.trim()}
                                </span>
                              </div>
                            )}
                          </div>

                          {/* Card 3: STEP 03 Special Requests, Payment Note & Confirm */}
                          <div className="rounded-[1.75rem] border-2 border-[#1A6B8A]/25 bg-white p-6 sm:p-7 shadow-[0_8px_28px_rgba(11,61,94,0.06)] space-y-5">
                            <div className="border-b border-slate-100 pb-3.5">
                              <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#1A6B8A]">
                                STEP 03
                              </p>
                              <h3 className="text-base font-extrabold text-[#0B3D5E] mt-0.5">
                                Finalize &amp; Confirm
                              </h3>
                            </div>

                            <FormField
                              control={form.control}
                              name="specialRequests"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600 ml-0.5">
                                    Special Requests (Optional)
                                  </FormLabel>
                                  <FormControl>
                                    <Textarea
                                      placeholder="Early check-in, dietary preferences, room notes..."
                                      rows={3}
                                      className="rounded-xl border-slate-300 bg-white p-4 text-sm text-slate-900 focus:border-[#0B3D5E] focus:ring-2 focus:ring-[#4BBCCC]/30"
                                      {...field}
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />

                            {/* Concierge Payment Assurance */}
                            <div className="rounded-2xl bg-[#F4FBFD] border border-[#4BBCCC]/45 p-4 flex items-start gap-3.5">
                              <div className="w-10 h-10 rounded-xl bg-white border border-[#4BBCCC]/40 text-[#0B3D5E] flex items-center justify-center shrink-0 shadow-xs">
                                <ShieldCheck className="w-5 h-5" />
                              </div>
                              <div>
                                <h4 className="text-sm font-extrabold text-[#0B3D5E]">
                                  No Immediate Payment Required
                                </h4>
                                <p className="text-xs text-slate-600 leading-relaxed mt-0.5">
                                  Our team will reach out shortly via WhatsApp or email to confirm your stay and arrange the easiest payment option for you.
                                </p>
                              </div>
                              <input type="hidden" {...form.register("paymentMethod")} value="bank_transfer" />
                            </div>

                            {/* Terms Checkbox */}
                            <FormField
                              control={form.control}
                              name="agreeTerms"
                              render={({ field }) => (
                                <FormItem>
                                  <FormControl>
                                    <label className="flex items-start gap-3 cursor-pointer p-3.5 rounded-xl border border-slate-200 hover:border-[#1A6B8A]/50 bg-slate-50/50 transition-colors">
                                      <input
                                        type="checkbox"
                                        checked={field.value === true}
                                        onChange={(e) =>
                                          field.onChange(e.target.checked ? true : undefined)
                                        }
                                        className="w-4 h-4 mt-0.5 rounded border-slate-300 accent-[#0B3D5E] shrink-0"
                                      />
                                      <span className="text-xs sm:text-sm text-slate-700 leading-snug">
                                        I have reviewed my booking details and agree to the{" "}
                                        <a
                                          href="/cancellation-policy"
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="text-[#0B3D5E] font-bold underline hover:text-[#1A6B8A] transition-colors"
                                        >
                                          Cancellation Policy
                                        </a>
                                        .
                                      </span>
                                    </label>
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />

                            {/* Confirm CTA */}
                            <button
                              type="button"
                              onClick={form.handleSubmit(onPreSubmit)}
                              disabled={
                                createBook.isPending ||
                                !form.watch("agreeTerms") ||
                                (form.watch("guestFullName") || "").trim().length < 2 ||
                                !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.watch("guestEmail") || "") ||
                                !selectedCountryCode ||
                                phoneLocal.trim().length < 5
                              }
                              className="w-full h-14 rounded-full bg-gradient-to-r from-[#0B3D5E] to-[#1A6B8A] hover:from-[#07263B] hover:to-[#0B3D5E] disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-400 text-white text-base font-extrabold shadow-lg shadow-[#0B3D5E]/20 disabled:shadow-none transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:cursor-not-allowed"
                            >
                              <span>Review &amp; Confirm Booking</span>
                              <Check className="w-5 h-5" />
                            </button>
                          </div>
                        </form>

                        <button
                          type="button"
                          onClick={() => goToStep("airport")}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-[#0B3D5E] transition-colors px-4 py-2.5 rounded-full hover:bg-slate-100 cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" />
                          <span>Back to Airport Transfer</span>
                        </button>
                      </div>

                      {/* ── Right: Crisp Sticky Journey Summary ── */}
                      <div className="lg:col-span-5 lg:sticky lg:top-24">
                        <div className="bg-gradient-to-br from-[#0B3D5E] via-[#0B3D5E] to-[#135375] rounded-[1.75rem] p-6 sm:p-7 text-white shadow-[0_20px_50px_rgba(11,61,94,0.22)] border border-white/10 relative overflow-hidden space-y-5">
                          <div className="absolute -top-20 -right-20 w-56 h-56 bg-[#4BBCCC]/15 blur-3xl rounded-full pointer-events-none" />

                          <div className="relative z-10 flex items-center justify-between border-b border-white/15 pb-4">
                            <div>
                              <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#4BBCCC]">
                                RESERVATION SUMMARY
                              </p>
                              <h3 className="text-xl font-serif font-bold text-white mt-0.5">
                                Your Island Journey
                              </h3>
                            </div>
                          </div>

                          {/* Dates & Guests */}
                          <div className="relative z-10 grid grid-cols-2 gap-3 pb-4 border-b border-white/15">
                            <div className="rounded-xl bg-white/8 border border-white/10 p-3">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-white/60 block">
                                Dates
                              </span>
                              <span className="text-xs font-bold text-white mt-0.5 block">
                                {fmt(dateRange.from)} → {fmt(dateRange.to)}
                              </span>
                            </div>
                            <div className="rounded-xl bg-white/8 border border-white/10 p-3">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-white/60 block">
                                Group &amp; Stay
                              </span>
                              <span className="text-xs font-bold text-white mt-0.5 block">
                                {guestCount} {guestCount === 1 ? "guest" : "guests"} · {nights}{" "}
                                {nights === 1 ? "night" : "nights"}
                              </span>
                            </div>
                          </div>

                          {/* Rooms Breakdown */}
                          {selectedRooms.length > 0 && (
                            <div className="relative z-10 space-y-2.5 pb-4 border-b border-white/15">
                              <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#4BBCCC]">
                                Accommodation
                              </p>
                              {selectedRooms.map((room) => {
                                const hasOffer =
                                  claimedOffer &&
                                  claimedOffer.roomIds &&
                                  claimedOffer.roomIds.includes(room.id);
                                const roomHasMatrix =
                                  nights >= 7 &&
                                  Object.entries(roomPackageCounts).some(([k, q]) => {
                                    const [rId, pId] = k.split("::");
                                    return (
                                      rId === room.id &&
                                      q > 0 &&
                                      getMatrixWeeklyPrice(room.id, pId) > 0
                                    );
                                  });
                                const basePrice = (room as any).adjustedPrice
                                  ? parseFloat((room as any).adjustedPrice)
                                  : parseFloat(room.basePricePerNight);
                                const discountedPerNight = getRoomEffectiveNightly(room);
                                const roomSubtotalVal = discountedPerNight * nights;

                                return (
                                  <div
                                    key={room.id}
                                    className="flex items-start justify-between gap-3 text-xs"
                                  >
                                    <div className="min-w-0">
                                      <p className="font-bold text-white leading-snug">
                                        {room.name}
                                      </p>
                                      {roomHasMatrix ? (
                                        <span className="text-[10px] text-[#4BBCCC] font-semibold">
                                          Included in package rate
                                        </span>
                                      ) : (
                                        <span className="text-[10px] text-white/65">
                                          €{discountedPerNight.toFixed(0)}/night × {nights} nights
                                        </span>
                                      )}
                                      {hasOffer && !roomHasMatrix && (
                                        <span className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400 text-[#0B3D5E] text-[9px] font-extrabold">
                                          <Tag className="w-2.5 h-2.5" />
                                          {claimedOffer.discountType === "percentage"
                                            ? `${parseFloat(claimedOffer.discountValue)}% OFF`
                                            : `€${parseFloat(claimedOffer.discountValue)} OFF`}
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-right shrink-0">
                                      {roomHasMatrix ? (
                                        <span className="text-[11px] font-bold text-[#4BBCCC]">
                                          Package
                                        </span>
                                      ) : (
                                        <>
                                          {hasOffer && basePrice > discountedPerNight && (
                                            <span className="text-[10px] text-white/45 line-through block">
                                              €{(basePrice * nights).toFixed(0)}
                                            </span>
                                          )}
                                          <span className="font-extrabold text-white tabular-nums">
                                            €{roomSubtotalVal.toFixed(0)}
                                          </span>
                                        </>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Main Packages */}
                          {packages.some((p) => selectedDbServiceIds.includes(p.id)) && (
                            <div className="relative z-10 space-y-2 pb-4 border-b border-white/15">
                              <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#4BBCCC]">
                                Packages
                              </p>
                              {packages
                                .filter((p) => selectedDbServiceIds.includes(p.id))
                                .map((pkg) => {
                                  const qty = Math.max(1, serviceQuantities[pkg.id] || 1);
                                  let pkgTotal = 0;
                                  for (const room of selectedRooms) {
                                    const cQty =
                                      roomPackageCounts[`${room.id}::${pkg.id}`] || 0;
                                    if (cQty > 0) {
                                      const mW = getMatrixWeeklyPrice(room.id, pkg.id);
                                      if (mW > 0) pkgTotal += mW * (nights / 7) * cQty;
                                    }
                                  }
                                  return (
                                    <div
                                      key={pkg.id}
                                      className="flex items-start justify-between gap-2 text-xs"
                                    >
                                      <div className="flex items-start gap-2 min-w-0">
                                        <Check className="w-3.5 h-3.5 mt-0.5 text-[#4BBCCC] shrink-0" />
                                        <span className="text-white/90 font-semibold leading-snug break-words">
                                          {qty} × {pkg.name}
                                        </span>
                                      </div>
                                      {pkgTotal > 0 && (
                                        <span className="font-extrabold text-white shrink-0 tabular-nums">
                                          €{pkgTotal.toFixed(0)}
                                        </span>
                                      )}
                                    </div>
                                  );
                                })}
                            </div>
                          )}

                          {/* Add-On Experiences */}
                          {experiences.some((e) => selectedDbServiceIds.includes(e.id)) && (
                            <div className="relative z-10 space-y-2 pb-4 border-b border-white/15">
                              <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#4BBCCC]">
                                Add-On Experiences
                              </p>
                              {experiences
                                .filter((e) => selectedDbServiceIds.includes(e.id))
                                .map((exp) => {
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
                                      className="flex items-start justify-between gap-2 text-xs"
                                    >
                                      <div className="flex items-start gap-2 min-w-0">
                                        <Check className="w-3.5 h-3.5 mt-0.5 text-[#4BBCCC] shrink-0" />
                                        <span className="text-white/90 font-semibold leading-snug break-words">
                                          {exp.name} (×{qty})
                                        </span>
                                      </div>
                                      <span className="font-extrabold text-white shrink-0 tabular-nums">
                                        €{(unitPrice * qty).toFixed(0)}
                                      </span>
                                    </div>
                                  );
                                })}
                            </div>
                          )}

                          {/* Airport Transfer */}
                          {(watchPickup || watchDrop) && (
                            <div className="relative z-10 space-y-2 pb-4 border-b border-white/15 text-xs">
                              <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#4BBCCC]">
                                Airport Transfer
                              </p>
                              {watchPickup && (
                                <div className="flex justify-between">
                                  <span className="text-white/85">Airport Pick-up</span>
                                  <span className="font-extrabold text-[#FBBF24] tabular-nums">
                                    €{ap.pickup}
                                  </span>
                                </div>
                              )}
                              {watchDrop && (
                                <div className="flex justify-between">
                                  <span className="text-white/85">Airport Drop-off</span>
                                  <span className="font-extrabold text-[#FBBF24] tabular-nums">
                                    €{ap.drop}
                                  </span>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Grand Total */}
                          {priceData && (
                            <div className="relative z-10 flex items-end justify-between gap-4 pt-1">
                              <div>
                                <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#4BBCCC]">
                                  Total Stay
                                </p>
                                <p className="text-[11px] text-white/65 mt-0.5">
                                  All selected items included
                                </p>
                              </div>
                              <span className="text-4xl font-serif font-black text-[#FBBF24] leading-none tabular-nums">
                                €{parseFloat(grandTotal).toFixed(0)}
                              </span>
                            </div>
                          )}

                          <div className="relative z-10 flex items-center gap-2.5 bg-white/8 px-4 py-3 rounded-xl border border-white/10">
                            <ShieldCheck className="w-4 h-4 text-[#4BBCCC] shrink-0" />
                            <span className="text-[10px] font-extrabold uppercase tracking-widest text-white/90">
                              Best Direct Rate Guaranteed
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

              </AnimatePresence>
            </Form>
          </div>

          <BookingConfirmModal
            open={isConfirmOpen}
            onOpenChange={setIsConfirmOpen}
            guestName={formDataForSubmit?.guestFullName || ""}
            guestEmail={formDataForSubmit?.guestEmail || ""}
            guestPhone={formDataForSubmit?.guestPhone || `${dialCode} ${phoneLocal}`.trim()}
            dateFromLabel={dateRange.from ? fmt(dateRange.from) : ""}
            dateToLabel={dateRange.to ? fmt(dateRange.to) : ""}
            nights={nights}
            guestCount={guestCount}
            roomLineItems={selectedRooms.map((room) => {
              const nightly = getRoomEffectiveNightly(room);
              const includedInPackage =
                nights >= 7 &&
                Object.entries(roomPackageCounts).some(([k, q]) => {
                  const [rId, pId] = k.split("::");
                  return rId === room.id && q > 0 && getMatrixWeeklyPrice(room.id, pId) > 0;
                });
              return {
                id: room.id,
                name: room.name || "Room",
                nightlyRate: nightly,
                subtotal: nightly * nights,
                includedInPackage,
              };
            })}
            packageLineItems={packages
              .filter((p) => selectedDbServiceIds.includes(p.id))
              .map((pkg) => {
                const qty = Math.max(1, serviceQuantities[pkg.id] || 1);
                let total = 0;
                for (const room of selectedRooms) {
                  const cQty = roomPackageCounts[`${room.id}::${pkg.id}`] || 0;
                  if (cQty > 0) {
                    const mW = getMatrixWeeklyPrice(room.id, pkg.id);
                    if (mW > 0) total += mW * (nights / 7) * cQty;
                  }
                }
                return { id: pkg.id, name: pkg.name, qty, total };
              })}
            selectedExperiences={experiences.filter((e) =>
              selectedDbServiceIds.includes(e.id),
            )}
            serviceQuantities={serviceQuantities}
            airportPickup={Boolean(watchPickup)}
            airportDrop={Boolean(watchDrop)}
            airportTotal={airportTotal}
            grandTotal={grandTotal}
            isSubmitting={createBook.isPending}
            onConfirm={executeBooking}
          />

          {createBook.isPending && (
            <OrbitLoader
              variant="overlay"
              size="lg"
              tone="dark"
              label="loading"
              subtitle="Confirming your reservation..."
            />
          )}

          {/* ── Unavailable Room Popup ── */}
          <Dialog open={showUnavailablePopup} onOpenChange={setShowUnavailablePopup}>
            <DialogContent className="sm:max-w-2xl p-0 overflow-hidden bg-white/95 backdrop-blur-xl border-slate-100/60 shadow-2xl rounded-3xl">
              <div className="bg-[#0B3D5E] p-8 text-white text-center">
                <h2 className="text-3xl font-serif font-bold mb-3">Room Unavailable</h2>
                <p className="text-sm text-white/90 max-w-md mx-auto leading-relaxed">
                  We're so sorry, but your originally selected room is already booked for these dates.
                  The good news? We have these beautiful alternatives ready for you!
                </p>
              </div>

              <div className="p-6 md:p-8 max-h-[60vh] overflow-y-auto">
                {Array.isArray(rooms) && rooms.filter(r => !selectedRoomIds.includes(r.id)).length > 0 ? (
                  <div className="space-y-4">
                    {rooms.filter(r => !selectedRoomIds.includes(r.id)).map(altRoom => (
                      <div key={altRoom.id} className="flex flex-col sm:flex-row gap-5 p-4 md:p-5 border-2 border-slate-100 rounded-3xl hover:border-emerald-200 hover:bg-emerald-50/30 transition-all duration-300">
                        {altRoom.heroImageUrl ? (
                          <div className="w-full sm:w-32 h-32 rounded-2xl overflow-hidden shrink-0 bg-muted">
                            <img src={altRoom.heroImageUrl} alt={altRoom.name} className="w-full h-full object-cover" />
                          </div>
                        ) : (
                          <div className="w-full sm:w-32 h-32 rounded-2xl shrink-0 bg-slate-100 flex items-center justify-center">
                            <Home className="w-8 h-8 text-slate-300" />
                          </div>
                        )}
                        <div className="flex-1 flex flex-col justify-center">
                          <h3 className="font-bold text-foreground font-serif text-xl mb-1">{altRoom.name}</h3>
                          <p className="text-xs text-muted-foreground mb-4 font-bold">{altRoom.maxGuests} Guests • €{altRoom.basePricePerNight}/night</p>
                          <Button
                            size="default"
                            className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white rounded-full shadow-md font-bold self-start px-6"
                            onClick={async () => {
                              setSelectedRoomIds([altRoom.id]);
                              setShowUnavailablePopup(false);
                              try {
                                const newRes = await checkAvail.mutateAsync({
                                  data: {
                                    roomId: altRoom.id,
                                    roomIds: [altRoom.id],
                                    checkIn: toStr(dateRange.from!),
                                    checkOut: toStr(dateRange.to!),
                                    guestCount,
                                    serviceIds: selectedDbServiceIds,
                                    serviceQuantities,
                                    serviceCustomizations: getServiceCustomizations(),
                                    isMatrixBooking: !!matrixPrice,
                                  } as any
                                });
                                if ((newRes as any).available) {
                                  goToStep("airport");
                                } else {
                                  toast({ variant: "destructive", title: "Still unavailable. Please pick different dates." });
                                }
                              } catch (err) {
                                toast({ variant: "destructive", title: "Error checking availability" });
                              }
                            }}
                          >
                            Select & Continue
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-10">
                    <p className="text-muted-foreground mb-6 text-lg font-serif">Unfortunately, we have no other rooms available for these dates.</p>
                    <Button variant="outline" className="rounded-full px-8 py-6 h-auto font-bold border-2 hover:bg-slate-50" onClick={() => {
                      setShowUnavailablePopup(false);
                      goToStep("dates");
                    }}>
                      Change Dates
                    </Button>
                  </div>
                )}
              </div>
            </DialogContent>
          </Dialog>

        </div>
      </main>

      <BookingBottomStepper
        currentStepId={stepId}
        maxReachedStepIndex={maxReachedStepIndex}
        onSelectStep={goToStep}
        steps={activeSteps}
      />
    </div>
  );
}
