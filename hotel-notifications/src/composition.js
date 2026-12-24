/**
 * Composition root: the single source of wiring between layers.
 * Follows Clean Architecture: presentation components import from this module.
 */
import { getEmailJsConfig } from './config/emailjs.config.js';
import { HOTEL, ROOMS } from './config/hotel.config.js';
import { GetBookingQuote } from './application/GetBookingQuote.js';
import { SendBookingNotification } from './application/SendBookingNotification.js';
import { SendContactNotification } from './application/SendContactNotification.js';
import { generateBookingReference } from './infrastructure/browser/bookingReference.js';
import { createSubmissionGuard, isHoneypotTripped } from './infrastructure/browser/submissionGuard.js';
import { EmailJsNotificationGateway } from './infrastructure/emailjs/EmailJsNotificationGateway.js';
import { createFormatters } from './infrastructure/emailjs/formatters.js';

const formatter = createFormatters(HOTEL);

function createGateway(hotelEmailOverride) {
  return new EmailJsNotificationGateway({
    config: getEmailJsConfig(),
    formatter,
    hotelName: HOTEL.name,
    hotelEmail: hotelEmailOverride || HOTEL.email,
    hotelAddress: HOTEL.address,
    hotelPhone: HOTEL.phone,
  });
}

const notificationGateway = createGateway();

const sendContactUseCase = new SendContactNotification({ notificationGateway });
const sendBookingUseCase = new SendBookingNotification({
  notificationGateway,
  rooms: ROOMS,
  timeZone: HOTEL.timeZone,
  referenceGenerator: generateBookingReference,
});
const getBookingQuoteUseCase = new GetBookingQuote({ rooms: ROOMS });

/** Backwards-compatible dependency container. */
export const container = Object.freeze({
  rooms: ROOMS,
  formatMoney: formatter.money,
  sendContactNotification: sendContactUseCase,
  sendBookingNotification: sendBookingUseCase,
  getBookingQuote: getBookingQuoteUseCase,
});

/**
 * Convenient, resilient helper to send a contact form notification to the hotel inbox.
 * Sends directly through the EmailJS gateway after sanitization so website messages
 * already validated and stored in the database are never silently dropped for optional
 * fields like phone number or custom formatting.
 *
 * @param {{ fullName?: string, name?: string, email: string, phone?: string, subject?: string, message: string, toEmail?: string }} payload
 */
export async function sendContactEmail(payload) {
  const sentAt = new Date();
  const gateway = createGateway(payload?.toEmail);

  const sanitized = {
    name: String(payload?.fullName || payload?.name || 'Website Visitor').trim(),
    email: String(payload?.email || '').trim(),
    phone: String(payload?.phone || '').trim() || 'Not provided',
    subject: String(payload?.subject || '').trim() || 'Website Inquiry',
    message: String(payload?.message || '').trim(),
    toEmail: payload?.toEmail,
  };

  return gateway.sendContactNotification(sanitized, sentAt);
}

/**
 * Convenient, resilient helper to send a booking notification to the hotel inbox.
 *
 * @param {{
 *   reference?: string,
 *   guestFullName?: string,
 *   name?: string,
 *   guestEmail?: string,
 *   email?: string,
 *   guestPhone?: string,
 *   phone?: string,
 *   roomName?: string,
 *   checkIn: string,
 *   checkOut: string,
 *   nights: number | string,
 *   guestCount?: number | string,
 *   guests?: number | string,
 *   totalPrice: string | number,
 *   pricePerNight?: string | number,
 *   notes?: string,
 *   specialRequests?: string,
 *   toEmail?: string
 * }} payload
 */
export async function sendBookingEmail(payload) {
  const sentAt = new Date();
  const gateway = createGateway(payload?.toEmail);

  // Send directly through the gateway to handle website-specific multi-room / dynamic pricing structures
  return gateway.sendBookingNotification(payload, sentAt);
}

export function isEmailJsConfigured() {
  return getEmailJsConfig().isConfigured;
}

export {
  createSubmissionGuard,
  isHoneypotTripped,
  getEmailJsConfig,
  HOTEL,
  ROOMS,
};
