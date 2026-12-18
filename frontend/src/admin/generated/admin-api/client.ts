/**
 * Isolated Back Office API client (contract: docs/openapi/openapi-admin.json, server: http://127.0.0.1:9001).
 * Never imported by frontend/src/app/* (enforced by scripts/ci/check-admin-bundle-isolation.mjs, BKO-004).
 */
let csrfTokenMemory = '';

export function setAdminCsrfToken(tok: string) {
  csrfTokenMemory = tok;
}

export type StepUpFamily =
  | 'money'
  | 'roles_security'
  | 'reveals_exports'
  | 'destructive_moderation'
  | 'config_content';

function mutationHeaders(auditReason?: string): Record<string, string> {
  const h: Record<string, string> = {
    'content-type': 'application/json',
    'x-csrf-token': csrfTokenMemory,
  };
  if (auditReason) {
    h['x-audit-reason'] = auditReason;
  }
  return h;
}

async function readAdminError(res: Response): Promise<string> {
  const body = await res.json().catch(() => null);
  return body?.detail ?? body?.title ?? `HTTP ${res.status}`;
}

export interface AdminStaffMe {
  user_id: string;
  email: string;
  roles: string[];
  extra_permissions?: string[];
  am_workspace_ids?: string[];
  step_up_until?: Partial<Record<StepUpFamily, string>>;
  csrf_token: string;
  am_scoped: boolean;
  environment: string;
}

export interface AdminMetricDefinition {
  catalogue_id: string;
  metric_key: string;
  name: string;
  domain: string;
  metric_group?: string;
  group_colour?: string;
  sub_group?: string;
  chart_type?: string;
  is_north_star?: boolean;
  unit: string;
  phase: string;
  status: string;
  daily_review_group: string | null;
  target: number | null;
  target_label: string | null;
  amber_threshold?: number | null;
  red_threshold?: number | null;
  direction: string;
  customer_audience: string;
}

export interface PilotDailyMetricRow {
  catalogue_id: string;
  metric_key: string;
  name: string;
  unit: string;
  value?: number | null;
  sample_size?: number;
  small_sample?: boolean;
  target: number | null;
  target_label: string | null;
  amber_threshold?: number | null;
  red_threshold?: number | null;
  direction: string;
  status: string;
}

export interface PilotDailyPayload {
  date: string;
  visible_daily_metrics: number;
  reviewed_today?: boolean;
  groups: Record<string, PilotDailyMetricRow[]>;
  working?: PilotDailyMetricRow[];
  not_working?: PilotDailyMetricRow[];
  stuck_now: Array<{ count?: number; label: string; age: string; href?: string }>;
}

export interface PayoutNowRequestRow {
  id: string;
  creator_id: string;
  creator_name: string;
  amount_minor: number;
  currency: string;
  status: string;
  fee_absorbed_by: string;
  fee_absorbed_by_dynamisia: boolean;
  requested_at: string;
  settled_at: string | null;
}

export interface AccessRequestRow {
  id: string;
  user_id: string;
  user_name: string;
  user_email: string;
  requested_route: string;
  target_scope: string;
  reason: string;
  status: string;
  created_at: string;
}

export interface TeamInsightRow {
  id: string;
  target_kind: 'brand' | 'creator';
  target_workspace_id: string | null;
  workspace_name: string | null;
  target_creator_id: string | null;
  creator_name: string | null;
  campaign_id: string | null;
  campaign_title: string | null;
  metric_key?: string | null;
  kind: 'insight' | 'nudge' | 'campaign_report';
  topic: string;
  title: string;
  body: string;
  acknowledged_at: string | null;
  created_by_name: string;
  created_at: string;
}

export interface ConsoleBootstrapPayload {
  pending_campaigns_count?: number;
  config_defaults?: {
    approved_match_fit_label: string;
    brand_fee_minor: number;
    creator_commission_bps: number;
    two_person_threshold_minor: number;
  };
  sla_counts: {
    pending_campaigns_count?: number;
    pending_campaigns_overdue?: number;
    matching_overdue: number;
    matching_total: number;
    ship_quote_overdue: number;
    ship_quote_total: number;
    review_overdue: number;
    m3_overdue: number;
    urgent_tickets: number;
    two_person: number;
  };
  north_star: {
    scope_label: string;
    workspaces_count: number;
    campaigns_count: number;
    creators_count: number;
    jobs_count: number;
  };
  matching: {
    applications: Array<{
      application_id: string;
      workspace_id: string;
      workspace_name: string;
      campaign_id: string;
      campaign_title: string;
      target_niche: string;
      creator_id: string;
      creator_name: string;
      creator_verification_status: string;
      proposal_text: string;
      status: string;
      usage_rights_fee_minor: number;
      usage_rights_mode: string;
      fit_badge: string;
      created_at: string;
    }>;
    invitations: Array<{
      invitation_id: string;
      workspace_name: string;
      campaign_id: string;
      campaign_title: string;
      target_niche: string;
      creator_id: string;
      creator_name: string;
      by_staff: boolean;
      reason_for_brand: string | null;
      status: string;
      created_at: string;
    }>;
    candidates: Array<Record<string, unknown>>;
  };
  creators: Array<{
    id: string;
    user_id: string;
    short_name: string;
    email: string;
    country: string;
    city?: string;
    languages: string[];
    niches: string[];
    formats?: string[];
    capabilities?: string[];
    skill_level: string;
    availability: string;
    usage_rights_mode: string;
    verification_status: string;
    user_status: string;
    payouts_active: boolean;
    starting_fee_minor?: number;
    turnaround_days?: number;
    age_18_confirmed?: boolean;
    onboarding_completed?: boolean;
    completed_jobs: number;
    total_jobs?: number;
    on_time_rate?: number | null;
    first_pass_rate?: number | null;
    revision_rate?: number | null;
    selection_rate?: number | null;
    small_sample?: boolean;
    portfolio_count?: number;
    usage_rights_3m_minor?: number;
    usage_rights_6m_minor?: number;
    usage_rights_12m_minor?: number;
    usage_rights_perpetual_minor?: number;
    dyna_stars: number;
  }>;
  workspaces: Array<{
    id: string;
    name: string;
    industry: string | null;
    size_tier: string;
    country: string;
    currency: string;
    budget_mode: string;
    account_manager_id: string | null;
    account_manager_name: string | null;
    owner_user_id: string | null;
    owner_email: string | null;
    flagged: boolean;
    status: string;
    campaign_count: number;
  }>;
  agencies: Array<{
    id: string;
    name: string;
    country: string;
    currency: string;
    account_manager_id: string | null;
    account_manager_name: string | null;
    status: string;
    delegations: Array<{
      id: string;
      workspace_id: string;
      workspace_name: string;
      role_ceiling: string;
      can_pay: boolean;
      status: string;
    }>;
  }>;
  campaigns: Array<{
    id: string;
    workspace_id: string;
    workspace_name: string;
    title: string;
    objective: string;
    target_niche: string;
    campaign_type: string;
    visibility: string;
    payer_type: string;
    budget_per_creator_minor: number;
    currency: string;
    creator_slots: number;
    jobs_count: number;
    requires_shipping: boolean;
    status: string;
    risk_badges: string[];
    languages?: string[];
    countries?: string[];
    formats?: string[];
    delivery_type?: string;
    required_capabilities?: string[];
    relaxed_requirements?: Array<Record<string, unknown>>;
    review_notes?: string;
    reviewed_at?: string | null;
    delivery_deadline: string | null;
    published_at: string | null;
  }>;
  jobs: Array<{
    id: string;
    workspace_id: string;
    workspace_name: string;
    campaign_id: string;
    campaign_title: string;
    creator_id: string;
    creator_name: string;
    budget_minor: number;
    usage_rights_fee_minor: number;
    usage_rights_mode: string;
    commission_bps: number;
    currency: string;
    status: string;
    m1_funded: boolean;
    m2_funded: boolean;
    m3_funded: boolean;
    delivery_deadline: string | null;
    review_due_at: string | null;
    overdue_72h: boolean;
    submissions: Array<{
      id: string;
      version_no: number;
      notes: string;
      decision: string | null;
      created_at: string;
    }>;
  }>;
  shipping_tasks: Array<{
    task_id: string;
    workspace_id: string;
    workspace_name: string;
    job_id: string;
    campaign_id: string;
    campaign_title: string;
    creator_id: string;
    creator_name: string;
    creator_country: string;
    status: string;
    carrier: string | null;
    tracking_number: string | null;
    quoted_cost_minor: number | null;
    actual_cost_minor: number | null;
    currency: string;
    m2_funded: boolean;
    shipped_at: string | null;
    delivered_at: string | null;
    created_at: string;
  }>;
  qualifier_submissions: Array<Record<string, unknown>>;
  academy_tracks: Array<{
    id: string;
    slug: string;
    title: string;
    summary: string;
    lessons_count: number;
    stars_reward: number;
  }>;
  challenges: Array<{
    id: string;
    title: string;
    brief_summary: string;
    niche: string;
    stars_reward: number;
    ends_at: string;
    status: string;
    entries_count: number;
  }>;
  shop_products: Array<{
    id: string;
    seller_name: string;
    title: string;
    category: string;
    description: string;
    price_minor: number;
    currency: string;
    commission_bps: number;
    status: string;
    created_at: string;
  }>;
  community_posts: Array<{
    id: string;
    author_name: string;
    category: string;
    title: string;
    body: string;
    reply_count: number;
    created_at: string;
  }>;
  support_tickets: Array<{
    id: string;
    ticket_no: string;
    workspace_id: string | null;
    workspace_name: string | null;
    requester_name: string;
    requester_email: string;
    subject: string;
    status: string;
    priority: string;
    first_reply_due_at: string;
    first_replied_at: string | null;
    created_at: string;
    replies: Array<{
      id: string;
      author_name: string;
      is_internal_note: boolean;
      body: string;
      created_at: string;
    }>;
  }>;
  threads: Array<{
    id: string;
    workspace_id: string;
    workspace_name: string;
    kind: string;
    is_locked: boolean;
    subject_title: string;
    messages: Array<{
      id: string;
      sender_name: string;
      body: string;
      is_internal_note: boolean;
      created_at: string;
    }>;
  }>;
  disputes: Array<{
    id: string;
    workspace_name: string;
    job_id: string;
    campaign_title: string;
    opened_by_name: string;
    reason: string;
    status: string;
    funded_minor: number;
    creator_gross_minor: number | null;
    refund_minor: number | null;
    currency: string;
    first_handler_id: string | null;
    finance_confirmer_id: string | null;
    created_at: string;
  }>;
  safety_cases: Array<{
    id: string;
    subject_user_id: string;
    subject_name: string;
    subject_role: string;
    severity: string;
    status: string;
    summary: string;
    created_at: string;
  }>;
  masking_events: Array<{
    id: string;
    sender_name: string;
    surface: string;
    detected_kinds: string[];
    created_at: string;
  }>;
  under_18_entries: Array<{
    id: string;
    email_hmac: string | null;
    phone_hmac: string | null;
    status: string;
    retain_until: string;
    created_at: string;
  }>;
  payout_now_requests?: PayoutNowRequestRow[];
  access_requests?: AccessRequestRow[];
  team_insights_recent?: TeamInsightRow[];
  finance: {
    coa_balances: Record<
      string,
      Array<{
        account_code: number;
        account: string;
        type: string;
        normal: string;
        label: string;
        debit_minor: number;
        credit_minor: number;
        net_minor: number;
      }>
    >;
    reconciliation_checks: Array<{
      code: string;
      name: string;
      description: string;
      passed: boolean;
      discrepancy_count: number;
    }>;
    milestones: Array<{
      id: string;
      workspace_name: string;
      campaign_title: string;
      job_id: string | null;
      kind: string;
      amount_minor: number;
      currency: string;
      status: string;
      stripe_payment_intent_id: string | null;
      funded_at: string | null;
      released_at: string | null;
    }>;
    approval_requests: Array<{
      id: string;
      action_kind: string;
      target_type: string;
      target_id: string;
      amount_minor: number | null;
      currency: string | null;
      payload: Record<string, unknown>;
      status: string;
      created_by: string;
      created_by_name: string;
      approved_by: string | null;
      approved_by_name: string | null;
      expires_at: string;
      created_at: string;
    }>;
    manual_payouts: Array<{
      id: string;
      creator_id: string;
      creator_name: string;
      country: string;
      amount_minor: number;
      currency: string;
      status: string;
      bank_reference: string | null;
      created_at: string;
    }>;
    payout_now_requests?: PayoutNowRequestRow[];
    releases: Array<{
      id: string;
      campaign_title: string;
      creator_name: string;
      gross_production_minor: number;
      usage_rights_minor: number;
      commission_minor: number;
      creator_net_minor: number;
      currency: string;
      status: string;
      created_at: string;
    }>;
    invoices: Array<{
      id: string;
      invoice_number: string;
      workspace_name: string | null;
      kind: string;
      subtotal_minor: number;
      tax_minor: number;
      total_minor: number;
      currency: string;
      status: string;
      items_summary: string;
      issued_at: string;
    }>;
    fx_rates: Array<{
      base_currency: string;
      quote_currency: string;
      rate_micros: number;
      rate: number;
      fetched_at: string;
    }>;
  };
  governance: {
    help_articles: Array<{
      id: string;
      slug: string;
      locale: string;
      category: string;
      audience: string;
      title: string;
      summary: string;
      body_markdown: string;
      status: string;
      helpful_yes: number;
      helpful_no: number;
      updated_at: string;
    }>;
    broadcasts: Array<{
      id: string;
      title: string;
      body: string;
      audience_filter: string;
      recipient_count: number;
      status: string;
      scheduled_for: string;
      created_at: string;
    }>;
    staff_users: Array<{
      id: string;
      email: string;
      display_name: string;
      status: string;
      mfa_enrolled: boolean;
      roles: string[];
    }>;
    feature_flags: Array<{
      key: string;
      description: string;
      enabled: boolean;
      rollout_percentage: number;
      updated_at: string;
    }>;
    niche_equivalences: Array<{ niche_a: string; niche_b: string }>;
    sensitive_reveals: Array<{
      id: string;
      staff_name: string;
      target_type: string;
      target_id: string;
      field_group: string;
      reason_code: string;
      audit_reason: string;
      expires_at: string;
      created_at: string;
    }>;
    impersonation_sessions: Array<{
      id: string;
      staff_name: string;
      target_user_id: string;
      target_name: string;
      target_email: string;
      reason_code: string;
      audit_reason: string;
      started_at: string;
      expires_at: string;
      ended_at: string | null;
    }>;
    audit_manifests: Array<{
      export_date: string;
      object_path: string;
      sha256: string;
      row_count: number;
      chain_head_hash: string;
      created_at: string;
    }>;
    dsr_requests: Array<{
      id: string;
      user_id: string;
      user_email: string;
      user_name: string;
      request_type: string;
      status: string;
      due_at: string;
      notes: string;
      created_at: string;
    }>;
    public_leads: Array<{
      id: string;
      name: string;
      email: string;
      role: string;
      company_or_niche: string | null;
      marketing_consent: boolean;
      created_at: string;
    }>;
    access_requests?: AccessRequestRow[];
  };
}

export async function fetchAdminHealth(): Promise<{ status: string; dev_totp_code?: string }> {
  const res = await fetch('/admin/healthz', { credentials: 'include' });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function fetchAdminMe(): Promise<AdminStaffMe | null> {
  const res = await fetch('/admin/api/me', { credentials: 'include' });
  if (res.status === 401) return null;
  if (!res.ok) throw new Error(await readAdminError(res));
  const data = (await res.json()) as AdminStaffMe;
  setAdminCsrfToken(data.csrf_token);
  return data;
}

export async function adminLogin(
  email: string,
  totpCode: string,
  roles: string[],
  extraPermissions: string[] = []
) {
  const res = await fetch('/admin/api/auth/login', {
    method: 'POST',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      email,
      totp_code: totpCode,
      roles,
      extra_permissions: extraPermissions,
    }),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  const data = (await res.json()) as {
    user_id: string;
    csrf_token: string;
    roles: string[];
    expires_at: string;
  };
  setAdminCsrfToken(data.csrf_token);
  return data;
}

export async function adminLogout(): Promise<void> {
  await fetch('/admin/api/auth/logout', {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(),
  });
  setAdminCsrfToken('');
}

export async function adminStepUp(totpCode: string, family: StepUpFamily) {
  const res = await fetch('/admin/api/auth/step-up', {
    method: 'POST',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ totp_code: totpCode, family }),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json() as Promise<{ family: StepUpFamily; step_up_until: string }>;
}

export async function fetchConsoleBootstrap(): Promise<ConsoleBootstrapPayload> {
  const res = await fetch('/admin/api/console/bootstrap', { credentials: 'include' });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function fetchAdminMetrics(domain?: string): Promise<{ count: number; items: AdminMetricDefinition[] }> {
  const qs = domain ? `?domain=${encodeURIComponent(domain)}` : '';
  const res = await fetch(`/admin/api/metrics${qs}`, { credentials: 'include' });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function fetchMetricSeries(metricKey: string) {
  const res = await fetch(`/admin/api/metrics/${encodeURIComponent(metricKey)}/series`, { credentials: 'include' });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json() as Promise<{
    metric_key: string;
    catalogue_id: string;
    name: string;
    unit: string;
    points: Array<{ date: string; value: number | null; sample_size: number; small_sample: boolean }>;
  }>;
}

export async function fetchContentResultsSummary() {
  const res = await fetch('/admin/api/content-results', { credentials: 'include' });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json() as Promise<{
    total_result_versions: number;
    items?: Array<{
      workspace_name: string;
      campaign_title: string;
      platform: string;
      placement: string;
      url: string | null;
      as_of_date: string;
      views: number | null;
      likes: number | null;
      impressions: number | null;
      spend_minor: number | null;
      currency: string | null;
    }>;
  }>;
}

export async function fetchPilotDaily(): Promise<PilotDailyPayload> {
  const res = await fetch('/admin/api/pilot/daily', { credentials: 'include' });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function fetchPilotReviewEntries() {
  const res = await fetch('/admin/api/pilot/review-entries', { credentials: 'include' });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json() as Promise<{
    items: Array<{ id: string; entry_date: string; kind: string; body: string; status: string }>;
  }>;
}

export async function createPilotReviewEntry(
  payload: { entry_date: string; kind: string; body: string; metric_key?: string; due_date?: string },
  auditReason = 'Founders daily pilot review note'
) {
  const res = await fetch('/admin/api/pilot/review-entries', {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(auditReason),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function updatePilotTarget(
  metricKey: string,
  payload: {
    target: number | null;
    target_label: string | null;
    amber_threshold: number | null;
    red_threshold: number | null;
    direction: string;
  },
  auditReason: string
) {
  const res = await fetch(`/admin/api/pilot/targets/${encodeURIComponent(metricKey)}`, {
    method: 'PUT',
    credentials: 'include',
    headers: mutationHeaders(auditReason),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function fetchMatchingQueue() {
  const res = await fetch('/admin/api/matching/queue', { credentials: 'include' });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json() as Promise<{
    items: Array<{
      application_id: string;
      campaign_id: string;
      campaign_title: string;
      target_niche: string;
      creator_id: string;
      creator_name: string;
      proposal_text: string;
      status: string;
      fit_badge: string;
    }>;
  }>;
}

export async function submitMatchingDecision(
  applicationId: string,
  decision: 'approve' | 'decline',
  reason: string,
  reasonCode?: string
) {
  const res = await fetch('/admin/api/matching/decisions', {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(reason),
    body: JSON.stringify({
      application_id: applicationId,
      decision,
      reason_code: reasonCode ?? (decision === 'approve' ? 'niche_portfolio_fit' : 'niche_mismatch'),
      audit_reason: reason,
    }),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function requestSensitiveReveal(payload: {
  target_type: string;
  target_id: string;
  field_group: string;
  reason_code: string;
  audit_reason: string;
}) {
  const res = await fetch('/admin/api/reveals', {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(payload.audit_reason),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json() as Promise<{
    reveal_id: string;
    field_group: string;
    revealed_value: string;
    expires_at: string;
  }>;
}

export async function startImpersonation(payload: {
  target_user_id: string;
  reason_code: string;
  audit_reason: string;
}) {
  const res = await fetch('/admin/api/impersonations', {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(payload.audit_reason),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json() as Promise<{
    impersonation_id: string;
    target_user_id: string;
    target_name: string;
    target_email: string;
    target_account_type: string;
    expires_at: string;
  }>;
}

export async function endImpersonation(impersonationId: string, auditReason: string) {
  const res = await fetch(`/admin/api/impersonations/${impersonationId}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: mutationHeaders(auditReason),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function updateCreatorVerification(
  creatorId: string,
  status: string,
  reasonCode: string,
  auditReason: string
) {
  const res = await fetch(`/admin/api/creators/${creatorId}/verification`, {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(auditReason),
    body: JSON.stringify({ status, reason_code: reasonCode, audit_reason: auditReason }),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function updateCreatorSuspension(
  creatorId: string,
  suspended: boolean,
  reasonCode: string,
  auditReason: string
) {
  const res = await fetch(`/admin/api/creators/${creatorId}/suspension`, {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(auditReason),
    body: JSON.stringify({ suspended, reason_code: reasonCode }),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function assignWorkspaceAccountManager(
  workspaceId: string,
  accountManagerId: string | null,
  auditReason: string
) {
  const res = await fetch(`/admin/api/workspaces/${workspaceId}/account-manager`, {
    method: 'PATCH',
    credentials: 'include',
    headers: mutationHeaders(auditReason),
    body: JSON.stringify({ account_manager_id: accountManagerId }),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function toggleCampaignPause(campaignId: string, paused: boolean, auditReason: string) {
  const res = await fetch(`/admin/api/campaigns/${campaignId}/pause`, {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(auditReason),
    body: JSON.stringify({ paused }),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function extendJobDeadline(jobId: string, extendDays: number, auditReason: string) {
  const res = await fetch(`/admin/api/jobs/${jobId}/deadline`, {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(auditReason),
    body: JSON.stringify({ extend_days: extendDays }),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function fetchShippingTasks() {
  const res = await fetch('/admin/api/shipping/tasks', { credentials: 'include' });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json() as Promise<{
    total: number;
    redacted: string[];
    items: Array<{
      task_id: string;
      job_id: string;
      status: string;
      carrier: string | null;
      tracking_number: string | null;
      quoted_cost_minor: number | null;
      currency: string;
    }>;
  }>;
}

export async function patchShippingTask(
  taskId: string,
  nextStatus: string,
  m2Funded: boolean,
  extra?: {
    carrier?: string;
    tracking_number?: string;
    quoted_cost_minor?: number;
    actual_cost_minor?: number;
  },
  auditReason = 'Shipping desk status update'
) {
  const res = await fetch(`/admin/api/shipping/tasks/${taskId}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: mutationHeaders(auditReason),
    body: JSON.stringify({
      next_status: nextStatus,
      m2_and_shipping_funded: m2Funded,
      ...extra,
    }),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function proposeDisputeSplit(disputeId: string, creatorGrossMinor: number, auditReason: string) {
  const res = await fetch(`/admin/api/disputes/${disputeId}/proposal`, {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(auditReason),
    body: JSON.stringify({ creator_gross_minor: creatorGrossMinor }),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function confirmDisputeSettlement(disputeId: string, auditReason: string) {
  const res = await fetch(`/admin/api/disputes/${disputeId}/confirmations`, {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(auditReason),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function replySupportTicket(
  ticketId: string,
  body: string,
  isInternalNote: boolean,
  auditReason: string,
  nextStatus?: string
) {
  const res = await fetch(`/admin/api/support/tickets/${ticketId}/reply`, {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(auditReason),
    body: JSON.stringify({ body, is_internal_note: isInternalNote, next_status: nextStatus }),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function sendStaffThreadMessage(
  threadId: string,
  body: string,
  isInternalNote: boolean,
  auditReason: string
) {
  const res = await fetch(`/admin/api/threads/${threadId}/messages`, {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(auditReason),
    body: JSON.stringify({ body, is_internal_note: isInternalNote }),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function executeSafetyCaseAction(caseId: string, action: string, auditReason: string) {
  const res = await fetch(`/admin/api/safety/cases/${caseId}/actions`, {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(auditReason),
    body: JSON.stringify({ action }),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function addUnder18BlocklistEntry(
  payload: { email?: string; phone?: string; handle?: string; status?: string },
  auditReason: string
) {
  const res = await fetch('/admin/api/safety/under-18', {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(auditReason),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json() as Promise<{
    id: string;
    email_hmac: string | null;
    phone_hmac: string | null;
    handle_hmac: string | null;
    retain_until: string;
  }>;
}

export async function moderateCommunityPost(postId: string, action: 'remove' | 'keep', auditReason: string) {
  const res = await fetch(`/admin/api/community/posts/${postId}/moderate`, {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(auditReason),
    body: JSON.stringify({ action }),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function decideShopProduct(
  productId: string,
  status: 'published' | 'unlisted',
  auditReason: string
) {
  const res = await fetch(`/admin/api/shop/products/${productId}/decision`, {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(auditReason),
    body: JSON.stringify({ status }),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function approveTwoPersonRequest(
  requestId: string,
  createdBy: string,
  auditReason: string
) {
  const res = await fetch(`/admin/api/approval-requests/${requestId}/approve`, {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(auditReason),
    body: JSON.stringify({ created_by: createdBy }),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function updatePlatformConfig(key: string, value: unknown, auditReason: string) {
  const res = await fetch('/admin/api/config', {
    method: 'PUT',
    credentials: 'include',
    headers: mutationHeaders(auditReason),
    body: JSON.stringify({ key, value }),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function updateFeatureFlag(
  key: string,
  enabled: boolean,
  rolloutPercentage: number,
  auditReason: string
) {
  const res = await fetch(`/admin/api/feature-flags/${encodeURIComponent(key)}`, {
    method: 'PUT',
    credentials: 'include',
    headers: mutationHeaders(auditReason),
    body: JSON.stringify({ enabled, rollout_percentage: rolloutPercentage }),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function createHelpArticle(
  payload: {
    title: string;
    category: string;
    audience: string;
    summary: string;
    body_markdown: string;
    status: string;
  },
  auditReason: string
) {
  const res = await fetch('/admin/api/help/articles', {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(auditReason),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function createBroadcast(
  payload: { title: string; body: string; audience_filter: string; recipient_count: number },
  auditReason: string
) {
  const res = await fetch('/admin/api/broadcasts', {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(auditReason),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function provisionStaffAccount(
  payload: { email: string; display_name: string; role: string },
  auditReason: string
) {
  const res = await fetch('/admin/api/staff', {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(auditReason),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function completeDsrRequest(dsrId: string, auditReason: string) {
  const res = await fetch(`/admin/api/privacy/dsr/${dsrId}/complete`, {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(auditReason),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function fetchContentStrings() {
  const res = await fetch('/admin/api/content/strings', { credentials: 'include' });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json() as Promise<{ locale: string; count: number; strings: Record<string, string> }>;
}

export async function saveContentString(
  key: string,
  value: string,
  locale: string,
  auditReason: string
) {
  const res = await fetch(`/admin/api/content/strings/${encodeURIComponent(key)}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: mutationHeaders(auditReason),
    body: JSON.stringify({ locale, value }),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function previewTermRename(oldTerm: string, newTerm: string, auditReason = 'Glossary term rename preview') {
  const res = await fetch('/admin/api/content/term-renames', {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(auditReason),
    body: JSON.stringify({ old_term: oldTerm, new_term: newTerm, dry_run: true }),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json() as Promise<{
    dry_run: boolean;
    affected_count: number;
    impacts: Array<{ key: string; before: string; after: string }>;
  }>;
}

export async function fetchReconciliation() {
  const res = await fetch('/admin/api/finance/reconciliation', { credentials: 'include' });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json() as Promise<{ balanced: boolean; discrepancy_count: number }>;
}

export async function fetchLedgerEntries() {
  const res = await fetch('/admin/api/finance/ledger', { credentials: 'include' });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json() as Promise<{
    items: Array<{
      id: string;
      entry_group_id: string;
      template_code: string;
      account_code: number;
      account: string;
      direction: string;
      amount_minor: number;
      currency: string;
      ref_type: string;
      ref_id?: string;
      created_at?: string;
    }>;
  }>;
}

export async function fetchAuditEvents() {
  const res = await fetch('/admin/api/audit-events', { credentials: 'include' });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json() as Promise<{
    items: Array<{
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
    }>;
  }>;
}

export async function fetchAuditIntegrity() {
  const res = await fetch('/admin/api/audit-events/integrity', { credentials: 'include' });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json() as Promise<{ date: string; row_count: number; chain_head_hash: string; valid: boolean }>;
}

export async function searchOmnibox(q: string) {
  const res = await fetch(`/admin/api/search?q=${encodeURIComponent(q)}`, { credentials: 'include' });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json() as Promise<{
    query: string;
    results: Array<{
      rule?: string;
      kind: string;
      id: string;
      metric_key: string;
      label: string;
      sub?: string;
      href?: string;
    }>;
  }>;
}

// ===== Back Office v2.7 Endpoints (B.3.2a, B.3.7a, B.3.24, B.3.25, B.6.5, FD-28, FD-30) =====

export async function reviewCampaign(
  campaignId: string,
  payload: {
    decision: 'accept' | 'return' | 'reject';
    reason_code?: string;
    notes?: string;
    audit_reason: string;
  }
) {
  const res = await fetch(`/admin/api/campaigns/${campaignId}/review`, {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(payload.audit_reason),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function manageCampaign(
  campaignId: string,
  payload: {
    action: 'edit' | 'unpublish' | 'delete_draft' | 'archive';
    title?: string;
    brief_summary?: string;
    budget_minor?: number;
    brand_agreement_note?: string;
    audit_reason: string;
  }
) {
  const res = await fetch(`/admin/api/campaigns/${campaignId}/manage`, {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(payload.audit_reason),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function manageJobReview(
  jobId: string,
  payload: {
    action: 'extra_revision' | 'reopen_review' | 'not_ready';
    notes?: string;
    audit_reason: string;
  }
) {
  const res = await fetch(`/admin/api/jobs/${jobId}/review-manage`, {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(payload.audit_reason),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export interface RequirementCheckItem {
  code: string;
  label: string;
  tier: 'locked' | 'relaxable' | 'advisory';
  passed: boolean;
  relaxed: boolean;
  detail: string;
}

export interface MatchingBoardPayload {
  approved_match_label: string;
  campaigns: Array<{
    id: string;
    workspace_id: string;
    workspace_name: string;
    title: string;
    target_niche: string;
    status: string;
    visibility: string;
    budget_minor: number;
    budget_per_creator_minor: number;
    currency: string;
    creator_slots: number;
    matched_count: number;
    eligible_creators_count: number;
    requires_shipping: boolean;
    delivery_deadline: string | null;
    languages: string[];
    countries: string[];
    formats: string[];
    delivery_type: string;
    required_capabilities: string[];
    usage_rights: string[];
    usage_rights_term: string;
    relaxed_requirements: Array<Record<string, unknown>>;
  }>;
  creators: Array<{
    id: string;
    user_id: string;
    short_name: string;
    email: string;
    country: string;
    city: string;
    verification_status: string;
    payout_ready: boolean;
    payouts_active: boolean;
    languages: string[];
    countries: string[];
    niches: string[];
    formats: string[];
    capabilities: string[];
    availability: string;
    active_jobs_count: number;
    max_concurrent_jobs: number;
    starting_fee_minor: number;
    turnaround_days: number;
    portfolio_count: number;
    usage_rights_mode: string;
    usage_rights_12m_minor: number;
    completed_jobs: number;
    on_time_rate: number | null;
    first_pass_rate: number | null;
    has_shipping_address: boolean;
    shipping_country: string | null;
  }>;
  matrix: Array<{
    campaign_id: string;
    creator_id: string;
    bucket: 'meets_all' | 'close_match' | 'blocked';
    must_haves_met: number;
    must_haves_total: number;
    advisory_met: number;
    already_matched: boolean;
    missing_must_haves: string[];
    match_badge: string;
    checks: RequirementCheckItem[];
  }>;
}

export async function fetchMatchingBoard(): Promise<MatchingBoardPayload> {
  const res = await fetch('/admin/api/matching/board', { credentials: 'include' });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function matchOnBoard(payload: {
  campaign_id: string;
  creator_id: string;
  mode?: 'invite' | 'shortlist' | 'approve';
  reason_code?: string;
  relaxed_codes?: string[];
  brand_confirmation_note?: string;
  audit_reason: string;
}) {
  const res = await fetch('/admin/api/matching/board/match', {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(payload.audit_reason),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export interface UsageDashboardPayload {
  summary: {
    dau: number;
    wau: number;
    mau: number;
    active_brands_30d: number;
    active_creators_30d: number;
    activation_rate_pct: number;
    returning_brands_pct: number;
    trend_7d: Array<{ date: string; label: string; value: number }>;
    feature_breakdown: Array<{ label: string; value: number }>;
  };
  brands: Array<{
    workspace_id: string;
    name: string;
    country: string;
    last_active_at: string;
    campaigns_count: number;
    drafts_stuck_count: number;
    dyna_briefs_count: number;
    messages_30d: number;
    open_tickets: number;
    needs_attention: boolean;
    attention_reason: string | null;
  }>;
  brand_creator_pairs: Array<{
    workspace_id: string;
    brand_name: string;
    creator_id: string;
    creator_name: string;
    jobs_count: number;
    approved_jobs_count: number;
    revisions_total: number;
    messages_count: number;
    repeat_pair: boolean;
  }>;
  creators: Array<{
    creator_id: string;
    user_id: string;
    display_name: string;
    verification_status: string;
    payouts_active: boolean;
    last_active_at: string;
    applications_30d: number;
    completed_jobs: number;
    portfolio_count: number;
    response_rate: number | null;
    needs_attention: boolean;
    attention_reason: string | null;
  }>;
}

export async function fetchUsageAndEngagement(): Promise<UsageDashboardPayload> {
  const res = await fetch('/admin/api/usage', { credentials: 'include' });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function fetchTeamInsights(): Promise<{ count: number; items: TeamInsightRow[] }> {
  const res = await fetch('/admin/api/team-insights', { credentials: 'include' });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function createTeamInsight(payload: {
  target_kind: 'brand' | 'creator';
  target_workspace_id?: string;
  target_creator_id?: string;
  kind: 'insight' | 'report' | 'campaign_report' | 'nudge';
  topic?: string;
  title: string;
  body: string;
  campaign_id?: string;
  metric_key?: string;
  audit_reason: string;
}) {
  const res = await fetch('/admin/api/team-insights', {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(payload.audit_reason),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export interface MetricGroupMetricItem {
  catalogue_id: string;
  metric_key: string;
  name: string;
  domain: string;
  metric_group: string;
  group_colour: string;
  sub_group: string;
  chart_type: string;
  is_north_star: boolean;
  unit: string;
  phase: string;
  status: string;
  daily_review_group: string | null;
  target: number | null;
  target_label: string | null;
  direction: string;
  customer_audience: string;
  value: number | null;
  sample_size: number;
  small_sample: boolean;
  rag_status: string;
}

export interface MetricGroupSummary {
  group_number: number;
  metric_group: string;
  short_title: string;
  group_colour: string;
  hex_colour: string;
  question: string;
  rag_status: string;
  metric_count: number;
  live_count: number;
  today_count: number;
  north_star_count: number;
  sub_groups: Array<{ name: string; count: number }>;
  headlines: Array<{ label: string; value: string | number; detail?: string }>;
  charts: {
    bar?: { title: string; items: Array<{ label: string; value: number; colour?: string; display?: string }> };
    line?: { title: string; target?: number | null; target_label?: string; unit?: string; points: Array<{ label: string; value: number }> };
    donut?: { title: string; slices: Array<{ label: string; value: number; colour: string }> };
    gauge?: { title: string; value: number; max?: number; display?: string };
    funnel?: { title: string; steps: Array<{ label: string; value: number }> };
  };
  metrics: MetricGroupMetricItem[];
}

export interface MetricGroupsPayload {
  total_metrics: number;
  group_count: number;
  groups: MetricGroupSummary[];
}

export async function fetchMetricGroups(): Promise<MetricGroupsPayload> {
  const res = await fetch('/admin/api/metrics/groups', { credentials: 'include' });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function processPayoutNow(
  requestId: string,
  action: 'mark_paid' | 'process' | 'fail',
  auditReason: string
) {
  const res = await fetch(`/admin/api/payout-now/${requestId}/process`, {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(auditReason),
    body: JSON.stringify({ action, audit_reason: auditReason }),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function createAccessRequest(requestedRoute: string, reason = '') {
  const res = await fetch('/admin/api/access-requests', {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(),
    body: JSON.stringify({ requested_route: requestedRoute, reason }),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function resolveAccessRequest(
  requestId: string,
  decision: 'approved' | 'declined',
  auditReason: string
) {
  const res = await fetch(`/admin/api/access-requests/${requestId}/resolve`, {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(auditReason),
    body: JSON.stringify({ decision, audit_reason: auditReason }),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

// ============================================================================
// Back Office v3 Operations, Stars, Shipping/DHL, Redactions, Alerts & Roles
// ============================================================================

export type V3StaffRole =
  | 'super_admin'
  | 'founder'
  | 'operations'
  | 'finance'
  | 'support'
  | 'trust_safety'
  | 'moderation'
  | 'account_manager'
  | 'stars_admin';

export type V3ShippingStatus =
  | 'awaiting_dhl_quote'
  | 'pending'
  | 'shipped'
  | 'delivered'
  | 'issue'
  | 'cancelled';

export interface V3RedactionFlagRow {
  id: string;
  thread_id: string | null;
  sender_id: string;
  sender_email: string;
  sender_name: string;
  receiver_id: string | null;
  receiver_email: string | null;
  receiver_name: string | null;
  campaign_id: string | null;
  campaign_title: string | null;
  workspace_id: string | null;
  workspace_name: string | null;
  full_message_text: string;
  flagged_text: string;
  detected_kinds: string[];
  reviewed: boolean;
  reviewed_by: string | null;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface V3CommunityLinkPostRow {
  id: string;
  author_creator_id: string;
  author_user_id: string;
  author_name: string;
  author_email: string;
  title: string;
  body: string;
  category: string;
  post_kind: string;
  niche_topic: string;
  contains_link: boolean;
  link_moderation_status: 'pending' | 'approved' | 'rejected' | string;
  link_reviewed_by: string | null;
  link_reviewed_by_name: string | null;
  link_reviewed_at: string | null;
  created_at: string;
}

export interface V3CreatorAddressDetail {
  recipient_name: string;
  street_line1: string;
  street_line2: string;
  city: string;
  postal_code: string;
  country: string;
  phone: string;
}

export interface V3ShippingQueueRow {
  task_id: string;
  has_shipping_task: boolean;
  workspace_id: string;
  workspace_name: string;
  campaign_id: string;
  campaign_title: string;
  job_id: string | null;
  product_reference_url: string;
  shipping_pickup_address: string;
  shipping_package_weight_grams: number | null;
  shipping_package_dimensions: string;
  dhl_quote_minor: number;
  currency: string;
  creator_id: string | null;
  creator_user_id: string | null;
  creator_name: string | null;
  creator_country: string | null;
  creator_shipping_address: string | null;
  creator_shipping_address_detail: V3CreatorAddressDetail | null;
  creator_shipping_opted_in: boolean;
  creator_shipping_address_confirmed_at: string | null;
  vetted_for_shipping: boolean;
  creator_completed_jobs: number;
  creator_total_jobs: number;
  status: V3ShippingStatus;
  db_status: string;
  carrier: string;
  tracking_number: string;
  tracking_url: string;
  issue_reason: string;
  issue_flagged_at: string | null;
  brand_issue_notified: boolean;
  brand_issue_approved_by: string | null;
  brand_issue_approved_by_name: string | null;
  brand_issue_approved_at: string | null;
  m2_funded: boolean;
  shipped_at: string | null;
  delivered_at: string | null;
  created_at: string;
}

export interface V3StarAwardRow {
  id: string;
  creator_id: string;
  creator_name: string;
  points: number;
  reason: string;
  awarded_by: string | null;
  awarded_by_name: string;
  created_at: string;
}

export interface V3CreatorStarsRow {
  creator_id: string;
  user_id: string;
  short_name: string;
  email: string;
  skill_level: string;
  vetted_for_shipping: boolean;
  completed_jobs: number;
  academy_stars: number;
  challenge_stars: number;
  awarded_stars: number;
  total_stars: number;
  recent_awards: V3StarAwardRow[];
}

export interface V3ChallengeRow {
  id: string;
  title: string;
  brief_summary: string;
  niche: string;
  stars_reward: number;
  ends_at: string;
  status: string;
  entries_count: number;
  created_at: string;
}

export interface V3AlertRouteRow {
  id: string;
  channel: 'whatsapp' | 'sms' | 'phone';
  destination: string;
  enabled: boolean;
  updated_by: string | null;
  updated_by_name: string | null;
  updated_at: string;
}

export interface V3StaffRoleRow {
  id: string;
  user_id: string;
  email: string;
  display_name: string;
  role: V3StaffRole | string;
  granted_by: string | null;
  granted_by_name: string | null;
  created_at: string;
}

export interface CommunityGroupPendingRequestRow {
  creator_id: string;
  short_name: string;
  email: string;
  screening_answer: string;
  status: string;
  created_at: string;
}

export interface CommunityGroupAdminRow {
  id: string;
  group_id: string;
  name: string;
  description: string;
  niche_topic: string;
  category: string;
  is_public: boolean;
  invite_code: string;
  screening_question: string;
  owner_creator_id: string;
  owner_short_name: string;
  owner_email: string;
  accepted_member_count: number;
  member_count: number;
  pending_request_count: number;
  pending_requests: CommunityGroupPendingRequestRow[];
  created_at: string;
}

export interface CommunityReportAdminRow {
  id: string;
  target_kind: 'post' | 'comment';
  target_id: string;
  reporter_user_id: string;
  reporter_email: string;
  reporter_display_name: string;
  reason: string;
  details: string;
  status: 'open' | 'reviewed' | 'dismissed' | 'actioned' | string;
  reviewed_by: string | null;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  created_at: string;
  target_title: string | null;
  target_snippet: string;
  target_author_name: string | null;
  parent_post_id: string | null;
  parent_post_title: string | null;
  post_moderation_status: string | null;
  target_exists: boolean;
}

export interface V3OpsPayload {
  caller_roles: string[];
  redaction_flags: V3RedactionFlagRow[];
  pending_community_links: V3CommunityLinkPostRow[];
  shipping_queue: V3ShippingQueueRow[];
  stars_summary: {
    creators: V3CreatorStarsRow[];
    recent_awards: V3StarAwardRow[];
    challenges: V3ChallengeRow[];
  };
  alert_routes: V3AlertRouteRow[];
  staff_roles: V3StaffRoleRow[];
  community_groups?: CommunityGroupAdminRow[];
  community_reports?: CommunityReportAdminRow[];
}

export async function fetchV3Ops(): Promise<V3OpsPayload> {
  const res = await fetch('/admin/api/v3/ops', { credentials: 'include' });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function awardDynaStars(payload: {
  creator_id: string;
  points: number;
  reason: string;
  audit_reason?: string;
}) {
  const reason = payload.audit_reason?.trim() || `Award Dyna Stars: ${payload.reason.trim()}`;
  const res = await fetch('/admin/api/v3/stars/award', {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(reason),
    body: JSON.stringify({ ...payload, audit_reason: reason }),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json() as Promise<{
    award_id: string;
    creator_id: string;
    creator_name: string;
    points: number;
    reason: string;
    total_stars: number;
  }>;
}

export async function createV3Challenge(payload: {
  title: string;
  brief_summary: string;
  niche: string;
  stars_reward: number;
  days_open: number;
  audit_reason?: string;
}) {
  const reason = payload.audit_reason?.trim() || `Create creator challenge: ${payload.title.trim()}`;
  const res = await fetch('/admin/api/v3/challenges', {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(reason),
    body: JSON.stringify({ ...payload, audit_reason: reason }),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json() as Promise<{
    id: string;
    title: string;
    brief_summary: string;
    niche: string;
    stars_reward: number;
    ends_at: string;
    status: string;
  }>;
}

export async function decideCommunityLink(
  postId: string,
  payload: {
    decision: 'approved' | 'rejected';
    note?: string;
    audit_reason?: string;
  }
) {
  const reason =
    payload.audit_reason?.trim() ||
    `Community link moderation (${payload.decision}) for post ${postId}`;
  const res = await fetch(`/admin/api/v3/community/links/${encodeURIComponent(postId)}/decide`, {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(reason),
    body: JSON.stringify({ ...payload, audit_reason: reason }),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json() as Promise<{
    post_id: string;
    decision: string;
    link_moderation_status: string;
    note: string;
  }>;
}

export async function manageV3Shipping(
  taskId: string,
  payload: {
    status?: V3ShippingStatus;
    dhl_quote_minor?: number;
    tracking_number?: string;
    tracking_url?: string;
    carrier?: string;
    issue_reason?: string;
    notify_creator_message?: string;
    approve_notify_brand_issue?: boolean;
    vet_creator_for_shipping?: boolean;
    audit_reason?: string;
  }
) {
  const reason =
    payload.audit_reason?.trim() || `Shipping desk update for task ${taskId}`;
  const res = await fetch(`/admin/api/v3/shipping/${encodeURIComponent(taskId)}/manage`, {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(reason),
    body: JSON.stringify({ ...payload, audit_reason: reason }),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json() as Promise<{
    task_id: string;
    campaign_id: string;
    status: V3ShippingStatus;
    dhl_quote_minor: number;
    brand_issue_notified: boolean;
    brand_notified_count: number;
    creator_notified: boolean;
    vetted_for_shipping: boolean;
  }>;
}

export async function reviewRedactionFlag(flagId: string, auditReason?: string) {
  const reason = auditReason?.trim() || `Reviewed contact redaction flag ${flagId}`;
  const res = await fetch(`/admin/api/v3/redactions/${encodeURIComponent(flagId)}/review`, {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(reason),
    body: JSON.stringify({ audit_reason: reason }),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json() as Promise<{
    flag_id: string;
    reviewed: boolean;
    reviewed_by: string;
    reviewed_at: string;
  }>;
}

export async function upsertAlertRoute(payload: {
  channel: 'whatsapp' | 'sms' | 'phone';
  destination: string;
  enabled: boolean;
  audit_reason?: string;
}) {
  const reason =
    payload.audit_reason?.trim() ||
    `Configured ${payload.channel} error alert route (${payload.enabled ? 'enabled' : 'disabled'})`;
  const res = await fetch('/admin/api/v3/alert-routes', {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(reason),
    body: JSON.stringify({ ...payload, audit_reason: reason }),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json() as Promise<{
    id: string;
    channel: 'whatsapp' | 'sms' | 'phone';
    destination: string;
    enabled: boolean;
    updated_at: string;
  }>;
}

export async function assignStaffRole(payload: {
  email: string;
  role: V3StaffRole;
  display_name?: string;
  revoke?: boolean;
  audit_reason?: string;
}) {
  const reason =
    payload.audit_reason?.trim() ||
    `${payload.revoke ? 'Revoked' : 'Assigned'} ${payload.role} role for ${payload.email.trim()}`;
  const res = await fetch('/admin/api/v3/staff-roles/assign', {
    method: 'POST',
    credentials: 'include',
    headers: mutationHeaders(reason),
    body: JSON.stringify({ ...payload, audit_reason: reason }),
  });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json() as Promise<{
    user_id: string;
    email: string;
    display_name: string;
    role: string;
    assigned: boolean;
    revoked: boolean;
  }>;
}

// ============================================================================
// Back Office v4 Community Groups (Public & Private) & Post/Comment Reports
// ============================================================================

export async function listCommunityGroups(): Promise<{
  count: number;
  total_pending_requests: number;
  items: CommunityGroupAdminRow[];
}> {
  const res = await fetch('/admin/api/v3/community/groups', { credentials: 'include' });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function reviewCommunityGroupMember(
  groupId: string,
  creatorId: string,
  decision: 'accept' | 'decline',
  options?: { note?: string; audit_reason?: string }
) {
  const reason =
    options?.audit_reason?.trim() ||
    `Back Office group membership decision (${decision}) for creator ${creatorId} in group ${groupId}`;
  const res = await fetch(
    `/admin/api/v3/community/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(creatorId)}/review`,
    {
      method: 'POST',
      credentials: 'include',
      headers: mutationHeaders(reason),
      body: JSON.stringify({
        decision,
        note: options?.note?.trim() || undefined,
        audit_reason: reason,
      }),
    }
  );
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json() as Promise<{
    group_id: string;
    group_name: string;
    creator_id: string;
    creator_name: string;
    status: string;
    reviewed_by: string;
    reviewed_at: string;
    note: string;
  }>;
}

export async function listCommunityReports(): Promise<{
  count: number;
  open_count: number;
  items: CommunityReportAdminRow[];
}> {
  const res = await fetch('/admin/api/v3/community/reports', { credentials: 'include' });
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json();
}

export async function reviewCommunityReport(
  reportId: string,
  action: 'dismiss' | 'mark_reviewed' | 'remove_content',
  options?: { note?: string; audit_reason?: string }
) {
  const reason =
    options?.audit_reason?.trim() ||
    `Back Office community report moderation (${action}) for report ${reportId}`;
  const res = await fetch(
    `/admin/api/v3/community/reports/${encodeURIComponent(reportId)}/review`,
    {
      method: 'POST',
      credentials: 'include',
      headers: mutationHeaders(reason),
      body: JSON.stringify({
        action,
        note: options?.note?.trim() || undefined,
        audit_reason: reason,
      }),
    }
  );
  if (!res.ok) throw new Error(await readAdminError(res));
  return res.json() as Promise<{
    report_id: string;
    target_kind: 'post' | 'comment';
    target_id: string;
    action: string;
    status: string;
    content_removed: boolean;
    reviewed_by: string;
    reviewed_at: string;
    note: string;
  }>;
}
