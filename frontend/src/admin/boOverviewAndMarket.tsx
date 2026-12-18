import React, { useEffect, useState } from 'react';
import { CheckCircle2, Eye, Pause, Play, Truck, UserCheck } from 'lucide-react';
import {
  ComingSoonPill,
  KpiCard,
  MilestoneRibbon,
  StatusPill,
  VoiceTextArea,
} from '@shared/ui/CanopyPrimitives';
import { formatFriendlyDate, formatMoneyMinor } from '@shared/lib/format';
import {
  AdminMetricDefinition,
  ConsoleBootstrapPayload,
  MetricGroupsPayload,
  PilotDailyPayload,
  assignWorkspaceAccountManager,
  createPilotReviewEntry,
  decideShopProduct,
  extendJobDeadline,
  manageCampaign,
  manageJobReview,
  moderateCommunityPost,
  patchShippingTask,
  reviewCampaign,
  submitMatchingDecision,
  toggleCampaignPause,
  updateCreatorSuspension,
  updateCreatorVerification,
  updatePilotTarget,
} from './generated/admin-api/client';
import {
  ActiveRevealEntry,
  RagPill,
  RevealCountdownPill,
  StaffActionModalRequest,
  TeamInsightModalRequest,
  canRevealFieldGroup,
  canStartImpersonation,
} from './boShared';
import { AnalyticsGroupsView, MetricGroupCardsGrid } from './boAnalyticsGroups';

const GROUP_LABELS: Record<string, string> = {
  '1_brands': '1 · Brands',
  '2_creators': '2 · Creators',
  '3_matching': '3 · Matching',
  '4_production': '4 · Production & Shipping SLA',
  '5_quality': '5 · Creative Quality',
  '6_content_performance': '6 · Content Performance',
  '7_money': '7 · Money & Reconciliation',
  '8_trust_support': '8 · Trust & Support',
  '9_usage_engagement': '9 · Usage & Engagement',
};

export interface MarketSharedProps {
  roles: string[];
  extraPerms: string[];
  query: URLSearchParams;
  navigate: (hash: string) => void;
  bootstrap: ConsoleBootstrapPayload | null;
  reveals: Record<string, ActiveRevealEntry>;
  nowMs: number;
  onTriggerReveal: (targetType: string, targetId: string, fieldGroup: string) => void;
  onTriggerViewAs: (targetUserId: string, targetLabel: string) => void;
  openModal: (req: StaffActionModalRequest) => void;
  openInsightModal?: (req: TeamInsightModalRequest) => void;
  onRefresh: () => Promise<void>;
  notifyBanner: (msg: string) => void;
  notifyError: (msg: string) => void;
}

export function OverviewView({
  shared,
  pilotDaily,
  metricGroups,
  reviewEntries,
  auditEvents,
  reconBalanced,
}: {
  shared: MarketSharedProps;
  pilotDaily: PilotDailyPayload | null;
  metricGroups?: MetricGroupsPayload | null;
  reviewEntries: Array<{ id: string; entry_date: string; kind: string; body: string; status: string }>;
  auditEvents: Array<{
    id: string;
    action: string;
    actor_name?: string;
    target_type: string;
    target_id: string;
    audit_reason?: string | null;
    row_hash: string;
    created_at?: string;
  }>;
  reconBalanced: boolean;
}) {
  const tab = shared.query.get('tab') || 'today';
  const [entryKind, setEntryKind] = useState<'note' | 'decision' | 'action'>('note');
  const [entryBody, setEntryBody] = useState('');
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editTarget, setEditTarget] = useState('');
  const [editLabel, setEditLabel] = useState('');
  const [editDirection, setEditDirection] = useState('higher');

  const canSignOff = shared.roles.some((r) => ['super_admin', 'operations', 'finance'].includes(r));
  const canEditTargets = shared.roles.includes('super_admin');
  const todayStr = pilotDaily?.date ?? new Date().toISOString().slice(0, 10);

  const handleMarkReviewed = async () => {
    try {
      await createPilotReviewEntry(
        { entry_date: todayStr, kind: 'reviewed', body: 'Founders reviewed all 8 daily pilot groups.' },
        'Daily pilot review sign-off'
      );
      shared.notifyBanner('Marked today as reviewed in pilot_review_entries.');
      await shared.onRefresh();
    } catch (err) {
      shared.notifyError(err instanceof Error ? err.message : 'Failed to mark reviewed');
    }
  };

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryBody.trim()) return;
    try {
      await createPilotReviewEntry(
        { entry_date: todayStr, kind: entryKind, body: entryBody.trim() },
        `Pilot ${entryKind}: ${entryBody.trim()}`
      );
      setEntryBody('');
      shared.notifyBanner(`Saved ${entryKind} entry to pilot_review_entries.`);
      await shared.onRefresh();
    } catch (err) {
      shared.notifyError(err instanceof Error ? err.message : 'Failed to save review entry');
    }
  };

  return (
    <div className="stack">
      <div className="between">
        <div>
          <span className="eyebrow">
            <i />
            <span>Back Office · Overview</span>
          </span>
          <h2>
            {tab === 'today' ? "Founders' Daily Pilot Review (Today)" : 'Live Marketplace Operations'}
          </h2>
          <p className="small muted">
            {tab === 'today'
              ? '8-group pilot health snapshot, RAG guardrails, stuck operational queues, and immutable founder sign-off.'
              : 'Real-time marketplace pulse, workspace scope, and recent cryptographic audit trail.'}
          </p>
        </div>
        <div className="row wrap">
          {shared.openInsightModal && (
            <button
              type="button"
              className="btn sm"
              onClick={() => shared.openInsightModal?.({ targetKind: 'brand', defaultKind: 'insight' })}
            >
              Send Insight / Nudge
            </button>
          )}
          {pilotDaily?.reviewed_today ? (
            <span className="rag-pill rag-green">Reviewed today ({todayStr})</span>
          ) : canSignOff ? (
            <button type="button" className="btn good sm" onClick={handleMarkReviewed}>
              <CheckCircle2 size={14} />
              <span>Mark today reviewed</span>
            </button>
          ) : null}
          <nav className="tabs" aria-label="Overview mode">
            <button
              type="button"
              className={tab === 'today' ? 'on' : ''}
              onClick={() => shared.navigate('#/admin?tab=today')}
            >
              Today · Pilot Review
            </button>
            <button
              type="button"
              className={tab === 'live' ? 'on' : ''}
              onClick={() => shared.navigate('#/admin?tab=live')}
            >
              Live pulse
            </button>
          </nav>
        </div>
      </div>

      {tab === 'live' ? (
        <>
          <div className="grid4">
            <KpiCard
              label="Scoped workspaces"
              value={shared.bootstrap?.north_star.workspaces_count ?? 0}
              detail={shared.bootstrap?.north_star.scope_label ?? 'Platform-wide'}
            />
            <KpiCard
              label="Scoped campaigns"
              value={shared.bootstrap?.north_star.campaigns_count ?? 0}
              detail="Active + draft"
            />
            <KpiCard
              label="Creator directory"
              value={shared.bootstrap?.north_star.creators_count ?? 0}
              detail="Verified & pending"
            />
            <KpiCard
              label="Reconciliation (R-01..R-09)"
              value={reconBalanced ? '9/9 Balanced' : 'Circuit Open'}
              detail={reconBalanced ? 'Payouts enabled' : 'Outbound paused'}
            />
          </div>

          <section className="card stack sm">
            <h3>Recent hash-chained audit trail</h3>
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Actor</th>
                    <th>Action</th>
                    <th>Target</th>
                    <th>Reason</th>
                    <th>Row Hash</th>
                  </tr>
                </thead>
                <tbody>
                  {auditEvents.slice(0, 12).map((ev) => (
                    <tr key={ev.id}>
                      <td>
                        <b>{ev.actor_name ?? 'Staff'}</b>
                      </td>
                      <td>
                        <code>{ev.action}</code>
                      </td>
                      <td className="small">
                        {ev.target_type}:{ev.target_id.slice(0, 12)}
                      </td>
                      <td className="small">{ev.audit_reason ?? '-'}</td>
                      <td className="tiny">
                        <code>{ev.row_hash.slice(0, 12)}...</code>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : (
        <>
          <div className="grid4">
            <KpiCard
              label="Daily review metrics"
              value={pilotDaily?.visible_daily_metrics ?? 0}
              detail="11 colour-coded groups"
            />
            <KpiCard
              label="Working well (Green)"
              value={pilotDaily?.working?.length ?? 0}
              detail="Meeting pilot targets"
            />
            <KpiCard
              label="Needs attention (Amber/Red)"
              value={pilotDaily?.not_working?.length ?? 0}
              detail="Guardrail alerts"
            />
            <KpiCard
              label="Stuck queues now"
              value={pilotDaily?.stuck_now.length ?? 0}
              detail={`${shared.bootstrap?.pending_campaigns_count ?? 0} new campaigns`}
            />
          </div>

          {metricGroups && metricGroups.groups.length > 0 && (
            <section className="stack sm">
              <div className="between">
                <h3>11 Colour-Coded Metric Groups (Red &amp; Amber First · B.6.5)</h3>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => shared.navigate('#/admin/analytics')}
                >
                  Open 530-Metric Explorer
                </button>
              </div>
              <MetricGroupCardsGrid
                groups={metricGroups.groups}
                sortAlertsFirst
                onSelectGroup={(gnum) => shared.navigate(`#/admin/analytics?group=${gnum}`)}
              />
            </section>
          )}

          <div className="grid3">
            <section className="card stack sm">
              <h4>Working well (Top Green)</h4>
              {(pilotDaily?.working ?? []).length === 0 ? (
                <p className="small muted">Snapshots ready for evaluation.</p>
              ) : (
                (pilotDaily?.working ?? []).map((m) => (
                  <div key={m.metric_key} className="between small">
                    <span>
                      <b>{m.catalogue_id}</b> · {m.name}
                    </span>
                    <RagPill status={m.status} />
                  </div>
                ))
              )}
            </section>

            <section className="card stack sm">
              <h4>Needs attention (Amber / Red)</h4>
              {(pilotDaily?.not_working ?? []).length === 0 ? (
                <p className="small muted">Zero Amber or Red guardrail breaches today.</p>
              ) : (
                (pilotDaily?.not_working ?? []).map((m) => (
                  <div key={m.metric_key} className="between small">
                    <span>
                      <b>{m.catalogue_id}</b> · {m.name}
                    </span>
                    <RagPill status={m.status} />
                  </div>
                ))
              )}
            </section>

            <section className="card stack sm">
              <h4>Stuck now (Operational queues)</h4>
              {(pilotDaily?.stuck_now ?? []).length === 0 ? (
                <p className="small muted">All SLA queues clear within target windows.</p>
              ) : (
                (pilotDaily?.stuck_now ?? []).map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className="next between"
                    onClick={() => s.href && shared.navigate(s.href)}
                  >
                    <span className="small">{s.label}</span>
                    <span className="tag peach">{s.age}</span>
                  </button>
                ))
              )}
            </section>
          </div>

          {editingKey && (
            <section className="bo-drawer">
              <div className="between">
                <h4>Edit pilot guardrail target · {editingKey}</h4>
                <button type="button" className="btn sm" onClick={() => setEditingKey(null)}>
                  Close
                </button>
              </div>
              <div className="grid4">
                <div className="field">
                  <label>Numeric target</label>
                  <input
                    className="inp"
                    type="number"
                    step="0.1"
                    value={editTarget}
                    onChange={(e) => setEditTarget(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Target label</label>
                  <input
                    className="inp"
                    value={editLabel}
                    onChange={(e) => setEditLabel(e.target.value)}
                    placeholder="> 80%"
                  />
                </div>
                <div className="field">
                  <label>Direction</label>
                  <select
                    className="inp"
                    value={editDirection}
                    onChange={(e) => setEditDirection(e.target.value)}
                  >
                    <option value="higher">higher</option>
                    <option value="lower">lower</option>
                    <option value="monitor">monitor</option>
                  </select>
                </div>
                <div className="field" style={{ justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="btn primary sm"
                    onClick={() => {
                      const keyToSave = editingKey;
                      shared.openModal({
                        title: `Update pilot target for ${keyToSave}`,
                        reasonCategory: 'config',
                        stepUpFamily: 'config_content',
                        defaultAuditReason: `Updated pilot target label ${editLabel} (${editDirection})`,
                        submitLabel: 'Save pilot target',
                        onConfirm: async ({ auditReason }) => {
                          await updatePilotTarget(
                            keyToSave,
                            {
                              target: editTarget === '' ? null : Number(editTarget),
                              target_label: editLabel || null,
                              amber_threshold: null,
                              red_threshold: null,
                              direction: editDirection,
                            },
                            auditReason
                          );
                          setEditingKey(null);
                          shared.notifyBanner(`Updated target on ${keyToSave}.`);
                          await shared.onRefresh();
                        },
                      });
                    }}
                  >
                    Save target (step-up)
                  </button>
                </div>
              </div>
            </section>
          )}

          <div className="grid2" style={{ alignItems: 'start' }}>
            {Object.entries(pilotDaily?.groups ?? {}).map(([groupKey, rows]) => (
              <section className="card stack sm" key={groupKey}>
                <div className="between">
                  <h4>{GROUP_LABELS[groupKey] ?? groupKey}</h4>
                  <span className="tiny muted">{rows.length} KPIs</span>
                </div>
                <div className="tbl-wrap">
                  <table className="tbl">
                    <thead>
                      <tr>
                        <th>Metric</th>
                        <th>Value</th>
                        <th>Target</th>
                        <th>RAG</th>
                        {canEditTargets ? <th /> : null}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr key={r.metric_key}>
                          <td className="small">
                            <b>{r.name}</b>
                            <div className="tiny muted">
                              <code>{r.catalogue_id}</code>
                              {r.small_sample ? ' · small sample' : ''}
                            </div>
                          </td>
                          <td className="num small">
                            {r.value !== null && r.value !== undefined ? r.value : '-'}
                          </td>
                          <td className="tiny muted">{r.target_label ?? 'Monitor'}</td>
                          <td>
                            <RagPill status={r.status} />
                          </td>
                          {canEditTargets ? (
                            <td>
                              <button
                                type="button"
                                className="btn sm"
                                onClick={() => {
                                  setEditingKey(r.metric_key);
                                  setEditTarget(r.target !== null ? String(r.target) : '');
                                  setEditLabel(r.target_label ?? '');
                                  setEditDirection(r.direction);
                                }}
                              >
                                Target
                              </button>
                            </td>
                          ) : null}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ))}
          </div>

          <section className="card raised stack sm">
            <div className="between">
              <h3>Founder daily sign-off &amp; follow-up log (pilot_review_entries)</h3>
              <span className="tag sky">Immutable log</span>
            </div>
            {canSignOff && (
              <form className="stack sm" onSubmit={handleAddEntry}>
                <div className="row wrap">
                  <select
                    className="inp"
                    style={{ width: 190 }}
                    value={entryKind}
                    onChange={(e) => setEntryKind(e.target.value as 'note' | 'decision' | 'action')}
                  >
                    <option value="note">Observation note</option>
                    <option value="decision">Policy decision</option>
                    <option value="action">Follow-up action</option>
                  </select>
                  <button type="submit" className="btn primary sm">
                    Record entry
                  </button>
                </div>
                <VoiceTextArea
                  rows={2}
                  placeholder="Record daily review observation, decision, or action owner..."
                  value={entryBody}
                  onChange={setEntryBody}
                  ariaLabel="Daily pilot review note"
                />
              </form>
            )}
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Kind</th>
                    <th>Entry</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {reviewEntries.map((e) => (
                    <tr key={e.id}>
                      <td className="small num">{e.entry_date}</td>
                      <td>
                        <span className="tag">{e.kind}</span>
                      </td>
                      <td className="small">{e.body}</td>
                      <td>
                        <span className="tag sky">{e.status}</span>
                      </td>
                    </tr>
                  ))}
                  {reviewEntries.length === 0 && (
                    <tr>
                      <td colSpan={4} className="muted small">
                        No review entries recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

export function AnalyticsView({
  shared,
  contentResults,
}: {
  shared: MarketSharedProps;
  metrics: AdminMetricDefinition[];
  domainFilter: string;
  onDomainChange: (dom: string) => void;
  contentResults: {
    total_result_versions: number;
    items?: Array<{
      workspace_name: string;
      campaign_title: string;
      platform: string;
      placement: string;
      as_of_date: string;
      views: number | null;
      likes: number | null;
      impressions: number | null;
      spend_minor: number | null;
      currency: string | null;
    }>;
  } | null;
}) {
  const groupParam = shared.query.get('group');
  const initialGroupNumber = groupParam && /^\d+$/.test(groupParam) ? Number(groupParam) : null;
  const initialSearch = shared.query.get('q') ?? '';
  return (
    <AnalyticsGroupsView
      initialGroupNumber={initialGroupNumber}
      initialSearch={initialSearch}
      contentResults={contentResults}
      onNavigate={shared.navigate}
      onNotifyError={shared.notifyError}
    />
  );
}

export function MarketplaceView({
  sec,
  campaignIdParam,
  shared,
}: {
  sec: string;
  campaignIdParam?: string;
  shared: MarketSharedProps;
}) {
  const b = shared.bootstrap;
  const [matchTab, setMatchTab] = useState<'apps' | 'invs' | 'shortlists' | 'candidates'>('apps');
  const [candNiche, setCandNiche] = useState('');
  const [inspectedCreatorId, setInspectedCreatorId] = useState<string | null>(null);
  const [creatorFilter, setCreatorFilter] = useState('all');
  const [campTab, setCampTab] = useState<'all' | 'pending' | 'live' | 'other'>(() =>
    shared.query.get('tab') === 'pending' ? 'pending' : 'all'
  );
  const [returningCampId, setReturningCampId] = useState<string | null>(null);
  const [returnNotes, setReturnNotes] = useState('');
  const [editingCampId, setEditingCampId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editBudgetEur, setEditBudgetEur] = useState('');
  const [editSummary, setEditSummary] = useState('');
  const [editBrandNote, setEditBrandNote] = useState('');
  const [shipFilter, setShipFilter] = useState(shared.query.get('f') || 'all');

  useEffect(() => {
    if (sec === 'campaigns') {
      const t = shared.query.get('tab');
      if (t === 'pending') setCampTab('pending');
      else if (t === 'live') setCampTab('live');
      else if (t === 'other') setCampTab('other');
    }
  }, [sec, shared.query]);
  const [quoteDrafts, setQuoteDrafts] = useState<Record<string, { carrier: string; quoteEur: string }>>({});
  const [dispatchDrafts, setDispatchDrafts] = useState<
    Record<string, { carrier: string; tracking: string; actualEur: string }>
  >({});

  const canOps = shared.roles.some((r) => ['super_admin', 'operations'].includes(r));
  const canModCreator = shared.roles.some((r) => ['super_admin', 'operations', 'trust_safety'].includes(r));
  const canExtendJob = shared.roles.some((r) => ['super_admin', 'operations', 'account_manager'].includes(r));

  if (sec === 'matching') {
    const apps = b?.matching.applications ?? [];
    const invs = b?.matching.invitations ?? [];
    const creators = b?.creators ?? [];
    const inspected = inspectedCreatorId ? creators.find((c) => c.id === inspectedCreatorId) : null;
    const filteredCands = creators.filter(
      (c) =>
        !candNiche.trim() ||
        c.niches.some((n) => n.toLowerCase().includes(candNiche.trim().toLowerCase()))
    );

    return (
      <div className="stack">
        <div className="between">
          <div>
            <span className="eyebrow">
              <i />
              <span>Back Office · Marketplace</span>
            </span>
            <h2>Manual Pilot Matching Queue</h2>
            <p className="small muted">
              Verify creator approval, niche alignment, and locked 0%-commission usage-rights snapshot before releasing candidates with &ldquo;Matched by Dynamisia&rdquo;.
            </p>
          </div>
          <div className="row wrap">
            <span className="fit-badge">Matched by Dynamisia · Zero fit scores</span>
            <button
              type="button"
              className="btn primary sm"
              onClick={() => shared.navigate('#/admin/matching/board')}
            >
              Open Matching Board (R1..R17)
            </button>
          </div>
        </div>

        <nav className="tabs">
          <button type="button" className={matchTab === 'apps' ? 'on' : ''} onClick={() => setMatchTab('apps')}>
            Applications ({apps.filter((a) => a.status === 'pending_staff_review').length})
          </button>
          <button type="button" className={matchTab === 'invs' ? 'on' : ''} onClick={() => setMatchTab('invs')}>
            Invitations ({invs.length})
          </button>
          <button
            type="button"
            className={matchTab === 'shortlists' ? 'on' : ''}
            onClick={() => setMatchTab('shortlists')}
          >
            Managed shortlists ({(b?.campaigns ?? []).filter((c) => c.visibility === 'managed').length})
          </button>
          <button
            type="button"
            className={matchTab === 'candidates' ? 'on' : ''}
            onClick={() => setMatchTab('candidates')}
          >
            Candidate filter ({creators.length})
          </button>
        </nav>

        {inspected && (
          <section className="bo-drawer">
            <div className="between">
              <div>
                <h3>{inspected.short_name}</h3>
                <p className="tiny muted">
                  {inspected.email} · {inspected.country} · Verification: <b>{inspected.verification_status}</b> ·
                  Rights mode: <b>{inspected.usage_rights_mode}</b>
                </p>
              </div>
              <div className="row wrap">
                {inspected.verification_status !== 'approved' && canOps && (
                  <button
                    type="button"
                    className="btn good sm"
                    onClick={() =>
                      shared.openModal({
                        title: `Approve creator profile · ${inspected.short_name}`,
                        reasonCategory: 'matching_approve',
                        defaultAuditReason: 'Reviewed onboarding sample and verified creator identity.',
                        submitLabel: 'Approve creator',
                        onConfirm: async ({ reasonCode, auditReason }) => {
                          await updateCreatorVerification(inspected.id, 'approved', reasonCode, auditReason);
                          shared.notifyBanner(`Creator ${inspected.short_name} approved.`);
                          await shared.onRefresh();
                        },
                      })
                    }
                  >
                    Approve profile now
                  </button>
                )}
                <button type="button" className="btn sm" onClick={() => setInspectedCreatorId(null)}>
                  Close inspector
                </button>
              </div>
            </div>
            <div className="grid3 small">
              <div className="well">
                <span className="tiny muted">Niches</span>
                <div>
                  <b>{inspected.niches.join(', ') || 'General'}</b>
                </div>
              </div>
              <div className="well">
                <span className="tiny muted">Languages</span>
                <div>
                  <b>{inspected.languages.join(', ')}</b>
                </div>
              </div>
              <div className="well">
                <span className="tiny muted">Completed jobs &amp; Dyna Stars</span>
                <div>
                  <b>
                    {inspected.completed_jobs} jobs · {inspected.dyna_stars} Stars
                  </b>
                </div>
              </div>
            </div>
          </section>
        )}

        {matchTab === 'apps' && (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Creator</th>
                  <th>Campaign &amp; Workspace</th>
                  <th>Target Niche</th>
                  <th>Rights Lock</th>
                  <th>Proposal</th>
                  <th>Status</th>
                  <th>Decision</th>
                </tr>
              </thead>
              <tbody>
                {apps.map((a) => (
                  <tr key={a.application_id}>
                    <td>
                      <button
                        type="button"
                        className="btn sm"
                        onClick={() => setInspectedCreatorId(a.creator_id)}
                      >
                        {a.creator_name}
                      </button>
                      <div className="tiny muted">{a.creator_verification_status}</div>
                    </td>
                    <td className="small">
                      <b>{a.campaign_title}</b>
                      <div className="tiny muted">{a.workspace_name}</div>
                    </td>
                    <td>
                      <span className="tag sky">{a.target_niche}</span>
                    </td>
                    <td className="small">
                      {formatMoneyMinor(a.usage_rights_fee_minor, 'EUR')} ({a.usage_rights_mode})
                    </td>
                    <td className="small" style={{ maxWidth: 260 }}>
                      {a.proposal_text}
                    </td>
                    <td>
                      {a.status === 'pending_staff_review' ? (
                        <span className="tag peach">Pending staff review</span>
                      ) : (
                        <span className="fit-badge">
                          {a.fit_badge} · {a.status}
                        </span>
                      )}
                    </td>
                    <td>
                      {a.status === 'pending_staff_review' && canOps ? (
                        <div className="row wrap">
                          <button
                            type="button"
                            className="btn good sm"
                            onClick={() =>
                              shared.openModal({
                                title: `Approve match · ${a.creator_name}`,
                                summaryText: `Campaign: ${a.campaign_title} (${a.workspace_name}). Brand will see the "Matched by Dynamisia" badge.`,
                                reasonCategory: 'matching_approve',
                                defaultAuditReason: `Verified ${a.target_niche} portfolio and usage-rights alignment.`,
                                submitLabel: 'Approve (Matched by Dynamisia)',
                                onConfirm: async ({ reasonCode, auditReason }) => {
                                  await submitMatchingDecision(
                                    a.application_id,
                                    'approve',
                                    auditReason,
                                    reasonCode
                                  );
                                  shared.notifyBanner(`Approved ${a.creator_name} with Matched by Dynamisia badge.`);
                                  await shared.onRefresh();
                                },
                              })
                            }
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            className="btn sm"
                            onClick={() =>
                              shared.openModal({
                                title: `Decline application · ${a.creator_name}`,
                                reasonCategory: 'matching_decline',
                                defaultAuditReason: 'Brief format or niche requirements not met for this cycle.',
                                submitLabel: 'Decline application',
                                onConfirm: async ({ reasonCode, auditReason }) => {
                                  await submitMatchingDecision(
                                    a.application_id,
                                    'decline',
                                    auditReason,
                                    reasonCode
                                  );
                                  shared.notifyBanner(`Declined application from ${a.creator_name}.`);
                                  await shared.onRefresh();
                                },
                              })
                            }
                          >
                            Decline
                          </button>
                        </div>
                      ) : (
                        <span className="tiny muted">Decided</span>
                      )}
                    </td>
                  </tr>
                ))}
                {apps.length === 0 && (
                  <tr>
                    <td colSpan={7} className="muted">
                      No creator applications in queue.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {matchTab === 'invs' && (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Workspace &amp; Campaign</th>
                  <th>Creator</th>
                  <th>Target Niche</th>
                  <th>Origin</th>
                  <th>Note</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {invs.map((inv) => (
                  <tr key={inv.invitation_id}>
                    <td className="small">
                      <b>{inv.campaign_title}</b>
                      <div className="tiny muted">{inv.workspace_name}</div>
                    </td>
                    <td className="small">
                      <b>{inv.creator_name}</b>
                    </td>
                    <td>
                      <span className="tag">{inv.target_niche}</span>
                    </td>
                    <td className="small">{inv.by_staff ? 'Dynamisia Staff' : 'Brand'}</td>
                    <td className="small">{inv.reason_for_brand ?? 'Matched by Dynamisia'}</td>
                    <td>
                      <span className="tag sky">{inv.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {matchTab === 'shortlists' && (
          <section className="card stack sm">
            <h3>Managed Campaign Shortlists</h3>
            {(b?.campaigns ?? []).filter((c) => c.visibility === 'managed').length === 0 ? (
              <p className="small muted">
                All active pilot campaigns currently run in public/invite mode with manual staff matching enabled.
              </p>
            ) : (
              (b?.campaigns ?? [])
                .filter((c) => c.visibility === 'managed')
                .map((c) => (
                  <div className="well between" key={c.id}>
                    <div>
                      <b>{c.title}</b> · {c.workspace_name} ({c.target_niche})
                    </div>
                    <span className="fit-badge">Matched by Dynamisia Shortlist</span>
                  </div>
                ))
            )}
          </section>
        )}

        {matchTab === 'candidates' && (
          <section className="card stack sm">
            <div className="between">
              <h3>Hard-Filter Candidate Search</h3>
              <input
                className="inp"
                style={{ maxWidth: 240 }}
                placeholder="Filter by niche (e.g. SaaS)..."
                value={candNiche}
                onChange={(e) => setCandNiche(e.target.value)}
              />
            </div>
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Creator</th>
                    <th>Niches</th>
                    <th>Languages</th>
                    <th>Verification</th>
                    <th>Availability</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCands.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <b>{c.short_name}</b>
                      </td>
                      <td className="small">{c.niches.join(', ')}</td>
                      <td className="small">{c.languages.join(', ')}</td>
                      <td>
                        <span className="tag sky">{c.verification_status}</span>
                      </td>
                      <td className="small">{c.availability}</td>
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

  if (sec === 'creators') {
    const qTerm = (shared.query.get('q') ?? '').toLowerCase();
    const list = (b?.creators ?? []).filter((c) => {
      if (creatorFilter !== 'all' && c.verification_status !== creatorFilter) return false;
      if (!qTerm) return true;
      return `${c.id} ${c.short_name} ${c.email} ${c.country}`.toLowerCase().includes(qTerm);
    });

    const inspectedCreator = inspectedCreatorId
      ? (b?.creators ?? []).find((c) => c.id === inspectedCreatorId) ?? null
      : null;

    return (
      <div className="stack">
        <div>
          <span className="eyebrow">
            <i />
            <span>Back Office · Marketplace · B.3.3 · FD-29</span>
          </span>
          <h2>Creators, Verification, Performance Record &amp; Dyna Stars ({list.length})</h2>
          <p className="small muted">
            Verify onboarding profiles, inspect per-creator performance metrics and usage-rights tiers, run 5-minute logged social reveals, or send Team Insights.
          </p>
        </div>

        {inspectedCreator && (
          <section className="bo-drawer">
            <div className="between">
              <div>
                <h3>
                  {inspectedCreator.short_name}{' '}
                  <span className="tiny muted">
                    · {inspectedCreator.city ? `${inspectedCreator.city}, ` : ''}
                    {inspectedCreator.country} · {inspectedCreator.email}
                  </span>
                </h3>
                <div className="row wrap" style={{ marginTop: 4 }}>
                  <StatusPill status={inspectedCreator.verification_status} />
                  <span className="tag">{inspectedCreator.skill_level}</span>
                  <span className="tag">{inspectedCreator.availability}</span>
                  <span className="tag peach">{inspectedCreator.dyna_stars} Dyna Stars</span>
                  {inspectedCreator.small_sample && (
                    <span className="tag peach">Small sample (&lt;5 jobs)</span>
                  )}
                </div>
              </div>
              <div className="row wrap">
                {shared.openInsightModal && (
                  <button
                    type="button"
                    className="btn primary sm"
                    onClick={() =>
                      shared.openInsightModal?.({
                        targetKind: 'creator',
                        targetId: inspectedCreator.id,
                        targetName: inspectedCreator.short_name,
                        defaultKind: 'insight',
                      })
                    }
                  >
                    Send Insight / Nudge
                  </button>
                )}
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => setInspectedCreatorId(null)}
                >
                  Close record
                </button>
              </div>
            </div>

            <div className="grid4">
              <KpiCard
                label="Completed jobs"
                value={inspectedCreator.completed_jobs}
                detail={`${inspectedCreator.total_jobs ?? inspectedCreator.completed_jobs} total jobs`}
                smallSample={inspectedCreator.small_sample}
              />
              <KpiCard
                label="On-time delivery"
                value={
                  inspectedCreator.on_time_rate !== null && inspectedCreator.on_time_rate !== undefined
                    ? `${inspectedCreator.on_time_rate}%`
                    : '–'
                }
                detail={inspectedCreator.completed_jobs === 0 ? 'No jobs yet' : 'Submitted on or before due date'}
              />
              <KpiCard
                label="First-pass approval"
                value={
                  inspectedCreator.first_pass_rate !== null && inspectedCreator.first_pass_rate !== undefined
                    ? `${inspectedCreator.first_pass_rate}%`
                    : '–'
                }
                detail={
                  inspectedCreator.revision_rate !== null && inspectedCreator.revision_rate !== undefined
                    ? `Revision rate ${inspectedCreator.revision_rate}%`
                    : 'No jobs yet'
                }
              />
              <KpiCard
                label="Portfolio &amp; turnaround"
                value={`${inspectedCreator.portfolio_count ?? 0} samples`}
                detail={`${inspectedCreator.turnaround_days ?? 5}d turnaround · Starting ${formatMoneyMinor(
                  inspectedCreator.starting_fee_minor ?? 25000,
                  'EUR'
                )}`}
              />
            </div>

            <div className="well stack sm small">
              <div className="between">
                <b>Usage-rights tier pricing ({inspectedCreator.usage_rights_mode} · 0% Dynamisia commission)</b>
                <span className="tiny muted">
                  Selection rate:{' '}
                  {inspectedCreator.selection_rate !== null && inspectedCreator.selection_rate !== undefined
                    ? `${inspectedCreator.selection_rate}%`
                    : '–'}
                </span>
              </div>
              <div className="grid4">
                <div>
                  <span className="tiny muted">3 months (0.6x)</span>
                  <div>
                    <b>{formatMoneyMinor(inspectedCreator.usage_rights_3m_minor ?? 0, 'EUR')}</b>
                  </div>
                </div>
                <div>
                  <span className="tiny muted">6 months (0.8x)</span>
                  <div>
                    <b>{formatMoneyMinor(inspectedCreator.usage_rights_6m_minor ?? 0, 'EUR')}</b>
                  </div>
                </div>
                <div>
                  <span className="tiny muted">12 months (base)</span>
                  <div>
                    <b>{formatMoneyMinor(inspectedCreator.usage_rights_12m_minor ?? 0, 'EUR')}</b>
                  </div>
                </div>
                <div>
                  <span className="tiny muted">Perpetual (1.5x)</span>
                  <div>
                    <b>{formatMoneyMinor(inspectedCreator.usage_rights_perpetual_minor ?? 0, 'EUR')}</b>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        <nav className="tabs">
          {['all', 'pending_review', 'approved', 'changes_requested', 'suspended'].map((k) => (
            <button
              key={k}
              type="button"
              className={creatorFilter === k ? 'on' : ''}
              onClick={() => setCreatorFilter(k)}
            >
              {k}
            </button>
          ))}
        </nav>

        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Creator</th>
                <th>Country &amp; Niches</th>
                <th>Private Socials (5m Reveal)</th>
                <th>Rights &amp; Stars</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.map((c) => {
                const rev = shared.reveals[`creator:${c.id}:private_socials`];
                return (
                  <tr key={c.id}>
                    <td>
                      <button
                        type="button"
                        className="btn sm"
                        onClick={() => setInspectedCreatorId(c.id)}
                      >
                        {c.short_name}
                      </button>
                      <div className="tiny muted">
                        {c.email} · {c.completed_jobs} jobs · {c.portfolio_count ?? 0} samples
                      </div>
                    </td>
                    <td className="small">
                      {c.country}
                      <div className="tiny muted">{c.niches.join(', ') || 'General'}</div>
                    </td>
                    <td className="small">
                      {rev ? (
                        <div className="stack sm">
                          <RevealCountdownPill reveal={rev} nowMs={shared.nowMs} />
                          <span className="tiny">{rev.value}</span>
                        </div>
                      ) : canRevealFieldGroup('private_socials', shared.roles, shared.extraPerms) ? (
                        <button
                          type="button"
                          className="btn sm"
                          onClick={() => shared.onTriggerReveal('creator', c.id, 'private_socials')}
                        >
                          <Eye size={13} />
                          <span>Reveal 5m</span>
                        </button>
                      ) : (
                        <span className="muted tiny">Redacted</span>
                      )}
                    </td>
                    <td className="small">
                      <span className="tag">{c.usage_rights_mode}</span>{' '}
                      <span className="tag peach">{c.dyna_stars} Stars</span>
                    </td>
                    <td>
                      <span
                        className={`tag ${
                          c.verification_status === 'approved'
                            ? 'sky'
                            : c.verification_status === 'suspended'
                              ? 'blush'
                              : 'peach'
                        }`}
                      >
                        {c.verification_status}
                      </span>
                    </td>
                    <td>
                      <div className="row wrap">
                        {canOps && c.verification_status !== 'approved' && (
                          <button
                            type="button"
                            className="btn good sm"
                            onClick={() =>
                              shared.openModal({
                                title: `Verify & approve ${c.short_name}`,
                                reasonCategory: 'matching_approve',
                                defaultAuditReason: 'Creator identity, portfolio clips, and usage-rights rate card verified.',
                                submitLabel: 'Approve creator',
                                onConfirm: async ({ reasonCode, auditReason }) => {
                                  await updateCreatorVerification(c.id, 'approved', reasonCode, auditReason);
                                  shared.notifyBanner(`Approved creator ${c.short_name}.`);
                                  await shared.onRefresh();
                                },
                              })
                            }
                          >
                            Approve
                          </button>
                        )}
                        {canModCreator && (
                          <button
                            type="button"
                            className="btn sm"
                            onClick={() => {
                              const nextSusp = c.verification_status !== 'suspended';
                              shared.openModal({
                                title: `${nextSusp ? 'Suspend' : 'Reinstate'} creator · ${c.short_name}`,
                                reasonCategory: 'hold',
                                defaultAuditReason: nextSusp
                                  ? 'Temporary creator suspension pending compliance check.'
                                  : 'Compliance check cleared; creator reinstated.',
                                submitLabel: nextSusp ? 'Suspend creator' : 'Reinstate creator',
                                onConfirm: async ({ reasonCode, auditReason }) => {
                                  await updateCreatorSuspension(c.id, nextSusp, reasonCode, auditReason);
                                  shared.notifyBanner(`Updated suspension status for ${c.short_name}.`);
                                  await shared.onRefresh();
                                },
                              });
                            }}
                          >
                            {c.verification_status === 'suspended' ? 'Unsuspend' : 'Suspend'}
                          </button>
                        )}
                        {shared.openInsightModal && (
                          <button
                            type="button"
                            className="btn sm"
                            onClick={() =>
                              shared.openInsightModal?.({
                                targetKind: 'creator',
                                targetId: c.id,
                                targetName: c.short_name,
                                defaultKind: 'nudge',
                              })
                            }
                          >
                            Insight / Nudge
                          </button>
                        )}
                        {canStartImpersonation(shared.roles) && (
                          <button
                            type="button"
                            className="btn sm"
                            onClick={() => shared.onTriggerViewAs(c.user_id, `${c.short_name} (Creator)`)}
                          >
                            <UserCheck size={13} />
                            <span>View as</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (sec === 'brands') {
    const qTerm = (shared.query.get('q') ?? '').toLowerCase();
    const list = (b?.workspaces ?? []).filter(
      (w) => !qTerm || `${w.id} ${w.name} ${w.country}`.toLowerCase().includes(qTerm)
    );
    const staffList = b?.governance.staff_users ?? [];

    return (
      <div className="stack">
        <div>
          <span className="eyebrow">
            <i />
            <span>Back Office · Marketplace</span>
          </span>
          <h2>Brand Workspaces ({list.length})</h2>
          <p className="small muted">
            Workspace directory, Account Manager assignments (enforcing PostgreSQL RLS scope), budget modes, and read-only View-as.
          </p>
        </div>

        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Workspace</th>
                <th>Country &amp; Currency</th>
                <th>Budget Mode</th>
                <th>Account Manager</th>
                <th>Campaigns</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.map((w) => (
                <tr key={w.id}>
                  <td>
                    <b>{w.name}</b>
                    <div className="tiny muted">{w.owner_email ?? w.industry ?? 'Brand'}</div>
                  </td>
                  <td className="small">
                    {w.country} · <b>{w.currency}</b>
                  </td>
                  <td>
                    <span className="tag">{w.budget_mode}</span>
                  </td>
                  <td className="small">
                    {canOps ? (
                      <select
                        className="inp"
                        style={{ width: 'auto', padding: '5px 10px' }}
                        value={w.account_manager_id ?? ''}
                        onChange={(e) => {
                          const nextAm = e.target.value || null;
                          shared.openModal({
                            title: `Assign Account Manager · ${w.name}`,
                            reasonCategory: 'config',
                            defaultAuditReason: `Updated workspace Account Manager assignment for ${w.name}.`,
                            submitLabel: 'Save Account Manager',
                            onConfirm: async ({ auditReason }) => {
                              await assignWorkspaceAccountManager(w.id, nextAm, auditReason);
                              shared.notifyBanner(`Updated Account Manager on ${w.name}.`);
                              await shared.onRefresh();
                            },
                          });
                        }}
                      >
                        <option value="">Unassigned</option>
                        {staffList.map((su) => (
                          <option key={su.id} value={su.id}>
                            {su.display_name} ({su.email})
                          </option>
                        ))}
                      </select>
                    ) : (
                      w.account_manager_name ?? 'Unassigned'
                    )}
                  </td>
                  <td className="num">{w.campaign_count}</td>
                  <td>
                    <div className="row wrap">
                      {shared.openInsightModal && (
                        <button
                          type="button"
                          className="btn sm"
                          onClick={() =>
                            shared.openInsightModal?.({
                              targetKind: 'brand',
                              targetId: w.id,
                              targetName: w.name,
                              defaultKind: 'insight',
                            })
                          }
                        >
                          Send Insight
                        </button>
                      )}
                      {canStartImpersonation(shared.roles) && w.owner_user_id ? (
                        <button
                          type="button"
                          className="btn sm"
                          onClick={() => shared.onTriggerViewAs(w.owner_user_id!, `${w.name} Owner`)}
                        >
                          <UserCheck size={13} />
                          <span>View as Owner</span>
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (sec === 'agencies') {
    const agencies = b?.agencies ?? [];
    return (
      <div className="stack">
        <div>
          <span className="eyebrow">
            <i />
            <span>Back Office · Marketplace</span>
          </span>
          <h2>Agencies &amp; Client Delegations ({agencies.length})</h2>
          <p className="small muted">
            Inspect agency organisations, role ceilings on delegated client workspaces, and payer configuration.
          </p>
        </div>
        {agencies.map((ag) => (
          <section className="card stack sm" key={ag.id}>
            <div className="between">
              <div>
                <h3>{ag.name}</h3>
                <p className="tiny muted">
                  {ag.country} · Default currency: {ag.currency} · AM: {ag.account_manager_name ?? 'Unassigned'}
                </p>
              </div>
              <span className="tag sky">{ag.status}</span>
            </div>
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Client Workspace</th>
                    <th>Role Ceiling</th>
                    <th>Can Pay Milestones</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {ag.delegations.map((d) => (
                    <tr key={d.id}>
                      <td>
                        <b>{d.workspace_name}</b>
                      </td>
                      <td>
                        <span className="tag">{d.role_ceiling}</span>
                      </td>
                      <td className="small">{d.can_pay ? 'Agency payer' : 'Brand payer'}</td>
                      <td>
                        <span className="tag sky">{d.status}</span>
                      </td>
                    </tr>
                  ))}
                  {ag.delegations.length === 0 && (
                    <tr>
                      <td colSpan={4} className="muted small">
                        No delegated workspaces yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>
    );
  }

  if (sec === 'campaigns') {
    const campaigns = b?.campaigns ?? [];
    const pendingList = campaigns.filter((c) => c.status === 'pending_dynamisia_review');
    const liveList = campaigns.filter((c) =>
      [
        'open_for_applications',
        'matching_in_progress',
        'creator_shortlisted',
        'creator_selected',
        'in_production',
        'submitted_for_review',
        'revision_requested',
        'approved',
      ].includes(c.status)
    );
    const otherList = campaigns.filter((c) =>
      ['draft', 'unpublished', 'archived', 'paused', 'cancelled', 'completed'].includes(c.status)
    );
    const visibleCampaigns =
      campTab === 'pending'
        ? pendingList
        : campTab === 'live'
          ? liveList
          : campTab === 'other'
            ? otherList
            : campaigns;

    const selected = campaignIdParam ? campaigns.find((c) => c.id === campaignIdParam) : null;
    const returningCamp = returningCampId ? campaigns.find((c) => c.id === returningCampId) : null;
    const editingCamp = editingCampId ? campaigns.find((c) => c.id === editingCampId) : null;
    const canPause = shared.roles.some((r) => ['super_admin', 'operations', 'finance'].includes(r));

    const openEditCampaign = (c: (typeof campaigns)[number]) => {
      setEditingCampId(c.id);
      setEditTitle(c.title);
      setEditBudgetEur((c.budget_per_creator_minor / 100).toFixed(2));
      setEditSummary(c.review_notes ?? '');
      setEditBrandNote('');
    };

    return (
      <div className="stack">
        <div className="between">
          <div>
            <span className="eyebrow">
              <i />
              <span>Back Office · Marketplace · B.3.7 &amp; B.3.7a (D-63, BKO-105)</span>
            </span>
            <h2>Campaign Operations &amp; Pre-Live Review Queue ({campaigns.length})</h2>
            <p className="small muted">
              Review every new campaign within 24 hours (Accept, Return with notes, or Reject with full refund), edit briefs with brand agreement, unpublish, archive, or delete drafts.
            </p>
          </div>
          {selected && (
            <button type="button" className="btn sm" onClick={() => shared.navigate('#/admin/campaigns')}>
              Back to all campaigns
            </button>
          )}
        </div>

        <nav className="tabs" aria-label="Campaign queue tabs">
          <button
            type="button"
            className={campTab === 'pending' ? 'on' : ''}
            onClick={() => {
              setCampTab('pending');
              shared.navigate('#/admin/campaigns?tab=pending');
            }}
          >
            New campaigns (pending review) ({pendingList.length})
          </button>
          <button
            type="button"
            className={campTab === 'all' ? 'on' : ''}
            onClick={() => {
              setCampTab('all');
              shared.navigate('#/admin/campaigns');
            }}
          >
            All campaigns ({campaigns.length})
          </button>
          <button
            type="button"
            className={campTab === 'live' ? 'on' : ''}
            onClick={() => {
              setCampTab('live');
              shared.navigate('#/admin/campaigns?tab=live');
            }}
          >
            Live / Active ({liveList.length})
          </button>
          <button
            type="button"
            className={campTab === 'other' ? 'on' : ''}
            onClick={() => {
              setCampTab('other');
              shared.navigate('#/admin/campaigns?tab=other');
            }}
          >
            Draft / Unpublished / Archived ({otherList.length})
          </button>
        </nav>

        {returningCamp && canOps && (
          <section className="bo-drawer">
            <div className="between">
              <h3>Return campaign for edits · {returningCamp.title}</h3>
              <button type="button" className="btn sm" onClick={() => setReturningCampId(null)}>
                Close
              </button>
            </div>
            <p className="small muted">
              Moves the campaign back to Draft while keeping the 1/3 commitment funded. Notes are sent to {returningCamp.workspace_name}.
            </p>
            <VoiceTextArea
              rows={3}
              value={returnNotes}
              onChange={setReturnNotes}
              placeholder="Explain clearly what needs updating before going live (e.g. clarify deliverables, budget vs creator fees, or shipping)..."
              ariaLabel="Return for edits notes"
            />
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn primary sm"
                disabled={!returnNotes.trim()}
                onClick={() => {
                  const target = returningCamp;
                  const notesClean = returnNotes.trim();
                  shared.openModal({
                    title: `Return campaign for edits · ${target.title}`,
                    summaryText: notesClean,
                    reasonCategory: 'config',
                    defaultAuditReason: `Returned ${target.title} to draft for brand edits before launch.`,
                    submitLabel: 'Return to Draft',
                    onConfirm: async ({ reasonCode, auditReason }) => {
                      await reviewCampaign(target.id, {
                        decision: 'return',
                        reason_code: reasonCode,
                        notes: notesClean,
                        audit_reason: auditReason,
                      });
                      setReturningCampId(null);
                      setReturnNotes('');
                      shared.notifyBanner(`Returned ${target.title} to Draft with notes (1/3 kept funded).`);
                      await shared.onRefresh();
                    },
                  });
                }}
              >
                Confirm Return for edits
              </button>
            </div>
          </section>
        )}

        {editingCamp && canOps && (
          <section className="bo-drawer">
            <div className="between">
              <h3>Edit campaign on brand&apos;s behalf (BKO-105) · {editingCamp.title}</h3>
              <button type="button" className="btn sm" onClick={() => setEditingCampId(null)}>
                Close
              </button>
            </div>
            <div className="grid2">
              <div className="field">
                <label>Campaign title</label>
                <input
                  className="inp"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Budget per creator ({editingCamp.currency})</label>
                <input
                  className="inp"
                  type="number"
                  step="1"
                  value={editBudgetEur}
                  onChange={(e) => setEditBudgetEur(e.target.value)}
                />
              </div>
            </div>
            <div className="field">
              <label>Brief summary update</label>
              <VoiceTextArea
                rows={2}
                value={editSummary}
                onChange={setEditSummary}
                placeholder="Updated brief notes..."
                ariaLabel="Campaign brief summary update"
              />
            </div>
            <div className="field">
              <label>Brand written agreement note (contact &amp; date)</label>
              <input
                className="inp"
                value={editBrandNote}
                onChange={(e) => setEditBrandNote(e.target.value)}
                placeholder="e.g. Brand Owner confirmed update via workspace thread on 2 Dec 2026"
              />
            </div>
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn primary sm"
                onClick={() => {
                  const target = editingCamp;
                  shared.openModal({
                    title: `Save campaign edits · ${editTitle || target.title}`,
                    reasonCategory: 'config',
                    defaultAuditReason: editBrandNote.trim() || `Updated campaign metadata on behalf of ${target.workspace_name}.`,
                    submitLabel: 'Save edits',
                    onConfirm: async ({ auditReason }) => {
                      await manageCampaign(target.id, {
                        action: 'edit',
                        title: editTitle.trim() || undefined,
                        budget_minor: Math.round(Number(editBudgetEur || 0) * 100) || undefined,
                        brief_summary: editSummary.trim() || undefined,
                        brand_agreement_note: editBrandNote.trim() || undefined,
                        audit_reason: auditReason,
                      });
                      setEditingCampId(null);
                      shared.notifyBanner(`Saved campaign edits for ${editTitle || target.title}.`);
                      await shared.onRefresh();
                    },
                  });
                }}
              >
                Save edits
              </button>
            </div>
          </section>
        )}

        {selected && (
          <section className="bo-drawer">
            <div className="between">
              <div>
                <h3>{selected.title}</h3>
                <p className="small muted">
                  {selected.workspace_name} · Niche: {selected.target_niche} · Objective: {selected.objective}
                </p>
              </div>
              <StatusPill status={selected.status} />
            </div>
            <div className="grid3 small">
              <div className="well">
                <span className="tiny muted">Budget per creator</span>
                <div>
                  <b>{formatMoneyMinor(selected.budget_per_creator_minor, selected.currency)}</b>
                </div>
              </div>
              <div className="well">
                <span className="tiny muted">Slots &amp; Active Jobs</span>
                <div>
                  <b>
                    {selected.jobs_count} / {selected.creator_slots}
                  </b>
                </div>
              </div>
              <div className="well">
                <span className="tiny muted">Requirements</span>
                <div className="tiny">
                  {(selected.languages ?? ['en']).join(', ')} · {(selected.countries ?? ['PT']).join(', ')} ·{' '}
                  {selected.delivery_type ?? 'edited'}
                </div>
              </div>
            </div>
            {selected.review_notes && (
              <div className="well small">
                <b>Review / Staff Notes:</b> {selected.review_notes}
              </div>
            )}
            {canOps && (
              <div className="row wrap">
                <button type="button" className="btn sm" onClick={() => openEditCampaign(selected)}>
                  Edit brief / budget
                </button>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => shared.navigate('#/admin/matching/board')}
                >
                  Open on Matching Board
                </button>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() =>
                    shared.openModal({
                      title: `Unpublish campaign · ${selected.title}`,
                      reasonCategory: 'hold',
                      defaultAuditReason: 'Unpublished campaign from creator browse while retaining applications.',
                      submitLabel: 'Unpublish',
                      onConfirm: async ({ auditReason }) => {
                        await manageCampaign(selected.id, { action: 'unpublish', audit_reason: auditReason });
                        shared.notifyBanner(`Unpublished ${selected.title}.`);
                        await shared.onRefresh();
                      },
                    })
                  }
                >
                  Unpublish
                </button>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() =>
                    shared.openModal({
                      title: `Archive campaign · ${selected.title}`,
                      reasonCategory: 'config',
                      defaultAuditReason: 'Archived campaign out of default active operational lists.',
                      submitLabel: 'Archive',
                      onConfirm: async ({ auditReason }) => {
                        await manageCampaign(selected.id, { action: 'archive', audit_reason: auditReason });
                        shared.notifyBanner(`Archived ${selected.title}.`);
                        await shared.onRefresh();
                      },
                    })
                  }
                >
                  Archive
                </button>
                {selected.status === 'draft' && (
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() =>
                      shared.openModal({
                        title: `Delete unpublished draft · ${selected.title}`,
                        reasonCategory: 'config',
                        defaultAuditReason: 'Deleted abandoned unpublished draft campaign.',
                        submitLabel: 'Delete draft',
                        onConfirm: async ({ auditReason }) => {
                          await manageCampaign(selected.id, { action: 'delete_draft', audit_reason: auditReason });
                          shared.notifyBanner(`Deleted draft ${selected.title}.`);
                          shared.navigate('#/admin/campaigns');
                          await shared.onRefresh();
                        },
                      })
                    }
                  >
                    Delete draft
                  </button>
                )}
              </div>
            )}
          </section>
        )}

        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Campaign</th>
                <th>Workspace</th>
                <th>Target Niche</th>
                <th>Risk Badges</th>
                <th>Status</th>
                <th>Budget / Slot</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visibleCampaigns.map((c) => (
                <tr key={c.id}>
                  <td>
                    <button
                      type="button"
                      className="btn sm"
                      onClick={() => shared.navigate(`#/admin/campaigns/${c.id}`)}
                    >
                      {c.title}
                    </button>
                    {c.delivery_deadline && (
                      <div className="tiny muted">Due {formatFriendlyDate(c.delivery_deadline, 'card')}</div>
                    )}
                  </td>
                  <td className="small">{c.workspace_name}</td>
                  <td>
                    <span className="tag">{c.target_niche}</span>
                  </td>
                  <td>
                    <div className="row wrap">
                      {c.risk_badges.map((rb) => (
                        <span
                          key={rb}
                          className={`tag ${
                            rb === 'dispute_open'
                              ? 'blush'
                              : rb === 'paused' || rb === 'pending_review'
                                ? 'peach'
                                : 'sky'
                          }`}
                        >
                          {rb.replace(/_/g, ' ')}
                        </span>
                      ))}
                      {c.risk_badges.length === 0 && <span className="tiny muted">Clear</span>}
                    </div>
                  </td>
                  <td>
                    <StatusPill status={c.status} />
                  </td>
                  <td className="num small">
                    {formatMoneyMinor(c.budget_per_creator_minor, c.currency)} ({c.jobs_count}/{c.creator_slots})
                  </td>
                  <td>
                    <div className="row wrap">
                      {canOps && c.status === 'pending_dynamisia_review' && (
                        <>
                          <button
                            type="button"
                            className="btn good sm"
                            onClick={() =>
                              shared.openModal({
                                title: `Accept campaign to go live · ${c.title}`,
                                summaryText: `Brief checked for ${c.workspace_name}. Moves campaign live for matching.`,
                                reasonCategory: 'matching_approve',
                                defaultAuditReason: `Reviewed brief, budget and creator supply; accepted ${c.title} to go live.`,
                                submitLabel: 'Accept & go live',
                                onConfirm: async ({ reasonCode, auditReason }) => {
                                  await reviewCampaign(c.id, {
                                    decision: 'accept',
                                    reason_code: reasonCode,
                                    notes: 'Campaign reviewed and accepted by the Dynamisia team.',
                                    audit_reason: auditReason,
                                  });
                                  shared.notifyBanner(`Accepted ${c.title}; campaign is now live.`);
                                  await shared.onRefresh();
                                },
                              })
                            }
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            className="btn sm"
                            onClick={() => {
                              setReturningCampId(c.id);
                              setReturnNotes('');
                            }}
                          >
                            Return for edits
                          </button>
                          <button
                            type="button"
                            className="btn sm"
                            onClick={() =>
                              shared.openModal({
                                title: `Reject & full refund · ${c.title}`,
                                summaryText:
                                  'Cancels the campaign before going live and triggers a full refund of 1/3 M1 plus the flat brand fee (BKO-108).',
                                reasonCategory: 'refund',
                                defaultAuditReason: `Rejected pre-live campaign ${c.title} and triggered full M1 + brand fee refund.`,
                                submitLabel: 'Reject & refund',
                                onConfirm: async ({ reasonCode, auditReason }) => {
                                  await reviewCampaign(c.id, {
                                    decision: 'reject',
                                    reason_code: reasonCode,
                                    notes: 'Campaign not accepted for the Dynamisia pilot; full refund issued.',
                                    audit_reason: auditReason,
                                  });
                                  shared.notifyBanner(`Rejected ${c.title} with full refund record.`);
                                  await shared.onRefresh();
                                },
                              })
                            }
                          >
                            Reject &amp; refund
                          </button>
                        </>
                      )}
                      {canOps && (
                        <button type="button" className="btn sm" onClick={() => openEditCampaign(c)}>
                          Manage
                        </button>
                      )}
                      {canPause && c.status !== 'pending_dynamisia_review' && (
                        <button
                          type="button"
                          className="btn sm"
                          onClick={() => {
                            const nextPaused = c.status !== 'paused';
                            shared.openModal({
                              title: `${nextPaused ? 'Pause' : 'Resume'} campaign · ${c.title}`,
                              reasonCategory: 'hold',
                              defaultAuditReason: nextPaused
                                ? 'Paused campaign intake during operational review.'
                                : 'Resumed campaign intake after review.',
                              submitLabel: nextPaused ? 'Pause campaign' : 'Resume campaign',
                              onConfirm: async ({ auditReason }) => {
                                await toggleCampaignPause(c.id, nextPaused, auditReason);
                                shared.notifyBanner(`Campaign ${c.title} ${nextPaused ? 'paused' : 'resumed'}.`);
                                await shared.onRefresh();
                              },
                            });
                          }}
                        >
                          {c.status === 'paused' ? <Play size={13} /> : <Pause size={13} />}
                          <span>{c.status === 'paused' ? 'Resume' : 'Pause'}</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {visibleCampaigns.length === 0 && (
                <tr>
                  <td colSpan={7} className="small muted">
                    {campTab === 'pending'
                      ? 'Zero campaigns currently pending Dynamisia pre-live review.'
                      : 'No campaigns match this filter.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (sec === 'jobs') {
    const f = shared.query.get('f') || '';
    const qTerm = (shared.query.get('q') ?? '').toLowerCase();
    const list = (b?.jobs ?? []).filter((j) => {
      if (f === 'overdue_review' && !j.overdue_72h) return false;
      if (!qTerm) return true;
      return `${j.id} ${j.campaign_title} ${j.creator_name}`.toLowerCase().includes(qTerm);
    });

    return (
      <div className="stack">
        <div>
          <span className="eyebrow">
            <i />
            <span>Back Office · Marketplace</span>
          </span>
          <h2>Jobs, Deliverables &amp; 72h Review SLA ({list.length})</h2>
          <p className="small muted">
            Monitor funded thirds, inspect submitted versions, and extend delivery deadlines (72h expiry escalates to staff; never auto-approves).
          </p>
        </div>

        <nav className="tabs">
          <button
            type="button"
            className={!f ? 'on' : ''}
            onClick={() => shared.navigate('#/admin/jobs')}
          >
            All jobs ({b?.jobs.length ?? 0})
          </button>
          <button
            type="button"
            className={f === 'overdue_review' ? 'on' : ''}
            onClick={() => shared.navigate('#/admin/jobs?f=overdue_review')}
          >
            Review &gt;72h overdue ({b?.sla_counts.review_overdue ?? 0})
          </button>
        </nav>

        <div className="stack sm">
          {list.map((j) => {
            const thirds = ((j.m1_funded ? 1 : 0) + (j.m2_funded ? 1 : 0) + (j.m3_funded ? 1 : 0)) as 0 | 1 | 2 | 3;
            return (
              <section className="card stack sm" key={j.id}>
                <div className="between">
                  <div>
                    <b>{j.campaign_title}</b> · {j.workspace_name} · Creator: <b>{j.creator_name}</b>
                    <div className="tiny muted">
                      Budget {formatMoneyMinor(j.budget_minor, j.currency)} · Rights{' '}
                      {formatMoneyMinor(j.usage_rights_fee_minor, j.currency)} ({j.usage_rights_mode}, 0% comm.)
                      {j.delivery_deadline ? ` · Due ${j.delivery_deadline.slice(0, 10)}` : ''}
                    </div>
                  </div>
                  <div className="row wrap">
                    {j.overdue_72h && <span className="rag-pill rag-red">72h review overdue</span>}
                    <span className="status s-open">{j.status}</span>
                  </div>
                </div>
                <MilestoneRibbon fundedThirds={thirds} />
                {j.submissions.length > 0 && (
                  <div className="well small">
                    <b>Latest submission v{j.submissions[0].version_no}:</b> {j.submissions[0].notes}
                  </div>
                )}
                {(canExtendJob || canOps) && (
                  <div className="row wrap">
                    {canExtendJob && (
                      <button
                        type="button"
                        className="btn sm"
                        onClick={() =>
                          shared.openModal({
                            title: `Extend delivery deadline (+3 days) · ${j.campaign_title}`,
                            reasonCategory: 'config',
                            defaultAuditReason: 'Extended creator delivery deadline by 3 days after courier/brief sync.',
                            submitLabel: 'Extend +3 days',
                            onConfirm: async ({ auditReason }) => {
                              await extendJobDeadline(j.id, 3, auditReason);
                              shared.notifyBanner(`Extended deadline on ${j.campaign_title} by +3 days.`);
                              await shared.onRefresh();
                            },
                          })
                        }
                      >
                        Extend deadline (+3d)
                      </button>
                    )}
                    {canOps && (
                      <>
                        <button
                          type="button"
                          className="btn sm"
                          onClick={() =>
                            shared.openModal({
                              title: `Grant extra revision round (+1) · ${j.campaign_title}`,
                              summaryText: `Grants one additional revision round for ${j.creator_name} with both sides agreeing (BKO-118).`,
                              reasonCategory: 'config',
                              defaultAuditReason: 'Both brand and creator agreed to one extra revision round.',
                              submitLabel: 'Grant +1 revision',
                              onConfirm: async ({ auditReason }) => {
                                await manageJobReview(j.id, {
                                  action: 'extra_revision',
                                  notes: auditReason,
                                  audit_reason: auditReason,
                                });
                                shared.notifyBanner(`Granted extra revision round on ${j.campaign_title}.`);
                                await shared.onRefresh();
                              },
                            })
                          }
                        >
                          Grant extra revision
                        </button>
                        {j.status !== 'paid' && (
                          <button
                            type="button"
                            className="btn sm"
                            onClick={() =>
                              shared.openModal({
                                title: `Reopen review (pre-release) · ${j.campaign_title}`,
                                summaryText:
                                  'Reopens the 72h brand review window before payment release after a mistaken decision (BKO-118).',
                                reasonCategory: 'config',
                                defaultAuditReason: 'Reopened pre-release review window at brand request.',
                                submitLabel: 'Reopen review',
                                onConfirm: async ({ auditReason }) => {
                                  await manageJobReview(j.id, {
                                    action: 'reopen_review',
                                    notes: auditReason,
                                    audit_reason: auditReason,
                                  });
                                  shared.notifyBanner(`Reopened 72h review on ${j.campaign_title}.`);
                                  await shared.onRefresh();
                                },
                              })
                            }
                          >
                            Reopen review
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn sm"
                          onClick={() =>
                            shared.openModal({
                              title: `Mark not ready for review · ${j.campaign_title}`,
                              summaryText:
                                'Returns job to In production and pauses the 72h review clock until missing files are re-submitted (BKO-118).',
                              reasonCategory: 'hold',
                              defaultAuditReason: 'Submission missing required deliverable files; marked not ready for review.',
                              submitLabel: 'Mark not ready',
                              onConfirm: async ({ auditReason }) => {
                                await manageJobReview(j.id, {
                                  action: 'not_ready',
                                  notes: auditReason,
                                  audit_reason: auditReason,
                                });
                                shared.notifyBanner(`Marked ${j.campaign_title} as not ready for review.`);
                                await shared.onRefresh();
                              },
                            })
                          }
                        >
                          Mark not ready
                        </button>
                      </>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>
    );
  }

  if (sec === 'shipping') {
    const qTerm = (shared.query.get('q') ?? '').toLowerCase();
    const all = (b?.shipping_tasks ?? []).filter(
      (t) =>
        !qTerm ||
        `${t.task_id} ${t.campaign_title} ${t.tracking_number ?? ''} ${t.carrier ?? ''}`
          .toLowerCase()
          .includes(qTerm)
    );
    const list = shipFilter === 'all' ? all : all.filter((t) => t.status === shipFilter);

    return (
      <div className="stack">
        <div>
          <span className="eyebrow">
            <i />
            <span>Back Office · Marketplace · BR-16</span>
          </span>
          <h2>Dynamisia Shipping Desk ({all.length})</h2>
          <p className="small muted">
            Creator home addresses and phone numbers stay encrypted and hidden from brands. Shipping is blocked with HTTP 409 before 2/3 + quote is funded.
          </p>
        </div>

        <nav className="tabs">
          {['all', 'quote_needed', 'quote_ready', 'ready_to_ship', 'shipped', 'delivered'].map((st) => (
            <button
              key={st}
              type="button"
              className={shipFilter === st ? 'on' : ''}
              onClick={() => setShipFilter(st)}
            >
              {st} ({st === 'all' ? all.length : all.filter((x) => x.status === st).length})
            </button>
          ))}
        </nav>

        <div className="stack sm">
          {list.map((t) => {
            const rev = shared.reveals[`shipping_task:${t.task_id}:shipping_destination`];
            const qDraft = quoteDrafts[t.task_id] ?? { carrier: t.carrier ?? 'DHL Express', quoteEur: '12.90' };
            const dDraft = dispatchDrafts[t.task_id] ?? {
              carrier: t.carrier ?? 'DHL Express',
              tracking: t.tracking_number ?? 'DHL-PT-908812',
              actualEur: ((t.quoted_cost_minor ?? 1290) / 100).toFixed(2),
            };

            return (
              <section className="card stack sm" key={t.task_id}>
                <div className="between">
                  <div>
                    <b>{t.campaign_title}</b> · {t.workspace_name} · Creator: <b>{t.creator_name}</b> ({t.creator_country})
                    <div className="tiny muted">
                      Quote:{' '}
                      {t.quoted_cost_minor !== null ? formatMoneyMinor(t.quoted_cost_minor, t.currency) : 'Pending'} ·
                      Actual:{' '}
                      {t.actual_cost_minor !== null ? formatMoneyMinor(t.actual_cost_minor, t.currency) : '-'} · 2/3
                      funded: <b>{t.m2_funded ? 'Yes' : 'No'}</b>
                    </div>
                  </div>
                  <span className="status s-open">{t.status}</span>
                </div>

                <div className="well between small">
                  <div>
                    <span className="tiny muted">Creator delivery destination (brand-redacted):</span>
                    <div>
                      {rev ? (
                        <span className="row wrap">
                          <RevealCountdownPill reveal={rev} nowMs={shared.nowMs} />
                          <b>{rev.value}</b>
                        </span>
                      ) : (
                        <span className="muted">Encrypted ({t.creator_country})</span>
                      )}
                    </div>
                  </div>
                  {!rev && canRevealFieldGroup('shipping_destination', shared.roles, shared.extraPerms) && (
                    <button
                      type="button"
                      className="btn sm"
                      onClick={() =>
                        shared.onTriggerReveal('shipping_task', t.task_id, 'shipping_destination')
                      }
                    >
                      <Eye size={13} />
                      <span>Reveal address (5m)</span>
                    </button>
                  )}
                </div>

                {canOps && t.status === 'quote_needed' && (
                  <div className="grid3">
                    <input
                      className="inp"
                      placeholder="Carrier"
                      value={qDraft.carrier}
                      onChange={(e) =>
                        setQuoteDrafts((p) => ({
                          ...p,
                          [t.task_id]: { ...qDraft, carrier: e.target.value },
                        }))
                      }
                    />
                    <input
                      className="inp"
                      type="number"
                      step="0.1"
                      placeholder="Quote (EUR)"
                      value={qDraft.quoteEur}
                      onChange={(e) =>
                        setQuoteDrafts((p) => ({
                          ...p,
                          [t.task_id]: { ...qDraft, quoteEur: e.target.value },
                        }))
                      }
                    />
                    <button
                      type="button"
                      className="btn primary sm"
                      onClick={async () => {
                        try {
                          await patchShippingTask(
                            t.task_id,
                            'quote_ready',
                            t.m2_funded,
                            {
                              carrier: qDraft.carrier,
                              quoted_cost_minor: Math.round(Number(qDraft.quoteEur || 0) * 100),
                            },
                            `Entered ${qDraft.carrier} shipping quote`
                          );
                          shared.notifyBanner('Saved courier quote; task moved to quote_ready.');
                          await shared.onRefresh();
                        } catch (err) {
                          shared.notifyError(err instanceof Error ? err.message : 'Quote update failed');
                        }
                      }}
                    >
                      Save quote &amp; request 2/3
                    </button>
                  </div>
                )}

                {canOps && t.status === 'quote_ready' && (
                  <div className="row wrap">
                    <button
                      type="button"
                      className="btn primary sm"
                      onClick={async () => {
                        try {
                          await patchShippingTask(
                            t.task_id,
                            'ready_to_ship',
                            true,
                            undefined,
                            'Confirmed 2/3 + quote readiness for courier booking'
                          );
                          shared.notifyBanner('Task moved to ready_to_ship.');
                          await shared.onRefresh();
                        } catch (err) {
                          shared.notifyError(err instanceof Error ? err.message : 'Transition failed');
                        }
                      }}
                    >
                      Advance to ready_to_ship
                    </button>
                  </div>
                )}

                {canOps && t.status === 'ready_to_ship' && (
                  <div className="stack sm">
                    <div className="grid3">
                      <input
                        className="inp"
                        placeholder="Carrier"
                        value={dDraft.carrier}
                        onChange={(e) =>
                          setDispatchDrafts((p) => ({
                            ...p,
                            [t.task_id]: { ...dDraft, carrier: e.target.value },
                          }))
                        }
                      />
                      <input
                        className="inp"
                        placeholder="Tracking number"
                        value={dDraft.tracking}
                        onChange={(e) =>
                          setDispatchDrafts((p) => ({
                            ...p,
                            [t.task_id]: { ...dDraft, tracking: e.target.value },
                          }))
                        }
                      />
                      <input
                        className="inp"
                        type="number"
                        step="0.1"
                        placeholder="Actual cost"
                        value={dDraft.actualEur}
                        onChange={(e) =>
                          setDispatchDrafts((p) => ({
                            ...p,
                            [t.task_id]: { ...dDraft, actualEur: e.target.value },
                          }))
                        }
                      />
                    </div>
                    <div className="row wrap">
                      <button
                        type="button"
                        className="btn good sm"
                        onClick={async () => {
                          try {
                            await patchShippingTask(
                              t.task_id,
                              'shipped',
                              true,
                              {
                                carrier: dDraft.carrier,
                                tracking_number: dDraft.tracking,
                                actual_cost_minor: Math.round(Number(dDraft.actualEur || 0) * 100),
                              },
                              `Dispatched parcel via ${dDraft.carrier} (${dDraft.tracking})`
                            );
                            shared.notifyBanner('Marked shipped and recorded tracking.');
                            await shared.onRefresh();
                          } catch (err) {
                            shared.notifyError(err instanceof Error ? err.message : 'Dispatch blocked');
                          }
                        }}
                      >
                        <Truck size={14} />
                        <span>Mark shipped (verify 2/3 funded)</span>
                      </button>
                      <button
                        type="button"
                        className="btn sm"
                        onClick={async () => {
                          try {
                            await patchShippingTask(
                              t.task_id,
                              'shipped',
                              false,
                              undefined,
                              'Verify FD-04 unfunded 2/3 shipping block'
                            );
                          } catch (err) {
                            shared.notifyError(err instanceof Error ? err.message : 'Blocked (409)');
                          }
                        }}
                      >
                        Test 2/3 unfunded 409 block
                      </button>
                    </div>
                  </div>
                )}

                {canOps && t.status === 'shipped' && (
                  <div className="between small">
                    <span>
                      Tracking: <code>{t.tracking_number ?? '-'}</code> ({t.carrier ?? 'Courier'})
                    </span>
                    <button
                      type="button"
                      className="btn primary sm"
                      onClick={async () => {
                        try {
                          await patchShippingTask(
                            t.task_id,
                            'delivered',
                            true,
                            undefined,
                            'Confirmed courier delivery to creator'
                          );
                          shared.notifyBanner('Shipment marked delivered.');
                          await shared.onRefresh();
                        } catch (err) {
                          shared.notifyError(err instanceof Error ? err.message : 'Delivery update failed');
                        }
                      }}
                    >
                      Mark delivered
                    </button>
                  </div>
                )}
              </section>
            );
          })}
          {list.length === 0 && <div className="card muted small">No shipping tasks in this filter.</div>}
        </div>
      </div>
    );
  }

  // sec === 'qualifier'
  const qualList = b?.qualifier_submissions ?? [];
  return (
    <div className="stack">
      <div>
        <span className="eyebrow">
          <i />
          <span>Back Office · Marketplace</span>
        </span>
        <h2>Brief Qualifier Submissions ({qualList.length})</h2>
        <p className="small muted">
          Review brand brief intakes, SMART objectives, and target niche readiness before publishing.
        </p>
      </div>
      <div className="tbl-wrap">
        <table className="tbl">
          <thead>
            <tr>
              <th>Brand / Title</th>
              <th>Objective</th>
              <th>Niche</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {qualList.map((item, idx) => (
              <tr key={String(item.id ?? idx)}>
                <td>
                  <b>{String(item.title ?? item.company_name ?? 'Brief intake')}</b>
                  <div className="tiny muted">{String(item.brand_name ?? item.email ?? '')}</div>
                </td>
                <td className="small">{String(item.objective ?? 'conversions')}</td>
                <td>
                  <span className="tag">{String(item.target_niche ?? 'SaaS')}</span>
                </td>
                <td>
                  <span className="tag sky">{String(item.status ?? 'reviewed')}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function CommunityAndShopView({
  sec,
  shared,
}: {
  sec: string;
  shared: MarketSharedProps;
}) {
  const b = shared.bootstrap;
  const canMod = shared.roles.some((r) =>
    ['super_admin', 'operations', 'support', 'trust_safety'].includes(r)
  );

  if (sec === 'community') {
    const posts = b?.community_posts ?? [];
    return (
      <div className="stack">
        <div>
          <span className="eyebrow">
            <i />
            <span>Back Office · Community &amp; Shop</span>
          </span>
          <h2>Creator Community Forum Moderation ({posts.length})</h2>
          <p className="small muted">
            Contact-masked peer creator threads. Moderate reported or off-topic posts with audited reason codes.
          </p>
        </div>
        <div className="stack sm">
          {posts.map((p) => (
            <section className="card stack sm" key={p.id}>
              <div className="between">
                <div>
                  <b>{p.title}</b> · by {p.author_name}
                  <div className="tiny muted">
                    Category: {p.category} · {p.reply_count} replies
                  </div>
                </div>
                {canMod && (
                  <div className="row wrap">
                    <button
                      type="button"
                      className="btn sm"
                      onClick={() =>
                        shared.openModal({
                          title: `Keep & clear forum post · ${p.title}`,
                          reasonCategory: 'safety',
                          defaultAuditReason: 'Reviewed community post; complies with creator forum guidelines.',
                          submitLabel: 'Keep post',
                          onConfirm: async ({ auditReason }) => {
                            await moderateCommunityPost(p.id, 'keep', auditReason);
                            shared.notifyBanner('Post marked reviewed and kept.');
                            await shared.onRefresh();
                          },
                        })
                      }
                    >
                      Keep
                    </button>
                    <button
                      type="button"
                      className="btn sm"
                      onClick={() =>
                        shared.openModal({
                          title: `Remove forum post · ${p.title}`,
                          reasonCategory: 'safety',
                          defaultAuditReason: 'Removed forum post for off-platform solicitation.',
                          submitLabel: 'Remove post',
                          onConfirm: async ({ auditReason }) => {
                            await moderateCommunityPost(p.id, 'remove', auditReason);
                            shared.notifyBanner('Forum post removed and logged.');
                            await shared.onRefresh();
                          },
                        })
                      }
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>
              <p className="small">{p.body}</p>
            </section>
          ))}
        </div>
      </div>
    );
  }

  // studio-shop
  const prods = b?.shop_products ?? [];
  const tracks = b?.academy_tracks ?? [];
  const challenges = b?.challenges ?? [];
  const academyEnabled =
    b?.governance.feature_flags.find((f) => f.key === 'feature_academy_lessons')?.enabled ?? false;
  const shopSellingEnabled =
    b?.governance.feature_flags.find((f) => f.key === 'feature_shop_selling')?.enabled ?? false;

  return (
    <div className="stack">
      <div>
        <span className="eyebrow">
          <i />
          <span>Back Office · Community &amp; Shop · D-45, D-61</span>
        </span>
        <h2>Creator Academy, Challenges &amp; Shop Moderation</h2>
        <p className="small muted">
          Challenges and Dyna Stars stay live during the pilot. Creator Academy lessons and Creator Shop selling show &ldquo;Coming soon&rdquo; previews until enabled.
        </p>
      </div>

      <section className="card stack sm">
        <div className="between">
          <h3>1. Creator Shop Digital Products ({prods.length})</h3>
          {!shopSellingEnabled && <ComingSoonPill label="Coming soon · Shop selling" />}
        </div>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Product</th>
                <th>Seller</th>
                <th>Category</th>
                <th>Price</th>
                <th>Status</th>
                <th>Moderation</th>
              </tr>
            </thead>
            <tbody>
              {prods.map((pr) => (
                <tr key={pr.id}>
                  <td>
                    <b>{pr.title}</b>
                    <div className="tiny muted">{pr.description}</div>
                  </td>
                  <td className="small">{pr.seller_name}</td>
                  <td>
                    <span className="tag">{pr.category}</span>
                  </td>
                  <td className="num small">{formatMoneyMinor(pr.price_minor, pr.currency)}</td>
                  <td>
                    <span className={`tag ${pr.status === 'published' ? 'sky' : 'peach'}`}>{pr.status}</span>
                  </td>
                  <td>
                    {canMod && (
                      <button
                        type="button"
                        className="btn sm"
                        onClick={() => {
                          const next = pr.status === 'published' ? 'unlisted' : 'published';
                          shared.openModal({
                            title: `Set Shop product ${next} · ${pr.title}`,
                            reasonCategory: 'config',
                            defaultAuditReason: `Moderated Creator Shop listing status to ${next}.`,
                            submitLabel: next === 'unlisted' ? 'Unlist product' : 'Publish product',
                            onConfirm: async ({ auditReason }) => {
                              await decideShopProduct(pr.id, next, auditReason);
                              shared.notifyBanner(`Shop product ${pr.title} set to ${next}.`);
                              await shared.onRefresh();
                            },
                          });
                        }}
                      >
                        {pr.status === 'published' ? 'Unlist' : 'Publish'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid2">
        <section className="card stack sm">
          <div className="between">
            <h3>2. Creator Academy Tracks ({tracks.length})</h3>
            {!academyEnabled && <ComingSoonPill label="Coming soon · Academy" />}
          </div>
          {tracks.map((tr) => (
            <div className="well between small" key={tr.id}>
              <div>
                <b>{tr.title}</b>
                <div className="tiny muted">{tr.lessons_count} lessons</div>
              </div>
              <span className="tag peach">+{tr.stars_reward} Stars</span>
            </div>
          ))}
        </section>

        <section className="card stack sm">
          <h3>3. Active Creator Challenges ({challenges.length})</h3>
          {challenges.map((ch) => (
            <div className="well between small" key={ch.id}>
              <div>
                <b>{ch.title}</b> ({ch.niche})
                <div className="tiny muted">{ch.entries_count} entries submitted</div>
              </div>
              <span className="tag sky">+{ch.stars_reward} Stars</span>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
