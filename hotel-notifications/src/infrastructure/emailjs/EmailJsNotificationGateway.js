import { NotificationDeliveryError } from '../../application/errors.js';
import { getEmailJsConfig } from '../../config/emailjs.config.js';
import { toBookingTemplateParams, toContactTemplateParams } from './templateParams.js';

const EMAILJS_API_ENDPOINT = 'https://api.emailjs.com/api/v1.0/email/send';
const EMAILJS_LIB_VERSION = '4.4.1';
const DEFAULT_REQUEST_TIMEOUT_MS = 10_000;
const MAX_RETRY_ATTEMPTS = 2;
const RETRY_DELAY_MS = 750;
const MAX_KEEPALIVE_BYTES = 55_000;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableStatus(status) {
  return status === 408 || status === 429 || status >= 500;
}

/**
 * Sends notifications through EmailJS.
 *
 * Designed with high resilience and security:
 * - Uses native `fetch` by default matching `@emailjs/browser` v4 REST payload.
 * - Falls back to `globalThis.emailjs` if loaded.
 * - Supports `keepalive: true` so navigation/tab close cannot abort delivery.
 * - Automatically retries transient network / 5xx failures once.
 * - Enforces timeout protection and clear diagnostic error messages.
 */
export class EmailJsNotificationGateway {
  #sdk;
  #config;
  #format;
  #hotelName;
  #hotelEmail;
  #hotelMeta;

  constructor({
    sdk = globalThis.emailjs,
    config,
    formatter,
    hotelName,
    hotelEmail,
    hotelAddress,
    hotelPhone,
  } = {}) {
    this.#sdk = sdk;
    this.#config = config || getEmailJsConfig();
    this.#format = formatter;
    this.#hotelName = hotelName;
    this.#hotelEmail = hotelEmail || 'pelanawhitehouse@gmail.com';
    this.#hotelMeta = {
      address: hotelAddress,
      phone: hotelPhone,
    };

    if (this.#sdk && typeof this.#sdk.init === 'function' && this.#config.publicKey) {
      try {
        this.#sdk.init({ publicKey: this.#config.publicKey });
      } catch (err) {
        console.warn('[EmailJsNotificationGateway] SDK init warning:', err);
      }
    }
  }

  sendContactNotification(message, sentAt) {
    return this.#send(
      'contact',
      toContactTemplateParams(
        message,
        sentAt,
        this.#format,
        this.#hotelName,
        this.#hotelEmail,
        this.#hotelMeta,
      ),
    );
  }

  sendBookingNotification(booking, sentAt) {
    return this.#send(
      'booking',
      toBookingTemplateParams(
        booking,
        sentAt,
        this.#format,
        this.#hotelName,
        this.#hotelEmail,
        this.#hotelMeta,
      ),
    );
  }

  async #send(templateKey, params) {
    const config = this.#config || getEmailJsConfig();
    const templateId = config.templates?.[templateKey];

    if (!config.publicKey || !config.serviceId || !templateId) {
      throw new NotificationDeliveryError(
        `EmailJS is not fully configured for "${templateKey}". Check your environment variables.`
      );
    }

    // 1. If global/passed SDK is available, use it first
    if (this.#sdk && typeof this.#sdk.send === 'function') {
      try {
        return await this.#sdk.send(config.serviceId, templateId, params);
      } catch (cause) {
        const status = cause?.status ?? 'error';
        const detail = cause?.text ?? cause?.message ?? 'unknown SDK error';
        throw new NotificationDeliveryError(`EmailJS SDK failed (${status}): ${detail}`, { cause });
      }
    }

    // 2. Direct REST API POST matching @emailjs/browser v4 payload with automatic retry
    const serializedBody = JSON.stringify({
      lib_version: EMAILJS_LIB_VERSION,
      service_id: config.serviceId,
      template_id: templateId,
      user_id: config.publicKey,
      template_params: params,
    });

    const useKeepalive = serializedBody.length < MAX_KEEPALIVE_BYTES;
    let lastError = null;

    for (let attempt = 1; attempt <= MAX_RETRY_ATTEMPTS; attempt++) {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timeoutId = controller
        ? setTimeout(() => controller.abort(), DEFAULT_REQUEST_TIMEOUT_MS)
        : null;

      try {
        const response = await fetch(EMAILJS_API_ENDPOINT, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json, text/plain, */*',
          },
          body: serializedBody,
          keepalive: useKeepalive,
          signal: controller?.signal,
        });

        if (response.ok) {
          return { status: response.status, text: 'OK' };
        }

        const errorText = await response.text().catch(() => '');
        const err = new NotificationDeliveryError(
          `EmailJS HTTP error ${response.status}: ${errorText || response.statusText}`
        );
        err.status = response.status;

        if (!isRetryableStatus(response.status) || attempt === MAX_RETRY_ATTEMPTS) {
          throw err;
        }
        lastError = err;
      } catch (cause) {
        if (cause instanceof NotificationDeliveryError) {
          if (!isRetryableStatus(cause.status) || attempt === MAX_RETRY_ATTEMPTS) {
            throw cause;
          }
          lastError = cause;
        } else {
          const isAbort = cause?.name === 'AbortError';
          const message = isAbort
            ? 'EmailJS request timed out.'
            : `EmailJS network failure: ${cause?.message || 'unknown'}`;
          const err = new NotificationDeliveryError(message, { cause });
          if (attempt === MAX_RETRY_ATTEMPTS) {
            throw err;
          }
          lastError = err;
        }
      } finally {
        if (timeoutId) clearTimeout(timeoutId);
      }

      await sleep(RETRY_DELAY_MS * attempt);
    }

    throw lastError || new NotificationDeliveryError('EmailJS delivery failed after retries.');
  }
}
