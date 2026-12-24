import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { EmailJsNotificationGateway } from '../src/infrastructure/emailjs/EmailJsNotificationGateway.js';
import { createFormatters } from '../src/infrastructure/emailjs/formatters.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const TEMPLATES_DIR = resolve(__dirname, '../email-templates');

const dummyConfig = {
  publicKey: 'test_public_key',
  serviceId: 'test_service_id',
  templates: {
    contact: 'template_contact_test',
    booking: 'template_booking_test',
  },
};

const formatter = createFormatters({
  locale: 'en-GB',
  timeZone: 'Asia/Colombo',
  currency: 'EUR',
});

test('EmailJsNotificationGateway sends contact email payload via fetch', async () => {
  let capturedUrl = '';
  let capturedBody = null;

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    capturedUrl = url;
    capturedBody = JSON.parse(options.body);
    return {
      ok: true,
      status: 200,
      text: async () => 'OK',
    };
  };

  try {
    const gateway = new EmailJsNotificationGateway({
      config: dummyConfig,
      formatter,
      hotelName: 'Ocean Air Weligama',
      sdk: null, // Test fetch path
    });

    const result = await gateway.sendContactNotification(
      {
        subject: 'General Question',
        name: 'Sunil Perera',
        email: 'sunil@example.com',
        phone: '+94 77 000 0000',
        message: 'Hello from Weligama!',
      },
      new Date('2026-11-09T10:00:00Z')
    );

    assert.equal(result.status, 200);
    assert.equal(capturedUrl, 'https://api.emailjs.com/api/v1.0/email/send');
    assert.equal(capturedBody.service_id, 'test_service_id');
    assert.equal(capturedBody.template_id, 'template_contact_test');
    assert.equal(capturedBody.user_id, 'test_public_key');
    assert.equal(capturedBody.template_params.hotel_name, 'Ocean Air Weligama');
    assert.equal(capturedBody.template_params.name, 'Sunil Perera');
    assert.equal(capturedBody.template_params.email, 'sunil@example.com');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('EmailJsNotificationGateway sends booking email payload via fetch with accurate fields', async () => {
  let capturedBody = null;

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    capturedBody = JSON.parse(options.body);
    return {
      ok: true,
      status: 200,
      text: async () => 'OK',
    };
  };

  try {
    const gateway = new EmailJsNotificationGateway({
      config: dummyConfig,
      formatter,
      hotelName: 'Ocean Air Weligama',
      sdk: null,
    });

    const result = await gateway.sendBookingNotification(
      {
        reference: 'OW-20261109-TEST',
        guestFullName: 'Elena Rostova',
        guestEmail: 'elena@example.com',
        guestPhone: '+33 6 12 34 56 78',
        roomName: 'Ocean Deluxe Villa',
        checkIn: '2026-12-10',
        checkOut: '2026-12-17',
        nights: 7,
        guestCount: 2,
        totalPrice: '€1,750.00',
        pricePerNight: '€250.00',
        specialRequests: 'Late arrival at 9 PM. Airport pickup requested.',
      },
      new Date('2026-11-09T10:00:00Z')
    );

    assert.equal(result.status, 200);
    assert.equal(capturedBody.template_id, 'template_booking_test');
    assert.equal(capturedBody.template_params.hotel_name, 'Ocean Air Weligama');
    assert.equal(capturedBody.template_params.booking_ref, 'OW-20261109-TEST');
    assert.equal(capturedBody.template_params.guest_name, 'Elena Rostova');
    assert.equal(capturedBody.template_params.email, 'elena@example.com');
    assert.equal(capturedBody.template_params.phone, '+33 6 12 34 56 78');
    assert.equal(capturedBody.template_params.room_name, 'Ocean Deluxe Villa');
    assert.equal(capturedBody.template_params.nights, '7');
    assert.equal(capturedBody.template_params.guests, '2');
    assert.equal(capturedBody.template_params.total_price, '€1,750.00');
    assert.equal(capturedBody.template_params.price_per_night, '€250.00');
    assert.equal(capturedBody.template_params.notes, 'Late arrival at 9 PM. Airport pickup requested.');
    assert.equal(capturedBody.template_params.reply_to, 'elena@example.com');
    assert.equal(capturedBody.template_params.to_email, 'pelanawhitehouse@gmail.com');
    assert.equal(capturedBody.template_params.hotel_email, 'pelanawhitehouse@gmail.com');
    assert.equal(capturedBody.lib_version, '4.4.1');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('EmailJsNotificationGateway retries once on transient network error and succeeds', async () => {
  let attempts = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    attempts++;
    if (attempts === 1) {
      throw new Error('Temporary socket reset');
    }
    return {
      ok: true,
      status: 200,
      text: async () => 'OK',
    };
  };

  try {
    const gateway = new EmailJsNotificationGateway({
      config: dummyConfig,
      formatter,
      hotelName: 'Ocean Air Weligama',
      hotelEmail: 'pelanawhitehouse@gmail.com',
      sdk: null,
    });

    const result = await gateway.sendContactNotification(
      {
        subject: 'Retry Check',
        name: 'Kasun Silva',
        email: 'kasun@example.com',
        phone: 'Not provided',
        message: 'Checking retry resilience on contact notification.',
      },
      new Date('2026-11-09T10:00:00Z'),
    );

    assert.equal(attempts, 2);
    assert.equal(result.status, 200);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('EmailJS HTML templates match all templateParams keys and contain no spam triggers', async () => {
  const bookingHtml = readFileSync(resolve(TEMPLATES_DIR, 'booking-notification.html'), 'utf8');
  const contactHtml = readFileSync(resolve(TEMPLATES_DIR, 'contact-notification.html'), 'utf8');

  const extractVars = (html) =>
    Array.from(new Set([...html.matchAll(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g)].map((m) => m[1])));

  const capturedPayloads = {};
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (_url, options) => {
    const body = JSON.parse(options.body);
    capturedPayloads[body.template_id] = body.template_params;
    return { ok: true, status: 200, text: async () => 'OK' };
  };

  try {
    const gateway = new EmailJsNotificationGateway({
      config: dummyConfig,
      formatter,
      hotelName: 'Ocean Air Weligama',
      hotelEmail: 'pelanawhitehouse@gmail.com',
      hotelAddress: 'No 42 Jayasayurupura Pelana, Weligama, Sri Lanka 81700',
      hotelPhone: '+94 76 579 1763',
      sdk: null,
    });

    await gateway.sendBookingNotification(
      {
        reference: 'OW-20261224-FULL',
        guestFullName: 'Lukas Weber',
        guestEmail: 'lukas@example.de',
        guestPhone: '+49 170 5550199',
        guestCountry: 'Germany',
        paymentMethod: 'Bank Transfer (to be arranged on confirmation)',
        roomName: 'Standard twin rooms - 1st floor',
        roomsSummary: '- Standard twin rooms - 1st floor (Up to 2 guests) - EUR 420.00 (EUR 60.00/night x 7 nights)',
        packagesSummary: '- Standard twin rooms - 1st floor: Surfer Starter Package',
        addonsSummary: '- Private Surf Coaching (x2 @ EUR 35.00) - EUR 70.00',
        airportSummary: 'Pick-up: Included (EUR 65.00)\nFlight UL504 | Date: 2026-12-24 | Time: 14:30\nSurfboard Luggage: Yes',
        offerSummary: 'Early Bird 10% (10% discount)',
        checkIn: '2026-12-24',
        checkOut: '2026-12-31',
        nights: 7,
        guestCount: 2,
        roomSubtotal: 'EUR 420.00',
        addonsSubtotal: 'EUR 70.00',
        airportSubtotal: 'EUR 65.00',
        pricePerNight: 'EUR 79.29',
        totalPrice: 'EUR 555.00',
        specialRequests: 'Vegetarian breakfast please.',
      },
      new Date('2026-12-24T09:30:00Z'),
    );

    await gateway.sendContactNotification(
      {
        subject: 'Surf Lesson Inquiry',
        name: 'Anna Lindqvist',
        email: 'anna@example.se',
        phone: '+46 70 123 4567',
        message: 'Do you offer beginner boards in January?',
      },
      new Date('2026-12-24T09:30:00Z'),
    );

    const bookingParams = capturedPayloads[dummyConfig.templates.booking];
    const contactParams = capturedPayloads[dummyConfig.templates.contact];

    for (const key of extractVars(bookingHtml)) {
      assert.ok(
        typeof bookingParams[key] === 'string' && bookingParams[key].length > 0,
        `Booking template placeholder {{${key}}} must be populated`,
      );
    }

    for (const key of extractVars(contactHtml)) {
      assert.ok(
        typeof contactParams[key] === 'string' && contactParams[key].length > 0,
        `Contact template placeholder {{${key}}} must be populated`,
      );
    }

    // Verify anti-spam safeguards on both templates
    for (const [label, html] of [
      ['booking', bookingHtml],
      ['contact', contactHtml],
    ]) {
      assert.equal(/display\s*:\s*none/i.test(html), false, `${label} must not use hidden display:none text`);
      assert.equal(/opacity\s*:\s*0/i.test(html), false, `${label} must not use zero-opacity text`);
      assert.equal(/font-size\s*:\s*1px/i.test(html), false, `${label} must not use 1px hidden text`);
      assert.equal(/mailto:\{\{email\}\}\?subject=/i.test(html), false, `${label} must not use dynamic mailto query button`);
      assert.equal(/Automated\s+(booking|enquiry)\s+notification/i.test(html), false, `${label} must avoid automated boilerplate`);
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

