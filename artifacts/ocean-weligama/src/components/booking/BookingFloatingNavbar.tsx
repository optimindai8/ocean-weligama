import { useState, useRef, useEffect } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Euro,
  HelpCircle,
  MessageCircle,
  Phone,
  Mail,
  ShieldCheck,
  ExternalLink,
  X,
} from "lucide-react";
import {
  BOOKING_STEPS,
  type BookingStepId,
  type BookingStepMeta,
} from "./bookingTypes";

interface BookingFloatingNavbarProps {
  currentStepId: BookingStepId;
  steps?: BookingStepMeta[];
  isPackageStepActive?: boolean;
}

const STEP_TITLES: Record<BookingStepId, string> = {
  dates: "Select Your Dates",
  room: "Choose Your Room",
  package: "Select Your Package",
  experiences: "Add-On Experiences",
  selection: "Match Travellers",
  airport: "Airport Transfer",
  confirm: "Your Information",
};

export function BookingFloatingNavbar({
  currentStepId,
  steps = BOOKING_STEPS,
  isPackageStepActive = true,
}: BookingFloatingNavbarProps) {
  const [, setLocation] = useLocation();
  const [activePopover, setActivePopover] = useState<"help" | "currency" | null>(null);
  const rightControlsRef = useRef<HTMLDivElement>(null);

  const handleBackToWebsite = () => {
    try {
      if (window.opener && !window.opener.closed) {
        window.opener.focus();
        window.close();
        // Safety fallback if a mobile browser or webview blocks window.close()
        setTimeout(() => {
          if (!window.closed) {
            setLocation("/");
          }
        }, 120);
        return;
      }
    } catch {
      // Fallback to navigating directly to main website
    }

    if (window.history.length <= 1) {
      window.close();
    }
    setLocation("/");
  };

  const currentStep =
    steps.find((s) => s.id === currentStepId) || steps[0];
  const StepIcon = currentStep.icon;
  const stepTitle =
    currentStep.id === "selection" && !isPackageStepActive
      ? "Booking Summary"
      : STEP_TITLES[currentStep.id] || currentStep.label;
  const totalSteps = steps.length;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        rightControlsRef.current &&
        !rightControlsRef.current.contains(e.target as Node)
      ) {
        setActivePopover(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActivePopover(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return (
    <motion.header
      initial={{ y: -24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="fixed top-3.5 sm:top-5 left-1/2 -translate-x-1/2 z-[100] w-[94%] max-w-6xl"
    >
      <div className="relative bg-white/95 backdrop-blur-xl border border-slate-200/90 shadow-[0_12px_36px_rgba(11,61,94,0.10)] rounded-full px-2.5 sm:px-4 py-2 sm:py-2.5">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4">
          {/* LEFT: Back to Main Website */}
          <div className="justify-self-start flex items-center">
            <button
              type="button"
              onClick={handleBackToWebsite}
              className="group inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-full bg-slate-50 hover:bg-[#0B3D5E] text-[#0B3D5E] hover:text-white border border-slate-200/90 hover:border-[#0B3D5E] transition-all duration-200 shadow-2xs cursor-pointer"
              aria-label="Back to Ocean Air main website"
            >
              <ArrowLeft className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:-translate-x-0.5" />
              <span className="text-xs sm:text-[13px] font-bold tracking-tight whitespace-nowrap">
                <span className="sm:hidden">Back</span>
                <span className="hidden sm:inline">Back to Website</span>
              </span>
            </button>
          </div>

          {/* CENTER: Active Booking Step Indicator */}
          <div className="justify-self-center min-w-0">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentStep.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: "easeOut" }}
                className="flex items-center gap-2.5 sm:gap-3 px-3 sm:px-4 py-1 rounded-full bg-gradient-to-r from-[#0B3D5E]/[0.05] via-[#1A6B8A]/[0.07] to-[#4BBCCC]/[0.08] border border-[#1A6B8A]/15"
              >
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gradient-to-br from-[#0B3D5E] to-[#1A6B8A] text-white flex items-center justify-center shadow-[0_3px_10px_rgba(11,61,94,0.22)] shrink-0">
                  <StepIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </div>
                <div className="flex flex-col leading-tight min-w-0">
                  <span className="text-[9px] sm:text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#1A6B8A]">
                    Step {currentStep.n} of {totalSteps}
                  </span>
                  <span className="text-xs sm:text-sm font-extrabold text-[#0B3D5E] tracking-tight truncate max-w-[130px] sm:max-w-none">
                    {stepTitle}
                  </span>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* RIGHT: Euro Currency & Help Icons */}
          <div
            ref={rightControlsRef}
            className="justify-self-end flex items-center gap-1.5 sm:gap-2 relative"
          >
            {/* Euro Indicator */}
            <button
              type="button"
              onClick={() =>
                setActivePopover((prev) => (prev === "currency" ? null : "currency"))
              }
              aria-expanded={activePopover === "currency"}
              aria-label="Currency information: Euro (EUR)"
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-full border transition-all duration-200 cursor-pointer ${
                activePopover === "currency"
                  ? "bg-[#0B3D5E] text-white border-[#0B3D5E] shadow-sm"
                  : "bg-slate-50 hover:bg-slate-100 text-[#0B3D5E] border-slate-200/90"
              }`}
            >
              <Euro className="w-4 h-4 shrink-0" />
              <span className="text-xs font-extrabold tracking-wide">EUR</span>
            </button>

            {/* Help Button */}
            <button
              type="button"
              onClick={() =>
                setActivePopover((prev) => (prev === "help" ? null : "help"))
              }
              aria-expanded={activePopover === "help"}
              aria-label="Booking help and support"
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-full border transition-all duration-200 cursor-pointer ${
                activePopover === "help"
                  ? "bg-[#0B3D5E] text-white border-[#0B3D5E] shadow-sm"
                  : "bg-slate-50 hover:bg-slate-100 text-[#0B3D5E] border-slate-200/90"
              }`}
            >
              <HelpCircle className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline text-xs font-extrabold tracking-wide">
                Help
              </span>
            </button>

            {/* Currency Info Popover */}
            <AnimatePresence>
              {activePopover === "currency" && (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.97 }}
                  transition={{ duration: 0.18, ease: "easeOut" }}
                  className="absolute right-0 top-[calc(100%+14px)] w-72 rounded-2xl bg-white border border-slate-200/90 shadow-[0_20px_50px_rgba(11,61,94,0.16)] p-4 z-50"
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-[#0B3D5E]/10 text-[#0B3D5E] flex items-center justify-center shrink-0">
                        <Euro className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-extrabold text-[#0B3D5E]">
                          Euro (EUR) Pricing
                        </p>
                        <p className="text-[11px] font-medium text-slate-500">
                          Transparent direct rates
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActivePopover(null)}
                      className="p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                      aria-label="Close currency info"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    All rooms, surf packages, add-ons, and airport transfers are quoted
                    in Euros (EUR) with no hidden fees. No immediate card charge is
                    required to submit your reservation.
                  </p>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Help & Concierge Popover */}
            <AnimatePresence>
              {activePopover === "help" && (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.97 }}
                  transition={{ duration: 0.18, ease: "easeOut" }}
                  className="absolute right-0 top-[calc(100%+14px)] w-72 sm:w-80 rounded-2xl bg-white border border-slate-200/90 shadow-[0_20px_50px_rgba(11,61,94,0.16)] p-4 z-50"
                >
                  <div className="flex items-start justify-between gap-2 pb-3 mb-3 border-b border-slate-100">
                    <div>
                      <p className="text-sm font-extrabold text-[#0B3D5E]">
                        Need Booking Assistance?
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Reach our Ocean Air Weligama reservations team directly.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActivePopover(null)}
                      className="p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                      aria-label="Close help menu"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-2">
                    <a
                      href="https://wa.me/94765791763"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-emerald-50/70 hover:bg-emerald-50 border border-emerald-200/70 transition-colors group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                          <MessageCircle className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900">
                            WhatsApp Concierge
                          </p>
                          <p className="text-[11px] text-slate-600 truncate">
                            +94 76 579 1763
                          </p>
                        </div>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-emerald-700 shrink-0 opacity-70 group-hover:opacity-100" />
                    </a>

                    <a
                      href="tel:+94765791763"
                      className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/70 transition-colors"
                    >
                      <div className="w-8 h-8 rounded-full bg-[#0B3D5E]/10 text-[#0B3D5E] flex items-center justify-center shrink-0">
                        <Phone className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900">
                          Call Reservations
                        </p>
                        <p className="text-[11px] text-slate-600">
                          +94 76 579 1763
                        </p>
                      </div>
                    </a>

                    <a
                      href="mailto:pelanawhitehouse@gmail.com?subject=Booking%20Assistance%20-%20Ocean%20Air%20Weligama"
                      className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/70 transition-colors"
                    >
                      <div className="w-8 h-8 rounded-full bg-[#0B3D5E]/10 text-[#0B3D5E] flex items-center justify-center shrink-0">
                        <Mail className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900">
                          Email Support
                        </p>
                        <p className="text-[11px] text-slate-600 truncate">
                          pelanawhitehouse@gmail.com
                        </p>
                      </div>
                    </a>
                  </div>

                  <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] font-bold">
                    <a
                      href="/cancellation-policy"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#0B3D5E] hover:text-[#1A6B8A] transition-colors"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Cancellation Policy</span>
                    </a>
                    <a
                      href="/faq"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0B3D5E] transition-colors"
                    >
                      <span>View FAQ</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </motion.header>
  );
}
