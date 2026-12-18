import React from 'react';
import { CanopyIcon } from './CanopyIcons';

export type IntegrationMode = 'google_calendar' | 'gmail';

export interface GoogleCalendarDraft {
  title?: string;
  start_iso?: string;
  end_iso?: string;
  attendees?: string[];
  notes?: string;
}

export interface GmailDraft {
  to?: string;
  subject?: string;
  body?: string;
}

export interface IntegrationConfirmModalProps {
  open: boolean;
  mode: IntegrationMode;
  initialCalendar?: GoogleCalendarDraft;
  initialGmail?: GmailDraft;
  onClose: () => void;
  onSuccess?: (result: Record<string, unknown>, mode: IntegrationMode) => void;
  onNotify?: (msg: string) => void;
  onError?: (msg: string) => void;
}

export interface GoogleIntegrationsBarProps {
  compact?: boolean;
  onNotify?: (msg: string) => void;
  onError?: (msg: string) => void;
  onOpenCalendarModal?: () => void;
  onOpenGmailModal?: () => void;
}

/**
 * v1 Feature Flags (Sections 1 & 3):
 * - Gmail follow-up flow is removed completely (`FEATURE_GMAIL_FOLLOWUP=false`).
 * - Google Calendar sync/connect is disabled for v1 and labeled "Coming soon" for v2
 *   (`FEATURE_GCAL_SYNC=false`) with no broken OAuth or event popup.
 */
export function IntegrationConfirmModal(_props: IntegrationConfirmModalProps) {
  return null;
}

export function GoogleIntegrationsBar({ compact = false }: GoogleIntegrationsBarProps) {
  return (
    <div
      className="well between wrap"
      style={{
        gap: 10,
        padding: compact ? '8px 12px' : '10px 14px',
      }}
      aria-label="Google Calendar integration status"
    >
      <div className="row wrap" style={{ gap: 10 }}>
        <span className="tiny strong muted">{'Calendar Sync:'}</span>
        <span className="tag">
          <CanopyIcon name="cal" size={12} />
          <span>{'Google Calendar sync · Coming soon (v2)'}</span>
        </span>
      </div>
    </div>
  );
}
