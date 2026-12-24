/**
 * EmailJS configuration loaded from environment variables with verified
 * Ocean Air Weligama public client defaults for zero-config production deploys.
 *
 * NOTE: EmailJS publicKey, serviceId, and templateIds are public client-side
 * identifiers (not private API secrets). Explicit static `import.meta.env.VITE_*`
 * reads ensure Vite statically replaces env overrides during production builds,
 * while falling back cleanly when `.env` is gitignored on hosts like Vercel.
 */

const DEFAULT_EMAILJS_CONFIG = Object.freeze({
  publicKey: '4_qPv50V2X0JjV4tl',
  serviceId: 'service_ejpik4l',
  contactTemplate: 'template_hvg4fpa',
  bookingTemplate: 'template_0lk1dvc',
});

function cleanValue(val) {
  return typeof val === 'string' ? val.trim() : '';
}

function getProcessEnv(key) {
  if (typeof process !== 'undefined' && process && process.env) {
    return cleanValue(process.env[key]);
  }
  return '';
}

export function getEmailJsConfig() {
  // Static property reads so Vite replaces them reliably at build time
  const vitePublicKey =
    typeof import.meta !== 'undefined' && import.meta.env
      ? cleanValue(import.meta.env.VITE_EMAILJS_PUBLIC_KEY)
      : '';
  const viteServiceId =
    typeof import.meta !== 'undefined' && import.meta.env
      ? cleanValue(import.meta.env.VITE_EMAILJS_SERVICE_ID)
      : '';
  const viteContactTemplate =
    typeof import.meta !== 'undefined' && import.meta.env
      ? cleanValue(import.meta.env.VITE_EMAILJS_CONTACT_TEMPLATE_ID)
      : '';
  const viteBookingTemplate =
    typeof import.meta !== 'undefined' && import.meta.env
      ? cleanValue(import.meta.env.VITE_EMAILJS_BOOKING_TEMPLATE_ID)
      : '';

  const publicKey =
    vitePublicKey ||
    getProcessEnv('VITE_EMAILJS_PUBLIC_KEY') ||
    getProcessEnv('EMAILJS_PUBLIC_KEY') ||
    DEFAULT_EMAILJS_CONFIG.publicKey;

  const serviceId =
    viteServiceId ||
    getProcessEnv('VITE_EMAILJS_SERVICE_ID') ||
    getProcessEnv('EMAILJS_SERVICE_ID') ||
    DEFAULT_EMAILJS_CONFIG.serviceId;

  const contactTemplate =
    viteContactTemplate ||
    getProcessEnv('VITE_EMAILJS_CONTACT_TEMPLATE_ID') ||
    getProcessEnv('EMAILJS_CONTACT_TEMPLATE_ID') ||
    DEFAULT_EMAILJS_CONFIG.contactTemplate;

  const bookingTemplate =
    viteBookingTemplate ||
    getProcessEnv('VITE_EMAILJS_BOOKING_TEMPLATE_ID') ||
    getProcessEnv('EMAILJS_BOOKING_TEMPLATE_ID') ||
    DEFAULT_EMAILJS_CONFIG.bookingTemplate;

  return Object.freeze({
    publicKey,
    serviceId,
    templates: Object.freeze({
      contact: contactTemplate,
      booking: bookingTemplate,
    }),
    isConfigured: Boolean(publicKey && serviceId && contactTemplate && bookingTemplate),
  });
}

export const EMAILJS_CONFIG = getEmailJsConfig();
