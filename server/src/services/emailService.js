import { env } from '../config/env.js';

let customMailHandler = null;

/**
 * Allows tests to intercept outgoing verification/reset messages without leaking tokens in HTTP responses.
 */
export function setMailTestHandler(handler) {
  customMailHandler = handler;
}

export async function sendTransactionalEmail({ to, subject, text, token, type }) {
  if (customMailHandler) {
    await customMailHandler({ to, subject, text, token, type });
    return { delivered: true, mode: 'test-hook' };
  }

  // If SMTP is configured, an SMTP transport would send here; in local dev mode we log safely without exposing credentials.
  if (env.nodeEnv === 'development') {
    console.info(`[SpendWise Mailer:DEV] To=${to} | Subject="${subject}" | ${text}`);
  }
  return { delivered: false, mode: 'console-dev' };
}
