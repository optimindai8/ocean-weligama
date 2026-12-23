import {
  Calendar,
  BedDouble,
  Package,
  Compass,
  ListChecks,
  Plane,
  UserCheck,
  type LucideIcon,
} from "lucide-react";

export type BookingStepId =
  | "dates"
  | "room"
  | "package"
  | "experiences"
  | "selection"
  | "airport"
  | "confirm";

export interface BookingStepMeta {
  id: BookingStepId;
  label: string;
  icon: LucideIcon;
  n: number;
}

export const BOOKING_FLOW: BookingStepId[] = [
  "dates",
  "room",
  "package",
  "experiences",
  "selection",
  "airport",
  "confirm",
];

export const BOOKING_STEPS: BookingStepMeta[] = [
  { id: "dates", label: "Date", icon: Calendar, n: 1 },
  { id: "room", label: "Room", icon: BedDouble, n: 2 },
  { id: "package", label: "Package", icon: Package, n: 3 },
  { id: "experiences", label: "Experiences", icon: Compass, n: 4 },
  { id: "selection", label: "Selection", icon: ListChecks, n: 5 },
  { id: "airport", label: "Airport", icon: Plane, n: 6 },
  { id: "confirm", label: "Information", icon: UserCheck, n: 7 },
];

/**
 * Returns the active ordered booking steps, automatically omitting the
 * Package step and re-numbering steps 1..6 whenever no matrix package prices
 * are configured (> 0). As soon as package prices are set, Package activates
 * as Step 3 of 7.
 */
export function getActiveBookingSteps(includePackageStep: boolean): BookingStepMeta[] {
  const filtered = includePackageStep
    ? BOOKING_STEPS
    : BOOKING_STEPS.filter((step) => step.id !== "package").map((step) =>
        step.id === "selection" ? { ...step, label: "Summary" } : step,
      );

  return filtered.map((step, idx) => ({
    ...step,
    n: idx + 1,
  }));
}

export function getEffectiveMatrixPrice(entry: any): number {
  if (!entry) return 0;
  const raw =
    entry.adjustedDailyPrice ?? entry.originalDailyPrice ?? entry.dailyPrice ?? "0";
  const parsed = parseFloat(String(raw));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export interface TravellerAssignment {
  id: string;
  roomId: string;
  roomName: string;
  slotIndex: number;
  packageId: string;
  firstName: string;
  lastName: string;
  surfLevel: string;
}

export const SURF_LEVELS = [
  {
    value: "beginner",
    label: "Beginner (Level 1)",
    desc: "First time surfing or still learning to pop up on whitewater waves.",
  },
  {
    value: "beginner_plus",
    label: "Beginner Plus (Level 2)",
    desc: "Comfortable catching whitewater and ready to paddle out to unbroken green waves.",
  },
  {
    value: "intermediate",
    label: "Intermediate (Level 3)",
    desc: "Confidently catching green waves, trimming along the face, and working on turns.",
  },
  {
    value: "advanced",
    label: "Advanced (Level 4)",
    desc: "Experienced surfer looking for guided reef breaks, video coaching, and barrel/carve refinement.",
  },
  {
    value: "non_surfer",
    label: "Not Surfing / Relaxing Only",
    desc: "Joining the stay for beach relaxation, yoga, or island excursions without surf lessons.",
  },
];

export { ALL_COUNTRIES as COUNTRIES, type CountryOption } from "./countriesData";

export function formatBookingDate(date?: Date): { formatted: string; weekday: string } {
  if (!date) return { formatted: "Select date", weekday: "" };
  return {
    formatted: date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }),
    weekday: date.toLocaleDateString("en-US", { weekday: "short" }),
  };
}
