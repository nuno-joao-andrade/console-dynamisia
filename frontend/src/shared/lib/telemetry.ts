import { useEffect, useRef } from 'react';
import { getActiveDisplayPreferences } from './format';

export interface TelemetryEventInput {
  role?: 'creator' | 'brand' | 'admin' | string;
  workspaceId?: string | null;
  entityType?: 'creator' | 'brand' | string | null;
  entityId?: string | null;
  eventName: string;
  route?: string;
  targetElement?: string;
  durationMs?: number;
  metadata?: Record<string, unknown>;
  useBeacon?: boolean;
}

const TELEMETRY_ENDPOINT = '/api/v1/telemetry/events';

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

function buildPayload(input: TelemetryEventInput) {
  const currentRoute =
    input.route ??
    (typeof window !== 'undefined'
      ? window.location.hash.replace(/^#/, '') || window.location.pathname || '/'
      : '/');
  const prefs = getActiveDisplayPreferences();
  return {
    role: input.role ?? 'creator',
    workspace_id: input.workspaceId ?? null,
    entity_type: input.entityType ?? (input.role === 'brand' ? 'brand' : 'creator'),
    entity_id: input.entityId ?? input.workspaceId ?? null,
    event_name: input.eventName,
    route: currentRoute,
    target_element: input.targetElement ?? null,
    duration_ms: typeof input.durationMs === 'number' ? Math.max(0, Math.round(input.durationMs)) : null,
    metadata: {
      locale: prefs.locale,
      display_currency: prefs.displayCurrency ?? 'EUR',
      ...(input.metadata ?? {}),
    },
    timestamp: new Date().toISOString(),
  };
}

function forwardToGoogleAnalytics(input: TelemetryEventInput) {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') return;
  try {
    window.gtag('event', input.eventName, {
      event_category: input.role ?? 'customer',
      event_label: input.targetElement ?? input.route ?? '',
      value: typeof input.durationMs === 'number' ? Math.round(input.durationMs) : 1,
      workspace_id: input.workspaceId ?? undefined,
      entity_type: input.entityType ?? undefined,
    });
  } catch {
    // Never let GA errors disrupt product UX
  }
}

export function trackTelemetryEvent(input: TelemetryEventInput): void {
  if (typeof window === 'undefined' || !input.eventName) return;

  forwardToGoogleAnalytics(input);
  const body = JSON.stringify(buildPayload(input));

  if (input.useBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    try {
      const blob = new Blob([body], { type: 'application/json' });
      if (navigator.sendBeacon(TELEMETRY_ENDPOINT, blob)) {
        return;
      }
    } catch {
      // Fallback to fetch below
    }
  }

  try {
    void fetch(TELEMETRY_ENDPOINT, {
      method: 'POST',
      credentials: 'include',
      keepalive: Boolean(input.useBeacon),
      headers: { 'content-type': 'application/json' },
      body,
    }).catch(() => {});
  } catch {
    // Non-blocking telemetry
  }
}

export interface UseDwellTelemetryOptions {
  enabled: boolean;
  role?: 'creator' | 'brand' | 'admin' | string;
  workspaceId?: string | null;
  entityType?: 'creator' | 'brand' | string | null;
  entityId?: string | null;
  eventName: string;
  route?: string;
  targetElement?: string;
  metadata?: Record<string, unknown>;
  heartbeatMs?: number;
  maxIdleMs?: number;
}

/**
 * Tracks active dwell time on a view/section.
 * - Pauses when the browser tab becomes hidden (`visibilitychange`).
 * - Caps idle time after `maxIdleMs` of no pointer/keyboard/scroll activity.
 * - Flushes periodically via heartbeat and on unmount / `pagehide` via `navigator.sendBeacon`.
 */
export function useDwellTelemetry({
  enabled,
  role = 'creator',
  workspaceId = null,
  entityType = null,
  entityId = null,
  eventName,
  route,
  targetElement,
  metadata,
  heartbeatMs = 30_000,
  maxIdleMs = 120_000,
}: UseDwellTelemetryOptions): void {
  const metaRef = useRef(metadata);
  metaRef.current = metadata;

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || typeof document === 'undefined') return;

    let activeStart = document.visibilityState === 'visible' ? Date.now() : null;
    let lastActivityAt = Date.now();
    let accruedMs = 0;

    const accrueElapsed = (now: number) => {
      if (activeStart === null) return;
      const effectiveEnd = Math.min(now, lastActivityAt + maxIdleMs);
      if (effectiveEnd > activeStart) {
        accruedMs += effectiveEnd - activeStart;
      }
      activeStart = document.visibilityState === 'visible' ? now : null;
    };

    const flush = (useBeacon: boolean) => {
      const now = Date.now();
      accrueElapsed(now);
      if (accruedMs < 500) {
        accruedMs = 0;
        return;
      }
      const durationToSend = accruedMs;
      accruedMs = 0;
      trackTelemetryEvent({
        role,
        workspaceId,
        entityType,
        entityId,
        eventName,
        route,
        targetElement,
        durationMs: durationToSend,
        metadata: metaRef.current,
        useBeacon,
      });
    };

    const onActivity = () => {
      const now = Date.now();
      if (document.visibilityState === 'visible') {
        if (activeStart !== null && now - lastActivityAt > maxIdleMs) {
          accrueElapsed(now);
        }
        if (activeStart === null) {
          activeStart = now;
        }
      }
      lastActivityAt = now;
    };

    const onVisibilityChange = () => {
      const now = Date.now();
      if (document.visibilityState === 'hidden') {
        accrueElapsed(now);
        activeStart = null;
        flush(true);
      } else {
        lastActivityAt = now;
        activeStart = now;
      }
    };

    const onPageHide = () => {
      flush(true);
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pointerdown', onActivity, { passive: true });
    window.addEventListener('keydown', onActivity, { passive: true });
    window.addEventListener('scroll', onActivity, { passive: true });

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        flush(false);
      }
    }, heartbeatMs);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pointerdown', onActivity);
      window.removeEventListener('keydown', onActivity);
      window.removeEventListener('scroll', onActivity);
      flush(true);
    };
  }, [enabled, role, workspaceId, entityType, entityId, eventName, route, targetElement, heartbeatMs, maxIdleMs]);
}
