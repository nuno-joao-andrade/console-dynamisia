import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart,
  EmptyState,
  KpiCard,
  LineChart,
  StatusPill,
  VoiceTextArea,
} from '@shared/ui/CanopyPrimitives';
import { CanopyIcon } from '@shared/ui/CanopyIcons';
import { formatFriendlyDate, formatMoneyMinor } from '@shared/lib/format';
import {
  MatchingBoardPayload,
  TeamInsightRow,
  UsageDashboardPayload,
  fetchMatchingBoard,
  fetchTeamInsights,
  fetchUsageAndEngagement,
  matchOnBoard,
} from './generated/admin-api/client';
import { MarketSharedProps } from './boOverviewAndMarket';
import { TeamInsightModalRequest } from './boShared';

// ============================================================================
// 1. Back Office Capability Map (B.3.0, FD-32)
// ============================================================================

interface CapabilityRow {
  area: string;
  capabilities: string;
  roles: string[];
  route: string;
  specRef: string;
}

const CAPABILITY_ROWS: CapabilityRow[] = [
  {
    area: 'Campaigns & pre-live review',
    capabilities:
      'Review every new campaign before going live (Accept, Return with notes, Reject with full refund), edit briefs/budgets with brand agreement, pause/resume, unpublish, delete drafts, archive completed campaigns.',
    roles: ['super_admin', 'operations', 'finance', 'account_manager'],
    route: '#/admin/campaigns',
    specRef: 'B.3.7, B.3.7a',
  },
  {
    area: 'Matching board & staff gate',
    capabilities:
      'Compare all open campaigns against all creators using live R1..R17 checks (locked R1..R3 guard, brand-agreed relaxations R4..R14), approve applications, invite creators with "Matched by Dynamisia" badge.',
    roles: ['super_admin', 'operations', 'support', 'trust_safety', 'account_manager'],
    route: '#/admin/matching/board',
    specRef: 'B.3.2, B.3.2a',
  },
  {
    area: 'Creators & verification',
    capabilities:
      'Approve, request changes, reject or suspend creator profiles; inspect per-creator performance record and usage-rights tiers; run 5-minute logged social link reveals; read-only View-as.',
    roles: ['super_admin', 'operations', 'finance', 'support', 'trust_safety'],
    route: '#/admin/creators',
    specRef: 'B.3.3',
  },
  {
    area: 'Brands & workspaces',
    capabilities:
      'Inspect workspaces, team owners, spend, budget modes, assign Account Managers (enforcing workspace RLS), flag/suspend workspaces, send Team Insights or nudges.',
    roles: ['super_admin', 'operations', 'finance', 'support', 'trust_safety', 'account_manager'],
    route: '#/admin/brands',
    specRef: 'B.3.4',
  },
  {
    area: 'Agencies & delegations',
    capabilities:
      'Verify agency partners, review client delegations, role ceilings, and agency vs brand payer separation.',
    roles: ['super_admin', 'operations', 'finance', 'support', 'trust_safety', 'account_manager'],
    route: '#/admin/agencies',
    specRef: 'B.3.5',
  },
  {
    area: 'Jobs, deliverables & review SLA',
    capabilities:
      'Monitor 72 h review countdowns and funded milestones, extend deadlines, grant an extra revision round, reopen a pre-release review, or mark incomplete deliveries Not ready for review.',
    roles: ['super_admin', 'operations', 'finance', 'support', 'trust_safety', 'account_manager'],
    route: '#/admin/jobs',
    specRef: 'B.3.8, BKO-118',
  },
  {
    area: 'Shipping desk (BR-16)',
    capabilities:
      'Enter courier quotes, verify 2/3 + shipping funding before dispatch (HTTP 409 lock), reveal encrypted addresses for 5 minutes with audit log, track delivery.',
    roles: ['super_admin', 'operations', 'finance', 'support', 'account_manager'],
    route: '#/admin/shipping',
    specRef: 'B.3.10',
  },
  {
    area: 'Disputes & cancellations',
    capabilities:
      'Freeze milestones on pre-approval disputes, propose creator/refund splits, require Finance settlement confirmation (ledger T-07) and distinct Dispute Lead on contested reviews.',
    roles: ['super_admin', 'operations', 'finance', 'support', 'trust_safety'],
    route: '#/admin/disputes',
    specRef: 'B.3.9',
  },
  {
    area: 'Finance, ledger & Pay out now',
    capabilities:
      'Inspect 16-account Chart of Accounts, run R-01..R-09 reconciliation circuit breaker, approve 2-person payouts, process "Pay out now" instant requests (fee absorbed by Dynamisia), inspect invoices.',
    roles: ['super_admin', 'finance', 'operations'],
    route: '#/admin/finance',
    specRef: 'B.3.13, B.4',
  },
  {
    area: 'Support, relay threads & help',
    capabilities:
      'Reply to human tickets within 24 h SLA, join masked threads as "Dynamisia team", write internal whisper notes, send Insights/Campaign Reports/weekly-capped Nudges.',
    roles: ['super_admin', 'operations', 'support', 'trust_safety', 'account_manager'],
    route: '#/admin/tickets',
    specRef: 'B.3.14, B.3.15, B.3.25',
  },
  {
    area: 'Usage & engagement',
    capabilities:
      'Track DAU/WAU/MAU, feature usage, per-brand and per-creator engagement, Brand <-> Creator repeat pairs, "Needs attention" flags, and Team Insights history.',
    roles: ['super_admin', 'operations', 'account_manager', 'support'],
    route: '#/admin/usage',
    specRef: 'B.3.24',
  },
  {
    area: 'Analytics (530 metrics · 11 groups)',
    capabilities:
      'Inspect Today pilot review and 11 colour-coded Group Dashboards with SVG charts, sub-group chips, live v_kpi_* SQL series, and founder sign-off logs.',
    roles: ['super_admin', 'operations', 'finance', 'support', 'trust_safety', 'account_manager'],
    route: '#/admin/analytics',
    specRef: 'B.6.3..B.6.5',
  },
  {
    area: 'Community, Academy & Shop',
    capabilities:
      'Moderate Creator Community posts, run Challenges and Dyna Stars, prepare Creator Academy tracks and Shop listings (Coming soon previews while flags are off).',
    roles: ['super_admin', 'operations', 'support', 'trust_safety'],
    route: '#/admin/studio-shop',
    specRef: 'B.3.16',
  },
  {
    area: 'Trust, safety & under-18 blocklist',
    capabilities:
      'Resolve safety cases, inspect contact masking hits, reveal original text (T&S/SA), maintain hashed under-18 blocklist with 3-year retention.',
    roles: ['super_admin', 'operations', 'trust_safety'],
    route: '#/admin/moderation',
    specRef: 'B.3.11, B.3.12',
  },
  {
    area: 'Content CMS, flags & config',
    capabilities:
      'Edit copy-hygiene-checked customer strings, manage Help Center articles, schedule broadcasts, toggle feature flags and commercial config with TOTP step-up.',
    roles: ['super_admin', 'operations', 'finance', 'support'],
    route: '#/admin/config',
    specRef: 'B.3.18..B.3.23',
  },
  {
    area: 'Staff RBAC, Access Requests & Audit',
    capabilities:
      'Provision staff accounts, approve or dismiss Access Requests from restricted screens, inspect SHA-256 hash-chained audit_events and GDPR data subject requests.',
    roles: ['super_admin', 'support', 'operations', 'finance', 'trust_safety'],
    route: '#/admin/staff',
    specRef: 'B.1.3, B.3.6, B.3.30',
  },
];

export function CapabilityMapView({ shared }: { shared: MarketSharedProps }) {
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const filtered = CAPABILITY_ROWS.filter((row) => {
    if (roleFilter !== 'all' && !row.roles.includes(roleFilter)) return false;
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return `${row.area} ${row.capabilities} ${row.specRef}`.toLowerCase().includes(q);
  });

  return (
    <div className="stack">
      <div className="between">
        <div>
          <span className="eyebrow">
            <i />
            <span>Back Office · Capability Map · B.3.0 (FD-32)</span>
          </span>
          <h2>What the Dynamisia Team Can View &amp; Manage</h2>
          <p className="small muted">
            Every mutating action enforces 6-role RBAC, validates an audit reason, and appends an immutable entry to <code>audit_events</code>.
          </p>
        </div>
      </div>

      <div className="card row wrap">
        <input
          className="inp"
          style={{ maxWidth: 260 }}
          placeholder="Search capability or area..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="row wrap">
          {[
            ['all', 'All 6 roles'],
            ['super_admin', 'Super admin'],
            ['operations', 'Operations'],
            ['finance', 'Finance'],
            ['support', 'Support'],
            ['trust_safety', 'Trust & safety'],
            ['account_manager', 'Account manager'],
          ].map(([key, lbl]) => (
            <button
              key={key}
              type="button"
              className={`btn sm ${roleFilter === key ? 'primary' : ''}`}
              onClick={() => setRoleFilter(key)}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      <div className="tbl-wrap">
        <table className="tbl">
          <thead>
            <tr>
              <th>Operational Area</th>
              <th>Staff Capabilities</th>
              <th>Roles Permitted</th>
              <th>Open</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((row) => (
              <tr key={row.area}>
                <td>
                  <b>{row.area}</b>
                  <div className="tiny muted">{row.specRef}</div>
                </td>
                <td className="small">{row.capabilities}</td>
                <td>
                  <div className="row wrap">
                    {row.roles.map((r) => (
                      <span
                        key={r}
                        className={`tag ${shared.roles.includes(r) ? 'sky' : ''}`}
                      >
                        {r}
                      </span>
                    ))}
                  </div>
                </td>
                <td>
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() => shared.navigate(row.route)}
                  >
                    Open
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ============================================================================
// 2. Matching Board: Two-Column Blue/Pink + Live R1..R17 Checklist (B.3.2a)
// ============================================================================

export function MatchingBoardView({
  shared,
  onOpenInsight,
}: {
  shared: MarketSharedProps;
  onOpenInsight: (req: TeamInsightModalRequest) => void;
}) {
  const [board, setBoard] = useState<MatchingBoardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>('');
  const [bucketTab, setBucketTab] = useState<'meets_all' | 'close_match' | 'blocked'>('meets_all');
  const [campSearch, setCampSearch] = useState('');
  const [creatorSearch, setCreatorSearch] = useState('');
  const [relaxDialog, setRelaxDialog] = useState<{
    campaignId: string;
    campaignTitle: string;
    creatorId: string;
    creatorName: string;
    missingCodes: string[];
    missingLabels: string[];
  } | null>(null);
  const [brandNote, setBrandNote] = useState('');
  const [relaxAuditReason, setRelaxAuditReason] = useState('');
  const [relaxSubmitting, setRelaxSubmitting] = useState(false);
  const [relaxErr, setRelaxErr] = useState<string | null>(null);

  const canMatch = shared.roles.some((r) => ['super_admin', 'operations'].includes(r));

  const loadBoard = async () => {
    setLoading(true);
    try {
      const data = await fetchMatchingBoard();
      setBoard(data);
      setSelectedCampaignId((prev) =>
        prev && data.campaigns.some((c) => c.id === prev) ? prev : data.campaigns[0]?.id ?? ''
      );
    } catch (err) {
      shared.notifyError(err instanceof Error ? err.message : 'Failed to load Matching Board');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBoard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredCampaigns = useMemo(() => {
    const q = campSearch.trim().toLowerCase();
    return (board?.campaigns ?? []).filter(
      (c) => !q || `${c.title} ${c.workspace_name} ${c.target_niche} ${c.status}`.toLowerCase().includes(q)
    );
  }, [board, campSearch]);

  const selectedCampaign =
    (board?.campaigns ?? []).find((c) => c.id === selectedCampaignId) ?? filteredCampaigns[0] ?? null;

  const creatorRows = useMemo(() => {
    if (!board || !selectedCampaign) return [];
    const q = creatorSearch.trim().toLowerCase();
    return board.creators
      .map((cr) => {
        const entry = board.matrix.find(
          (m) => m.campaign_id === selectedCampaign.id && m.creator_id === cr.id
        );
        return { creator: cr, entry };
      })
      .filter((x) => {
        if (!x.entry) return false;
        if (q) {
          const hay = `${x.creator.short_name} ${x.creator.country} ${x.creator.niches.join(' ')} ${x.creator.languages.join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (b.entry?.must_haves_met ?? 0) - (a.entry?.must_haves_met ?? 0));
  }, [board, selectedCampaign, creatorSearch]);

  const meetsAllRows = creatorRows.filter((r) => r.entry?.bucket === 'meets_all');
  const closeMatchRows = creatorRows.filter((r) => r.entry?.bucket === 'close_match');
  const blockedRows = creatorRows.filter((r) => r.entry?.bucket === 'blocked');
  const activeCreatorRows =
    bucketTab === 'meets_all' ? meetsAllRows : bucketTab === 'close_match' ? closeMatchRows : blockedRows;

  const handleRelaxSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!relaxDialog) return;
    setRelaxErr(null);
    if (!brandNote.trim()) {
      setRelaxErr('Record the brand contact and confirmation note agreeing to relax these requirements.');
      return;
    }
    if (relaxAuditReason.trim().length < 8) {
      setRelaxErr('Audit reason must be at least 8 characters.');
      return;
    }
    setRelaxSubmitting(true);
    try {
      await matchOnBoard({
        campaign_id: relaxDialog.campaignId,
        creator_id: relaxDialog.creatorId,
        relaxed_codes: relaxDialog.missingCodes,
        brand_confirmation_note: brandNote.trim(),
        audit_reason: relaxAuditReason.trim(),
      });
      shared.notifyBanner(
        `Matched ${relaxDialog.creatorName} to ${relaxDialog.campaignTitle} with "Matched by Dynamisia" (relaxed ${relaxDialog.missingCodes.join(', ')} with brand agreement).`
      );
      setRelaxDialog(null);
      await loadBoard();
      await shared.onRefresh();
    } catch (err) {
      setRelaxErr(err instanceof Error ? err.message : 'Match failed');
    } finally {
      setRelaxSubmitting(false);
    }
  };

  if (loading && !board) {
    return <div className="card">Computing live R1..R17 matching checklist across campaigns and creators...</div>;
  }

  return (
    <div className="stack">
      <div className="between">
        <div>
          <span className="eyebrow">
            <i />
            <span>Back Office · Matching Board · B.3.2a (D-59, D-60)</span>
          </span>
          <h2>Manual Matching Board (R1..R17 Requirement Checklist)</h2>
          <p className="small muted">
            Hand-matched by the Dynamisia team with zero fit percentages. Locked rules (R1..R3) cannot be overridden; relaxable requirements (R4..R14) require recorded brand agreement.
          </p>
        </div>
        <div className="row wrap">
          <span className="fit-badge">
            <CanopyIcon name="check" size={14} />
            <span>Matched by Dynamisia</span>
          </span>
          <button type="button" className="btn sm" onClick={() => shared.navigate('#/admin/matching')}>
            Open queue
          </button>
        </div>
      </div>

      <div className="match-board">
        {/* Left Column: Cool Blue Campaigns */}
        <section className="mb-col-blue">
          <div className="between">
            <h3>
              <CanopyIcon name="camp" size={16} /> Campaigns ({filteredCampaigns.length})
            </h3>
            <span className="tiny muted">Select a campaign</span>
          </div>
          <input
            className="inp"
            placeholder="Filter campaigns by title, brand, niche..."
            value={campSearch}
            onChange={(e) => setCampSearch(e.target.value)}
          />
          {filteredCampaigns.length === 0 ? (
            <EmptyState
              title="No active campaigns to match"
              body="Publish or accept a campaign in Campaign Operations to begin manual matching."
              actionLabel="Open Campaigns"
              onAction={() => shared.navigate('#/admin/campaigns')}
            />
          ) : (
            <div className="stack sm">
              {filteredCampaigns.map((c) => {
                const isSel = selectedCampaign?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    className="card stack sm"
                    style={{
                      textAlign: 'left',
                      cursor: 'pointer',
                      border: isSel ? '2px solid #2F6FED' : '1px solid var(--glass-edge)',
                      background: isSel ? '#fff' : 'rgba(255,255,255,0.78)',
                    }}
                    onClick={() => setSelectedCampaignId(c.id)}
                  >
                    <div className="between" style={{ width: '100%' }}>
                      <b>{c.title}</b>
                      <StatusPill status={c.status} />
                    </div>
                    <div className="tiny muted">
                      {c.workspace_name} · Niche: <b>{c.target_niche}</b> ·{' '}
                      {formatMoneyMinor(c.budget_per_creator_minor, c.currency)}/creator
                    </div>
                    <div className="row wrap tiny">
                      <span className="tag sky">
                        {c.matched_count}/{c.creator_slots} slots
                      </span>
                      <span className="tag">
                        {c.eligible_creators_count} meet all must-haves
                      </span>
                      <span className="tag">{c.languages.join(', ') || 'en'}</span>
                      <span className="tag">{c.countries.join(', ') || 'EU'}</span>
                      {c.requires_shipping && <span className="tag peach">Shipping</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {selectedCampaign && (
            <div className="card stack sm">
              <h4>Campaign Requirements Summary</h4>
              <div className="tiny muted">
                Formats: <b>{selectedCampaign.formats.join(', ') || 'Any'}</b> · Delivery:{' '}
                <b>{selectedCampaign.delivery_type}</b> · Rights:{' '}
                <b>
                  {selectedCampaign.usage_rights.join(', ')} ({selectedCampaign.usage_rights_term})
                </b>
              </div>
              {selectedCampaign.delivery_deadline && (
                <div className="tiny muted">
                  Deadline: <b>{formatFriendlyDate(selectedCampaign.delivery_deadline, 'detail')}</b>
                </div>
              )}
              {selectedCampaign.relaxed_requirements.length > 0 && (
                <div className="note info tiny">
                  <b>Relaxed with brand agreement:</b>{' '}
                  {selectedCampaign.relaxed_requirements
                    .map((r) => String(r.code ?? ''))
                    .filter(Boolean)
                    .join(', ')}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Right Column: Warm Pink Creators & Live R1..R17 */}
        <section className="mb-col-pink">
          <div className="between">
            <h3>
              <CanopyIcon name="users" size={16} /> Creators for{' '}
              {selectedCampaign ? selectedCampaign.title : 'selected campaign'}
            </h3>
            <input
              className="inp"
              style={{ maxWidth: 210 }}
              placeholder="Search creator, niche..."
              value={creatorSearch}
              onChange={(e) => setCreatorSearch(e.target.value)}
            />
          </div>

          <nav className="tabs" aria-label="Creator match buckets">
            <button
              type="button"
              className={bucketTab === 'meets_all' ? 'on' : ''}
              onClick={() => setBucketTab('meets_all')}
            >
              Meets all ({meetsAllRows.length})
            </button>
            <button
              type="button"
              className={bucketTab === 'close_match' ? 'on' : ''}
              onClick={() => setBucketTab('close_match')}
            >
              Close matches ({closeMatchRows.length})
            </button>
            <button
              type="button"
              className={bucketTab === 'blocked' ? 'on' : ''}
              onClick={() => setBucketTab('blocked')}
            >
              Blocked R1..R3 ({blockedRows.length})
            </button>
          </nav>

          {activeCreatorRows.length === 0 ? (
            <EmptyState
              title="No creators in this tab"
              body={
                bucketTab === 'meets_all'
                  ? 'Check Close matches to see creators missing 1 or 2 relaxable requirements, or nudge a creator to complete their profile.'
                  : 'Try another filter or select a different campaign on the left.'
              }
            />
          ) : (
            <div className="stack sm">
              {activeCreatorRows.map(({ creator: cr, entry }) => {
                if (!entry || !selectedCampaign) return null;
                const lockedFailed = entry.checks.filter((c) => c.tier === 'locked' && !c.passed);
                const relaxableFailed = entry.checks.filter(
                  (c) => c.tier === 'relaxable' && !c.passed && !c.relaxed
                );
                return (
                  <article className="card stack sm" key={cr.id}>
                    <div className="between">
                      <div>
                        <b>{cr.short_name}</b>{' '}
                        <span className="tiny muted">
                          · {cr.city ? `${cr.city}, ` : ''}
                          {cr.country} · {cr.niches.join(', ') || 'General'}
                        </span>
                        <div className="tiny muted">
                          Meets <b>{entry.must_haves_met}</b> of {entry.must_haves_total} must-haves ·{' '}
                          {cr.completed_jobs} completed jobs · Starting fee{' '}
                          {formatMoneyMinor(cr.starting_fee_minor, selectedCampaign.currency)}
                        </div>
                      </div>
                      <div className="row wrap">
                        <StatusPill status={cr.verification_status} />
                        {entry.already_matched && <span className="fit-badge">Matched by Dynamisia</span>}
                      </div>
                    </div>

                    {entry.missing_must_haves.length > 0 && (
                      <div className="tiny" style={{ color: '#8B202C' }}>
                        <b>Missing:</b> {entry.missing_must_haves.join(' · ')}
                      </div>
                    )}

                    <ul className="req-list" aria-label="17-item requirement checklist">
                      {entry.checks.map((ck) => {
                        const cls = ck.passed
                          ? 'req-item ok'
                          : ck.relaxed
                            ? 'req-item relaxed'
                            : ck.tier === 'advisory'
                              ? 'req-item'
                              : 'req-item miss';
                        const sym = ck.passed ? '✓' : ck.relaxed ? '~' : ck.tier === 'advisory' ? '•' : '✕';
                        return (
                          <li key={ck.code} className={cls} title={ck.detail}>
                            <b>
                              {sym} {ck.code}
                            </b>
                            <span>
                              {ck.label}
                              {ck.relaxed ? ' (Relaxed)' : ''}
                            </span>
                          </li>
                        );
                      })}
                    </ul>

                    <div className="between" style={{ paddingTop: 4 }}>
                      <div className="row wrap">
                        <button
                          type="button"
                          className="btn sm"
                          onClick={() =>
                            onOpenInsight({
                              targetKind: 'creator',
                              targetId: cr.id,
                              targetName: cr.short_name,
                              defaultKind: 'nudge',
                              campaignId: selectedCampaign.id,
                            })
                          }
                        >
                          Send Nudge / Tip
                        </button>
                        {cr.verification_status !== 'approved' && (
                          <button
                            type="button"
                            className="btn sm"
                            onClick={() => shared.navigate(`#/admin/creators?q=${encodeURIComponent(cr.short_name)}`)}
                          >
                            Review profile
                          </button>
                        )}
                      </div>

                      {canMatch && (
                        <div>
                          {lockedFailed.length > 0 ? (
                            <button
                              type="button"
                              className="btn sm"
                              disabled
                              title={`Blocked by locked rule(s): ${lockedFailed.map((l) => `${l.code} (${l.detail})`).join('; ')}`}
                            >
                              Blocked ({lockedFailed.map((l) => l.code).join(', ')})
                            </button>
                          ) : relaxableFailed.length === 0 ? (
                            <button
                              type="button"
                              className="btn good sm"
                              onClick={() =>
                                shared.openModal({
                                  title: `Match ${cr.short_name} -> ${selectedCampaign.title}`,
                                  summaryText:
                                    'Creator meets every must-have requirement (R1..R14). Brand will see the "Matched by Dynamisia" badge.',
                                  reasonCategory: 'matching_approve',
                                  defaultAuditReason: `Verified R1..R17 checklist for ${cr.short_name} on ${selectedCampaign.title}.`,
                                  submitLabel: 'Confirm Match (Matched by Dynamisia)',
                                  onConfirm: async ({ reasonCode, auditReason }) => {
                                    await matchOnBoard({
                                      campaign_id: selectedCampaign.id,
                                      creator_id: cr.id,
                                      reason_code: reasonCode,
                                      audit_reason: auditReason,
                                    });
                                    shared.notifyBanner(
                                      `Matched ${cr.short_name} to ${selectedCampaign.title} ("Matched by Dynamisia").`
                                    );
                                    await loadBoard();
                                    await shared.onRefresh();
                                  },
                                })
                              }
                            >
                              Match (Matched by Dynamisia)
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn primary sm"
                              onClick={() => {
                                setRelaxDialog({
                                  campaignId: selectedCampaign.id,
                                  campaignTitle: selectedCampaign.title,
                                  creatorId: cr.id,
                                  creatorName: cr.short_name,
                                  missingCodes: relaxableFailed.map((f) => f.code),
                                  missingLabels: relaxableFailed.map((f) => `${f.code}: ${f.label} (${f.detail})`),
                                });
                                setBrandNote('');
                                setRelaxAuditReason(
                                  `Brand agreed to relax ${relaxableFailed.map((f) => f.code).join(', ')} for ${cr.short_name}.`
                                );
                                setRelaxErr(null);
                              }}
                            >
                              Relax &amp; Match ({relaxableFailed.length} item{relaxableFailed.length === 1 ? '' : 's'})
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {relaxDialog && (
        <div className="scrim" role="dialog" aria-modal="true" onClick={() => setRelaxDialog(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <form className="stack" onSubmit={handleRelaxSubmit}>
              <span className="eyebrow">
                <i />
                <span>Brand Agreement Required · BKO-306</span>
              </span>
              <h3>
                Relax requirements to match {relaxDialog.creatorName}
              </h3>
              <p className="small muted">
                Campaign: <b>{relaxDialog.campaignTitle}</b>. Relaxing any must-have (R4..R14) requires recording written brand confirmation. Locked rules (R1..R3) can never be relaxed.
              </p>
              <div className="well stack sm small">
                <b>Requirements to relax:</b>
                {relaxDialog.missingLabels.map((lbl) => (
                  <div key={lbl}>• {lbl}</div>
                ))}
              </div>
              <div className="field">
                <label htmlFor="rel-brand-note">Brand confirmation note (contact name, date &amp; agreement)</label>
                <VoiceTextArea
                  id="rel-brand-note"
                  rows={2}
                  value={brandNote}
                  onChange={setBrandNote}
                  placeholder="e.g. Brand Owner Marta confirmed by email on 2 Dec 2026 to relax language requirement."
                  ariaLabel="Brand confirmation note"
                />
              </div>
              <div className="field">
                <label htmlFor="rel-audit">Audit reason (saved in audit_events)</label>
                <input
                  id="rel-audit"
                  className="inp"
                  value={relaxAuditReason}
                  onChange={(e) => setRelaxAuditReason(e.target.value)}
                  minLength={8}
                  required
                />
              </div>
              {relaxErr ? <div className="note bad">{relaxErr}</div> : null}
              <div className="row" style={{ justifyContent: 'flex-end' }}>
                <button type="button" className="btn" onClick={() => setRelaxDialog(null)} disabled={relaxSubmitting}>
                  Cancel
                </button>
                <button type="submit" className="btn primary" disabled={relaxSubmitting}>
                  {relaxSubmitting ? 'Recording...' : 'Record brand agreement & match'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 3. Usage & Engagement + Team Insights Log (B.3.24, B.3.25, D-64, D-65)
// ============================================================================

export function UsageAndEngagementView({
  shared,
  onOpenInsight,
}: {
  shared: MarketSharedProps;
  onOpenInsight: (req: TeamInsightModalRequest) => void;
}) {
  const [usage, setUsage] = useState<UsageDashboardPayload | null>(null);
  const [insights, setInsights] = useState<TeamInsightRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'brands' | 'pairs' | 'creators' | 'insights'>('brands');
  const [attentionOnly, setAttentionOnly] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [u, ti] = await Promise.all([
        fetchUsageAndEngagement(),
        fetchTeamInsights().catch(() => ({ count: 0, items: [] })),
      ]);
      setUsage(u);
      setInsights(ti.items);
    } catch (err) {
      shared.notifyError(err instanceof Error ? err.message : 'Failed to load usage metrics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading && !usage) {
    return <div className="card">Loading platform usage and engagement metrics...</div>;
  }

  const s = usage?.summary;
  const brands = (usage?.brands ?? []).filter((b) => !attentionOnly || b.needs_attention);
  const creators = (usage?.creators ?? []).filter((c) => !attentionOnly || c.needs_attention);
  const pairs = usage?.brand_creator_pairs ?? [];

  return (
    <div className="stack">
      <div className="between">
        <div>
          <span className="eyebrow">
            <i />
            <span>Back Office · Usage &amp; Engagement · Group 11 Slate (#64748B) · B.3.24</span>
          </span>
          <h2>Platform Usage, Engagement &amp; Team Insights</h2>
          <p className="small muted">
            Track active brands, creators, Brand &harr; Creator collaboration health, and send helpful insights or weekly-capped nudges.
          </p>
        </div>
        <div className="row wrap">
          <button
            type="button"
            className="btn primary sm"
            onClick={() => onOpenInsight({ targetKind: 'brand', defaultKind: 'insight' })}
          >
            <CanopyIcon name="spark" size={14} />
            <span>Send Insight / Report / Nudge</span>
          </button>
          <button type="button" className="btn sm" onClick={loadData}>
            Refresh
          </button>
        </div>
      </div>

      <div className="grid4">
        <KpiCard label="DAU / WAU / MAU" value={`${s?.dau ?? 0} / ${s?.wau ?? 0} / ${s?.mau ?? 0}`} detail="Active platform users" />
        <KpiCard label="Active brands (30d)" value={s?.active_brands_30d ?? 0} detail={`Activation ${s?.activation_rate_pct ?? 0}%`} />
        <KpiCard label="Active creators (30d)" value={s?.active_creators_30d ?? 0} detail="Applied, active or updated" />
        <KpiCard label="Returning brands" value={`${s?.returning_brands_pct ?? 0}%`} detail="2+ campaigns published" />
      </div>

      <div className="grid2">
        <section className="card">
          <LineChart
            title="7-day platform activity trend"
            points={(s?.trend_7d ?? []).map((pt) => ({ label: pt.label, value: pt.value }))}
            colour="#64748B"
          />
        </section>
        <section className="card">
          <BarChart
            title="Feature activity breakdown"
            items={s?.feature_breakdown ?? []}
            colour="#64748B"
          />
        </section>
      </div>

      <div className="between">
        <nav className="tabs" aria-label="Usage breakdown">
          <button type="button" className={tab === 'brands' ? 'on' : ''} onClick={() => setTab('brands')}>
            Brands ({usage?.brands.length ?? 0})
          </button>
          <button type="button" className={tab === 'pairs' ? 'on' : ''} onClick={() => setTab('pairs')}>
            Brand &harr; Creator Pairs ({pairs.length})
          </button>
          <button type="button" className={tab === 'creators' ? 'on' : ''} onClick={() => setTab('creators')}>
            Creators ({usage?.creators.length ?? 0})
          </button>
          <button type="button" className={tab === 'insights' ? 'on' : ''} onClick={() => setTab('insights')}>
            Sent Team Insights ({insights.length})
          </button>
        </nav>

        {(tab === 'brands' || tab === 'creators') && (
          <label className="row small">
            <input
              type="checkbox"
              checked={attentionOnly}
              onChange={(e) => setAttentionOnly(e.target.checked)}
            />
            <span>Needs attention only</span>
          </label>
        )}
      </div>

      {tab === 'brands' && (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Brand Workspace</th>
                <th>Last Active</th>
                <th>Campaigns / Stuck Drafts</th>
                <th>Messages (30d)</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {brands.map((br) => (
                <tr key={br.workspace_id}>
                  <td>
                    <b>{br.name}</b>
                    <div className="tiny muted">
                      {br.country} · {br.dyna_briefs_count} Dyna briefs
                    </div>
                  </td>
                  <td className="small">{formatFriendlyDate(br.last_active_at, 'card')}</td>
                  <td className="small num">
                    {br.campaigns_count} total · <b>{br.drafts_stuck_count}</b> draft(s)
                  </td>
                  <td className="num small">{br.messages_30d}</td>
                  <td className="small">
                    {br.needs_attention ? (
                      <div>
                        <StatusPill status="needs_action" labelOverride="Needs attention" />
                        <div className="tiny muted">{br.attention_reason}</div>
                      </div>
                    ) : (
                      <StatusPill status="active" labelOverride="Healthy" />
                    )}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn sm"
                      onClick={() =>
                        onOpenInsight({
                          targetKind: 'brand',
                          targetId: br.workspace_id,
                          targetName: br.name,
                          defaultKind: br.needs_attention ? 'nudge' : 'insight',
                        })
                      }
                    >
                      Send Nudge / Insight
                    </button>
                  </td>
                </tr>
              ))}
              {brands.length === 0 && (
                <tr>
                  <td colSpan={6} className="muted small">
                    No brand workspaces match this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'pairs' && (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Brand Workspace</th>
                <th>Creator</th>
                <th>Jobs / Approved</th>
                <th>Messages</th>
                <th>Revisions</th>
                <th>Relationship</th>
              </tr>
            </thead>
            <tbody>
              {pairs.map((pr) => (
                <tr key={`${pr.workspace_id}-${pr.creator_id}`}>
                  <td>
                    <b>{pr.brand_name}</b>
                  </td>
                  <td>
                    <b>{pr.creator_name}</b>
                  </td>
                  <td className="num small">
                    {pr.jobs_count} / {pr.approved_jobs_count}
                  </td>
                  <td className="num small">{pr.messages_count}</td>
                  <td className="num small">{pr.revisions_total}</td>
                  <td>
                    {pr.repeat_pair ? (
                      <StatusPill status="completed" labelOverride="Repeat pair" />
                    ) : (
                      <StatusPill status="active" labelOverride="First collaboration" />
                    )}
                  </td>
                </tr>
              ))}
              {pairs.length === 0 && (
                <tr>
                  <td colSpan={6} className="muted small">
                    No Brand &harr; Creator job collaborations recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'creators' && (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Creator</th>
                <th>Verification</th>
                <th>Last Active</th>
                <th>Apps (30d) / Completed</th>
                <th>Attention</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {creators.map((cr) => (
                <tr key={cr.creator_id}>
                  <td>
                    <b>{cr.display_name}</b>
                    <div className="tiny muted">
                      {cr.portfolio_count} samples · {cr.payouts_active ? 'Payout active' : 'Payout pending'}
                    </div>
                  </td>
                  <td>
                    <StatusPill status={cr.verification_status} />
                  </td>
                  <td className="small">{formatFriendlyDate(cr.last_active_at, 'card')}</td>
                  <td className="num small">
                    {cr.applications_30d} apps · {cr.completed_jobs} completed
                  </td>
                  <td className="small">
                    {cr.needs_attention ? (
                      <div>
                        <StatusPill status="needs_action" labelOverride="Needs attention" />
                        <div className="tiny muted">{cr.attention_reason}</div>
                      </div>
                    ) : (
                      <StatusPill status="approved" labelOverride="Ready" />
                    )}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn sm"
                      onClick={() =>
                        onOpenInsight({
                          targetKind: 'creator',
                          targetId: cr.creator_id,
                          targetName: cr.display_name,
                          defaultKind: cr.needs_attention ? 'nudge' : 'insight',
                        })
                      }
                    >
                      Send Nudge / Insight
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'insights' && (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Recipient</th>
                <th>Type</th>
                <th>Title &amp; Message</th>
                <th>Sent By &amp; Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {insights.map((ti) => (
                <tr key={ti.id}>
                  <td className="small">
                    <b>{ti.target_kind === 'brand' ? ti.workspace_name ?? 'Brand' : ti.creator_name ?? 'Creator'}</b>
                    <div className="tiny muted">{ti.target_kind}</div>
                  </td>
                  <td>
                    <span className={`tag ${ti.kind === 'nudge' ? 'peach' : 'sky'}`}>{ti.kind}</span>
                  </td>
                  <td className="small">
                    <b>{ti.title}</b>
                    <div className="tiny muted">{ti.body}</div>
                  </td>
                  <td className="tiny muted">
                    {ti.created_by_name}
                    <div>{formatFriendlyDate(ti.created_at, 'datetime')}</div>
                  </td>
                  <td>
                    {ti.acknowledged_at ? (
                      <StatusPill status="completed" labelOverride="Acknowledged" />
                    ) : (
                      <StatusPill status="pending" labelOverride="Sent" />
                    )}
                  </td>
                </tr>
              ))}
              {insights.length === 0 && (
                <tr>
                  <td colSpan={5} className="muted small">
                    No team insights, reports, or nudges have been sent yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
