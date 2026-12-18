import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  KeyRound,
  Lock,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Shield,
} from 'lucide-react';
import { CanopyIcon, CanopyIconName } from '@shared/ui/CanopyIcons';
import {
  AccessDeniedView,
  CanopyBrandMark,
  PasswordInput,
} from '@shared/ui/CanopyPrimitives';
import {
  AdminMetricDefinition,
  CommunityGroupAdminRow,
  CommunityReportAdminRow,
  ConsoleBootstrapPayload,
  MetricGroupsPayload,
  PilotDailyPayload,
  StepUpFamily,
  V3OpsPayload,
  adminLogin,
  adminLogout,
  createAccessRequest,
  endImpersonation,
  fetchAdminHealth,
  fetchAdminMe,
  fetchAdminMetrics,
  fetchAuditEvents,
  fetchAuditIntegrity,
  fetchConsoleBootstrap,
  fetchContentResultsSummary,
  fetchContentStrings,
  fetchLedgerEntries,
  fetchMetricGroups,
  fetchPilotDaily,
  fetchPilotReviewEntries,
  fetchReconciliation,
  fetchV3Ops,
  listCommunityGroups,
  listCommunityReports,
  requestSensitiveReveal,
  searchOmnibox,
  startImpersonation,
} from './generated/admin-api/client';
import {
  ActiveRevealEntry,
  BO_NAV_DOMAINS,
  BoNavDomain,
  FIELD_GROUP_LABELS,
  STAFF_ROLE_LABELS,
  SendTeamInsightModal,
  StaffActionModal,
  StaffActionModalRequest,
  TeamInsightModalRequest,
  mapLegacyAdminHash,
  staffCanPage,
} from './boShared';
import { V3OpsView } from './boV3Ops';
import {
  AnalyticsView,
  CommunityAndShopView,
  MarketSharedProps,
  MarketplaceView,
  OverviewView,
} from './boOverviewAndMarket';
import {
  CapabilityMapView,
  MatchingBoardView,
  UsageAndEngagementView,
} from './boMatchingAndUsage';
import { FinanceDomainView, SupportAndSafetyView } from './boSupportAndFinance';
import { ContentAndGovView } from './boContentAndGov';
import { BrainsAdminView } from './boBrainsAdmin';

function NavIcon({ name }: { name: string }) {
  const map: Record<string, CanopyIconName> = {
    home: 'home',
    chart: 'chart',
    spark: 'spark',
    users: 'users',
    bag: 'bag',
    grid: 'grid',
    building: 'building',
    camp: 'camp',
    film: 'film',
    truck: 'box',
    box: 'box',
    compass: 'compass',
    grow: 'up',
    inbox: 'inbox',
    flag: 'flag',
    shield: 'shield',
    alert: 'shield',
    euro: 'euro',
    doc: 'copy',
    pay: 'pay',
    wallet: 'wallet',
    sliders: 'gear',
    book: 'bookmark',
    bell: 'bell',
    gear: 'gear',
    lock: 'lock',
  };
  return <CanopyIcon name={map[name] ?? 'home'} size={15} />;
}

function parseAdminHash(rawHash: string): {
  sec: string;
  campaignId?: string;
  query: URLSearchParams;
  activeNavHref: string;
} {
  const clean = (rawHash || '#/admin').replace(/^#/, '');
  const [pathPart, qs] = clean.split('?');
  const query = new URLSearchParams(qs || '');
  const parts = pathPart.split('/').filter(Boolean);
  const sub = parts[0] === 'admin' ? parts.slice(1) : parts;

  let sec = 'overview';
  let campaignId: string | undefined;

  if (sub.length === 0 || sub[0] === 'overview') {
    sec = 'overview';
  } else if (sub[0] === 'matching' && sub[1] === 'board') {
    sec = 'matching/board';
  } else if (sub[0] === 'campaigns' && sub[1]) {
    sec = 'campaigns';
    campaignId = sub[1];
  } else if ((sub[0] === 'finance' || sub[0] === 'compliance') && sub[1]) {
    sec = `${sub[0]}/${sub[1]}`;
  } else if (sub[0] === 'deliverables') {
    sec = 'jobs';
  } else if (sub[0] === 'support' || sub[0] === 'messages') {
    sec = 'tickets';
  } else if (sub[0] === 'safety') {
    sec = 'moderation';
  } else if (sub[0] === 'help-cms') {
    sec = 'help';
  } else if (sub[0] === 'audit-log') {
    sec = 'audit';
  } else if (sub[0] === 'shop' || sub[0] === 'growth') {
    sec = 'studio-shop';
  } else if (sub[0] === 'brains' || sub[0] === 'brand-brain-admin' || sub[0] === 'all-admin') {
    sec = 'brains';
  } else {
    sec = sub[0];
  }

  const activeNavHref = sec === 'overview' ? '#/admin' : `#/admin/${sec}`;
  return { sec, campaignId, query, activeNavHref };
}

const V3_ROLE_LABELS: Record<string, string> = {
  ...STAFF_ROLE_LABELS,
  founder: 'Founder',
  moderation: 'Moderation',
  stars_admin: 'Stars Admin',
};

const V3_OPS_DOMAIN: BoNavDomain = {
  key: 'v3_ops_gov',
  label: 'Operations & Governance',
  items: [
    { label: 'Brand Brain & All Admin', href: '#/admin/brains', icon: 'spark', sec: 'brains' },
    { label: 'Shipping & DHL Desk', href: '#/admin/shipping-desk', icon: 'truck', sec: 'shipping-desk' },
    { label: 'Stars & Challenges', href: '#/admin/stars', icon: 'spark', sec: 'stars' },
    { label: 'Safety, Links & Alerts', href: '#/admin/safety-ops', icon: 'shield', sec: 'safety-ops' },
  ],
};

function canViewAdminPage(sec: string, roles: string[], extraPerms: string[]): boolean {
  const norm = sec.replace(/^\/?admin\/?/, '') || 'overview';
  if (norm === 'brains') {
    return roles.some((r) =>
      ['super_admin', 'founder', 'operations', 'stars_admin', 'support', 'trust_safety', 'moderation'].includes(r)
    );
  }
  if (norm === 'shipping-desk') {
    return roles.some((r) =>
      ['super_admin', 'founder', 'operations', 'support', 'finance', 'account_manager'].includes(r)
    );
  }
  if (norm === 'stars') {
    return roles.some((r) =>
      ['super_admin', 'founder', 'stars_admin', 'operations', 'support', 'moderation', 'trust_safety'].includes(r)
    );
  }
  if (norm === 'safety-ops') {
    return roles.some((r) =>
      ['super_admin', 'founder', 'operations', 'moderation', 'trust_safety', 'support'].includes(r)
    );
  }
  if (roles.includes('stars_admin') && ['overview', 'studio-shop', 'community'].includes(norm)) {
    return true;
  }
  const expandedRoles = Array.from(
    new Set(
      roles.flatMap((r) => {
        if (r === 'founder') return ['founder', 'super_admin'];
        if (r === 'moderation') return ['moderation', 'trust_safety'];
        return [r];
      })
    )
  );
  return staffCanPage(norm, expandedRoles, extraPerms);
}

function buildCustomerViewAsUrl(impersonationId: string): string {
  const encoded = encodeURIComponent(impersonationId);
  if (typeof window === 'undefined') {
    return `/app/?view_as=${encoded}`;
  }
  const { protocol, hostname, port } = window.location;
  if (port === '9011') {
    return `${protocol}//${hostname}:9010/app/?view_as=${encoded}`;
  }
  if (hostname.startsWith('admin.')) {
    const customerHost = hostname.slice('admin.'.length);
    const portPart = port ? `:${port}` : '';
    return `${protocol}//${customerHost}${portPart}/app/?view_as=${encoded}`;
  }
  return `/app/?view_as=${encoded}`;
}

export function BackOfficeApp() {
  const [authenticated, setAuthenticated] = useState(false);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [userId, setUserId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pwResetSig, setPwResetSig] = useState(0);
  const [totp, setTotp] = useState('');
  const [selectedRole, setSelectedRole] = useState('super_admin');
  const [grantOpsExtras, setGrantOpsExtras] = useState(true);
  const [roles, setRoles] = useState<string[]>(['super_admin']);
  const [extraPerms, setExtraPerms] = useState<string[]>([]);
  const [amScoped, setAmScoped] = useState(false);
  const [environment, setEnvironment] = useState('dev');
  const [csrfToken, setCsrfToken] = useState('');
  const [stepUpUntil, setStepUpUntil] = useState<Partial<Record<StepUpFamily, string>>>({});
  const [authError, setAuthError] = useState<string | null>(null);

  const [hash, setHash] = useState<string>(() => window.location.hash || '#/admin');
  const [railCollapsed, setRailCollapsed] = useState(false);

  const [bootstrap, setBootstrap] = useState<ConsoleBootstrapPayload | null>(null);
  const [v3Ops, setV3Ops] = useState<V3OpsPayload | null>(null);
  const [communityGroups, setCommunityGroups] = useState<CommunityGroupAdminRow[]>([]);
  const [communityReports, setCommunityReports] = useState<CommunityReportAdminRow[]>([]);
  const [v3Loading, setV3Loading] = useState(false);
  const [pilotDaily, setPilotDaily] = useState<PilotDailyPayload | null>(null);
  const [metricGroups, setMetricGroups] = useState<MetricGroupsPayload | null>(null);
  const [reviewEntries, setReviewEntries] = useState<
    Array<{ id: string; entry_date: string; kind: string; body: string; status: string }>
  >([]);
  const [metrics, setMetrics] = useState<AdminMetricDefinition[]>([]);
  const [domainFilter, setDomainFilter] = useState('');
  const [contentResults, setContentResults] = useState<{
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
  } | null>(null);
  const [contentStrings, setContentStrings] = useState<Record<string, string>>({});
  const [ledgerItems, setLedgerItems] = useState<
    Array<{
      id: string;
      entry_group_id: string;
      template_code: string;
      account_code: number;
      account: string;
      direction: string;
      amount_minor: number;
      currency: string;
      ref_type: string;
    }>
  >([]);
  const [recon, setRecon] = useState<{ balanced: boolean; discrepancy_count: number } | null>(null);
  const [auditInfo, setAuditInfo] = useState<{
    date: string;
    row_count: number;
    chain_head_hash: string;
    valid: boolean;
  } | null>(null);
  const [auditEvents, setAuditEvents] = useState<
    Array<{
      id: string;
      event_date: string;
      seq_in_day: number;
      actor_name?: string;
      actor_roles_snapshot?: string[];
      action: string;
      target_type: string;
      target_id: string;
      reason_code?: string | null;
      audit_reason?: string | null;
      prev_hash?: string;
      row_hash: string;
      created_at?: string;
    }>
  >([]);

  const [omniQuery, setOmniQuery] = useState('');
  const [omniOpen, setOmniOpen] = useState(false);
  const [omniHits, setOmniHits] = useState<
    Array<{ rule?: string; kind: string; id: string; metric_key: string; label: string; sub?: string; href?: string }>
  >([]);

  const [reveals, setReveals] = useState<Record<string, ActiveRevealEntry>>({});
  const [activeImpersonation, setActiveImpersonation] = useState<{
    impersonation_id: string;
    target_user_id: string;
    target_name: string;
    target_email: string;
    target_account_type?: string;
    expires_at: string;
  } | null>(null);
  const [modalReq, setModalReq] = useState<StaffActionModalRequest | null>(null);
  const [insightModalReq, setInsightModalReq] = useState<TeamInsightModalRequest | null>(null);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [banner, setBanner] = useState<string | null>(null);
  const [opError, setOpError] = useState<string | null>(null);

  const navigate = useCallback((nextHash: string) => {
    window.location.hash = nextHash;
    setHash(nextHash);
  }, []);

  // Sync window.location.hash & redirect legacy #/a/* paths
  useEffect(() => {
    const sync = () => {
      const cur = window.location.hash || '#/admin';
      const legacy = mapLegacyAdminHash(cur);
      if (legacy) {
        window.location.replace(legacy);
        setHash(legacy);
      } else {
        setHash(cur);
      }
    };
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  // 1-second tick for 5-minute reveal countdowns & auto-expiry
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      setReveals((prev) => {
        let changed = false;
        const next: Record<string, ActiveRevealEntry> = {};
        for (const [k, v] of Object.entries(prev)) {
          if (new Date(v.expiresAt).getTime() > now) {
            next[k] = v;
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const refreshV3Ops = useCallback(async () => {
    setV3Loading(true);
    try {
      const [payload, groupsRes, reportsRes] = await Promise.all([
        fetchV3Ops().catch(() => null),
        listCommunityGroups().catch(() => null),
        listCommunityReports().catch(() => null),
      ]);
      if (payload) setV3Ops(payload);
      if (groupsRes) setCommunityGroups(groupsRes.items);
      if (reportsRes) setCommunityReports(reportsRes.items);
    } finally {
      setV3Loading(false);
    }
  }, []);

  const loadConsoleData = useCallback(async (selectedDom = '') => {
    const [boot, daily, metricRes, groupsRes, v3Res, commGroupsRes, commReportsRes] =
      await Promise.all([
        fetchConsoleBootstrap().catch(() => null),
        fetchPilotDaily().catch(() => null),
        fetchAdminMetrics(selectedDom || undefined).catch(() => ({ count: 0, items: [] })),
        fetchMetricGroups().catch(() => null),
        fetchV3Ops().catch(() => null),
        listCommunityGroups().catch(() => null),
        listCommunityReports().catch(() => null),
      ]);
    if (boot) setBootstrap(boot);
    if (daily) setPilotDaily(daily);
    if (groupsRes) setMetricGroups(groupsRes);
    if (v3Res) setV3Ops(v3Res);
    if (commGroupsRes) setCommunityGroups(commGroupsRes.items);
    if (commReportsRes) setCommunityReports(commReportsRes.items);
    setMetrics(metricRes.items);

    fetchPilotReviewEntries()
      .then((r) => setReviewEntries(r.items))
      .catch(() => {});
    fetchContentResultsSummary()
      .then(setContentResults)
      .catch(() => {});
    fetchContentStrings()
      .then((r) => setContentStrings(r.strings))
      .catch(() => {});
    fetchReconciliation()
      .then(setRecon)
      .catch(() => {});
    fetchLedgerEntries()
      .then((r) => setLedgerItems(r.items))
      .catch(() => {});
    fetchAuditIntegrity()
      .then(setAuditInfo)
      .catch(() => {});
    fetchAuditEvents()
      .then((r) => setAuditEvents(r.items))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchAdminMe()
      .then((me) => {
        if (me) {
          setAuthenticated(true);
          setUserId(me.user_id);
          setEmail(me.email);
          setRoles(me.roles.length ? me.roles : ['super_admin']);
          setExtraPerms(me.extra_permissions ?? []);
          setAmScoped(me.am_scoped);
          setEnvironment(me.environment);
          setCsrfToken(me.csrf_token ?? '');
          setStepUpUntil(me.step_up_until ?? {});
          return loadConsoleData();
        }
        return undefined;
      })
      .catch(() => {})
      .finally(() => setSessionChecked(true));
  }, [loadConsoleData]);

  const handleFillDevTotp = async () => {
    setAuthError(null);
    try {
      const h = await fetchAdminHealth();
      if (h.dev_totp_code) setTotp(h.dev_totp_code);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to reach /admin/healthz');
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setPwResetSig((s) => s + 1);
    try {
      const extras = selectedRole === 'operations' && grantOpsExtras ? ['dispute_lead', 'ai_review'] : [];
      await adminLogin(email, totp, [selectedRole], extras);
      setPassword('');
      const me = await fetchAdminMe();
      if (me) {
        setUserId(me.user_id);
        setRoles(me.roles);
        setExtraPerms(me.extra_permissions ?? extras);
        setAmScoped(me.am_scoped);
        setEnvironment(me.environment);
        setCsrfToken(me.csrf_token ?? '');
        setStepUpUntil(me.step_up_until ?? {});
      } else {
        setRoles([selectedRole]);
        setExtraPerms(extras);
      }
      setAuthenticated(true);
      await loadConsoleData(domainFilter);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed');
    }
  };

  const handleLogout = async () => {
    await adminLogout().catch(() => {});
    setAuthenticated(false);
    setTotp('');
    setCsrfToken('');
    setBootstrap(null);
    setV3Ops(null);
    setCommunityGroups([]);
    setCommunityReports([]);
    setPilotDaily(null);
    setReveals({});
    setActiveImpersonation(null);
  };

  const handleOmniInput = async (val: string) => {
    setOmniQuery(val);
    const trimmed = val.trim();
    if (!trimmed) {
      setOmniOpen(false);
      setOmniHits([]);
      return;
    }
    setOmniOpen(true);
    try {
      const res = await searchOmnibox(trimmed);
      setOmniHits(res.results);
    } catch {
      setOmniHits([]);
    }
  };

  const handleOmniSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (omniHits[0]?.href) {
      setOmniOpen(false);
      navigate(omniHits[0].href);
    }
  };

  const handleTriggerReveal = useCallback(
    (targetType: string, targetId: string, fieldGroup: string) => {
      setModalReq({
        title: `Reveal ${FIELD_GROUP_LABELS[fieldGroup] ?? fieldGroup} (5-minute window)`,
        description:
          'Auto-expires after 5 minutes (300s) and writes an immutable entry to sensitive_reveals and audit_events.',
        reasonCategory: 'reveal',
        stepUpFamily: fieldGroup === 'bank_details' ? 'money' : undefined,
        defaultAuditReason: `Operational ${fieldGroup} check via Back Office console.`,
        submitLabel: 'Reveal for 5 minutes',
        onConfirm: async ({ reasonCode, auditReason }) => {
          const out = await requestSensitiveReveal({
            target_type: targetType,
            target_id: targetId,
            field_group: fieldGroup,
            reason_code: reasonCode,
            audit_reason: auditReason,
          });
          const key = `${targetType}:${targetId}:${fieldGroup}`;
          setReveals((prev) => ({
            ...prev,
            [key]: {
              key,
              revealId: out.reveal_id,
              fieldGroup: out.field_group,
              value: out.revealed_value,
              expiresAt: out.expires_at,
            },
          }));
          setBanner(`Revealed ${FIELD_GROUP_LABELS[fieldGroup] ?? fieldGroup} for 5 minutes (logged).`);
          await loadConsoleData(domainFilter);
        },
      });
    },
    [domainFilter, loadConsoleData]
  );

  const handleTriggerViewAs = useCallback(
    (targetUserId: string, targetLabel: string) => {
      setModalReq({
        title: `View as ${targetLabel} (read-only, 30m max)`,
        description:
          'Creates a 30-minute read-only impersonation_sessions record and logs impersonation.start in audit_events.',
        reasonCategory: 'impersonation',
        stepUpFamily: 'roles_security',
        defaultAuditReason: `Read-only support inspection for ${targetLabel}.`,
        submitLabel: 'Start 30m read-only View-as',
        onConfirm: async ({ reasonCode, auditReason }) => {
          const res = await startImpersonation({
            target_user_id: targetUserId,
            reason_code: reasonCode,
            audit_reason: auditReason,
          });
          setActiveImpersonation({
            impersonation_id: res.impersonation_id,
            target_user_id: res.target_user_id,
            target_name: res.target_name,
            target_email: res.target_email,
            target_account_type: res.target_account_type,
            expires_at: res.expires_at,
          });
          setBanner(`Started 30-minute read-only View-as session for ${res.target_name}.`);
          await loadConsoleData(domainFilter);
        },
      });
    },
    [domainFilter, loadConsoleData]
  );

  const parsedRoute = useMemo(() => parseAdminHash(hash), [hash]);
  const primaryRole = roles[0] ?? 'super_admin';

  const anyStepUpActive = useMemo(
    () => Object.values(stepUpUntil).some((iso) => iso && new Date(iso).getTime() > nowMs),
    [stepUpUntil, nowMs]
  );

  const visibleDomains = useMemo(() => {
    const combined: BoNavDomain[] = [
      BO_NAV_DOMAINS[0],
      V3_OPS_DOMAIN,
      ...BO_NAV_DOMAINS.slice(1),
    ];
    return combined
      .map((dom) => ({
        ...dom,
        items: dom.items.filter((it) => canViewAdminPage(it.sec, roles, extraPerms)),
      }))
      .filter((dom) => dom.items.length > 0);
  }, [roles, extraPerms]);

  const sla = bootstrap?.sla_counts ?? {
    pending_campaigns_count: 0,
    pending_campaigns_overdue: 0,
    matching_overdue: 0,
    matching_total: 0,
    ship_quote_overdue: 0,
    ship_quote_total: 0,
    review_overdue: 0,
    m3_overdue: 0,
    urgent_tickets: 0,
    two_person: 0,
  };
  const pendingCampaignsCount =
    bootstrap?.pending_campaigns_count ?? sla.pending_campaigns_count ?? 0;
  const pendingCampaignsOverdue = sla.pending_campaigns_overdue ?? 0;

  const railBadges: Record<string, number> = {
    '#/admin/shipping-desk': (v3Ops?.shipping_queue ?? []).filter(
      (q) => q.status === 'awaiting_dhl_quote' || (q.status === 'issue' && !q.brand_issue_notified)
    ).length,
    '#/admin/safety-ops':
      (v3Ops?.redaction_flags ?? []).filter((f) => !f.reviewed).length +
      (v3Ops?.pending_community_links ?? []).filter((l) => l.link_moderation_status === 'pending').length +
      communityGroups.reduce((sum, g) => sum + g.pending_request_count, 0) +
      communityReports.filter((r) => r.status === 'open').length,
    '#/admin/campaigns': pendingCampaignsCount,
    '#/admin/matching': sla.matching_total,
    '#/admin/creators': (bootstrap?.creators ?? []).filter((c) => c.verification_status === 'pending_review').length,
    '#/admin/jobs': sla.review_overdue,
    '#/admin/shipping': sla.ship_quote_total,
    '#/admin/tickets': sla.urgent_tickets,
    '#/admin/disputes': (bootstrap?.disputes ?? []).filter((d) => d.status === 'open').length,
    '#/admin/moderation': (bootstrap?.safety_cases ?? []).filter((c) => c.status === 'open').length,
    '#/admin/finance/payouts': sla.two_person + (bootstrap?.payout_now_requests ?? []).filter((p) => p.status === 'queued').length,
    '#/admin/staff': (bootstrap?.governance.access_requests ?? []).filter((r) => r.status === 'pending').length,
  };

  if (!sessionChecked) {
    return (
      <div className="shellA" data-role="admin">
        <div className="bloom b1" aria-hidden="true" />
        <div className="bloom b2" aria-hidden="true" />
        <main className="page">
          <div className="card raised">Loading Dynamisia Back Office...</div>
        </main>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="shellA" data-role="admin">
        <div className="bloom b1" aria-hidden="true" />
        <div className="bloom b2" aria-hidden="true" />
        <div className="test-ribbon">TEST MODE · Back Office (/admin/*) · Port 9011 -&gt; API 9001</div>
        <main className="page" style={{ maxWidth: 520, marginTop: 40 }}>
          <form className="card raised stack" onSubmit={handleLogin}>
            <CanopyBrandMark mode="admin" subtitle="Back Office" />
            <h2>Staff sign-in with mandatory TOTP</h2>
            <p className="small muted">
              Isolated staff session (8h max, 45m idle) with CSRF protection and per-family 10-minute TOTP step-up. Staff accounts cannot use social login (BKO-001).
            </p>
            <div className="field">
              <label htmlFor="staff-email">Staff email</label>
              <input
                id="staff-email"
                type="email"
                className="inp"
                placeholder="name@dynamisia.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="staff-pw">Password</label>
              <PasswordInput
                id="staff-pw"
                name="password"
                value={password}
                onChange={setPassword}
                placeholder="Enter staff password"
                autoComplete="current-password"
                resetSignal={pwResetSig}
              />
            </div>
            <div className="field">
              <label htmlFor="staff-role">Staff role (9-role Back Office RBAC)</label>
              <select
                id="staff-role"
                className="inp"
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
              >
                <option value="super_admin">super_admin (Super Admin · full access + Stars &amp; RBAC)</option>
                <option value="founder">founder (Founder · governance, Stars, Shipping &amp; Alerts)</option>
                <option value="operations">operations (Operations · marketplace, DHL shipping &amp; SLA)</option>
                <option value="moderation">moderation (Moderation · community links &amp; redaction flags)</option>
                <option value="stars_admin">stars_admin (Stars Admin · delegate Dyna Stars &amp; challenges)</option>
                <option value="finance">finance (Finance · 16-account CoA, 2P &amp; money)</option>
                <option value="support">support (Support · 24h tickets, shipping &amp; DSR)</option>
                <option value="trust_safety">trust_safety (Trust &amp; safety · moderation &amp; U18)</option>
                <option value="account_manager">account_manager (Account manager · RLS workspace-scoped)</option>
              </select>
            </div>
            {selectedRole === 'operations' && (
              <label className="row small">
                <input
                  type="checkbox"
                  checked={grantOpsExtras}
                  onChange={(e) => setGrantOpsExtras(e.target.checked)}
                />
                <span>
                  Include <code>dispute_lead</code> + <code>ai_review</code> extra permissions
                </span>
              </label>
            )}
            <div className="field">
              <div className="between">
                <label htmlFor="staff-totp">6-digit TOTP code</label>
                <button type="button" className="btn sm" onClick={handleFillDevTotp}>
                  <KeyRound size={14} />
                  <span>Fill current dev TOTP</span>
                </button>
              </div>
              <input
                id="staff-totp"
                className="inp"
                inputMode="numeric"
                maxLength={6}
                placeholder="Enter 6-digit TOTP code"
                value={totp}
                onChange={(e) => setTotp(e.target.value)}
                required
              />
            </div>
            {authError && <div className="note bad">{authError}</div>}
            <button type="submit" className="btn primary">
              <Lock size={16} />
              <span>Verify TOTP and sign in</span>
            </button>
          </form>
        </main>
      </div>
    );
  }

  const sharedProps: MarketSharedProps = {
    roles,
    extraPerms,
    query: parsedRoute.query,
    navigate,
    bootstrap,
    reveals,
    nowMs,
    onTriggerReveal: handleTriggerReveal,
    onTriggerViewAs: handleTriggerViewAs,
    openModal: (req) => setModalReq(req),
    openInsightModal: (req) => setInsightModalReq(req),
    onRefresh: () => loadConsoleData(domainFilter),
    notifyBanner: (msg) => {
      setOpError(null);
      setBanner(msg);
    },
    notifyError: (msg) => {
      setBanner(null);
      setOpError(msg);
    },
  };

  const canViewSec = canViewAdminPage(parsedRoute.sec, roles, extraPerms);
  const reconciliationBlocked = Boolean(recon && !recon.balanced);

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>

      <div className="bo-shell" data-role="admin" data-staff-role={primaryRole}>
        {activeImpersonation && (
          <div className="preview-banner" role="status">
            <span>
              <b>VIEW AS (Read-Only · 30m limit):</b> Active session for{' '}
              <b>{activeImpersonation.target_name}</b> ({activeImpersonation.target_email}
              {activeImpersonation.target_account_type
                ? ` · ${activeImpersonation.target_account_type}`
                : ''}
              ).{' '}
              {new Date(activeImpersonation.expires_at).getTime() > nowMs
                ? `${Math.max(
                    1,
                    Math.ceil((new Date(activeImpersonation.expires_at).getTime() - nowMs) / 60000)
                  )}m remaining. All mutating customer actions are blocked and logged.`
                : 'Session expired. Start a new View-as session to continue inspecting.'}
            </span>
            <div className="row wrap">
              {new Date(activeImpersonation.expires_at).getTime() > nowMs && (
                <a
                  className="btn sm"
                  href={buildCustomerViewAsUrl(activeImpersonation.impersonation_id)}
                  target="_blank"
                  rel="noreferrer"
                >
                  <ExternalLink size={13} />
                  <span>
                    Open /app/?view_as={activeImpersonation.impersonation_id.slice(0, 8)}
                  </span>
                </a>
              )}
              <button
                type="button"
                className="btn primary sm"
                onClick={async () => {
                  await endImpersonation(
                    activeImpersonation.impersonation_id,
                    'Ended read-only View-as session from banner'
                  ).catch(() => {});
                  setActiveImpersonation(null);
                  setBanner('Ended read-only View-as impersonation session.');
                  await loadConsoleData(domainFilter);
                }}
              >
                End View-as
              </button>
            </div>
          </div>
        )}

        <header className="bo-topbar">
          <button
            type="button"
            className="icon-btn"
            aria-label="Toggle left navigation rail"
            title="Collapse or expand navigation"
            onClick={() => setRailCollapsed((v) => !v)}
          >
            {railCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          </button>

          <a
            className="bo-brand"
            href="#/admin"
            onClick={(e) => {
              e.preventDefault();
              navigate('#/admin');
            }}
          >
            <CanopyBrandMark mode="admin" subtitle="Back Office" />
          </a>

          <span className="bo-test-ribbon" title="Simulated Stripe & EU sandbox mode">
            <AlertTriangle size={12} />
            <span>TEST MODE</span>
          </span>

          <form className="bo-omni-wrap" role="search" onSubmit={handleOmniSubmit}>
            <span className="bo-omni-ico">
              <Search size={14} />
            </span>
            <input
              id="bo-omni"
              className="bo-omni-inp"
              autoComplete="off"
              placeholder="Search DYN-2026-*, pi_/tr_, @handle, email, tracking, M-001..."
              value={omniQuery}
              onChange={(e) => handleOmniInput(e.target.value)}
              onFocus={() => {
                if (omniQuery.trim()) setOmniOpen(true);
              }}
            />
            {omniOpen && omniQuery.trim() !== '' && (
              <div className="bo-omni-pop" role="listbox">
                {omniHits.length > 0 ? (
                  omniHits.map((h, idx) => (
                    <button
                      key={`${h.kind}-${h.id}-${idx}`}
                      type="button"
                      className="bo-omni-item"
                      onClick={() => {
                        setOmniOpen(false);
                        navigate(
                          h.href ??
                            (h.metric_key ? `#/admin/analytics?q=${encodeURIComponent(h.id)}` : '#/admin')
                        );
                      }}
                    >
                      <div>
                        <b>{h.label}</b>
                        {h.sub ? <div className="tiny muted">{h.sub}</div> : null}
                      </div>
                      <span className="tag">{h.rule ?? h.kind}</span>
                    </button>
                  ))
                ) : (
                  <div className="tiny muted" style={{ padding: 8 }}>
                    No matching records in your RBAC scope.
                  </div>
                )}
              </div>
            )}
          </form>

          <div className="bo-sla-bar" aria-label="Live operational SLA queues">
            {canViewAdminPage('campaigns', roles, extraPerms) && (
              <button
                type="button"
                className={`bo-sla-pill ${
                  pendingCampaignsOverdue > 0
                    ? 'sla-bad'
                    : pendingCampaignsCount > 0
                      ? 'sla-warn'
                      : 'sla-ok'
                }`}
                onClick={() => navigate('#/admin/campaigns?tab=pending')}
              >
                Campaigns review <b>{pendingCampaignsCount}</b>
              </button>
            )}
            {canViewAdminPage('matching', roles, extraPerms) && (
              <button
                type="button"
                className={`bo-sla-pill ${sla.matching_overdue > 0 ? 'sla-warn' : 'sla-ok'}`}
                onClick={() => navigate('#/admin/matching?sla=overdue')}
              >
                Matching &gt;24h <b>{sla.matching_overdue}</b>
              </button>
            )}
            {canViewAdminPage('shipping', roles, extraPerms) && (
              <button
                type="button"
                className={`bo-sla-pill ${sla.ship_quote_overdue > 0 ? 'sla-warn' : 'sla-ok'}`}
                onClick={() => navigate('#/admin/shipping?f=quote_needed')}
              >
                Shipping quote &gt;24h <b>{sla.ship_quote_total}</b>
              </button>
            )}
            {canViewAdminPage('jobs', roles, extraPerms) && (
              <button
                type="button"
                className={`bo-sla-pill ${sla.review_overdue > 0 ? 'sla-bad' : 'sla-ok'}`}
                onClick={() => navigate('#/admin/jobs?f=overdue_review')}
              >
                Review &gt;72h <b>{sla.review_overdue}</b>
              </button>
            )}
            {canViewAdminPage('finance/payments', roles, extraPerms) && (
              <button
                type="button"
                className={`bo-sla-pill ${sla.m3_overdue > 0 ? 'sla-bad' : 'sla-ok'}`}
                onClick={() => navigate('#/admin/finance/payments?f=m3_overdue')}
              >
                3/3 overdue &gt;48h <b>{sla.m3_overdue}</b>
              </button>
            )}
            {canViewAdminPage('tickets', roles, extraPerms) && (
              <button
                type="button"
                className={`bo-sla-pill ${sla.urgent_tickets > 0 ? 'sla-peach' : 'sla-ok'}`}
                onClick={() => navigate('#/admin/tickets?f=overdue')}
              >
                Urgent tickets <b>{sla.urgent_tickets}</b>
              </button>
            )}
            {canViewAdminPage('finance/payouts', roles, extraPerms) && (
              <button
                type="button"
                className={`bo-sla-pill ${sla.two_person > 0 ? 'sla-warn' : 'sla-ok'}`}
                onClick={() => navigate('#/admin/finance/payouts?tab=approvals')}
              >
                2P approvals <b>{sla.two_person}</b>
              </button>
            )}
          </div>

          <div className="bo-top-end">
            {amScoped && (
              <span className="tag sky" title="Account Manager RLS containment active">
                <Lock size={12} />
                <span>
                  AM scope: {(bootstrap?.workspaces ?? []).map((w) => w.name).join(', ') || 'Assigned only'}
                </span>
              </span>
            )}
            <span className={`tag ${anyStepUpActive ? 'sky' : ''}`} title="8h absolute / 45m idle session">
              <Shield size={13} />
              <span>
                {V3_ROLE_LABELS[primaryRole] ?? primaryRole}
                {anyStepUpActive ? ' · Step-up active' : ''}
              </span>
            </span>
            <button type="button" className="btn sm" onClick={handleLogout}>
              <LogOut size={14} />
              <span>Sign out</span>
            </button>
          </div>
        </header>

        <div className={`bo-body ${railCollapsed ? 'collapsed' : 'expanded'}`}>
          <aside className="bo-rail" aria-label="Back Office domains">
            {visibleDomains.map((dom) => (
              <div className="bo-domain" key={dom.key}>
                <div className="bo-dom-lbl">
                  <span>{dom.label}</span>
                </div>
                {dom.items.map((it) => {
                  const isActive = parsedRoute.activeNavHref === it.href;
                  const badge = railBadges[it.href] ?? 0;
                  return (
                    <a
                      key={it.href}
                      href={it.href}
                      className={`bo-nav-a ${isActive ? 'on' : ''}`}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(it.href);
                      }}
                    >
                      <NavIcon name={it.icon} />
                      <span className="lbl-txt">{it.label}</span>
                      {badge > 0 ? <span className="cnt">{badge}</span> : null}
                    </a>
                  );
                })}
              </div>
            ))}
          </aside>

          <main className="bo-main" id="main" tabIndex={-1} onClick={() => omniOpen && setOmniOpen(false)}>
            {reconciliationBlocked && (
              <div className="note bad" role="alert">
                <AlertTriangle size={18} />
                <div>
                  <b>Financial circuit breaker active (BKO-152):</b> Reconciliation detected an unresolved ledger discrepancy ({recon?.discrepancy_count}). Outbound Stripe and manual bank payouts are paused until resolved in{' '}
                  <a href="#/admin/finance/ledger">Ledger &amp; CoA</a>.
                </div>
              </div>
            )}

            {banner && <div className="note info">{banner}</div>}
            {opError && <div className="note bad">{opError}</div>}

            {!canViewSec ? (
              <AccessDeniedView
                title="This page isn't available to your role"
                description={`Your active staff role (${V3_ROLE_LABELS[primaryRole] ?? primaryRole}) does not have permission to open /admin/${parsedRoute.sec}.`}
                homeLabel="Go to Overview"
                askLabel="Ask Super admin for access"
                requestedNote="Access request sent to Super admins and logged."
                onGoHome={() => navigate('#/admin')}
                onAskAccess={async () => {
                  await createAccessRequest(
                    `/admin/${parsedRoute.sec}`,
                    `Requested by ${V3_ROLE_LABELS[primaryRole] ?? primaryRole} (${email})`
                  );
                  await loadConsoleData(domainFilter);
                }}
              />
            ) : parsedRoute.sec === 'brains' ? (
              <BrainsAdminView
                roles={roles}
                csrfToken={csrfToken}
                notifyBanner={(msg) => {
                  setOpError(null);
                  setBanner(msg);
                }}
                notifyError={(msg) => {
                  setBanner(null);
                  setOpError(msg);
                }}
              />
            ) : parsedRoute.sec === 'shipping-desk' ||
              parsedRoute.sec === 'stars' ||
              parsedRoute.sec === 'safety-ops' ? (
              <V3OpsView
                sec={parsedRoute.sec}
                roles={roles}
                v3Ops={v3Ops}
                communityGroups={communityGroups}
                communityReports={communityReports}
                loading={v3Loading}
                onRefresh={async () => {
                  await Promise.all([refreshV3Ops(), loadConsoleData(domainFilter)]);
                }}
                notifyBanner={(msg) => {
                  setOpError(null);
                  setBanner(msg);
                }}
                notifyError={(msg) => {
                  setBanner(null);
                  setOpError(msg);
                }}
              />
            ) : parsedRoute.sec === 'overview' ? (
              <OverviewView
                shared={sharedProps}
                pilotDaily={pilotDaily}
                metricGroups={metricGroups}
                reviewEntries={reviewEntries}
                auditEvents={auditEvents}
                reconBalanced={!reconciliationBlocked}
              />
            ) : parsedRoute.sec === 'analytics' ? (
              <AnalyticsView
                shared={sharedProps}
                metrics={metrics}
                domainFilter={domainFilter}
                onDomainChange={(dom) => {
                  setDomainFilter(dom);
                  loadConsoleData(dom);
                }}
                contentResults={contentResults}
              />
            ) : parsedRoute.sec === 'capabilities' ? (
              <CapabilityMapView shared={sharedProps} />
            ) : parsedRoute.sec === 'matching/board' ? (
              <MatchingBoardView
                shared={sharedProps}
                onOpenInsight={(req) => setInsightModalReq(req)}
              />
            ) : parsedRoute.sec === 'usage' ? (
              <UsageAndEngagementView
                shared={sharedProps}
                onOpenInsight={(req) => setInsightModalReq(req)}
              />
            ) : ['matching', 'creators', 'brands', 'agencies', 'campaigns', 'jobs', 'shipping', 'qualifier'].includes(
                parsedRoute.sec
              ) ? (
              <MarketplaceView
                sec={parsedRoute.sec}
                campaignIdParam={parsedRoute.campaignId}
                shared={sharedProps}
              />
            ) : parsedRoute.sec === 'studio-shop' || parsedRoute.sec === 'community' ? (
              <CommunityAndShopView sec={parsedRoute.sec} shared={sharedProps} />
            ) : ['tickets', 'disputes', 'moderation', 'compliance/minors'].includes(parsedRoute.sec) ? (
              <SupportAndSafetyView
                sec={parsedRoute.sec}
                shared={sharedProps}
                csrfToken={csrfToken}
              />
            ) : parsedRoute.sec.startsWith('finance') ? (
              <FinanceDomainView
                sec={parsedRoute.sec}
                currentUserId={userId}
                shared={sharedProps}
                ledgerEntries={ledgerItems}
                recon={recon}
                onReconUpdated={setRecon}
              />
            ) : (
              <ContentAndGovView
                sec={parsedRoute.sec}
                shared={sharedProps}
                contentStrings={contentStrings}
                auditEvents={auditEvents}
                auditInfo={auditInfo}
              />
            )}
          </main>
        </div>
      </div>

      <StaffActionModal
        request={modalReq}
        activeStepUps={stepUpUntil}
        environment={environment}
        onStepUpGranted={(family, until) =>
          setStepUpUntil((prev) => ({ ...prev, [family]: until }))
        }
        onClose={() => setModalReq(null)}
      />

      <SendTeamInsightModal
        request={insightModalReq}
        bootstrap={bootstrap}
        onSent={async (msg) => {
          setOpError(null);
          setBanner(msg);
          await loadConsoleData(domainFilter);
        }}
        onClose={() => setInsightModalReq(null)}
      />
    </>
  );
}
