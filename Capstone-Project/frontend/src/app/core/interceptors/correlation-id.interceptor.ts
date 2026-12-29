import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { isApiBaseUrl } from '../config/api.config';
import { APP_RUNTIME_CONFIG } from '../services/app-runtime.config';

export const CORRELATION_ID_HEADER = 'X-Correlation-Id';

function generateCorrelationId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  // Fallback for environments without crypto.randomUUID
  const bytes = new Uint8Array(16);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * Attaches an `X-Correlation-Id` header to outbound API Gateway requests so
 * frontend actions trace cleanly through backend logs, MDC, and Kafka envelopes.
 */
export const correlationIdInterceptor: HttpInterceptorFn = (req, next) => {
  const runtime = inject(APP_RUNTIME_CONFIG);
  if (!isApiBaseUrl(req.url, runtime.apiBaseUrl)) {
    return next(req);
  }
  if (req.headers.has(CORRELATION_ID_HEADER)) {
    return next(req);
  }
  return next(req.clone({ setHeaders: { [CORRELATION_ID_HEADER]: generateCorrelationId() } }));
};
