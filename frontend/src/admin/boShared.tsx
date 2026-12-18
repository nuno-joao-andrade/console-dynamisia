import React, { useEffect, useState } from 'react';
import { Eye, KeyRound, Shield } from 'lucide-react';
import { VoiceTextArea } from '@shared/ui/CanopyPrimitives';
import {
  ConsoleBootstrapPayload,
  StepUpFamily,
  adminStepUp,
  createTeamInsight,
  fetchAdminHealth,
} from './generated/admin-api/client';

export interface BoNavItem {
  label: string;
  href: string;
  icon: string;
  sec: string;
}

export interface BoNavDomain {
  key: string;
  label: string;
  items: BoNavItem[];
}

export const STAFF_ROLE_LABELS: Record<string, string> = {
  super_admin: 'Super admin',
  operations: 'Operations',
  finance: 'Finance',
  support: 'Support',
  trust_safety: 'Trust and safety',
  account_manager: 'Account manager',
};

export const BO_NAV_DOMAINS: BoNavDomain[] = [
  {
    key: 'overview',
    label: 'Overview',
    items: [
      { label: 'Today & Live', href: '#/admin', icon: 'home', sec: 'overview' },
      { label: 'Analytics (530)', href: '#/admin/analytics', icon: 'chart', sec: 'analytics' },
      { label: 'Usage & engagement', href: '#/admin/usage', icon: 'grow', sec: 'usage' },
      { label: 'Capability map', href: '#/admin/capabilities', icon: 'compass', sec: 'capabilities' },
    ],
  },
  {
    key: 'marketplace',
    label: 'Marketplace',
    items: [
      { label: 'Matching board', href: '#/admin/matching/board', icon: 'grid', sec: 'matching/board' },
      { label: 'Matching queue', href: '#/admin/matching', icon: 'spark', sec: 'matching' },
      { label: 'Creators', href: '#/admin/creators', icon: 'users', sec: 'creators' },
      { label: 'Brand workspaces', href: '#/admin/brands', icon: 'bag', sec: 'brands' },
      { label: 'Agencies', href: '#/admin/agencies', icon: 'building', sec: 'agencies' },
      { label: 'Campaigns', href: '#/admin/campaigns', icon: 'camp', sec: 'campaigns' },
      { label: 'Jobs & reviews', href: '#/admin/jobs', icon: 'film', sec: 'jobs' },
      { label: 'Shipping desk', href: '#/admin/shipping', icon: 'box', sec: 'shipping' },
      { label: 'Brief qualifier', href: '#/admin/qualifier', icon: 'compass', sec: 'qualifier' },
    ],
  },
  {
    key: 'comm_shop',
    label: 'Community & Shop',
    items: [
      { label: 'Academy & Shop', href: '#/admin/studio-shop', icon: 'grow', sec: 'studio-shop' },
      { label: 'Community forum', href: '#/admin/community', icon: 'users', sec: 'community' },
    ],
  },
  {
    key: 'support_safety',
    label: 'Support & Safety',
    items: [
      { label: 'Support & relay', href: '#/admin/tickets', icon: 'inbox', sec: 'tickets' },
      { label: 'Pre-approval disputes', href: '#/admin/disputes', icon: 'flag', sec: 'disputes' },
      { label: 'Trust & moderation', href: '#/admin/moderation', icon: 'shield', sec: 'moderation' },
      { label: 'Under-18 compliance', href: '#/admin/compliance/minors', icon: 'alert', sec: 'compliance/minors' },
    ],
  },
  {
    key: 'finance',
    label: 'Finance',
    items: [
      { label: 'Finance overview', href: '#/admin/finance', icon: 'euro', sec: 'finance' },
      { label: 'Ledger & CoA', href: '#/admin/finance/ledger', icon: 'doc', sec: 'finance/ledger' },
      { label: 'Milestone payments', href: '#/admin/finance/payments', icon: 'pay', sec: 'finance/payments' },
      { label: 'Payouts & 2P', href: '#/admin/finance/payouts', icon: 'wallet', sec: 'finance/payouts' },
      { label: 'Invoices & VAT', href: '#/admin/finance/invoices', icon: 'doc', sec: 'finance/invoices' },
      { label: 'Managed funds', href: '#/admin/finance/budgets', icon: 'pay', sec: 'finance/budgets' },
      { label: 'Stripe & webhooks', href: '#/admin/finance/stripe', icon: 'sliders', sec: 'finance/stripe' },
    ],
  },
  {
    key: 'content_ai',
    label: 'Content & AI',
    items: [
      { label: 'Product text CMS', href: '#/admin/content', icon: 'doc', sec: 'content' },
      { label: 'Help Guide CMS', href: '#/admin/help', icon: 'book', sec: 'help' },
      { label: 'Broadcasts', href: '#/admin/broadcasts', icon: 'bell', sec: 'broadcasts' },
      { label: 'Dyna AI review', href: '#/admin/ai-review', icon: 'spark', sec: 'ai-review' },
    ],
  },
  {
    key: 'governance',
    label: 'Governance',
    items: [
      { label: 'Staff & RBAC', href: '#/admin/staff', icon: 'users', sec: 'staff' },
      { label: 'Platform config', href: '#/admin/config', icon: 'gear', sec: 'config' },
      { label: 'Audit & WORM', href: '#/admin/audit', icon: 'shield', sec: 'audit' },
      { label: 'GDPR & privacy', href: '#/admin/privacy', icon: 'lock', sec: 'privacy' },
    ],
  },
];

export const ADMIN_PAGE_RBAC: Record<string, string[]> = {
  overview: ['super_admin', 'operations', 'finance', 'support', 'trust_safety', 'account_manager'],
  analytics: ['super_admin', 'operations', 'finance', 'support', 'trust_safety', 'account_manager'],
  usage: ['super_admin', 'operations', 'finance', 'support', 'trust_safety', 'account_manager'],
  capabilities: ['super_admin', 'operations', 'finance', 'support', 'trust_safety', 'account_manager'],
  matching: ['super_admin', 'operations', 'support', 'trust_safety', 'account_manager'],
  'matching/board': ['super_admin', 'operations', 'support', 'trust_safety', 'account_manager'],
  creators: ['super_admin', 'operations', 'finance', 'support', 'trust_safety'],
  brands: ['super_admin', 'operations', 'finance', 'support', 'trust_safety', 'account_manager'],
  agencies: ['super_admin', 'operations', 'finance', 'support', 'trust_safety', 'account_manager'],
  campaigns: ['super_admin', 'operations', 'finance', 'support', 'trust_safety', 'account_manager'],
  jobs: ['super_admin', 'operations', 'finance', 'support', 'trust_safety', 'account_manager'],
  deliverables: ['super_admin', 'operations', 'finance', 'support', 'trust_safety', 'account_manager'],
  shipping: ['super_admin', 'operations', 'finance', 'support', 'account_manager'],
  'studio-shop': ['super_admin', 'operations', 'support', 'trust_safety'],
  community: ['super_admin', 'operations', 'support', 'trust_safety'],
  qualifier: ['super_admin', 'operations', 'account_manager'],
  tickets: ['super_admin', 'operations', 'finance', 'support', 'trust_safety', 'account_manager'],
  disputes: ['super_admin', 'operations', 'finance', 'support', 'trust_safety'],
  moderation: ['super_admin', 'operations', 'support', 'trust_safety'],
  'compliance/minors': ['super_admin', 'operations', 'trust_safety'],
  finance: ['super_admin', 'operations', 'finance', 'support', 'account_manager'],
  'finance/ledger': ['super_admin', 'operations', 'finance'],
  'finance/payments': ['super_admin', 'operations', 'finance', 'support', 'account_manager'],
  'finance/payouts': ['super_admin', 'finance'],
  'finance/invoices': ['super_admin', 'operations', 'finance', 'support', 'account_manager'],
  'finance/budgets': ['super_admin', 'finance', 'account_manager'],
  'finance/stripe': ['super_admin', 'finance'],
  content: ['super_admin', 'operations', 'support'],
  help: ['super_admin', 'operations', 'support', 'trust_safety', 'account_manager'],
  broadcasts: ['super_admin', 'operations', 'finance', 'support', 'trust_safety', 'account_manager'],
  'ai-review': ['super_admin', 'operations'],
  staff: ['super_admin'],
  config: ['super_admin', 'finance'],
  audit: ['super_admin', 'operations', 'finance', 'trust_safety'],
  privacy: ['super_admin', 'support'],
};

export function staffCanPage(sec: string, roles: string[], extraPerms: string[] = []): boolean {
  const norm = sec.replace(/^\/?admin\/?/, '') || 'overview';
  if (norm.startsWith('campaigns/')) return true;
  if (norm === 'ai-review') {
    return (
      roles.includes('super_admin') ||
      (roles.includes('operations') && extraPerms.includes('ai_review'))
    );
  }
  const allowed = ADMIN_PAGE_RBAC[norm];
  if (!allowed) return roles.includes('super_admin');
  return roles.some((r) => allowed.includes(r));
}

export function mapLegacyAdminHash(rawHash: string): string | null {
  const clean = rawHash.replace(/^#/, '');
  if (!clean.startsWith('/a/') && clean !== '/a') return null;
  const [pathPart, qs] = clean.split('?');
  const sub = pathPart.split('/').filter(Boolean).slice(1);
  const s0 = sub[0] || '';
  let dest = '/admin';
  if (!s0 || s0 === 'overview') dest = '/admin';
  else if (s0 === 'campaign' && sub[1]) dest = `/admin/campaigns/${sub[1]}`;
  else if (s0 === 'payments') dest = '/admin/finance/payments';
  else if (s0 === 'trust') dest = '/admin/moderation';
  else if (s0 === 'support' || s0 === 'messages') dest = '/admin/tickets';
  else if (s0 === 'growth' || s0 === 'shop') dest = '/admin/studio-shop';
  else dest = `/admin/${sub.join('/')}`;
  return `#${dest}${qs ? `?${qs}` : ''}`;
}

export const REASON_CODES: Record<string, string[]> = {
  matching_approve: [
    'niche_portfolio_fit',
    'language_market_match',
    'strong_delivery_history',
    'brand_specific_request',
    'format_specialist',
    'dyna_cross_niche',
    'other',
  ],
  matching_decline: [
    'niche_mismatch',
    'language_mismatch',
    'location_mismatch',
    'portfolio_quality_gap',
    'capacity_full',
    'availability',
    'brief_requirements_not_met',
    'safety_hold',
    'other',
  ],
  reveal: [
    'shipping_fulfilment',
    'safety_investigation',
    'dispute_evidence',
    'verification',
    'payout_verification',
    'legal_request',
    'other',
  ],
  impersonation: ['support_request', 'bug_reproduction', 'safety_investigation', 'dispute_review', 'other'],
  hold: ['cancellation_request', 'dispute', 'safety_suspension', 'under_18_review', 'chargeback', 'other'],
  refund: ['cancelled_before_selection', 'dispute_outcome', 'duplicate_payment', 'goodwill', 'other'],
  config: ['pricing_decision', 'policy_change', 'bug_fix', 'pilot_tuning', 'rollback', 'other'],
  safety: ['dismiss', 'warn', 'restrict', 'suspend', 'propose_ban', 'ban'],
};

export const FIELD_GROUP_LABELS: Record<string, string> = {
  shipping_destination: 'Shipping address and phone number',
  private_socials: 'Private social profile links',
  bank_details: 'Manual payout bank account details',
  original_text: 'Unmasked message text',
  ai_prompt: 'Dyna prompt and response log',
};

export function canRevealFieldGroup(
  fieldGroup: string,
  roles: string[],
  extraPerms: string[] = []
): boolean {
  const has = (r: string) => roles.includes(r);
  if (has('super_admin')) return true;
  if (fieldGroup === 'shipping_destination' || fieldGroup === 'private_socials') {
    return has('operations') || has('trust_safety');
  }
  if (fieldGroup === 'bank_details') return has('finance');
  if (fieldGroup === 'original_text') return has('trust_safety');
  if (fieldGroup === 'ai_prompt') return has('operations') && extraPerms.includes('ai_review');
  return false;
}

export function canStartImpersonation(roles: string[]): boolean {
  return roles.some((r) => ['super_admin', 'operations', 'support', 'trust_safety'].includes(r));
}

export interface ActiveRevealEntry {
  key: string;
  revealId: string;
  fieldGroup: string;
  value: string;
  expiresAt: string;
}

export function RagPill({ status }: { status: string }) {
  const norm = status.toLowerCase();
  const map: Record<string, [string, string]> = {
    green: ['Green', 'rag-green'],
    amber: ['Amber', 'rag-amber'],
    red: ['Red', 'rag-red'],
    monitor: ['Monitor', 'rag-monitor'],
    not_computed: ['Monitor', 'rag-monitor'],
  };
  const [lbl, cls] = map[norm] ?? ['Green', 'rag-green'];
  return <span className={`rag-pill ${cls}`}>{lbl}</span>;
}

export function RevealCountdownPill({
  reveal,
  nowMs,
}: {
  reveal: ActiveRevealEntry;
  nowMs: number;
}) {
  const secs = Math.max(0, Math.round((new Date(reveal.expiresAt).getTime() - nowMs) / 1000));
  const mm = String(Math.floor(secs / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');
  return (
    <span className="reveal-pill">
      <Eye size={13} />
      <span>
        Revealed ({mm}:{ss})
      </span>
    </span>
  );
}

export interface StaffActionModalRequest {
  title: string;
  description?: string;
  summaryText?: string;
  reasonCategory: keyof typeof REASON_CODES;
  defaultAuditReason?: string;
  stepUpFamily?: StepUpFamily;
  submitLabel?: string;
  onConfirm: (input: { reasonCode: string; auditReason: string }) => Promise<void>;
}

export function StaffActionModal({
  request,
  activeStepUps,
  environment,
  onStepUpGranted,
  onClose,
}: {
  request: StaffActionModalRequest | null;
  activeStepUps: Partial<Record<StepUpFamily, string>>;
  environment: string;
  onStepUpGranted: (family: StepUpFamily, until: string) => void;
  onClose: () => void;
}) {
  const codes = request ? REASON_CODES[request.reasonCategory] ?? REASON_CODES.config : REASON_CODES.config;
  const [reasonCode, setReasonCode] = useState(codes[0] ?? 'operational');
  const [auditReason, setAuditReason] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (request) {
      const nextCodes = REASON_CODES[request.reasonCategory] ?? REASON_CODES.config;
      setReasonCode(nextCodes[0] ?? 'operational');
      setAuditReason(request.defaultAuditReason ?? '');
      setTotpCode('');
      setError(null);
      setSubmitting(false);
    }
  }, [request]);

  if (!request) return null;

  const suUntil = request.stepUpFamily ? activeStepUps[request.stepUpFamily] : undefined;
  const stepUpActive = Boolean(suUntil && new Date(suUntil).getTime() > Date.now());
  const needsStepUp = Boolean(request.stepUpFamily && !stepUpActive);

  const handleFillDevTotp = async () => {
    setError(null);
    try {
      const h = await fetchAdminHealth();
      if (h.dev_totp_code) setTotpCode(h.dev_totp_code);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch dev TOTP');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanReason = auditReason.trim();
    if (cleanReason.length < 8 || cleanReason.length > 1000) {
      setError('Audit reason must be between 8 and 1,000 characters.');
      return;
    }
    setSubmitting(true);
    try {
      if (needsStepUp && request.stepUpFamily) {
        if (totpCode.trim().length !== 6) {
          throw new Error('Enter a valid 6-digit TOTP code for step-up verification.');
        }
        const su = await adminStepUp(totpCode.trim(), request.stepUpFamily);
        onStepUpGranted(su.family, su.step_up_until);
      }
      await request.onConfirm({ reasonCode, auditReason: cleanReason });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Staff action failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="scrim" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <form className="stack" onSubmit={handleSubmit}>
          <div className="between">
            <span className="eyebrow">
              <i />
              <span>{request.stepUpFamily ? `Step-up 2FA (${request.stepUpFamily}) + Audited action` : 'Audited staff action'}</span>
            </span>
            <span className="bo-test-ribbon">Audit required</span>
          </div>
          <h3>{request.title}</h3>
          {request.description ? <p className="small muted">{request.description}</p> : null}
          {request.summaryText ? <div className="well small">{request.summaryText}</div> : null}

          <div className="grid2">
            <div className="field">
              <label htmlFor="sao-rc">Reason code</label>
              <select
                id="sao-rc"
                className="inp"
                value={reasonCode}
                onChange={(e) => setReasonCode(e.target.value)}
              >
                {codes.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {needsStepUp ? (
              <div className="field">
                <div className="between">
                  <label htmlFor="sao-otp">Step-up TOTP (6 digits)</label>
                  {environment === 'dev' && (
                    <button type="button" className="btn sm" onClick={handleFillDevTotp}>
                      <KeyRound size={12} />
                      <span>Fill dev TOTP</span>
                    </button>
                  )}
                </div>
                <input
                  id="sao-otp"
                  className="inp"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="6-digit code"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  required
                />
              </div>
            ) : (
              <div className="field">
                <label>Step-up status</label>
                <span className="tag sky" style={{ alignSelf: 'flex-start', marginTop: 6 }}>
                  <Shield size={13} />
                  <span>{request.stepUpFamily ? 'Verified (10m window)' : 'Session TOTP active'}</span>
                </span>
              </div>
            )}
          </div>

          <div className="field">
            <label htmlFor="sao-r">
              Audit reason (8 to 1,000 characters; saved in immutable hash-chained audit_events)
            </label>
            <VoiceTextArea
              id="sao-r"
              rows={2}
              placeholder="State the factual operational reason for this action..."
              value={auditReason}
              onChange={setAuditReason}
              ariaLabel="Audit reason"
            />
          </div>

          {error ? <div className="note bad">{error}</div> : null}

          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn primary" disabled={submitting}>
              {submitting ? 'Executing...' : request.submitLabel ?? 'Confirm and log'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export interface TeamInsightModalRequest {
  targetKind: 'brand' | 'creator';
  targetId?: string;
  targetName?: string;
  defaultKind?: 'insight' | 'campaign_report' | 'nudge';
  campaignId?: string;
}

const NUDGE_TEMPLATES: Array<{ label: string; topic: string; title: string; body: string }> = [
  {
    label: 'Complete creator profile',
    topic: 'profile_incomplete',
    title: 'Finish your profile to unlock campaign matches',
    body: 'Add your languages, portfolio clip, and usage-rights rates so the Dynamisia team can match you with open briefs this week.',
  },
  {
    label: 'Publish stuck draft campaign',
    topic: 'draft_stuck',
    title: 'Your draft campaign is ready for Dynamisia review',
    body: 'Whenever you are ready to launch, publish your draft and fund the first 1/3. Our team reviews every new campaign within 24 hours.',
  },
  {
    label: 'Set up payout details',
    topic: 'payout_setup',
    title: 'Connect your payout account for upcoming work',
    body: 'Complete Stripe payout setup in your Wallet so approved campaign payments release without delay.',
  },
  {
    label: 'Deliverable waiting for review',
    topic: 'review_waiting',
    title: 'A submitted video is waiting for your review',
    body: 'Open your campaign review tab to leave feedback or approve and release payment within the 72-hour review window.',
  },
];

export function SendTeamInsightModal({
  request,
  bootstrap,
  onSent,
  onClose,
}: {
  request: TeamInsightModalRequest | null;
  bootstrap: ConsoleBootstrapPayload | null;
  onSent: (message: string) => Promise<void> | void;
  onClose: () => void;
}) {
  const [targetKind, setTargetKind] = useState<'brand' | 'creator'>('brand');
  const [targetId, setTargetId] = useState('');
  const [kind, setKind] = useState<'insight' | 'campaign_report' | 'nudge'>('insight');
  const [topic, setTopic] = useState('general');
  const [campaignId, setCampaignId] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [auditReason, setAuditReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!request) return;
    setTargetKind(request.targetKind);
    const defaultBrand = bootstrap?.workspaces[0]?.id ?? '';
    const defaultCreator = bootstrap?.creators[0]?.id ?? '';
    setTargetId(request.targetId || (request.targetKind === 'brand' ? defaultBrand : defaultCreator));
    setKind(request.defaultKind ?? 'insight');
    setTopic('general');
    setCampaignId(request.campaignId ?? '');
    setTitle('');
    setBody('');
    setAuditReason(`Sent ${request.defaultKind ?? 'insight'} from Dynamisia Back Office.`);
    setError(null);
    setSubmitting(false);
  }, [request, bootstrap]);

  if (!request) return null;

  const brands = bootstrap?.workspaces ?? [];
  const creators = bootstrap?.creators ?? [];
  const campaigns = bootstrap?.campaigns ?? [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!targetId) {
      setError('Select a brand workspace or creator.');
      return;
    }
    if (!title.trim() || !body.trim()) {
      setError('Enter both a title and message body.');
      return;
    }
    if (auditReason.trim().length < 8) {
      setError('Audit reason must be at least 8 characters.');
      return;
    }
    setSubmitting(true);
    try {
      await createTeamInsight({
        target_kind: targetKind,
        target_workspace_id: targetKind === 'brand' ? targetId : undefined,
        target_creator_id: targetKind === 'creator' ? targetId : undefined,
        kind,
        topic,
        title: title.trim(),
        body: body.trim(),
        campaign_id: campaignId || undefined,
        audit_reason: auditReason.trim(),
      });
      await onSent(`Sent ${kind.replace('_', ' ')} ("${title.trim()}") and logged to audit trail.`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="scrim" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <form className="stack" onSubmit={handleSubmit}>
          <div className="between">
            <span className="eyebrow">
              <i />
              <span>From the Dynamisia team · B.3.25</span>
            </span>
            <span className="tag sky">Copy-hygiene checked</span>
          </div>
          <h3>Send Insight, Campaign Report or Nudge</h3>
          <p className="small muted">
            Appears on Brand Insights or Creator Home as a &ldquo;From the Dynamisia team&rdquo; card. Nudges are capped at 1 per recipient every 7 days.
          </p>

          <div className="grid2">
            <div className="field">
              <label htmlFor="ti-tk">Recipient type</label>
              <select
                id="ti-tk"
                className="inp"
                value={targetKind}
                onChange={(e) => {
                  const next = e.target.value as 'brand' | 'creator';
                  setTargetKind(next);
                  setTargetId(next === 'brand' ? brands[0]?.id ?? '' : creators[0]?.id ?? '');
                }}
              >
                <option value="brand">Brand workspace</option>
                <option value="creator">Creator</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="ti-rec">Recipient</label>
              <select
                id="ti-rec"
                className="inp"
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
              >
                {targetKind === 'brand'
                  ? brands.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({w.country})
                      </option>
                    ))
                  : creators.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.short_name} ({c.country})
                      </option>
                    ))}
              </select>
            </div>
          </div>

          <div className="grid2">
            <div className="field">
              <label htmlFor="ti-kind">Message type</label>
              <select
                id="ti-kind"
                className="inp"
                value={kind}
                onChange={(e) => setKind(e.target.value as 'insight' | 'campaign_report' | 'nudge')}
              >
                <option value="insight">Insight / Tip</option>
                <option value="campaign_report">Campaign Report</option>
                <option value="nudge">Nudge (1 per week max)</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="ti-camp">Linked campaign (optional)</label>
              <select
                id="ti-camp"
                className="inp"
                value={campaignId}
                onChange={(e) => setCampaignId(e.target.value)}
              >
                <option value="">None</option>
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.workspace_name})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {kind === 'nudge' && (
            <div className="row wrap">
              {NUDGE_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.topic}
                  type="button"
                  className="btn sm"
                  onClick={() => {
                    setTopic(tpl.topic);
                    setTitle(tpl.title);
                    setBody(tpl.body);
                  }}
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          )}

          <div className="field">
            <label htmlFor="ti-title">Headline</label>
            <input
              id="ti-title"
              className="inp"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Problem-first hooks improved first-pass approval in your niche"
              required
            />
          </div>

          <div className="field">
            <label htmlFor="ti-body">Message body (no em-dashes or guarantees)</label>
            <VoiceTextArea
              id="ti-body"
              rows={3}
              value={body}
              onChange={setBody}
              placeholder="Share a clear, factual observation or next step..."
              ariaLabel="Team insight message body"
            />
          </div>

          <div className="field">
            <label htmlFor="ti-audit">Audit reason (logged in audit_events)</label>
            <input
              id="ti-audit"
              className="inp"
              value={auditReason}
              onChange={(e) => setAuditReason(e.target.value)}
              minLength={8}
              required
            />
          </div>

          {error ? <div className="note bad">{error}</div> : null}

          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn primary" disabled={submitting}>
              {submitting ? 'Sending...' : 'Send to customer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
