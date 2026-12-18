import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Bell,
  CheckCircle2,
  ExternalLink,
  Flag,
  Globe,
  Link2,
  Lock,
  MessageSquare,
  Phone,
  Plus,
  RefreshCw,
  Send,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  Truck,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { KpiCard, StatusPill } from '@shared/ui/CanopyPrimitives';
import { formatFriendlyDate, formatMoneyMinor } from '@shared/lib/format';
import {
  CommunityGroupAdminRow,
  CommunityReportAdminRow,
  V3OpsPayload,
  V3ShippingQueueRow,
  V3ShippingStatus,
  V3StaffRole,
  assignStaffRole,
  awardDynaStars,
  createV3Challenge,
  decideCommunityLink,
  manageV3Shipping,
  reviewCommunityGroupMember,
  reviewCommunityReport,
  reviewRedactionFlag,
  upsertAlertRoute,
} from './generated/admin-api/client';

export const V3_ROLE_OPTIONS: Array<{
  value: V3StaffRole;
  label: string;
  scope: string;
}> = [
  {
    value: 'super_admin',
    label: 'Super Admin',
    scope: 'Full platform access including Stars, Challenges, Shipping, Moderation, Alerts & RBAC',
  },
  {
    value: 'founder',
    label: 'Founder',
    scope: 'Full governance, Stars, Challenges, Shipping oversight, Alert routing & Role delegation',
  },
  {
    value: 'operations',
    label: 'Operations (Ops)',
    scope: 'Shipping & DHL quotes, Challenges, Community links, Redactions & Alert routing',
  },
  {
    value: 'moderation',
    label: 'Moderation',
    scope: 'Community external link approvals, Contact redaction review & Safety triage',
  },
  {
    value: 'stars_admin',
    label: 'Stars Admin',
    scope: 'View Dyna Stars balances, Delegate Dyna Stars & Create Creator Challenges',
  },
  {
    value: 'trust_safety',
    label: 'Trust & Safety',
    scope: 'Contact redaction flags, Community link moderation & Safety investigations',
  },
  {
    value: 'support',
    label: 'Support',
    scope: 'Shipping desk assistance, Creator notifications & Contact redaction triage',
  },
  {
    value: 'finance',
    label: 'Finance',
    scope: 'Ledger, Payouts, Milestones & Invoices',
  },
  {
    value: 'account_manager',
    label: 'Account Manager',
    scope: 'Workspace-scoped brand & shipping visibility',
  },
];

const SHIPPING_STATUS_LABELS: Record<string, string> = {
  awaiting_dhl_quote: 'Awaiting DHL Quote',
  pending: 'Pending Dispatch',
  shipped: 'Shipped',
  delivered: 'Delivered',
  issue: 'Issue Flagged',
  cancelled: 'Cancelled',
};

function hasAny(roles: string[], allowed: string[]): boolean {
  return allowed.some((r) => roles.includes(r));
}

function ShippingTaskCard({
  row,
  canManage,
  onUpdated,
  notifyBanner,
  notifyError,
}: {
  row: V3ShippingQueueRow;
  canManage: boolean;
  onUpdated: () => Promise<void>;
  notifyBanner: (msg: string) => void;
  notifyError: (msg: string) => void;
}) {
  const [status, setStatus] = useState<V3ShippingStatus>(row.status);
  const [dhlQuoteMajor, setDhlQuoteMajor] = useState<string>(
    row.dhl_quote_minor > 0 ? (row.dhl_quote_minor / 100).toFixed(2) : ''
  );
  const [carrier, setCarrier] = useState<string>(row.carrier || 'DHL');
  const [trackingNumber, setTrackingNumber] = useState<string>(row.tracking_number || '');
  const [trackingUrl, setTrackingUrl] = useState<string>(row.tracking_url || '');
  const [issueReason, setIssueReason] = useState<string>(row.issue_reason || '');
  const [creatorMsg, setCreatorMsg] = useState<string>('');
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    setStatus(row.status);
    setDhlQuoteMajor(row.dhl_quote_minor > 0 ? (row.dhl_quote_minor / 100).toFixed(2) : '');
    setCarrier(row.carrier || 'DHL');
    setTrackingNumber(row.tracking_number || '');
    setTrackingUrl(row.tracking_url || '');
    setIssueReason(row.issue_reason || '');
  }, [row]);

  const parseQuoteMinor = (): number | undefined => {
    const trimmed = dhlQuoteMajor.trim();
    if (!trimmed) return undefined;
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < 0) return undefined;
    return Math.round(parsed * 100);
  };

  const handleSaveShipping = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('save');
    try {
      const quoteMinor = parseQuoteMinor();
      if (dhlQuoteMajor.trim() && quoteMinor === undefined) {
        throw new Error('Enter a valid non-negative DHL quote amount (e.g. 24.50).');
      }
      await manageV3Shipping(row.task_id, {
        status,
        dhl_quote_minor: quoteMinor,
        carrier: carrier.trim() || 'DHL',
        tracking_number: trackingNumber.trim(),
        tracking_url: trackingUrl.trim(),
        issue_reason: issueReason.trim(),
        audit_reason: `Updated DHL quote/fulfillment for ${row.campaign_title} (${status})`,
      });
      notifyBanner(
        status === 'issue' && !row.brand_issue_notified
          ? `Saved shipping issue for "${row.campaign_title}". Brand notification remains HELD until explicitly approved.`
          : `Saved shipping update for "${row.campaign_title}" (${SHIPPING_STATUS_LABELS[status] ?? status}).`
      );
      await onUpdated();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Failed to update shipping record');
    } finally {
      setBusy(null);
    }
  };

  const handleToggleVetting = async () => {
    setBusy('vet');
    try {
      const next = !row.vetted_for_shipping;
      await manageV3Shipping(row.task_id, {
        vet_creator_for_shipping: next,
        audit_reason: `${next ? 'Vetted' : 'Revoked vetting for'} creator ${row.creator_name ?? 'unknown'} for physical shipping`,
      });
      notifyBanner(
        `${row.creator_name ?? 'Creator'} ${next ? 'vetted for physical shipping' : 'marked unvetted for shipping'}.`
      );
      await onUpdated();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Failed to update creator vetting');
    } finally {
      setBusy(null);
    }
  };

  const handleMessageCreator = async () => {
    const msg = creatorMsg.trim();
    if (!msg) {
      notifyError('Enter a message for the creator before sending.');
      return;
    }
    setBusy('msg');
    try {
      await manageV3Shipping(row.task_id, {
        status: status === 'issue' ? 'issue' : undefined,
        issue_reason: issueReason.trim() || undefined,
        notify_creator_message: msg,
        audit_reason: `Notified creator regarding shipping for ${row.campaign_title}`,
      });
      setCreatorMsg('');
      notifyBanner(`Sent shipping notification to ${row.creator_name ?? 'creator'}.`);
      await onUpdated();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Failed to notify creator');
    } finally {
      setBusy(null);
    }
  };

  const handleApproveNotifyBrand = async () => {
    setBusy('brand');
    try {
      await manageV3Shipping(row.task_id, {
        status: 'issue',
        issue_reason:
          issueReason.trim() ||
          row.issue_reason ||
          'Carrier delay / shipping exception confirmed by Dynamisia Logistics.',
        approve_notify_brand_issue: true,
        audit_reason: `Approved notifying brand ${row.workspace_name} about shipping issue on ${row.campaign_title}`,
      });
      notifyBanner(`Approved & sent brand shipping issue notification to ${row.workspace_name}.`);
      await onUpdated();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Failed to approve brand issue notification');
    } finally {
      setBusy(null);
    }
  };

  const isIssue = row.status === 'issue' || status === 'issue';

  return (
    <article className="card stack sm">
      <div className="between wrap">
        <div>
          <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
            <h3 style={{ margin: 0 }}>{row.campaign_title}</h3>
            <StatusPill
              status={
                row.status === 'delivered'
                  ? 'approved'
                  : row.status === 'issue'
                    ? 'disputed'
                    : row.status === 'shipped'
                      ? 'active'
                      : 'pending'
              }
              labelOverride={SHIPPING_STATUS_LABELS[row.status] ?? row.status}
            />
            {!row.has_shipping_task && (
              <span className="tag peach">Stage 1 · Pre-dispatch campaign review</span>
            )}
            {row.m2_funded && <span className="tag sky">M2 + Shipping Funded</span>}
          </div>
          <div className="small muted" style={{ marginTop: 4 }}>
            Brand: <b>{row.workspace_name}</b> · Task/Ref: <code>{row.task_id.slice(0, 8)}</code> · Created{' '}
            {formatFriendlyDate(row.created_at, 'datetime')}
          </div>
        </div>
        <div className="row wrap" style={{ gap: 8 }}>
          {row.dhl_quote_minor > 0 ? (
            <span className="tag sky">
              DHL Quote: {formatMoneyMinor(row.dhl_quote_minor, row.currency || 'EUR')}
            </span>
          ) : (
            <span className="tag peach">Needs Manual DHL Quote</span>
          )}
          {row.product_reference_url ? (
            <a
              className="btn sm"
              href={row.product_reference_url}
              target="_blank"
              rel="noreferrer"
            >
              <ExternalLink size={13} />
              <span>Product Link</span>
            </a>
          ) : (
            <span className="tag">No product URL</span>
          )}
        </div>
      </div>

      <div className="grid3">
        <div className="well stack sm">
          <div className="tiny muted" style={{ textTransform: 'uppercase', fontWeight: 700 }}>
            Brand Pickup &amp; Package Specs
          </div>
          <div className="small">
            <b>Pickup Address:</b>{' '}
            {row.shipping_pickup_address || (
              <span className="muted">Pending Stage 2 submission by brand</span>
            )}
          </div>
          <div className="small">
            <b>Weight:</b>{' '}
            {row.shipping_package_weight_grams
              ? `${row.shipping_package_weight_grams} g`
              : 'Not provided yet'}
          </div>
          <div className="small">
            <b>Dimensions:</b> {row.shipping_package_dimensions || 'Not provided yet'}
          </div>
          {row.product_reference_url ? (
            <div className="tiny" style={{ wordBreak: 'break-all' }}>
              <b>Product Reference:</b>{' '}
              <a href={row.product_reference_url} target="_blank" rel="noreferrer">
                {row.product_reference_url}
              </a>
            </div>
          ) : null}
        </div>

        <div className="well stack sm">
          <div className="between">
            <span className="tiny muted" style={{ textTransform: 'uppercase', fontWeight: 700 }}>
              Creator Shipping Address
            </span>
            <span className="tag sky">
              <Lock size={11} />
              <span>Staff-only · Hidden from brands</span>
            </span>
          </div>
          <div className="small">
            <b>Creator:</b>{' '}
            {row.creator_name
              ? `${row.creator_name} (${row.creator_country || 'EU'})`
              : 'No creator selected yet'}
          </div>
          <div className="small">
            {row.creator_shipping_address ? (
              <span>{row.creator_shipping_address}</span>
            ) : (
              <span className="muted">Creator has not entered a private shipping address yet.</span>
            )}
          </div>
          <div className="tiny muted">
            Opt-in: <b>{row.creator_shipping_opted_in ? 'Confirmed' : 'Pending'}</b>
            {row.creator_shipping_address_confirmed_at
              ? ` · Confirmed ${formatFriendlyDate(row.creator_shipping_address_confirmed_at, 'datetime')}`
              : ''}
          </div>
        </div>

        <div className="well stack sm">
          <div className="between">
            <span className="tiny muted" style={{ textTransform: 'uppercase', fontWeight: 700 }}>
              Creator Track Record (&ldquo;Movements&rdquo;)
            </span>
            <span className={`tag ${row.vetted_for_shipping ? 'sky' : 'peach'}`}>
              <UserCheck size={11} />
              <span>{row.vetted_for_shipping ? 'Vetted for Shipping' : 'Not Vetted'}</span>
            </span>
          </div>
          <div className="small">
            <b>Completed jobs:</b> {row.creator_completed_jobs} · <b>Total jobs:</b>{' '}
            {row.creator_total_jobs}
          </div>
          <p className="tiny muted" style={{ margin: 0 }}>
            Verify creator delivery history before dispatching physical products (reduces post-shipment
            abandonment risk).
          </p>
          {canManage && row.creator_id && (
            <button
              type="button"
              className={`btn sm ${row.vetted_for_shipping ? '' : 'good'}`}
              disabled={busy !== null}
              onClick={handleToggleVetting}
            >
              <ShieldCheck size={13} />
              <span>
                {busy === 'vet'
                  ? 'Saving...'
                  : row.vetted_for_shipping
                    ? 'Revoke shipping vetting'
                    : 'Vet creator for shipping'}
              </span>
            </button>
          )}
        </div>
      </div>

      {canManage ? (
        <form className="stack sm" onSubmit={handleSaveShipping}>
          <div className="grid4">
            <div className="field">
              <label>DHL Manual Quote ({row.currency || 'EUR'})</label>
              <input
                type="number"
                step="0.01"
                min="0"
                className="inp"
                placeholder="e.g. 24.50"
                value={dhlQuoteMajor}
                onChange={(e) => setDhlQuoteMajor(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Fulfillment Status</label>
              <select
                className="inp"
                value={status}
                onChange={(e) => setStatus(e.target.value as V3ShippingStatus)}
                disabled={!row.has_shipping_task}
              >
                <option value="awaiting_dhl_quote">Awaiting DHL Quote</option>
                <option value="pending">Pending Dispatch</option>
                <option value="shipped">Shipped</option>
                <option value="delivered">Delivered</option>
                <option value="issue">Issue (Gated Brand Notice)</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            <div className="field">
              <label>Carrier &amp; Tracking Code</label>
              <div className="row" style={{ gap: 6 }}>
                <input
                  className="inp"
                  style={{ width: 82 }}
                  placeholder="DHL"
                  value={carrier}
                  onChange={(e) => setCarrier(e.target.value)}
                  disabled={!row.has_shipping_task}
                />
                <input
                  className="inp"
                  placeholder="DHL-99201482"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  disabled={!row.has_shipping_task}
                />
              </div>
            </div>
            <div className="field">
              <label>Tracking URL</label>
              <input
                type="url"
                className="inp"
                placeholder="https://www.dhl.com/global-en/home/tracking.html?tracking-id=..."
                value={trackingUrl}
                onChange={(e) => setTrackingUrl(e.target.value)}
                disabled={!row.has_shipping_task}
              />
            </div>
          </div>

          <div className="grid2">
            <div className="field">
              <label>Issue Reason (logged internally; NOT sent to brand until approved)</label>
              <input
                className="inp"
                placeholder="e.g. Customs clearance hold at destination hub"
                value={issueReason}
                onChange={(e) => setIssueReason(e.target.value)}
                disabled={!row.has_shipping_task}
              />
            </div>
            <div className="field" style={{ justifyContent: 'flex-end' }}>
              <div className="row wrap" style={{ justifyContent: 'flex-end', gap: 8 }}>
                {row.tracking_url && (
                  <a
                    href={row.tracking_url}
                    target="_blank"
                    rel="noreferrer"
                    className="btn sm"
                  >
                    <ExternalLink size={13} />
                    <span>Open Tracking</span>
                  </a>
                )}
                <button type="submit" className="btn primary sm" disabled={busy !== null}>
                  <Truck size={13} />
                  <span>{busy === 'save' ? 'Saving...' : 'Save DHL Quote & Status'}</span>
                </button>
              </div>
            </div>
          </div>
        </form>
      ) : (
        <div className="small muted">
          Read-only shipping view. Super Admin, Founder, Operations, or Support role required to edit
          quotes and dispatch status.
        </div>
      )}

      {canManage && row.has_shipping_task && (
        <div className="grid2">
          <div className="well stack sm">
            <div className="tiny muted" style={{ textTransform: 'uppercase', fontWeight: 700 }}>
              <MessageSquare size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              Message / Notify Creator on Shipping or Issue
            </div>
            <div className="row" style={{ gap: 8 }}>
              <input
                className="inp"
                placeholder="e.g. DHL needs phone confirmation to complete delivery..."
                value={creatorMsg}
                onChange={(e) => setCreatorMsg(e.target.value)}
              />
              <button
                type="button"
                className="btn sm"
                disabled={busy !== null}
                onClick={handleMessageCreator}
              >
                <Send size={13} />
                <span>{busy === 'msg' ? 'Sending...' : 'Notify Creator'}</span>
              </button>
            </div>
          </div>

          <div
            className={`note ${
              row.brand_issue_notified ? 'info' : isIssue ? 'bad' : ''
            }`}
            style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}
          >
            <div className="between wrap" style={{ gap: 8 }}>
              <b className="small">
                <AlertTriangle size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                Brand Issue Notification Gate
              </b>
              {row.brand_issue_notified ? (
                <span className="tag sky">
                  Notified
                  {row.brand_issue_approved_by_name
                    ? ` by ${row.brand_issue_approved_by_name}`
                    : ''}
                </span>
              ) : isIssue ? (
                <span className="tag peach">Held · Brand NOT notified yet</span>
              ) : (
                <span className="tag">No active issue</span>
              )}
            </div>
            <div className="tiny">
              {row.brand_issue_notified
                ? `Brand workspace ${row.workspace_name} was notified on ${formatFriendlyDate(row.brand_issue_approved_at, 'datetime')}.`
                : 'Per Dynamisia Shipping Ops policy, brands are never auto-notified when a shipment hits an issue. Resolve with DHL / creator first, or explicitly approve brand notice below.'}
            </div>
            {!row.brand_issue_notified && (
              <div>
                <button
                  type="button"
                  className="btn danger sm"
                  disabled={busy !== null}
                  onClick={handleApproveNotifyBrand}
                >
                  <Bell size={13} />
                  <span>
                    {busy === 'brand'
                      ? 'Approving...'
                      : 'Approve notifying brand about issue'}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </article>
  );
}

export function V3OpsView({
  sec,
  roles,
  v3Ops,
  communityGroups,
  communityReports,
  loading,
  onRefresh,
  notifyBanner,
  notifyError,
}: {
  sec: 'shipping-desk' | 'stars' | 'safety-ops';
  roles: string[];
  v3Ops: V3OpsPayload | null;
  communityGroups?: CommunityGroupAdminRow[];
  communityReports?: CommunityReportAdminRow[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  notifyBanner: (msg: string) => void;
  notifyError: (msg: string) => void;
}) {
  const effectiveRoles = v3Ops?.caller_roles?.length ? v3Ops.caller_roles : roles;

  const canManageShipping = hasAny(effectiveRoles, ['super_admin', 'founder', 'operations', 'support']);
  const canAwardStars = hasAny(effectiveRoles, ['super_admin', 'founder', 'stars_admin']);
  const canCreateChallenges = hasAny(effectiveRoles, [
    'super_admin',
    'founder',
    'stars_admin',
    'operations',
  ]);
  const canModerateLinks = hasAny(effectiveRoles, [
    'super_admin',
    'founder',
    'moderation',
    'trust_safety',
    'operations',
  ]);
  const canReviewRedactions = hasAny(effectiveRoles, [
    'super_admin',
    'founder',
    'operations',
    'trust_safety',
    'moderation',
    'support',
  ]);
  const canModerateCommunityV4 = hasAny(effectiveRoles, [
    'super_admin',
    'founder',
    'operations',
    'moderation',
    'trust_safety',
    'support',
  ]);
  const canManageAlertRoutes = hasAny(effectiveRoles, ['super_admin', 'founder', 'operations']);
  const canAssignStaffRoles = hasAny(effectiveRoles, ['super_admin', 'founder']);

  // Shipping desk state
  const [shipFilter, setShipFilter] = useState<string>('all');

  // Stars & Challenges form state
  const [awardCreatorId, setAwardCreatorId] = useState<string>('');
  const [awardPoints, setAwardPoints] = useState<string>('25');
  const [awardReason, setAwardReason] = useState<string>('');
  const [chTitle, setChTitle] = useState<string>('');
  const [chNiche, setChNiche] = useState<string>('Beauty & Skincare');
  const [chStars, setChStars] = useState<string>('50');
  const [chDays, setChDays] = useState<string>('14');
  const [chBrief, setChBrief] = useState<string>('');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Safety, Links, Community Groups, Reports & Alerts state
  const [safetyTab, setSafetyTab] = useState<
    'all' | 'groups' | 'reports' | 'redactions' | 'links' | 'alerts' | 'roles'
  >('all');
  const [groupVisibilityFilter, setGroupVisibilityFilter] = useState<
    'all' | 'private' | 'public' | 'pending'
  >('all');
  const [reportFilter, setReportFilter] = useState<'all' | 'open' | 'resolved'>('all');
  const [reportNotes, setReportNotes] = useState<Record<string, string>>({});
  const [linkNotes, setLinkNotes] = useState<Record<string, string>>({});
  const [alertDrafts, setAlertDrafts] = useState<
    Record<'whatsapp' | 'sms' | 'phone', { destination: string; enabled: boolean }>
  >({
    whatsapp: { destination: '', enabled: false },
    sms: { destination: '', enabled: false },
    phone: { destination: '', enabled: false },
  });
  const [roleEmail, setRoleEmail] = useState<string>('');
  const [roleName, setRoleName] = useState<string>('');
  const [roleValue, setRoleValue] = useState<V3StaffRole>('stars_admin');

  useEffect(() => {
    const firstCreator = v3Ops?.stars_summary.creators[0]?.creator_id ?? '';
    if (!awardCreatorId && firstCreator) {
      setAwardCreatorId(firstCreator);
    }
  }, [v3Ops, awardCreatorId]);

  useEffect(() => {
    if (!v3Ops?.alert_routes) return;
    const next: Record<'whatsapp' | 'sms' | 'phone', { destination: string; enabled: boolean }> = {
      whatsapp: { destination: '', enabled: false },
      sms: { destination: '', enabled: false },
      phone: { destination: '', enabled: false },
    };
    for (const r of v3Ops.alert_routes) {
      next[r.channel] = { destination: r.destination, enabled: r.enabled };
    }
    setAlertDrafts(next);
  }, [v3Ops?.alert_routes]);

  const filteredShipping = useMemo(() => {
    const items = v3Ops?.shipping_queue ?? [];
    if (shipFilter === 'all') return items;
    return items.filter((item) => item.status === shipFilter);
  }, [v3Ops?.shipping_queue, shipFilter]);

  // =========================================================================
  // 1. SHIPPING & DHL DESK (/admin/shipping-desk)
  // =========================================================================
  if (sec === 'shipping-desk') {
    const queue = v3Ops?.shipping_queue ?? [];
    const awaitingQuote = queue.filter((q) => q.status === 'awaiting_dhl_quote').length;
    const inTransitOrDone = queue.filter((q) => q.status === 'shipped' || q.status === 'delivered').length;
    const activeIssues = queue.filter((q) => q.status === 'issue').length;
    const heldBrandNotices = queue.filter((q) => q.status === 'issue' && !q.brand_issue_notified).length;

    return (
      <div className="stack">
        <div className="between wrap">
          <div>
            <span className="eyebrow">
              <i />
              <span>Back Office · Operations · Two-Stage DHL Shipping</span>
            </span>
            <h2>Shipping &amp; DHL Desk</h2>
            <p className="small muted">
              Inspect brand product reference links &amp; pickup specs, verify creator shipping
              track record (&ldquo;movements&rdquo;), access private staff-only creator addresses,
              enter manual DHL quotes, share tracking links, and gate brand issue notifications.
            </p>
          </div>
          <button
            type="button"
            className="btn sm"
            disabled={loading}
            onClick={() => onRefresh()}
          >
            <RefreshCw size={14} />
            <span>{loading ? 'Refreshing...' : 'Refresh Queue'}</span>
          </button>
        </div>

        <div className="grid4">
          <KpiCard label="Shipping Campaigns" value={queue.length} detail="Tasks & Stage-1 reviews" />
          <KpiCard label="Awaiting DHL Quote" value={awaitingQuote} detail="Manual pilot simulation" />
          <KpiCard label="Shipped / Delivered" value={inTransitOrDone} detail="Tracked via DHL" />
          <KpiCard
            label="Flagged Issues"
            value={activeIssues}
            detail={`${heldBrandNotices} held pending brand approval`}
          />
        </div>

        <nav className="tabs" aria-label="Filter shipping queue">
          {[
            { key: 'all', label: `All (${queue.length})` },
            { key: 'awaiting_dhl_quote', label: `Awaiting DHL Quote (${awaitingQuote})` },
            {
              key: 'pending',
              label: `Pending (${queue.filter((q) => q.status === 'pending').length})`,
            },
            {
              key: 'shipped',
              label: `Shipped (${queue.filter((q) => q.status === 'shipped').length})`,
            },
            {
              key: 'delivered',
              label: `Delivered (${queue.filter((q) => q.status === 'delivered').length})`,
            },
            { key: 'issue', label: `Issues (${activeIssues})` },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              className={shipFilter === t.key ? 'on' : ''}
              onClick={() => setShipFilter(t.key)}
            >
              {t.label}
            </button>
          ))}
        </nav>

        {filteredShipping.length === 0 ? (
          <section className="card stack sm">
            <h3>No shipments matching this filter</h3>
            <p className="small muted">
              When brands launch campaigns with <b>Requires Shipment = Yes</b>, they appear here for
              product inspection, manual DHL quote simulation, tracking dispatch, and issue gating.
            </p>
          </section>
        ) : (
          <div className="stack">
            {filteredShipping.map((row) => (
              <ShippingTaskCard
                key={`${row.task_id}-${row.has_shipping_task ? 'task' : 'camp'}`}
                row={row}
                canManage={canManageShipping}
                onUpdated={onRefresh}
                notifyBanner={notifyBanner}
                notifyError={notifyError}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // 2. STARS & CHALLENGES (/admin/stars)
  // =========================================================================
  if (sec === 'stars') {
    const creators = v3Ops?.stars_summary.creators ?? [];
    const challenges = v3Ops?.stars_summary.challenges ?? [];
    const recentAwards = v3Ops?.stars_summary.recent_awards ?? [];
    const totalStarsAll = creators.reduce((sum, c) => sum + c.total_stars, 0);
    const openChallenges = challenges.filter((c) => c.status === 'open').length;

    const handleAwardSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      const pts = Number(awardPoints);
      if (!awardCreatorId) {
        notifyError('Select a creator to receive Dyna Stars.');
        return;
      }
      if (!Number.isInteger(pts) || pts === 0) {
        notifyError('Enter a non-zero whole number of Dyna Stars.');
        return;
      }
      if (!awardReason.trim()) {
        notifyError('Provide a short reason for delegating Dyna Stars.');
        return;
      }
      setBusyKey('award');
      try {
        const res = await awardDynaStars({
          creator_id: awardCreatorId,
          points: pts,
          reason: awardReason.trim(),
        });
        setAwardReason('');
        notifyBanner(
          `Awarded ${res.points} Dyna Stars to ${res.creator_name} (new balance: ${res.total_stars} Stars). Creator notified.`
        );
        await onRefresh();
      } catch (err) {
        notifyError(err instanceof Error ? err.message : 'Failed to delegate Dyna Stars');
      } finally {
        setBusyKey(null);
      }
    };

    const handleCreateChallenge = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!chTitle.trim() || !chBrief.trim() || !chNiche.trim()) {
        notifyError('Fill in title, niche, and brief summary for the challenge.');
        return;
      }
      setBusyKey('challenge');
      try {
        const res = await createV3Challenge({
          title: chTitle.trim(),
          brief_summary: chBrief.trim(),
          niche: chNiche.trim(),
          stars_reward: Math.max(0, Math.round(Number(chStars) || 0)),
          days_open: Math.max(1, Math.round(Number(chDays) || 14)),
        });
        setChTitle('');
        setChBrief('');
        notifyBanner(
          `Published creator challenge "${res.title}" (+${res.stars_reward} Dyna Stars).`
        );
        await onRefresh();
      } catch (err) {
        notifyError(err instanceof Error ? err.message : 'Failed to create creator challenge');
      } finally {
        setBusyKey(null);
      }
    };

    return (
      <div className="stack">
        <div className="between wrap">
          <div>
            <span className="eyebrow">
              <i />
              <span>Back Office · Growth &amp; Governance · Dyna Stars</span>
            </span>
            <h2>Dyna Stars &amp; Creator Challenges</h2>
            <p className="small muted">
              View every creator&apos;s non-cash Dyna Stars balance, delegate stars with audited
              in-app creator notifications, and launch open Creator Challenges.
            </p>
          </div>
          <button type="button" className="btn sm" disabled={loading} onClick={() => onRefresh()}>
            <RefreshCw size={14} />
            <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
          </button>
        </div>

        <div className="grid4">
          <KpiCard label="Creators Tracked" value={creators.length} detail="Active creator profiles" />
          <KpiCard label="Total Dyna Stars" value={totalStarsAll} detail="Academy + Challenges + Admin" />
          <KpiCard label="Open Challenges" value={openChallenges} detail={`${challenges.length} total`} />
          <KpiCard label="Recent Admin Awards" value={recentAwards.length} detail="Logged in dyna_star_awards" />
        </div>

        <div className="grid2">
          <section className="card stack sm">
            <div className="between">
              <h3>
                <Sparkles size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Delegate Dyna Stars
              </h3>
              <span className="tag sky">Super Admin · Founder · Stars Admin</span>
            </div>
            {canAwardStars ? (
              <form className="stack sm" onSubmit={handleAwardSubmit}>
                <div className="field">
                  <label htmlFor="v3-star-creator">Creator</label>
                  <select
                    id="v3-star-creator"
                    className="inp"
                    value={awardCreatorId}
                    onChange={(e) => setAwardCreatorId(e.target.value)}
                    required
                  >
                    <option value="">Select creator...</option>
                    {creators.map((c) => (
                      <option key={c.creator_id} value={c.creator_id}>
                        {c.short_name} ({c.skill_level}) · {c.total_stars} Stars
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid2">
                  <div className="field">
                    <label htmlFor="v3-star-pts">Dyna Stars Points</label>
                    <input
                      id="v3-star-pts"
                      type="number"
                      className="inp"
                      value={awardPoints}
                      onChange={(e) => setAwardPoints(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="v3-star-reason">Reason (shown to creator)</label>
                    <input
                      id="v3-star-reason"
                      className="inp"
                      placeholder="e.g. Outstanding hook craft & fast delivery"
                      value={awardReason}
                      onChange={(e) => setAwardReason(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="btn primary sm"
                  disabled={busyKey !== null}
                >
                  <Award size={14} />
                  <span>{busyKey === 'award' ? 'Awarding...' : 'Delegate Dyna Stars'}</span>
                </button>
              </form>
            ) : (
              <div className="note info small">
                Your current role does not allow delegating Dyna Stars. Requires Super Admin,
                Founder, or Stars Admin.
              </div>
            )}
          </section>

          <section className="card stack sm">
            <div className="between">
              <h3>
                <Plus size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Create Creator Challenge
              </h3>
              <span className="tag sky">Super Admin · Founder · Stars Admin · Ops</span>
            </div>
            {canCreateChallenges ? (
              <form className="stack sm" onSubmit={handleCreateChallenge}>
                <div className="grid2">
                  <div className="field">
                    <label htmlFor="v3-ch-title">Challenge Title</label>
                    <input
                      id="v3-ch-title"
                      className="inp"
                      placeholder="e.g. 3-Second Problem-Hook Sprint"
                      value={chTitle}
                      onChange={(e) => setChTitle(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="v3-ch-niche">Niche / Category</label>
                    <input
                      id="v3-ch-niche"
                      className="inp"
                      placeholder="Beauty & Skincare, Tech, Travel..."
                      value={chNiche}
                      onChange={(e) => setChNiche(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className="grid2">
                  <div className="field">
                    <label htmlFor="v3-ch-stars">Stars Reward</label>
                    <input
                      id="v3-ch-stars"
                      type="number"
                      min="0"
                      max="5000"
                      className="inp"
                      value={chStars}
                      onChange={(e) => setChStars(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="v3-ch-days">Days Open</label>
                    <input
                      id="v3-ch-days"
                      type="number"
                      min="1"
                      max="365"
                      className="inp"
                      value={chDays}
                      onChange={(e) => setChDays(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="v3-ch-brief">Challenge Brief Summary</label>
                  <textarea
                    id="v3-ch-brief"
                    rows={2}
                    className="inp"
                    placeholder="Explain the format, judging criteria, and submission instructions..."
                    value={chBrief}
                    onChange={(e) => setChBrief(e.target.value)}
                    required
                  />
                </div>
                <button
                  type="submit"
                  className="btn primary sm"
                  disabled={busyKey !== null}
                >
                  <Plus size={14} />
                  <span>{busyKey === 'challenge' ? 'Publishing...' : 'Publish Open Challenge'}</span>
                </button>
              </form>
            ) : (
              <div className="note info small">
                Creating challenges requires Super Admin, Founder, Stars Admin, or Operations.
              </div>
            )}
          </section>
        </div>

        <section className="card stack sm">
          <h3>Creator Dyna Stars Balances ({creators.length})</h3>
          {creators.length === 0 ? (
            <p className="small muted">No creator profiles loaded yet.</p>
          ) : (
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Creator</th>
                    <th>Skill Level</th>
                    <th>Completed Jobs</th>
                    <th>Academy / Challenges</th>
                    <th>Admin Awards</th>
                    <th>Total Stars</th>
                    <th>Recent Awards</th>
                    {canAwardStars && <th>Action</th>}
                  </tr>
                </thead>
                <tbody>
                  {creators.map((c) => (
                    <tr key={c.creator_id}>
                      <td>
                        <b>{c.short_name}</b>
                        <div className="tiny muted">{c.email}</div>
                      </td>
                      <td>
                        <span className="tag">{c.skill_level}</span>
                      </td>
                      <td>{c.completed_jobs}</td>
                      <td className="small">
                        {c.academy_stars + c.challenge_stars}
                      </td>
                      <td className="small">{c.awarded_stars}</td>
                      <td>
                        <span className="tag peach">
                          <b>{c.total_stars} Stars</b>
                        </span>
                      </td>
                      <td className="tiny">
                        {c.recent_awards.length === 0 ? (
                          <span className="muted">No admin awards yet</span>
                        ) : (
                          c.recent_awards.slice(0, 2).map((a) => (
                            <div key={a.id}>
                              <b>{a.points > 0 ? `+${a.points}` : a.points}</b> · {a.reason}
                            </div>
                          ))
                        )}
                      </td>
                      {canAwardStars && (
                        <td>
                          <button
                            type="button"
                            className="btn sm"
                            onClick={() => {
                              setAwardCreatorId(c.creator_id);
                              notifyBanner(`Selected ${c.short_name} in the Delegate Dyna Stars form above.`);
                            }}
                          >
                            Select
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="grid2">
          <section className="card stack sm">
            <h3>Active &amp; Past Creator Challenges ({challenges.length})</h3>
            {challenges.length === 0 ? (
              <p className="small muted">No creator challenges created yet.</p>
            ) : (
              <div className="tbl-wrap">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>Challenge</th>
                      <th>Niche</th>
                      <th>Reward</th>
                      <th>Entries</th>
                      <th>Ends</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {challenges.map((ch) => (
                      <tr key={ch.id}>
                        <td>
                          <b>{ch.title}</b>
                          <div className="tiny muted">{ch.brief_summary}</div>
                        </td>
                        <td className="small">{ch.niche}</td>
                        <td>
                          <span className="tag peach">+{ch.stars_reward} ★</span>
                        </td>
                        <td>{ch.entries_count}</td>
                        <td className="tiny">{formatFriendlyDate(ch.ends_at, 'detail')}</td>
                        <td>
                          <StatusPill status={ch.status === 'open' ? 'active' : 'completed'} labelOverride={ch.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="card stack sm">
            <h3>Recent Admin Dyna Star Awards ({recentAwards.length})</h3>
            {recentAwards.length === 0 ? (
              <p className="small muted">No back-office star awards recorded yet.</p>
            ) : (
              <div className="tbl-wrap">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>Creator</th>
                      <th>Points</th>
                      <th>Reason</th>
                      <th>Awarded By</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentAwards.map((aw) => (
                      <tr key={aw.id}>
                        <td>
                          <b>{aw.creator_name}</b>
                        </td>
                        <td>
                          <span className="tag peach">
                            {aw.points > 0 ? `+${aw.points}` : aw.points} ★
                          </span>
                        </td>
                        <td className="small">{aw.reason}</td>
                        <td className="tiny">{aw.awarded_by_name}</td>
                        <td className="tiny">{formatFriendlyDate(aw.created_at, 'datetime')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 3. SAFETY, COMMUNITY MODERATION, LINKS & ALERTS (/admin/safety-ops)
  // =========================================================================
  const redactionFlags = v3Ops?.redaction_flags ?? [];
  const communityLinks = v3Ops?.pending_community_links ?? [];
  const staffRoles = v3Ops?.staff_roles ?? [];
  const groups = communityGroups ?? v3Ops?.community_groups ?? [];
  const reports = communityReports ?? v3Ops?.community_reports ?? [];

  const unreviewedRedactions = redactionFlags.filter((f) => !f.reviewed).length;
  const pendingLinksCount = communityLinks.filter((p) => p.link_moderation_status === 'pending').length;
  const enabledAlertsCount = (v3Ops?.alert_routes ?? []).filter((r) => r.enabled).length;
  const publicGroupsCount = groups.filter((g) => g.is_public).length;
  const privateGroupsCount = groups.filter((g) => !g.is_public).length;
  const pendingGroupRequestsCount = groups.reduce((sum, g) => sum + g.pending_request_count, 0);
  const openReportsCount = reports.filter((r) => r.status === 'open').length;

  const filteredGroups = groups.filter((g) => {
    if (groupVisibilityFilter === 'private') return !g.is_public;
    if (groupVisibilityFilter === 'public') return g.is_public;
    if (groupVisibilityFilter === 'pending') return g.pending_request_count > 0;
    return true;
  });

  const filteredReports = reports.filter((r) => {
    if (reportFilter === 'open') return r.status === 'open';
    if (reportFilter === 'resolved') return r.status !== 'open';
    return true;
  });

  const handleReviewGroupMember = async (
    groupId: string,
    groupName: string,
    creatorId: string,
    creatorName: string,
    decision: 'accept' | 'decline'
  ) => {
    setBusyKey(`grp-${groupId}-${creatorId}`);
    try {
      await reviewCommunityGroupMember(groupId, creatorId, decision);
      notifyBanner(
        decision === 'accept'
          ? `Approved ${creatorName} to join "${groupName}". Creator notified and audited.`
          : `Declined ${creatorName} for "${groupName}". Creator notified and audited.`
      );
      await onRefresh();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Failed to review group join request');
    } finally {
      setBusyKey(null);
    }
  };

  const handleReviewReport = async (
    reportId: string,
    action: 'dismiss' | 'mark_reviewed' | 'remove_content'
  ) => {
    setBusyKey(`rep-${reportId}`);
    try {
      const note = (reportNotes[reportId] ?? '').trim();
      const res = await reviewCommunityReport(reportId, action, {
        note: note || undefined,
      });
      setReportNotes((prev) => ({ ...prev, [reportId]: '' }));
      notifyBanner(
        action === 'remove_content'
          ? `Removed reported ${res.target_kind} content and logged moderation audit event.`
          : action === 'dismiss'
            ? `Dismissed community ${res.target_kind} report.`
            : `Marked community ${res.target_kind} report as reviewed.`
      );
      await onRefresh();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Failed to update community report');
    } finally {
      setBusyKey(null);
    }
  };

  const handleMarkRedactionReviewed = async (flagId: string) => {
    setBusyKey(`red-${flagId}`);
    try {
      await reviewRedactionFlag(flagId, `Reviewed contact redaction flag ${flagId} in Safety Ops`);
      notifyBanner('Marked contact redaction flag as reviewed.');
      await onRefresh();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Failed to mark redaction flag reviewed');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDecideLink = async (postId: string, decision: 'approved' | 'rejected') => {
    setBusyKey(`lnk-${postId}`);
    try {
      const note = (linkNotes[postId] ?? '').trim();
      await decideCommunityLink(postId, { decision, note: note || undefined });
      notifyBanner(`Community post link ${decision}. Creator notified.`);
      await onRefresh();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Failed to moderate community link');
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveAlertRoute = async (channel: 'whatsapp' | 'sms' | 'phone') => {
    const draft = alertDrafts[channel];
    setBusyKey(`alert-${channel}`);
    try {
      await upsertAlertRoute({
        channel,
        destination: draft.destination.trim(),
        enabled: draft.enabled,
      });
      notifyBanner(
        `Saved ${channel.toUpperCase()} error alert route (${draft.enabled ? 'enabled' : 'disabled'}).`
      );
      await onRefresh();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : `Failed to update ${channel} alert route`);
    } finally {
      setBusyKey(null);
    }
  };

  const handleAssignRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleEmail.trim()) {
      notifyError('Enter a staff email address.');
      return;
    }
    setBusyKey('assign-role');
    try {
      const res = await assignStaffRole({
        email: roleEmail.trim(),
        role: roleValue,
        display_name: roleName.trim() || undefined,
      });
      setRoleEmail('');
      setRoleName('');
      notifyBanner(`Assigned role "${res.role}" to ${res.email}.`);
      await onRefresh();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Failed to assign staff role');
    } finally {
      setBusyKey(null);
    }
  };

  const handleRevokeRole = async (emailVal: string, roleVal: string) => {
    setBusyKey(`rev-${emailVal}-${roleVal}`);
    try {
      await assignStaffRole({
        email: emailVal,
        role: roleVal as V3StaffRole,
        revoke: true,
      });
      notifyBanner(`Revoked role "${roleVal}" from ${emailVal}.`);
      await onRefresh();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Failed to revoke staff role');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="stack">
      <div className="between wrap">
        <div>
          <span className="eyebrow">
            <i />
            <span>Back Office · Trust, Community Moderation &amp; Governance</span>
          </span>
          <h2>Safety, Community Moderation, Links &amp; Alert Routing</h2>
          <p className="small muted">
            Manage all public and private creator groups, review pending join requests and screening
            answers, resolve reported community posts and comments, review contact-redaction flags,
            approve community external links, configure alert routes, and delegate team roles.
          </p>
        </div>
        <button type="button" className="btn sm" disabled={loading} onClick={() => onRefresh()}>
          <RefreshCw size={14} />
          <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
        </button>
      </div>

      <div className="grid3">
        <KpiCard
          label="Creator Groups (All)"
          value={groups.length}
          detail={`${privateGroupsCount} private · ${publicGroupsCount} public`}
        />
        <KpiCard
          label="Pending Group Requests"
          value={pendingGroupRequestsCount}
          detail="Staff override ready for private groups"
        />
        <KpiCard
          label="Open Community Reports"
          value={openReportsCount}
          detail={`${reports.length} total post & comment reports`}
        />
        <KpiCard
          label="Unreviewed Redactions"
          value={unreviewedRedactions}
          detail={`${redactionFlags.length} logged flags`}
        />
        <KpiCard
          label="Pending Community Links"
          value={pendingLinksCount}
          detail={`${communityLinks.length} posts with links`}
        />
        <KpiCard
          label="Alerts & Staff Roles"
          value={`${enabledAlertsCount}/3 · ${staffRoles.length}`}
          detail="Alert routes · 9-role RBAC"
        />
      </div>

      <nav className="tabs" aria-label="Safety and governance sections">
        {[
          { key: 'all', label: 'All Sections' },
          {
            key: 'groups',
            label: `Creator Groups (${groups.length}${pendingGroupRequestsCount > 0 ? ` · ${pendingGroupRequestsCount} pending` : ''})`,
          },
          { key: 'reports', label: `Community Reports (${openReportsCount} open)` },
          { key: 'redactions', label: `Contact Redactions (${unreviewedRedactions})` },
          { key: 'links', label: `Community Links (${pendingLinksCount})` },
          { key: 'alerts', label: `Error Alert Routing (${enabledAlertsCount}/3)` },
          { key: 'roles', label: `Staff Roles (${staffRoles.length})` },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            className={safetyTab === t.key ? 'on' : ''}
            onClick={() => setSafetyTab(t.key as typeof safetyTab)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {(safetyTab === 'all' || safetyTab === 'groups') && (
        <section className="card stack sm">
          <div className="between wrap">
            <div>
              <h3>
                <Users size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Creator Groups (Public &amp; Private) ({groups.length})
              </h3>
              <p className="small muted" style={{ margin: 0 }}>
                Full Dynamisia staff visibility across all public and private creator groups,
                including invite codes, screening questions, and inline approval or decline for
                pending join requests.
              </p>
            </div>
            <div className="row wrap" style={{ gap: 6 }}>
              <span className="tag peach">{privateGroupsCount} private</span>
              <span className="tag sky">{publicGroupsCount} public</span>
              {pendingGroupRequestsCount > 0 && (
                <span className="tag peach">{pendingGroupRequestsCount} pending requests</span>
              )}
            </div>
          </div>

          <div className="row wrap" style={{ gap: 6 }}>
            {(
              [
                { key: 'all', label: `All (${groups.length})` },
                { key: 'private', label: `Private (${privateGroupsCount})` },
                { key: 'public', label: `Public (${publicGroupsCount})` },
                {
                  key: 'pending',
                  label: `With Pending Requests (${groups.filter((g) => g.pending_request_count > 0).length})`,
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                className={`btn sm ${groupVisibilityFilter === opt.key ? 'primary' : ''}`}
                onClick={() => setGroupVisibilityFilter(opt.key)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {filteredGroups.length === 0 ? (
            <p className="small muted">
              No creator groups match this filter yet. Public and private groups created by creators
              will appear here with full staff oversight.
            </p>
          ) : (
            <div className="stack sm">
              {filteredGroups.map((g) => (
                <div className="well stack sm" key={g.id}>
                  <div className="between wrap" style={{ gap: 8 }}>
                    <div>
                      <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
                        <b>{g.name}</b>
                        {g.is_public ? (
                          <span className="tag sky">
                            <Globe size={11} />
                            <span>Public</span>
                          </span>
                        ) : (
                          <span className="tag peach">
                            <Lock size={11} />
                            <span>Private</span>
                          </span>
                        )}
                        <span className="tag">{g.niche_topic}</span>
                        <span className="tag">{g.category}</span>
                      </div>
                      {g.description && (
                        <div className="small muted" style={{ marginTop: 4 }}>
                          {g.description}
                        </div>
                      )}
                      <div className="tiny muted" style={{ marginTop: 4 }}>
                        Organizer: <b>{g.owner_short_name}</b> ({g.owner_email}) · Invite code:{' '}
                        <code>{g.invite_code || 'N/A'}</code> · Created{' '}
                        {formatFriendlyDate(g.created_at, 'datetime')}
                      </div>
                    </div>
                    <div className="row wrap" style={{ gap: 6 }}>
                      <span className="tag sky">{g.accepted_member_count} accepted members</span>
                      {g.pending_request_count > 0 ? (
                        <span className="tag peach">{g.pending_request_count} pending</span>
                      ) : (
                        <span className="tag">0 pending</span>
                      )}
                    </div>
                  </div>

                  <div className="tiny">
                    <b>Screening question:</b>{' '}
                    {g.screening_question ? (
                      <span>{g.screening_question}</span>
                    ) : (
                      <span className="muted">None configured</span>
                    )}
                  </div>

                  {g.pending_requests.length > 0 && (
                    <div className="stack sm" style={{ marginTop: 4 }}>
                      <div
                        className="tiny muted"
                        style={{ textTransform: 'uppercase', fontWeight: 700 }}
                      >
                        Pending Join Requests ({g.pending_requests.length})
                      </div>
                      {g.pending_requests.map((req) => {
                        const isBusy = busyKey === `grp-${g.id}-${req.creator_id}`;
                        return (
                          <div
                            key={`${g.id}-${req.creator_id}`}
                            className="card stack sm"
                            style={{ padding: '10px 12px' }}
                          >
                            <div className="between wrap" style={{ gap: 8 }}>
                              <div>
                                <div className="small">
                                  <b>{req.short_name}</b>{' '}
                                  <span className="tiny muted">({req.email})</span>
                                </div>
                                <div className="tiny muted">
                                  Requested {formatFriendlyDate(req.created_at, 'datetime')}
                                </div>
                              </div>
                              {canModerateCommunityV4 ? (
                                <div className="row wrap" style={{ gap: 6 }}>
                                  <button
                                    type="button"
                                    className="btn good sm"
                                    disabled={busyKey !== null}
                                    onClick={() =>
                                      handleReviewGroupMember(
                                        g.id,
                                        g.name,
                                        req.creator_id,
                                        req.short_name,
                                        'accept'
                                      )
                                    }
                                  >
                                    <CheckCircle2 size={13} />
                                    <span>{isBusy ? 'Saving...' : 'Approve'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    className="btn danger sm"
                                    disabled={busyKey !== null}
                                    onClick={() =>
                                      handleReviewGroupMember(
                                        g.id,
                                        g.name,
                                        req.creator_id,
                                        req.short_name,
                                        'decline'
                                      )
                                    }
                                  >
                                    <XCircle size={13} />
                                    <span>{isBusy ? 'Saving...' : 'Decline'}</span>
                                  </button>
                                </div>
                              ) : (
                                <span className="tag peach">Pending review</span>
                              )}
                            </div>
                            <div className="small">
                              <b>Applicant screening answer:</b>{' '}
                              {req.screening_answer ? (
                                <span>{req.screening_answer}</span>
                              ) : (
                                <span className="muted">No answer provided</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {(safetyTab === 'all' || safetyTab === 'reports') && (
        <section className="card stack sm">
          <div className="between wrap">
            <div>
              <h3>
                <Flag size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Community Post &amp; Comment Reports ({reports.length})
              </h3>
              <p className="small muted" style={{ margin: 0 }}>
                Review user-submitted reports across public community posts and comments. Mark
                reviewed, dismiss false positives, or remove offending content with full audit
                logging.
              </p>
            </div>
            <span className="tag peach">{openReportsCount} open reports</span>
          </div>

          <div className="row wrap" style={{ gap: 6 }}>
            {(
              [
                { key: 'all', label: `All (${reports.length})` },
                { key: 'open', label: `Open (${openReportsCount})` },
                { key: 'resolved', label: `Resolved (${reports.length - openReportsCount})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                className={`btn sm ${reportFilter === opt.key ? 'primary' : ''}`}
                onClick={() => setReportFilter(opt.key)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {filteredReports.length === 0 ? (
            <p className="small muted">
              Zero community post or comment reports match this filter.
            </p>
          ) : (
            <div className="stack sm">
              {filteredReports.map((rep) => {
                const isBusy = busyKey === `rep-${rep.id}`;
                return (
                  <div className="well stack sm" key={rep.id}>
                    <div className="between wrap" style={{ gap: 8 }}>
                      <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
                        <span className={`tag ${rep.target_kind === 'post' ? 'sky' : 'peach'}`}>
                          {rep.target_kind === 'post' ? 'Post' : 'Comment'}
                        </span>
                        <b>Reason: {rep.reason}</b>
                        <span className="tiny muted">
                          · Reported by <b>{rep.reporter_display_name}</b> ({rep.reporter_email}) ·{' '}
                          {formatFriendlyDate(rep.created_at, 'datetime')}
                        </span>
                      </div>
                      <StatusPill
                        status={
                          rep.status === 'open'
                            ? 'disputed'
                            : rep.status === 'actioned'
                              ? 'approved'
                              : rep.status === 'reviewed'
                                ? 'active'
                                : 'completed'
                        }
                        labelOverride={
                          rep.status === 'actioned'
                            ? 'Content Removed'
                            : rep.status === 'open'
                              ? 'Open'
                              : rep.status === 'reviewed'
                                ? 'Reviewed'
                                : 'Dismissed'
                        }
                      />
                    </div>

                    {rep.details && (
                      <div className="small">
                        <b>Reporter details:</b> {rep.details}
                      </div>
                    )}

                    <div className="card stack sm" style={{ padding: '10px 12px' }}>
                      <div className="tiny muted">
                        {rep.target_kind === 'post' ? (
                          <>
                            Reported Post: <b>{rep.target_title ?? '[Deleted post]'}</b>
                            {rep.target_author_name ? ` · Author: ${rep.target_author_name}` : ''}
                          </>
                        ) : (
                          <>
                            Reported Comment on post:{' '}
                            <b>{rep.parent_post_title ?? '[Parent post unavailable]'}</b>
                            {rep.target_author_name ? ` · Author: ${rep.target_author_name}` : ''}
                          </>
                        )}
                      </div>
                      <div className="small" style={{ whiteSpace: 'pre-wrap' }}>
                        {rep.target_snippet}
                      </div>
                    </div>

                    {rep.reviewed_at && (
                      <div className="tiny muted">
                        Reviewed by <b>{rep.reviewed_by_name ?? 'Dynamisia Staff'}</b> on{' '}
                        {formatFriendlyDate(rep.reviewed_at, 'datetime')}
                      </div>
                    )}

                    {canModerateCommunityV4 ? (
                      <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
                        <input
                          className="inp"
                          style={{ flex: 1, minWidth: 200 }}
                          placeholder="Optional moderation note (logged in audit trail)..."
                          value={reportNotes[rep.id] ?? ''}
                          onChange={(e) =>
                            setReportNotes((prev) => ({ ...prev, [rep.id]: e.target.value }))
                          }
                        />
                        <button
                          type="button"
                          className="btn sm"
                          disabled={busyKey !== null}
                          onClick={() => handleReviewReport(rep.id, 'mark_reviewed')}
                        >
                          <CheckCircle2 size={13} />
                          <span>{isBusy ? 'Saving...' : 'Mark Reviewed'}</span>
                        </button>
                        <button
                          type="button"
                          className="btn sm"
                          disabled={busyKey !== null}
                          onClick={() => handleReviewReport(rep.id, 'dismiss')}
                        >
                          <XCircle size={13} />
                          <span>Dismiss</span>
                        </button>
                        <button
                          type="button"
                          className="btn danger sm"
                          disabled={busyKey !== null || rep.status === 'actioned'}
                          onClick={() => handleReviewReport(rep.id, 'remove_content')}
                        >
                          <Trash2 size={13} />
                          <span>
                            {rep.status === 'actioned' ? 'Content Removed' : 'Remove Content'}
                          </span>
                        </button>
                      </div>
                    ) : (
                      <div className="tiny muted">
                        Requires Super Admin, Founder, Operations, Moderation, Trust &amp; Safety,
                        or Support role to resolve community reports.
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {(safetyTab === 'all' || safetyTab === 'redactions') && (
        <section className="card stack sm">
          <div className="between wrap">
            <div>
              <h3>
                <Shield size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Contact Redaction Flags ({redactionFlags.length})
              </h3>
              <p className="small muted" style={{ margin: 0 }}>
                Every message where phone numbers, handles, emails, WhatsApp URLs, or obfuscated
                contact strings were replaced with &ldquo;Contact hidden&rdquo; is logged here.
              </p>
            </div>
            <span className="tag peach">{unreviewedRedactions} unreviewed</span>
          </div>

          {redactionFlags.length === 0 ? (
            <p className="small muted">
              Zero contact-redaction flags recorded. Any off-platform contact attempt in campaign
              messaging appears here automatically with full audit context.
            </p>
          ) : (
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Timestamp &amp; Thread</th>
                    <th>Sender</th>
                    <th>Receiver</th>
                    <th>Campaign / Brand</th>
                    <th>Flagged Text &amp; Kinds</th>
                    <th>Full Message Text</th>
                    <th>Status / Action</th>
                  </tr>
                </thead>
                <tbody>
                  {redactionFlags.map((f) => (
                    <tr key={f.id}>
                      <td className="tiny">
                        <div>{formatFriendlyDate(f.created_at, 'datetime')}</div>
                        <div>
                          Thread: <code>{f.thread_id ? f.thread_id.slice(0, 8) : 'n/a'}</code>
                        </div>
                      </td>
                      <td className="small">
                        <b>{f.sender_name}</b>
                        <div className="tiny muted">{f.sender_email}</div>
                        <div className="tiny">
                          <code>{f.sender_id.slice(0, 8)}</code>
                        </div>
                      </td>
                      <td className="small">
                        {f.receiver_email ? (
                          <>
                            <b>{f.receiver_name ?? 'Recipient'}</b>
                            <div className="tiny muted">{f.receiver_email}</div>
                            <div className="tiny">
                              <code>{f.receiver_id?.slice(0, 8)}</code>
                            </div>
                          </>
                        ) : (
                          <span className="muted tiny">Thread broadcast</span>
                        )}
                      </td>
                      <td className="small">
                        <div>
                          <b>{f.campaign_title ?? 'Direct Thread'}</b>
                        </div>
                        <div className="tiny muted">{f.workspace_name ?? 'No workspace'}</div>
                      </td>
                      <td className="small">
                        <div className="note bad tiny" style={{ padding: '4px 8px', marginBottom: 4 }}>
                          {f.flagged_text}
                        </div>
                        <div className="row wrap" style={{ gap: 4 }}>
                          {f.detected_kinds.map((k) => (
                            <span key={k} className="tag">
                              {k}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="small" style={{ maxWidth: 260, whiteSpace: 'pre-wrap' }}>
                        {f.full_message_text}
                      </td>
                      <td>
                        {f.reviewed ? (
                          <div className="stack" style={{ gap: 2 }}>
                            <span className="tag sky">
                              <CheckCircle2 size={12} />
                              <span>Reviewed</span>
                            </span>
                            <span className="tiny muted">
                              {f.reviewed_by_name ?? 'Staff'} ·{' '}
                              {formatFriendlyDate(f.reviewed_at, 'card')}
                            </span>
                          </div>
                        ) : canReviewRedactions ? (
                          <button
                            type="button"
                            className="btn primary sm"
                            disabled={busyKey !== null}
                            onClick={() => handleMarkRedactionReviewed(f.id)}
                          >
                            {busyKey === `red-${f.id}` ? 'Saving...' : 'Mark Reviewed'}
                          </button>
                        ) : (
                          <span className="tag peach">Pending review</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {(safetyTab === 'all' || safetyTab === 'links') && (
        <section className="card stack sm">
          <div className="between wrap">
            <div>
              <h3>
                <Link2 size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Community Link Approvals ({communityLinks.length})
              </h3>
              <p className="small muted" style={{ margin: 0 }}>
                Creator community posts containing external URLs require moderation review before
                links go public.
              </p>
            </div>
            <span className="tag peach">{pendingLinksCount} pending approval</span>
          </div>

          {communityLinks.length === 0 ? (
            <p className="small muted">
              No community posts containing external links are awaiting review.
            </p>
          ) : (
            <div className="stack sm">
              {communityLinks.map((post) => (
                <div className="well stack sm" key={post.id}>
                  <div className="between wrap">
                    <div>
                      <b>{post.title}</b>
                      <div className="tiny muted">
                        By <b>{post.author_name}</b> ({post.author_email}) · {post.category} ·{' '}
                        {post.niche_topic} · {post.post_kind} ·{' '}
                        {formatFriendlyDate(post.created_at, 'datetime')}
                      </div>
                    </div>
                    <StatusPill
                      status={
                        post.link_moderation_status === 'approved'
                          ? 'approved'
                          : post.link_moderation_status === 'rejected'
                            ? 'disputed'
                            : 'pending'
                      }
                      labelOverride={post.link_moderation_status}
                    />
                  </div>
                  <div className="small" style={{ whiteSpace: 'pre-wrap' }}>
                    {post.body}
                  </div>
                  {canModerateLinks ? (
                    <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
                      <input
                        className="inp"
                        style={{ flex: 1, minWidth: 220 }}
                        placeholder="Optional moderation note sent to creator..."
                        value={linkNotes[post.id] ?? ''}
                        onChange={(e) =>
                          setLinkNotes((prev) => ({ ...prev, [post.id]: e.target.value }))
                        }
                      />
                      <button
                        type="button"
                        className="btn good sm"
                        disabled={busyKey !== null}
                        onClick={() => handleDecideLink(post.id, 'approved')}
                      >
                        <CheckCircle2 size={13} />
                        <span>Approve Link</span>
                      </button>
                      <button
                        type="button"
                        className="btn danger sm"
                        disabled={busyKey !== null}
                        onClick={() => handleDecideLink(post.id, 'rejected')}
                      >
                        <XCircle size={13} />
                        <span>Reject Link</span>
                      </button>
                    </div>
                  ) : (
                    <div className="tiny muted">
                      Requires Super Admin, Founder, Moderation, Trust &amp; Safety, or Operations
                      to approve/reject links.
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {(safetyTab === 'all' || safetyTab === 'alerts') && (
        <section className="card stack sm">
          <div className="between wrap">
            <div>
              <h3>
                <Phone size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Error Alert Routing (WhatsApp · SMS · Phone)
              </h3>
              <p className="small muted" style={{ margin: 0 }}>
                Configure destination numbers/endpoints notified automatically when platform
                requests or critical workflows fail.
              </p>
            </div>
            <span className="tag sky">Super Admin · Founder · Ops</span>
          </div>

          <div className="grid3">
            {(['whatsapp', 'sms', 'phone'] as const).map((channel) => {
              const draft = alertDrafts[channel];
              const existing = (v3Ops?.alert_routes ?? []).find((r) => r.channel === channel);
              const label =
                channel === 'whatsapp'
                  ? 'WhatsApp Escalation'
                  : channel === 'sms'
                    ? 'SMS Alert Number'
                    : 'Phone Call Escalation';
              return (
                <div className="well stack sm" key={channel}>
                  <div className="between">
                    <b>{label}</b>
                    <span className={`tag ${draft.enabled ? 'sky' : ''}`}>
                      {draft.enabled ? 'Enabled' : 'Disabled'}
                    </span>
                  </div>
                  <div className="field">
                    <label>Destination Number / Endpoint</label>
                    <input
                      className="inp"
                      placeholder={
                        channel === 'whatsapp'
                          ? '+351 910 000 000 (WhatsApp)'
                          : '+351 910 000 000'
                      }
                      value={draft.destination}
                      disabled={!canManageAlertRoutes}
                      onChange={(e) =>
                        setAlertDrafts((prev) => ({
                          ...prev,
                          [channel]: { ...prev[channel], destination: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <label className="row small" style={{ gap: 8 }}>
                    <input
                      type="checkbox"
                      checked={draft.enabled}
                      disabled={!canManageAlertRoutes}
                      onChange={(e) =>
                        setAlertDrafts((prev) => ({
                          ...prev,
                          [channel]: { ...prev[channel], enabled: e.target.checked },
                        }))
                      }
                    />
                    <span>Enable {channel.toUpperCase()} failure alerts</span>
                  </label>
                  {existing?.updated_at && (
                    <div className="tiny muted">
                      Updated {formatFriendlyDate(existing.updated_at, 'datetime')}
                      {existing.updated_by_name ? ` by ${existing.updated_by_name}` : ''}
                    </div>
                  )}
                  {canManageAlertRoutes && (
                    <button
                      type="button"
                      className="btn primary sm"
                      disabled={busyKey !== null}
                      onClick={() => handleSaveAlertRoute(channel)}
                    >
                      {busyKey === `alert-${channel}` ? 'Saving...' : `Save ${channel.toUpperCase()} Route`}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {(safetyTab === 'all' || safetyTab === 'roles') && (
        <section className="card stack sm">
          <div className="between wrap">
            <div>
              <h3>
                <Users size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Staff Roles &amp; Permissions (9-Role RBAC)
              </h3>
              <p className="small muted" style={{ margin: 0 }}>
                Delegate Super Admin, Founder, Operations, Moderation, Stars Admin, and specialist
                permissions across the Dynamisia team.
              </p>
            </div>
            <span className="tag sky">Super Admin · Founder</span>
          </div>

          <div className="grid3">
            {V3_ROLE_OPTIONS.slice(0, 6).map((opt) => (
              <div className="well" key={opt.value} style={{ padding: '10px 12px' }}>
                <div className="small">
                  <b>{opt.label}</b> <code>({opt.value})</code>
                </div>
                <div className="tiny muted" style={{ marginTop: 4 }}>
                  {opt.scope}
                </div>
              </div>
            ))}
          </div>

          {canAssignStaffRoles ? (
            <form className="well stack sm" onSubmit={handleAssignRole}>
              <b>Assign Staff Role</b>
              <div className="grid4">
                <div className="field">
                  <label htmlFor="v3-role-email">Staff Email</label>
                  <input
                    id="v3-role-email"
                    type="email"
                    className="inp"
                    placeholder="teammate@dynamisia.com"
                    value={roleEmail}
                    onChange={(e) => setRoleEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="v3-role-name">Display Name (optional)</label>
                  <input
                    id="v3-role-name"
                    className="inp"
                    placeholder="e.g. Laura Founder"
                    value={roleName}
                    onChange={(e) => setRoleName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="v3-role-sel">Role</label>
                  <select
                    id="v3-role-sel"
                    className="inp"
                    value={roleValue}
                    onChange={(e) => setRoleValue(e.target.value as V3StaffRole)}
                  >
                    {V3_ROLE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label} ({opt.value})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field" style={{ justifyContent: 'flex-end' }}>
                  <button
                    type="submit"
                    className="btn primary sm"
                    disabled={busyKey !== null}
                  >
                    <ShieldCheck size={14} />
                    <span>{busyKey === 'assign-role' ? 'Assigning...' : 'Assign Role'}</span>
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <div className="note info small">
              Only Super Admin or Founder accounts can delegate or revoke staff roles.
            </div>
          )}

          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Staff Member</th>
                  <th>Email</th>
                  <th>Assigned Role</th>
                  <th>Granted By</th>
                  <th>Assigned At</th>
                  {canAssignStaffRoles && <th>Action</th>}
                </tr>
              </thead>
              <tbody>
                {staffRoles.map((sr) => (
                  <tr key={sr.id}>
                    <td>
                      <b>{sr.display_name}</b>
                    </td>
                    <td className="small">{sr.email}</td>
                    <td>
                      <span className="tag sky">{sr.role}</span>
                    </td>
                    <td className="tiny muted">{sr.granted_by_name ?? 'System / Initial'}</td>
                    <td className="tiny">{formatFriendlyDate(sr.created_at, 'datetime')}</td>
                    {canAssignStaffRoles && (
                      <td>
                        <button
                          type="button"
                          className="btn sm"
                          disabled={busyKey !== null}
                          onClick={() => handleRevokeRole(sr.email, sr.role)}
                        >
                          Revoke
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
