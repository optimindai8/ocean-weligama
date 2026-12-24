/**
 * Clean facade for hotel email notifications using EmailJS.
 * Connects the web application to the clean architecture hotel-notifications module.
 */
import {
  sendContactEmail as sendContactEmailCore,
  sendBookingEmail as sendBookingEmailCore,
  createSubmissionGuard as createSubmissionGuardCore,
  isHoneypotTripped as isHoneypotTrippedCore,
  isEmailJsConfigured,
  // @ts-expect-error Untyped JS composition module
} from "@hotel-notifications/composition.js";

export interface NotificationResult {
  ok: boolean;
  error?: string;
}

export interface ContactNotificationPayload {
  fullName: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
  toEmail?: string;
}

export interface BookingNotificationPayload {
  reference: string;
  guestFullName: string;
  guestEmail: string;
  guestPhone: string;
  guestCountry?: string;
  paymentMethod?: string;
  roomName: string;
  roomsSummary?: string;
  packagesSummary?: string;
  addonsSummary?: string;
  airportSummary?: string;
  offerSummary?: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  guestCount: number;
  roomSubtotal?: string;
  addonsSubtotal?: string;
  airportSubtotal?: string;
  cleaningFee?: string;
  totalPrice: string;
  pricePerNight?: string;
  specialRequests?: string;
  toEmail?: string;
}

/**
 * Sends a notification email to the hotel owner for a new contact form message.
 */
export async function sendContactNotification(
  payload: ContactNotificationPayload,
): Promise<NotificationResult> {
  try {
    await sendContactEmailCore({
      fullName: payload.fullName,
      email: payload.email,
      phone: payload.phone?.trim() || "Not provided",
      subject: payload.subject?.trim() || "Website Inquiry",
      message: payload.message,
      toEmail: payload.toEmail,
    });
    return { ok: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error("[Notifications] Failed to send contact email via EmailJS:", msg, error);
    return { ok: false, error: msg };
  }
}

/**
 * Sends a notification email to the hotel owner for a newly created booking with exact details.
 */
export async function sendBookingNotification(
  payload: BookingNotificationPayload,
): Promise<NotificationResult> {
  try {
    await sendBookingEmailCore({
      reference: payload.reference,
      guestFullName: payload.guestFullName,
      guestEmail: payload.guestEmail,
      guestPhone: payload.guestPhone?.trim() || "Not provided",
      guestCountry: payload.guestCountry?.trim() || "Not specified",
      paymentMethod: payload.paymentMethod?.trim() || "Bank Transfer (to be arranged on confirmation)",
      roomName: payload.roomName,
      roomsSummary: payload.roomsSummary?.trim() || payload.roomName,
      packagesSummary: payload.packagesSummary?.trim() || "Room Only (No main package selected)",
      addonsSummary: payload.addonsSummary?.trim() || "None selected",
      airportSummary: payload.airportSummary?.trim() || "Not requested",
      offerSummary: payload.offerSummary?.trim() || "None",
      checkIn: payload.checkIn,
      checkOut: payload.checkOut,
      nights: payload.nights,
      guestCount: payload.guestCount,
      roomSubtotal: payload.roomSubtotal,
      addonsSubtotal: payload.addonsSubtotal,
      airportSubtotal: payload.airportSubtotal,
      cleaningFee: payload.cleaningFee,
      totalPrice: payload.totalPrice,
      pricePerNight: payload.pricePerNight,
      specialRequests: payload.specialRequests?.trim() || "None",
      toEmail: payload.toEmail,
    });
    return { ok: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error("[Notifications] Failed to send booking email via EmailJS:", msg, error);
    return { ok: false, error: msg };
  }
}

export const submissionGuard = createSubmissionGuardCore({
  key: "ocean_weligama:contact:cooldown",
  cooldownMs: 25_000,
});
export const isHoneypotTripped = isHoneypotTrippedCore;
export { isEmailJsConfigured };
