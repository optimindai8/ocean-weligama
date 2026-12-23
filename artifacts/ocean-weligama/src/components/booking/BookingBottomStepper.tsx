import { Check } from "lucide-react";
import {
  BOOKING_STEPS,
  type BookingStepId,
  type BookingStepMeta,
} from "./bookingTypes";

interface BookingBottomStepperProps {
  currentStepId: BookingStepId;
  maxReachedStepIndex: number;
  onSelectStep: (stepId: BookingStepId) => void;
  steps?: BookingStepMeta[];
}

export function BookingBottomStepper({
  currentStepId,
  maxReachedStepIndex,
  onSelectStep,
  steps = BOOKING_STEPS,
}: BookingBottomStepperProps) {
  const currentIdx = Math.max(
    0,
    steps.findIndex((s) => s.id === currentStepId),
  );

  return (
    <nav
      aria-label="Booking progress"
      className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-xl border-t border-slate-200/80 shadow-[0_-8px_30px_rgba(11,61,94,0.08)]"
    >
      <div className="container mx-auto px-3 sm:px-6 py-2.5 sm:py-3 max-w-5xl">
        <div className="flex items-center justify-between">
          {steps.map((step, idx) => {
            const Icon = step.icon;
            const isCompleted = idx < currentIdx;
            const isCurrent = idx === currentIdx;
            const isClickable = idx <= maxReachedStepIndex && idx !== currentIdx;

            return (
              <div key={step.id} className="flex items-center flex-1 last:flex-none">
                <button
                  type="button"
                  disabled={!isClickable}
                  onClick={() => isClickable && onSelectStep(step.id)}
                  className={`group flex flex-col items-center gap-1 relative ${
                    isClickable ? "cursor-pointer" : "cursor-default"
                  }`}
                >
                  <div className="relative">
                    <div
                      className={`w-9 h-9 sm:w-11 sm:h-11 rounded-full flex items-center justify-center transition-all duration-300 ${
                        isCompleted
                          ? "bg-gradient-to-br from-[#0B3D5E] to-[#1A6B8A] text-white shadow-[0_4px_12px_rgba(11,61,94,0.28)]"
                          : isCurrent
                            ? "bg-gradient-to-br from-[#0B3D5E] via-[#1A6B8A] to-[#4BBCCC] text-white ring-4 ring-[#4BBCCC]/25 shadow-[0_6px_18px_rgba(26,107,138,0.4)] scale-105"
                            : "bg-white border-2 border-slate-200 text-slate-400"
                      }`}
                    >
                      {isCompleted ? (
                        <Check className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
                      ) : (
                        <Icon className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
                      )}
                    </div>

                    {/* Step number micro-badge */}
                    <span
                      className={`absolute -top-1 -right-1 w-4 h-4 rounded-full text-[9px] font-black flex items-center justify-center border ${
                        isCompleted || isCurrent
                          ? "bg-[#4BBCCC] text-[#07263B] border-white shadow-2xs"
                          : "bg-slate-100 text-slate-500 border-white"
                      }`}
                    >
                      {step.n}
                    </span>
                  </div>

                  <span
                    className={`text-[10px] sm:text-xs font-bold tracking-tight transition-colors hidden xs:block sm:block ${
                      isCurrent
                        ? "text-[#0B3D5E]"
                        : isCompleted
                          ? "text-[#1A6B8A]"
                          : "text-slate-400"
                    }`}
                  >
                    {step.label}
                  </span>
                </button>

                {/* Connector line between circles */}
                {idx < steps.length - 1 && (
                  <div className="flex-1 h-[2px] mx-1.5 sm:mx-3 -mt-4 sm:-mt-5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#0B3D5E] to-[#4BBCCC] transition-all duration-500"
                      style={{
                        width: isCompleted ? "100%" : isCurrent ? "45%" : "0%",
                      }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
