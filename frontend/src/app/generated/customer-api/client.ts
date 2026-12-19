/**
 * Generated Customer API client (contract: docs/openapi/openapi-customer.json, server: http://127.0.0.1:9000).
 * Structurally omits all creator private PII, addresses, socials, and numeric match scores (TEC-FE-5, TEC-AZ-4).
 */
export interface WorkspaceSwitchItem {
  workspace_id: string;
  workspace_name: string;
  currency?: string;
  role: string;
  source: 'member' | 'agency' | string;
}

export interface SavedPaymentMethodItem {
  id: string;
  kind: 'card' | 'bank_account' | 'apple_pay' | 'paypal' | 'sepa_debit' | string;
  brand: string;
  last4: string;
  exp: string;
  label: string;
  is_default: boolean;
}

export interface BrandSocialHandleItem {
  id?: string;
  platform: string;
  handle: string;
  url?: string;
  notes?: string;
}

export interface BrandGoalChecklistItem {
  id?: string;
  label: string;
  done: boolean;
}

export interface CreatorDiaryTheme {
  preset:
    | 'warm_linen'
    | 'sage_botanical'
    | 'blush_atelier'
    | 'midnight_studio'
    | 'ocean_ink'
    | 'classic_ivory'
    | 'lavender_calm'
    | 'custom'
    | string;
  cover: string;
  page_style: 'ruled' | 'dotted' | 'grid' | 'blank' | string;
  accent: string;
}

export interface CreatorDiaryItem {
  id: string;
  creator_id?: string;
  item_kind:
    | 'note'
    | 'post_it'
    | 'idea'
    | 'link'
    | 'screenshot'
    | 'image'
    | 'pdf'
    | 'video'
    | 'audio'
    | 'media'
    | string;
  title: string;
  body: string;
  color_hex: string;
  position_order: number;
  media_url: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  calendar_alert_at?: string | null;
  calendar_category: string;
  alert_completed: boolean;
  is_private: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreatorGoalHistoryEntry {
  recorded_at: string;
  value: number;
  delta?: number;
  note: string;
}

export interface CreatorPerformanceRow {
  id: string;
  creator_id?: string;
  source_name: string;
  platform: string;
  recorded_date: string;
  campaign_or_post: string;
  views: number;
  three_sec_views: number;
  likes: number;
  comments: number;
  shares: number;
  deliverables_completed: number;
  engagement_rate_pct: number;
  hook_rate_pct?: number;
  raw_metrics?: Record<string, unknown>;
  created_at: string;
}

export interface CreatorPerformanceSummary {
  total_views: number;
  total_3s_views: number;
  total_likes?: number;
  total_comments?: number;
  total_shares?: number;
  avg_hook_rate_pct: number;
  avg_engagement_rate_pct: number;
  total_deliverables: number;
  rows_count: number;
}

export interface CreatorPerformanceRowInput {
  date?: string;
  recorded_date?: string;
  platform?: string;
  campaign_or_post?: string;
  views?: number;
  three_sec_views?: number;
  likes?: number;
  comments?: number;
  shares?: number;
  deliverables_completed?: number;
  engagement_rate_pct?: number;
  raw_metrics?: Record<string, unknown>;
}

export interface CreatorSocialAccountItem {
  id: string;
  creator_id?: string;
  platform: string;
  handle: string;
  profile_url: string;
  channel_kind: 'owned' | 'sponsored' | 'brand_collab' | string;
  followers_count?: number | null;
  metrics_json?: Record<string, unknown>;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface CreatorSocialEnrichResult {
  account: CreatorSocialAccountItem;
  lookup_status: 'public_enriched' | 'private_or_limited' | string;
  profile_url: string;
  public_summary: string;
  extracted_followers: number | null;
  extracted_posts: number | null;
  ai_guidance: string[];
  fetched_at: string;
  note: string;
}

export interface McpToolCallResult<T = Record<string, unknown>> {
  ok: boolean;
  isError: boolean;
  text: string;
  structuredContent: T;
  content: Array<{ type: string; text: string }>;
}

export interface McpManifestResponse {
  protocolVersion: string;
  serverInfo: {
    name: string;
    version: string;
  };
  transport?: {
    streamable_http: string;
    stdio_bridge: string;
  };
  authentication?: {
    required: boolean;
    methods: string[];
    scoped_per_user: boolean;
  };
  privacy_model?: Record<string, boolean>;
  external_connectors?: string[];
  tools: Array<{
    name: string;
    role_scope?: string;
    description: string;
    inputSchema: Record<string, unknown>;
  }>;
}

export interface DynaBrainItem {
  id: string;
  owner_type: 'brand' | 'creator' | string;
  item_kind:
    | 'document'
    | 'link'
    | 'note'
    | 'guideline'
    | 'contact'
    | 'image'
    | 'idea'
    | 'campaign_concept'
    | 'metric'
    | string;
  title: string;
  content_or_url: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  uploaded_by?: string | null;
  category_niche?: string;
  status?: 'pending' | 'in_review' | 'accepted' | 'ready_for_campaign' | 'archived' | string;
  metrics_summary?: string;
  notes_next_steps?: string;
  created_at: string;
  updated_at?: string;
}

export interface CalendarNoteItem {
  id: string;
  entry_date: string;
  title: string;
  body: string;
  category: string;
  prep_minutes: number;
  workspace_id?: string | null;
  creator_id?: string | null;
  created_at: string;
}

export interface GoalChecklistItem {
  text: string;
  done: boolean;
}

export interface CreatorBrandReviewItem {
  id: string;
  job_id?: string | null;
  campaign_id?: string | null;
  campaign_title: string;
  workspace_name: string;
  rating: number;
  comment: string;
  created_at: string;
}

export interface CommunityGroupItem {
  group_id: string;
  name: string;
  description: string;
  niche_topic: string;
  category?: string;
  owner_creator_id: string;
  owner_name: string;
  is_owner: boolean;
  is_public: boolean;
  invite_code?: string;
  screening_question?: string;
  member_count: number;
  my_membership_status: 'pending' | 'accepted' | 'declined' | null;
  pending_requests: Array<{
    creator_id: string;
    short_name: string;
    screening_answer?: string;
    created_at: string;
  }>;
  created_at: string;
}

export interface ImpersonationBannerInfo {
  id: string;
  expires_at: string;
  reason_code: string;
}

export type PayoutSchedule = 'immediate' | 'weekly' | 'per_project';

export interface FeatureFlags {
  moodboard?: boolean;
  gcal_sync?: boolean;
  notion_sync?: boolean;
  gmail_followup?: boolean;
  [key: string]: boolean | undefined;
}

export interface CustomerSession {
  user_id: string;
  email: string;
  first_name?: string;
  display_name: string;
  account_type: 'brand_user' | 'creator';
  email_verified?: boolean;
  onboarding_completed?: boolean;
  push_notifications_enabled?: boolean;
  is_agency?: boolean;
  workspace_id: string | null;
  workspace_name: string | null;
  workspace_role?: string | null;
  agency_id?: string | null;
  agency_name?: string | null;
  workspaces?: WorkspaceSwitchItem[];
  creator_id: string | null;
  payout_schedule?: PayoutSchedule;
  feature_flags?: FeatureFlags;
  impersonation?: ImpersonationBannerInfo | null;
}

export interface TeamInsightItem {
  id: string;
  campaign_id?: string | null;
  kind: 'insight' | 'nudge' | 'campaign_report' | string;
  topic: string;
  title: string;
  body: string;
  acknowledged: boolean;
  created_at: string;
}

export interface ActivityLogItem {
  id: string;
  action: string;
  target_type: string;
  target_id: string;
  actor_name: string;
  summary: string;
  created_at: string;
}

export interface DynaBriefDraft15 {
  angle: string;
  audience: string;
  pain: string;
  value: string;
  format: string;
  tone: string;
  hooks: string[];
  concept: string;
  script: string;
  shots: string[];
  broll: string[];
  ost: string[];
  onscreen?: string;
  cta: string[];
  checklist: string[];
  dont: string[];
  variant: number;
  source: string;
}

let activeImpersonationId: string | null = null;

export function setActiveImpersonationId(id: string | null) {
  activeImpersonationId = id && id.trim() ? id.trim() : null;
}

export function getActiveImpersonationId(): string | null {
  return activeImpersonationId;
}

async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers ?? {});
  if (activeImpersonationId) {
    headers.set('x-impersonation-id', activeImpersonationId);
  }
  return fetch(input, {
    ...init,
    credentials: 'include',
    headers,
  });
}

export interface CustomerMetricItem {
  catalogue_id: string;
  metric_key: string;
  name: string;
  unit: string;
  phase: string;
  status: string;
  value: number | null;
  sample_size: number;
  small_sample: boolean;
}

export interface BrandInsightsResponse {
  workspace_id: string;
  audience: 'brand';
  total_metrics: number;
  live_in_pilot: number;
  disclaimer: string;
  summary?: {
    active_campaigns: number;
    approved_assets: number;
    published_assets: number;
    total_views: number;
    avg_hook_rate_pct: number;
    avg_engagement_rate_pct: number;
    first_round_approval_pct: number;
    funded_minor: number;
  };
  metrics: CustomerMetricItem[];
}

export interface CreatorStatsResponse {
  audience: 'creator';
  total_metrics: number;
  live_in_pilot: number;
  work_record?: {
    completed_jobs: number;
    active_jobs: number;
    total_jobs: number;
    on_time_delivery_pct: number | null;
    first_round_approval_pct: number | null;
    avg_revisions_per_job: number | null;
    avg_turnaround_days?: number | null;
    response_rate_pct?: number | null;
    invitation_accept_pct: number | null;
  };
  earnings_split?: {
    gross_production_minor: number;
    commission_minor: number;
    net_production_minor: number;
    usage_rights_minor: number;
    usage_rights_commission_minor: number;
    shop_net_minor: number;
    total_net_minor: number;
    currency: string;
  };
  shared_results?: Array<{
    campaign_title: string;
    workspace_name: string;
    hook_variant: string;
    platform: string;
    placement: string;
    published_at: string;
    as_of_date: string;
    views: number;
    hook_rate_pct: number;
    engagement_rate_pct: number;
  }>;
  metrics: CustomerMetricItem[];
}

export interface WorkspaceJobItem {
  job_id: string;
  campaign_id?: string;
  campaign_title: string;
  creator_id?: string;
  creator_name: string;
  budget_minor: number;
  usage_rights_fee_minor: number;
  usage_rights_mode: 'add_on' | 'included';
  currency: string;
  status: string;
  revisions_used?: number;
  revisions_included?: number;
  delivery_deadline?: string | null;
  review_due_at?: string | null;
  m1_funded: boolean;
  m2_funded: boolean;
  m3_funded: boolean;
  m1_plus_fee_minor: number;
  m2_plus_ship_minor: number;
  m3_settlement_minor: number;
  creator_net_minor: number;
  payer_total_minor?: number;
  shipping_status?: string | null;
  shipping_carrier?: string | null;
  shipping_tracking?: string | null;
  shipping_tracking_url?: string | null;
  shipping_dhl_quote_minor?: number;
  creator_shipping_opted_in?: boolean;
  usage_agreement_brand_accepted_at?: string | null;
  usage_agreement_creator_accepted_at?: string | null;
  preview_clip_duration_sec?: number;
  has_brand_review?: boolean;
  submissions?: Array<{
    id: string;
    version_no: number;
    notes: string;
    decision: string | null;
    created_at: string;
  }>;
  revision_requests?: Array<{
    id: string;
    round_no: number;
    items: Array<{ timestamp?: string; note?: string }>;
    notes: string;
    created_at: string;
  }>;
}

export interface WorkspaceOverviewResponse {
  workspace_id: string;
  active_campaigns: number;
  approved_assets: number;
  jobs: WorkspaceJobItem[];
}

export interface CampaignItem {
  id: string;
  title: string;
  objective: string;
  objectives?: string[];
  target_niche: string;
  campaign_type?: string;
  recurring_cycles?: number | null;
  recurring_monthly_volume?: number | null;
  product_reference_url?: string;
  shipping_pickup_address?: string;
  shipping_package_weight_grams?: number | null;
  shipping_package_dimensions?: string;
  shipping_dhl_quote_minor?: number;
  matching_sla_due_at?: string | null;
  usage_agreement_brand_accepted_at?: string | null;
  usage_agreement_brand_ip?: string;
  matched_creator_name?: string | null;
  matched_fit_pct?: number | null;
  visibility?: string;
  payer_type?: string;
  budget_per_creator_minor: number;
  brand_fee_minor?: number;
  currency: string;
  creator_slots: number;
  filled_slots?: number;
  revisions_included?: number;
  usage_rights?: string[];
  usage_rights_term?: string;
  portfolio_policy?: string;
  requires_shipping?: boolean;
  languages?: string[];
  countries?: string[];
  formats?: string[];
  delivery_type?: string;
  required_capabilities?: string[];
  review_notes?: string;
  delivery_deadline?: string | null;
  status: string;
  funding_stage?: number;
  brief_version_no?: number;
  brief_sections?: Record<string, unknown>;
  published_at: string | null;
  created_at?: string;
}

export interface HelpArticleItem {
  id: string;
  slug: string;
  locale: string;
  category: 'brands' | 'agencies' | 'creators' | 'payments' | 'account' | string;
  audience: string;
  title: string;
  summary: string;
  body_markdown: string;
  helpful_yes: number;
  helpful_no: number;
  updated_at: string;
}

export interface DirectoryCreatorItem {
  creator_id: string;
  short_name: string;
  bio: string;
  country: string;
  languages: string[];
  niches: string[];
  formats?: string[];
  capabilities?: string[];
  equipment?: string[];
  styles?: string[];
  starting_fee_minor?: number;
  turnaround_days?: number;
  skill_level: string;
  availability: string;
  usage_rights_mode: string;
  age_range?: string;
  completed_campaigns_count?: number;
  profile_completion_pct?: number;
  has_demo?: boolean;
  match_score?: number;
  match_reasons?: string[];
  revisions_policy_count?: number;
  vetted_for_shipping?: boolean;
  brand_reviews?: CreatorBrandReviewItem[];
  avg_rating?: number | null;
  reviews_count?: number;
  match_badge: string | null;
  saved: boolean;
  saved_note: string;
  usage_rights_rates: CreatorUsageRightRate[];
  portfolio: Array<{
    id: string;
    title: string;
    niche: string;
    format: string;
    duration_seconds: number;
  }>;
}

export interface BrandBootstrapResponse {
  workspace: {
    id: string;
    name: string;
    industry: string;
    size_tier: string;
    country: string;
    currency: string;
    time_zone: string;
    budget_mode: string;
    effective_role: string;
    monthly_committed_minor: number;
  } | null;
  brand_profile: {
    website: string;
    linkedin_url: string;
    description: string;
    differentiator: string;
    tone_of_voice: string;
    guidelines: string;
    completion_steps: number;
    currency?: string;
    iban_masked?: string;
    vat_validation_status?: string;
    vat_validated_at?: string | null;
    saved_payment_methods?: SavedPaymentMethodItem[];
    social_handles?: BrandSocialHandleItem[];
    ein_number?: string;
    tax_mode?: 'us_ein_pending' | 'us_ein_configured' | 'deferred' | string;
    default_payment_method_type?: 'card' | 'bank_account' | string;
    auto_pay_enabled?: boolean;
  } | null;
  budget_settings: {
    monthly_budget_minor: number;
    approval_workflow: string;
    vat_number: string;
    vat_validation_status?: string;
    vat_validated_at?: string | null;
    legal_entity_name: string;
    billing_address: string;
    positioning_statement: string;
    product_summary: string;
    target_audience: string;
    monthly_assets_target: number;
    monthly_hooks_target: number;
  } | null;
  goals: Array<{
    id: string;
    title: string;
    kpi_name: string;
    baseline_value: number;
    current_value?: number;
    target_value: number;
    checklist?: BrandGoalChecklistItem[];
    deadline: string;
    status: string;
  }>;
  campaigns: CampaignItem[];
  applications: Array<{
    id: string;
    campaign_id: string;
    campaign_title: string;
    creator_id: string;
    creator_name: string;
    creator_country: string;
    creator_niches: string[];
    skill_level: string;
    proposal_text: string;
    status: string;
    usage_rights_fee_minor: number;
    usage_rights_fee_currency: string;
    usage_rights_mode: string;
    match_badge: string | null;
    match_pct?: number;
    match_reasons?: string[];
    created_at: string;
  }>;
  invitations: Array<{
    id: string;
    campaign_id: string;
    campaign_title: string;
    creator_id: string;
    creator_name: string;
    by_staff: boolean;
    reason_for_brand: string;
    status: string;
    expires_at: string | null;
    created_at: string;
  }>;
  jobs: WorkspaceJobItem[];
  creators_directory: DirectoryCreatorItem[];
  saved_creator_ids: string[];
  assets: Array<{
    asset_id: string;
    campaign_id: string;
    campaign_title: string;
    job_id: string;
    creator_id: string;
    creator_name: string;
    filename: string;
    format: string;
    hook_variant: string | null;
    download_count: number;
    approved_at: string;
    agreements: Array<{
      id: string;
      rights: string[];
      term: string;
      starts_at: string;
      ends_at: string | null;
      portfolio_allowed: boolean;
      fee_minor: number;
      currency: string;
    }>;
    publications: Array<{
      publication_id: string;
      platform: string;
      placement: string;
      url: string | null;
      external_id: string | null;
      published_at: string;
      as_of_date: string | null;
      views: number | null;
      hook_rate_pct: number | null;
      engagement_rate_pct: number | null;
    }>;
  }>;
  shipping_tasks: Array<{
    task_id: string;
    job_id: string;
    campaign_id?: string;
    campaign_title: string;
    creator_name: string;
    status: string;
    carrier: string | null;
    tracking_number: string | null;
    tracking_url: string | null;
    quoted_cost_minor: number | null;
    actual_cost_minor: number | null;
    shipping_dhl_quote_minor?: number;
    product_reference_url?: string;
    shipping_pickup_address?: string;
    shipping_package_weight_grams?: number | null;
    shipping_package_dimensions?: string;
    brand_issue_notified?: boolean;
    issue_reason?: string | null;
    currency: string;
    shipped_at: string | null;
    delivered_at: string | null;
  }>;
  threads: Array<{
    thread_id: string;
    kind: string;
    is_locked: boolean;
    job_id?: string | null;
    campaign_id?: string | null;
    context_status?: string;
    subject_title: string;
    counterpart_name: string;
    messages: Array<{
      id: string;
      sender_name: string;
      sender_role?: 'creator' | 'brand' | 'staff' | string;
      is_me: boolean;
      body: string;
      created_at: string;
    }>;
  }>;
  members: Array<{
    id: string;
    user_id: string;
    display_name: string;
    email: string;
    role: string;
    scope_type: string;
    status: string;
  }>;
  delegations: Array<{
    id: string;
    agency_id: string;
    agency_name: string;
    role_ceiling: string;
    can_pay: boolean;
    status: string;
    created_at: string;
  }>;
  invoices: Array<{
    id: string;
    invoice_number: string;
    kind: string;
    subtotal_minor: number;
    tax_minor: number;
    total_minor: number;
    currency: string;
    status: string;
    items_summary: string;
    issuer_label?: string;
    payer_label?: string;
    issued_at: string;
  }>;
  calendar: Array<{
    id: string;
    note_id?: string;
    kind: string;
    title: string;
    body?: string;
    category?: string;
    prep_minutes?: number;
    due_date: string;
    status: string;
  }>;
  calendar_notes?: CalendarNoteItem[];
  dynabrain_items?: DynaBrainItem[];
  activity_log?: ActivityLogItem[];
  team_insights?: TeamInsightItem[];
  feature_flags?: FeatureFlags;
  notifications: Array<{
    id: string;
    code: string;
    title: string;
    body: string;
    deep_link: string | null;
    read: boolean;
    created_at: string;
  }>;
  agency_overview: {
    agency_id: string;
    agency_name: string | null;
    clients: Array<{
      workspace_id: string;
      workspace_name: string;
      industry: string;
      country: string;
      currency: string;
      role_ceiling: string;
      can_pay: boolean;
      delegation_status: string;
      active_campaigns: number;
      pending_reviews: number;
      needs_action_count?: number;
      monthly_spend_minor?: number;
      ownership?: 'brand_owned' | 'agency_created' | string;
      billing_requested?: boolean;
    }>;
    team: Array<{
      id: string;
      display_name: string;
      email: string;
      role: string;
      status: string;
    }>;
    invoices: Array<{
      id: string;
      invoice_number: string;
      workspace_name: string;
      kind: string;
      subtotal_minor?: number;
      tax_minor?: number;
      total_minor: number;
      currency: string;
      status: string;
      items_summary: string;
      issuer_label?: string;
      payer_label?: string;
      issued_at: string;
    }>;
  } | null;
}

export interface CustomerAccountResponse {
  user: {
    user_id: string;
    email: string;
    display_name: string;
    locale: string;
    display_currency: string;
    date_format?: string;
    country: string;
    mfa_enrolled: boolean;
    email_verified?: boolean;
    push_notifications_enabled?: boolean;
    onboarding_completed?: boolean;
    created_at: string;
  };
  fx_rates: Array<{
    base_currency: string;
    quote_currency: string;
    rate_numeric: number;
    fetched_at: string;
  }>;
  sessions: Array<{
    id: string;
    surface: string;
    is_current?: boolean;
    last_active_at: string;
    expires_at: string;
    created_at: string;
  }>;
  privacy_access_log: Array<{
    id: string;
    field_group: string;
    reason_code: string;
    created_at: string;
  }>;
  tickets: Array<{
    id: string;
    subject: string;
    page_location?: string;
    status: string;
    priority: string;
    first_reply_due_at: string;
    created_at: string;
    replies: Array<{
      id: string;
      author_name: string;
      body: string;
      created_at: string;
    }>;
  }>;
}

export interface WorkspaceResultsResponse {
  assets: Array<{
    asset_id: string;
    filename: string;
    hook_variant: string | null;
    campaign_title: string;
    creator_name: string;
  }>;
  publications: Array<{
    publication_id: string;
    asset_id: string;
    platform: string;
    placement: string;
    url: string | null;
    external_id: string | null;
    published_at: string;
    as_of_date: string | null;
    views: number | null;
    engagement_rate_pct: number | null;
    hook_rate_pct: number | null;
  }>;
}

export interface BrandShippingItem {
  task_id: string;
  job_id: string;
  status: string;
  carrier: string | null;
  tracking_number: string | null;
  tracking_url: string | null;
  quoted_cost_minor: number | null;
  actual_cost_minor: number | null;
  currency: string;
}

export interface CreatorOpportunityItem {
  campaign_id: string;
  workspace_name?: string;
  title: string;
  status?: string;
  visibility?: string;
  published_at?: string | null;
  objective: string;
  objectives?: string[];
  target_niche: string;
  production_net_minor?: number;
  estimated_rights_minor?: number;
  creator_receives_minor: number;
  creator_net_rounded_major?: number;
  total_net_rounded_major?: number;
  budget_per_creator_minor?: number;
  brand_fee_minor?: number;
  currency: string;
  creator_slots?: number;
  usage_rights?: string[];
  usage_rights_term?: string;
  requires_shipping?: boolean;
  product_reference_url?: string;
  matching_sla_due_at?: string | null;
  delivery_deadline?: string | null;
  languages?: string[];
  countries?: string[];
  formats?: string[];
  delivery_type?: string;
  required_capabilities?: string[];
  brief_sections?: Record<string, unknown>;
  already_applied?: boolean;
  match_pct?: number;
  match_reasons?: string[];
  requirements_met?: string[];
  requirements_missing?: string[];
}

async function readError(res: Response): Promise<string> {
  const body = await res.json().catch(() => null);
  return body?.detail ?? body?.title ?? `HTTP ${res.status}`;
}

export async function fetchCustomerMe(viewAsId?: string | null): Promise<CustomerSession | null> {
  const qs = viewAsId
    ? `?optional=true&view_as=${encodeURIComponent(viewAsId)}`
    : '?optional=true';
  const res = await apiFetch(`/api/v1/auth/me${qs}`);
  if (res.status === 401) return null;
  if (!res.ok) throw new Error(await readError(res));
  const data = await res.json();
  if (!data || data.authenticated === false || !data.user_id) return null;
  return data as CustomerSession;
}

export async function fetchViewAsSession(impersonationId: string): Promise<CustomerSession> {
  const res = await apiFetch(`/api/v1/auth/view-as/${encodeURIComponent(impersonationId)}`);
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function customerLogin(
  email: string,
  password: string,
  totpCode?: string
): Promise<CustomerSession> {
  const payload: Record<string, string> = { email, password };
  if (totpCode && totpCode.trim()) {
    payload.totp_code = totpCode.trim();
  }
  const res = await apiFetch('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const raw = await res.text().catch(() => '');
    try {
      const parsed = JSON.parse(raw);
      const err = new Error(parsed.detail || parsed.title || raw || `HTTP ${res.status}`) as Error & {
        code?: string;
      };
      err.code = parsed.code;
      throw err;
    } catch (e) {
      if (e instanceof Error && 'code' in e) throw e;
      throw new Error(raw || `HTTP ${res.status}`);
    }
  }
  return res.json();
}

export async function customerRegister(payload: {
  email: string;
  password: string;
  display_name: string;
  role: 'brand' | 'agency' | 'creator';
  company_name?: string;
  terms_accepted?: boolean;
  age_confirmed_18_plus?: boolean;
}): Promise<CustomerSession> {
  const res = await apiFetch('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function customerLogout(): Promise<void> {
  await apiFetch('/api/v1/auth/logout', { method: 'POST' });
}

export async function submitPublicLead(payload: {
  name: string;
  email: string;
  role: 'brand' | 'agency' | 'creator' | 'other';
  company_or_niche?: string;
  marketing_consent: boolean;
}) {
  const res = await apiFetch('/api/v1/public/leads', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function fetchPublicHelp(params?: {
  category?: string;
  q?: string;
}): Promise<{ items: HelpArticleItem[] }> {
  const sp = new URLSearchParams();
  if (params?.category) sp.set('category', params.category);
  if (params?.q) sp.set('q', params.q);
  const qs = sp.toString() ? `?${sp.toString()}` : '';
  const res = await apiFetch(`/api/v1/public/help${qs}`);
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function voteHelpFeedback(slug: string, helpful: boolean) {
  const res = await apiFetch(`/api/v1/public/help/${encodeURIComponent(slug)}/feedback`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ helpful }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ slug: string; helpful_yes: number; helpful_no: number }>;
}

export async function translateCustomerText(text: string, targetLocale: string) {
  const res = await apiFetch('/api/v1/translate', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text, target_locale: targetLocale }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ translated_text?: string; text?: string }>;
}

export async function fetchBrandBootstrap(workspaceId?: string): Promise<BrandBootstrapResponse> {
  const qs = workspaceId ? `?workspace_id=${encodeURIComponent(workspaceId)}` : '';
  const res = await apiFetch(`/api/v1/brand/bootstrap${qs}`);
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function fetchWorkspaceOverview(workspaceId: string): Promise<WorkspaceOverviewResponse> {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/overview`);
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function fundJobM2(workspaceId: string, jobId: string) {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/jobs/${jobId}/fund-m2`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function fundJobM3(workspaceId: string, jobId: string, payerUserId: string) {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/jobs/${jobId}/fund-m3`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ payer_user_id: payerUserId }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function approveJobAndRelease(
  workspaceId: string,
  jobId: string,
  approvingUserId: string,
  usageAgreementAccepted?: boolean
) {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/jobs/${jobId}/approve`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      approving_user_id: approvingUserId,
      usage_agreement_accepted: usageAgreementAccepted,
    }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    release_id: string;
    job_id: string;
    creator_net_minor: number;
    commission_minor: number;
    currency: string;
    status: string;
  }>;
}

export async function requestJobRevision(
  workspaceId: string,
  jobId: string,
  payload: { items: Array<{ timestamp: string; note: string }>; notes: string }
) {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/jobs/${jobId}/revision`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function openJobDispute(workspaceId: string, jobId: string, reason: string) {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/jobs/${jobId}/dispute`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ reason }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function fetchCampaigns(workspaceId: string): Promise<{ items: CampaignItem[] }> {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/campaigns`);
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export interface CreateCampaignPayload {
  title: string;
  objective: string;
  objectives?: string[];
  target_niche: string;
  budget_per_creator_minor: number;
  currency: string;
  creator_slots: number;
  campaign_type?: string;
  recurring_cycles?: number;
  recurring_monthly_volume?: number;
  product_reference_url?: string;
  visibility?: string;
  payer_type?: string;
  revisions_included?: number;
  usage_rights?: string[];
  usage_rights_term?: string;
  portfolio_policy?: string;
  requires_shipping?: boolean;
  languages?: string[];
  countries?: string[];
  formats?: string[];
  delivery_type?: string;
  required_capabilities?: string[];
  brief_sections?: Record<string, unknown>;
  save_as_draft?: boolean;
  created_by: string;
}

export async function createCampaign(workspaceId: string, payload: CreateCampaignPayload) {
  const createRes = await apiFetch(`/api/v1/workspaces/${workspaceId}/campaigns`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!createRes.ok) throw new Error(await readError(createRes));
  return createRes.json() as Promise<{
    id: string;
    status: string;
    currency: string;
    objective: string;
    objectives: string[];
    creator_slots: number;
    brand_fee_minor: number;
    m1_minor: number;
    m1_plus_fee_minor: number;
    brief_version_no: number;
    brief_sections: Record<string, unknown>;
  }>;
}

export async function createAndPublishCampaign(
  workspaceId: string,
  payload: CreateCampaignPayload
) {
  const created = await createCampaign(workspaceId, payload);

  if (payload.save_as_draft) {
    return created;
  }

  const pubRes = await apiFetch(`/api/v1/workspaces/${workspaceId}/campaigns/${created.id}/publish`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ payer_user_id: payload.created_by }),
  });
  if (!pubRes.ok) throw new Error(await readError(pubRes));
  return pubRes.json() as Promise<{
    campaign_id: string;
    status: string;
    brand_fee_minor?: number;
    m1_minor?: number;
    m1_plus_fee_minor?: number;
    message?: string;
  }>;
}

export async function publishExistingCampaign(
  workspaceId: string,
  campaignId: string,
  payerUserId: string
) {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/campaigns/${campaignId}/publish`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ payer_user_id: payerUserId }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function saveCampaignBrief(
  workspaceId: string,
  campaignId: string,
  sections: Record<string, unknown>
) {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/campaigns/${campaignId}/brief`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sections }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function runBriefQualifier(
  workspaceId: string,
  payload: {
    product_idea: string;
    objective?: string;
    target_niche?: string;
    target_audience?: string;
    brand_name?: string;
    mode?: 'guided' | 'paste' | 'quick';
    usage_rights?: string[];
    claims?: string;
  }
) {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/qualifier`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    labelled_ai: boolean;
    mode?: string;
    completeness_score: number;
    status: string;
    still_missing?: string[];
    reassurance?: string;
    sections: Partial<DynaBriefDraft15> & Record<string, unknown>;
  }>;
}

export async function toggleSaveCreator(workspaceId: string, creatorId: string, note = '') {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/creators/${creatorId}/save`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ note }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ creator_id: string; saved: boolean }>;
}

export async function inviteCreatorToCampaign(
  workspaceId: string,
  campaignId: string,
  creatorId: string,
  note?: string
) {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/campaigns/${campaignId}/invite`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ creator_id: creatorId, note }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function selectApplicationCreator(workspaceId: string, applicationId: string) {
  const res = await apiFetch(
    `/api/v1/workspaces/${workspaceId}/applications/${applicationId}/select`,
    { method: 'POST' }
  );
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ application_id: string; job_id: string; status: string }>;
}

export async function extendAssetRights(
  workspaceId: string,
  assetId: string,
  payload: { rights: string[]; term: string; fee_minor: number }
) {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/assets/${assetId}/extend-rights`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ agreement_id: string; invoice_number: string }>;
}

export async function createAssetPublication(
  workspaceId: string,
  assetId: string,
  payload: {
    platform: string;
    placement: string;
    url?: string;
    external_id?: string;
    published_at: string;
    user_id: string;
  }
) {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/assets/${assetId}/publications`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ id: string }>;
}

export async function recordPublicationResult(
  workspaceId: string,
  publicationId: string,
  payload: {
    placement: string;
    published_at: string;
    as_of_date: string;
    views: number;
    three_second_views: number;
    likes: number;
    shared_organic: boolean;
    user_id: string;
  }
) {
  const res = await apiFetch(
    `/api/v1/workspaces/${workspaceId}/publications/${publicationId}/results`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        result: {
          placement: payload.placement,
          published_at: payload.published_at,
          as_of_date: payload.as_of_date,
          views: payload.views,
          three_second_views: payload.three_second_views,
          likes: payload.likes,
          comments: 20,
          shares: 15,
          saves: 30,
          complete_views: Math.floor(payload.views * 0.25),
          currency: 'EUR',
        },
        shared_organic: payload.shared_organic,
        shared_ads: false,
        user_id: payload.user_id,
      }),
    }
  );
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function sendBrandMessage(workspaceId: string, threadId: string, body: string) {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/threads/${threadId}/messages`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ body }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ message_id: string; body_masked: string; was_masked: boolean }>;
}

export async function openBrandAskDynamisia(
  workspaceId: string,
  question: string,
  applicationId?: string
) {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/threads/ask-dynamisia`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ question, application_id: applicationId }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ thread_id: string; message_id: string }>;
}

export async function updateBrandProfile(workspaceId: string, payload: Record<string, unknown>) {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/brand-profile`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function createBrandGoal(
  workspaceId: string,
  payload: {
    title: string;
    kpi_name: string;
    baseline_value: number;
    target_value: number;
    deadline: string;
  }
) {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/goals`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function addWorkspaceMember(
  workspaceId: string,
  payload: { email: string; display_name?: string; role: string }
) {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/members`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function manageWorkspaceAgency(
  workspaceId: string,
  payload: {
    action: 'connect' | 'revoke';
    agency_name?: string;
    delegation_id?: string;
    role_ceiling?: string;
    can_pay?: boolean;
  }
) {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/agencies`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function createAgencyClient(payload: {
  client_name: string;
  industry?: string;
  country?: string;
  currency?: string;
  can_pay: boolean;
}) {
  const res = await apiFetch('/api/v1/agency/clients', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ workspace_id: string; delegation_id: string }>;
}

export async function fetchCustomerAccount(): Promise<CustomerAccountResponse> {
  const res = await apiFetch('/api/v1/account');
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function updateCustomerAccount(payload: {
  display_name?: string;
  locale?: string;
  display_currency?: string;
  date_format?: string;
  country?: string;
}) {
  const res = await apiFetch('/api/v1/account', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function createSharedSupportTicket(payload: {
  subject: string;
  body?: string;
  priority?: string;
  page_location?: string;
}) {
  const res = await apiFetch('/api/v1/support/tickets', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function replySharedSupportTicket(ticketId: string, body: string) {
  const res = await apiFetch(`/api/v1/support/tickets/${ticketId}/reply`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ body }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function markAllNotificationsRead() {
  const res = await apiFetch('/api/v1/notifications/read-all', { method: 'POST' });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function fetchBrandInsights(workspaceId: string): Promise<BrandInsightsResponse> {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/insights`);
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function fetchWorkspaceResults(workspaceId: string): Promise<WorkspaceResultsResponse> {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/results`);
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function previewCsvImport(workspaceId: string, template: string, csvText: string) {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/results/import/preview`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ template, csv_text: csvText }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    template: string;
    rows_matched: number;
    rows_unmatched: number;
    rows_invalid: number;
  }>;
}

export async function fetchBrandShipping(workspaceId: string): Promise<{ items: BrandShippingItem[] }> {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/shipping`);
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function requestDynaBrief(
  workspaceId: string,
  payload: {
    brand_name: string;
    product?: string;
    website?: string;
    industry?: string;
    objective: string;
    target_niche: string;
    target_audience?: string;
    formats?: string[];
    platforms?: string[];
    length?: string;
    delivery?: string;
    languages?: string[];
    claims?: string;
    rough_idea?: string;
    shipping_required?: boolean;
    variant?: number;
  }
): Promise<DynaBriefDraft15> {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/dyna/brief`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function regenerateDynaBriefSection(
  workspaceId: string,
  payload: {
    section_key: string;
    variant: number;
    brand_name: string;
    product?: string;
    industry?: string;
    objective: string;
    target_niche?: string;
    target_audience?: string;
    formats?: string[];
    platforms?: string[];
    length?: string;
    delivery?: string;
    languages?: string[];
    claims?: string;
    rough_idea?: string;
    shipping_required?: boolean;
  }
): Promise<{ section_key: string; variant: number; value: string | string[]; source: string }> {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/dyna/brief/section`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function fetchCreatorStats(): Promise<CreatorStatsResponse> {
  const res = await apiFetch('/api/v1/creator/stats');
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function fetchCreatorOpportunities(): Promise<{ items: CreatorOpportunityItem[] }> {
  const res = await apiFetch('/api/v1/creator/opportunities');
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function applyToOpportunity(campaignId: string, proposalText: string) {
  const res = await apiFetch(`/api/v1/creator/opportunities/${campaignId}/apply`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ proposal_text: proposalText }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ application_id: string; status: string }>;
}

export async function toggleSaveOpportunity(campaignId: string) {
  const res = await apiFetch(`/api/v1/creator/opportunities/${campaignId}/save`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ campaign_id: string; saved: boolean }>;
}

export interface CreatorUsageRightRate {
  right_kind: string;
  offered: boolean;
  max_term: string;
  term: string;
  amount_minor: number;
  tiers?: { '3m': number; '6m': number; '12m': number; perpetual: number };
  currency: string;
}

export interface CreatorWorkspaceResponse {
  profile: {
    creator_id: string;
    short_name: string;
    legal_first_name?: string;
    legal_surname?: string;
    handle?: string;
    bio: string;
    country: string;
    city?: string;
    region?: string;
    travel_radius_km?: number;
    work_scope?: string;
    languages: string[];
    dialects?: string[];
    niches: string[];
    formats?: string[];
    capabilities?: string[];
    equipment?: string[];
    starting_fee_minor?: number;
    fee_currency?: string;
    turnaround_days?: number;
    skill_level: string;
    availability: 'available' | 'busy' | 'paused';
    max_concurrent_jobs: number;
    portfolio_use_policy: string;
    usage_rights_mode: 'add_on' | 'included';
    verification_status: string;
    payouts_active: boolean;
    payout_schedule?: PayoutSchedule;
    iban_masked?: string;
    revisions_policy_count?: number;
    vetted_for_shipping?: boolean;
    stripe_onboarding_deadline?: string | null;
    stripe_onboarding_expired?: boolean;
    stripe_onboarding_hours_remaining?: number;
    avg_rating?: number | null;
    reviews_count?: number;
    demographic_opt_in?: boolean;
    age_range?: string;
    gender_identity?: string;
    photo_url?: string;
    onboarding_completed?: boolean;
    onboarding_assignment_status?: string;
    has_shipping_address?: boolean;
    shipping_address?: {
      recipient_name: string;
      street_line1: string;
      street_line2?: string;
      city: string;
      postal_code: string;
      country: string;
      phone: string;
    } | null;
    social_links?: Array<{
      id?: string;
      platform: string;
      handle: string;
      url: string;
      follower_count?: number | null;
      verified_by_staff?: boolean;
    }>;
    dyna_stars: number;
  };
  profile_completion?: {
    completed: number;
    total: number;
    percent: number;
    items: Array<{ key: string; done: boolean }>;
  };
  usage_rights_rates: CreatorUsageRightRate[];
  portfolio: Array<{
    id: string;
    title: string;
    niche: string;
    format: string;
    duration_seconds: number;
    visibility: string;
    created_at: string;
  }>;
  saved_opportunity_ids: string[];
  applications: Array<{
    application_id: string;
    campaign_id: string;
    campaign_title: string;
    workspace_name: string;
    target_niche: string;
    proposal_text: string;
    status: string;
    can_withdraw?: boolean;
    expires_at?: string | null;
    created_at: string;
  }>;
  invitations: Array<{
    invitation_id: string;
    campaign_id: string;
    campaign_title: string;
    workspace_name: string;
    target_niche: string;
    creator_receives_minor: number;
    creator_net_rounded_major?: number;
    currency: string;
    fit_note: string;
    status: string;
    expires_at: string | null;
  }>;
  jobs: Array<{
    job_id: string;
    campaign_id: string;
    campaign_title: string;
    workspace_name: string;
    objective: string;
    objectives?: string[];
    target_niche: string;
    brand_fee_minor?: number;
    requires_shipping?: boolean;
    budget_minor: number;
    production_minor?: number;
    commission_minor?: number;
    commission_bps?: number;
    usage_rights_fee_minor: number;
    usage_rights_mode: 'add_on' | 'included';
    creator_net_minor: number;
    creator_net_rounded_major?: number;
    total_net_rounded_major?: number;
    funded_minor?: number;
    currency: string;
    status: string;
    m1_funded: boolean;
    m2_funded: boolean;
    m3_funded: boolean;
    revisions_used: number;
    revisions_included: number;
    delivery_deadline: string | null;
    review_due_at: string | null;
    shipping_task_id?: string | null;
    shipping_status: string | null;
    shipping_carrier: string | null;
    shipping_tracking: string | null;
    shipping_tracking_url?: string | null;
    creator_shipping_opted_in?: boolean;
    creator_shipping_address_confirmed_at?: string | null;
    usage_agreement_creator_accepted_at?: string | null;
    preview_clip_duration_sec?: number;
    brief_sections?: Record<string, unknown>;
    submissions: Array<{
      id: string;
      version_no: number;
      notes: string;
      decision: string | null;
      created_at: string;
    }>;
  }>;
  calendar: Array<{
    id: string;
    note_id?: string;
    diary_item_id?: string;
    kind: string;
    title: string;
    body?: string;
    category?: string;
    prep_minutes?: number;
    due_date: string;
    alert_at?: string;
    alert_completed?: boolean;
    source?: string;
    status: string;
  }>;
  calendar_notes?: CalendarNoteItem[];
  diary_items?: CreatorDiaryItem[];
  diary_theme?: CreatorDiaryTheme;
  performance_uploads?: CreatorPerformanceRow[];
  performance_summary?: CreatorPerformanceSummary;
  opportunities?: CreatorOpportunityItem[];
  social_accounts?: CreatorSocialAccountItem[];
  shared_documents?: DynaBrainItem[];
  brand_reviews?: CreatorBrandReviewItem[];
  threads: Array<{
    thread_id: string;
    kind: 'job' | 'staff_relay' | string;
    is_locked: boolean;
    job_id?: string | null;
    campaign_id?: string | null;
    context_status?: string;
    workspace_name: string;
    subject_title: string;
    messages: Array<{
      id: string;
      sender_name: string;
      sender_role?: 'creator' | 'brand' | 'staff' | string;
      is_me: boolean;
      body: string;
      created_at: string;
    }>;
  }>;
  academy: Array<{
    track_id: string;
    slug: string;
    title: string;
    summary: string;
    lessons_count: number;
    completed_lessons: number;
    stars_reward: number;
    completed: boolean;
  }>;
  challenges: Array<{
    challenge_id: string;
    title: string;
    brief_summary: string;
    niche: string;
    stars_reward: number;
    ends_at: string;
    entered: boolean;
    submission_note: string | null;
  }>;
  goals: Array<{
    goal_id: string;
    title: string;
    metric_label: string;
    current_value: number;
    target_value: number;
    deadline: string;
    status: string;
    notes?: string;
    metric_unit?: string;
    kpi_category?: string;
    checklist?: GoalChecklistItem[];
    history?: CreatorGoalHistoryEntry[];
    recent_delta?: number;
  }>;
  studio_projects: Array<{
    project_id: string;
    title: string;
    hook_script: string;
    pacing_notes: string;
    dyna_feedback: string[];
    status: string;
    updated_at: string;
  }>;
  community_posts: Array<{
    post_id: string;
    category: string;
    post_kind?: 'discussion' | 'poll' | 'question' | 'idea' | string;
    niche_topic?: string;
    hashtags?: string[];
    poll_options?: string[];
    poll_tallies?: number[];
    total_votes?: number;
    my_vote?: number | null;
    contains_link?: boolean;
    link_moderation_status?: string;
    title: string;
    body: string;
    author_name: string;
    created_at: string;
    replies: Array<{
      id: string;
      author_name: string;
      body: string;
      created_at: string;
    }>;
  }>;
  community_groups?: CommunityGroupItem[];
  shop_products: Array<{
    product_id: string;
    seller_name: string;
    is_mine: boolean;
    purchased: boolean;
    title: string;
    category: string;
    description: string;
    price_minor: number;
    currency: string;
    commission_bps: number;
  }>;
  shop_my_purchases: Array<{
    purchase_id: string;
    product_id: string;
    product_title: string;
    seller_name: string;
    amount_minor: number;
    currency: string;
    status: string;
    hold_until: string;
    refundable: boolean;
    created_at: string;
  }>;
  onboarding_submission: {
    topic: string;
    video_filename: string;
    media_url?: string;
    notes: string;
    rubric_score: number | null;
    status: string;
    submitted_at: string;
    reviewed_at: string | null;
  } | null;
  storage_quota?: {
    used_bytes: number;
    limit_bytes: number;
  };
  notifications: Array<{
    id: string;
    code: string;
    title: string;
    body: string;
    deep_link: string | null;
    read: boolean;
    created_at: string;
  }>;
  team_insights?: TeamInsightItem[];
  feature_flags?: FeatureFlags;
  wallet: {
    available_minor: number;
    available_whole_major?: number;
    earned_whole_major?: number;
    expected_whole_major?: number;
    secured_minor?: number;
    pending_approval_minor?: number;
    pending_milestones_minor: number;
    usage_rights_released_minor?: number;
    shop_held_minor: number;
    currency: string;
    payouts_active: boolean;
    payout_schedule?: PayoutSchedule;
    stripe_onboarding_expired?: boolean;
    campaign_releases: Array<{
      release_id: string;
      campaign_title: string;
      gross_production_minor: number;
      usage_rights_minor: number;
      commission_minor: number;
      creator_net_minor: number;
      creator_net_rounded_major?: number;
      currency: string;
      status: string;
      created_at: string;
    }>;
    shop_sales: Array<{
      sale_id: string;
      product_title: string;
      amount_minor: number;
      commission_minor: number;
      seller_net_minor: number;
      currency: string;
      status: string;
      hold_until: string;
      created_at: string;
    }>;
    payout_now_requests?: Array<{
      id: string;
      amount_minor: number;
      currency: string;
      status: string;
      fee_absorbed_by: string;
      requested_at: string;
      settled_at: string | null;
    }>;
    star_log?: Array<{
      id?: string;
      why: string;
      pts: number;
      kind: string;
      created_at?: string;
    }>;
  };
  privacy_access_log: Array<{
    id: string;
    field_group: string;
    reason_code: string;
    created_at: string;
  }>;
  support_tickets: Array<{
    id: string;
    subject: string;
    page_location?: string;
    status: string;
    priority: string;
    first_reply_due_at: string;
    created_at: string;
  }>;
}

export async function fetchCreatorWorkspace(): Promise<CreatorWorkspaceResponse> {
  const res = await apiFetch('/api/v1/creator/workspace');
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function respondCreatorInvitation(
  invitationId: string,
  decision: 'accept' | 'decline'
) {
  const res = await apiFetch(`/api/v1/creator/invitations/${invitationId}/respond`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ decision }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ invitation_id: string; status: string; job_id: string | null }>;
}

export async function confirmCreatorJob(jobId: string) {
  const res = await apiFetch(`/api/v1/creator/jobs/${jobId}/confirm`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ job_id: string; status: string; confirmed: boolean }>;
}

export async function submitCreatorDeliverable(
  jobId: string,
  payload: { notes: string; filename?: string }
) {
  const res = await apiFetch(`/api/v1/creator/jobs/${jobId}/submit`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    submission_id: string;
    version_no: number;
    status: string;
    review_due_at: string;
  }>;
}

export async function openAskDynamisiaRelay(campaignId: string, question: string) {
  const res = await apiFetch('/api/v1/creator/threads/ask-dynamisia', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ campaign_id: campaignId, question }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ thread_id: string; message_id: string; body_masked: string }>;
}

export async function sendCreatorMessage(threadId: string, body: string) {
  const res = await apiFetch(`/api/v1/creator/threads/${threadId}/messages`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ body }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ message_id: string; body_masked: string; was_masked: boolean }>;
}

export async function advanceAcademyTrack(trackId: string) {
  const res = await apiFetch(`/api/v1/creator/academy/${trackId}/progress`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function submitChallengeEntry(challengeId: string, submissionNote: string) {
  const res = await apiFetch(`/api/v1/creator/challenges/${challengeId}/submit`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ submission_note: submissionNote }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function createCreatorGoal(payload: {
  title: string;
  metric_label: string;
  target_value: number;
  deadline: string;
  notes?: string;
  metric_unit?: string;
  kpi_category?: string;
  initial_value?: number;
}) {
  const res = await apiFetch('/api/v1/creator/goals', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    goal_id: string;
    title: string;
    metric_label: string;
    current_value: number;
    target_value: number;
    deadline: string;
    status: string;
    notes: string;
    metric_unit: string;
    kpi_category: string;
    checklist: GoalChecklistItem[];
    history: CreatorGoalHistoryEntry[];
    recent_delta: number;
  }>;
}

export async function saveStudioProject(payload: {
  project_id?: string;
  title: string;
  hook_script: string;
  pacing_notes: string;
}) {
  const res = await apiFetch('/api/v1/creator/studio/projects', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ project_id: string; dyna_feedback: string[] }>;
}

export async function askDynaCreator(prompt: string) {
  const res = await apiFetch('/api/v1/creator/dyna/ask', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ prompt }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ labelled_ai: boolean; answer: string }>;
}

export async function createCommunityPost(payload: {
  category: string;
  title: string;
  body: string;
  post_kind?: 'discussion' | 'poll' | 'question' | 'idea' | string;
  niche_topic?: string;
  hashtags?: string[];
  poll_options?: string[];
}) {
  const res = await apiFetch('/api/v1/creator/community/posts', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    post_id: string;
    post_kind?: string;
    niche_topic?: string;
    hashtags?: string[];
    poll_options?: string[];
    contains_link?: boolean;
    link_moderation_status?: string;
    pending_link_review?: boolean;
  }>;
}

export async function createCommunityReply(postId: string, body: string) {
  const res = await apiFetch(`/api/v1/creator/community/posts/${postId}/replies`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ body }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function createShopProduct(payload: {
  title: string;
  category: string;
  description: string;
  price_minor: number;
  currency: string;
}) {
  const res = await apiFetch('/api/v1/creator/shop/products', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function buyShopProduct(productId: string) {
  const res = await apiFetch(`/api/v1/creator/shop/products/${productId}/buy`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function requestShopPurchaseRefund(purchaseId: string) {
  const res = await apiFetch(`/api/v1/creator/shop/purchases/${purchaseId}/refund`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function updateCreatorProfile(payload: {
  short_name: string;
  bio: string;
  availability: 'available' | 'busy' | 'paused';
  niches: string[];
  languages: string[];
  usage_rights_mode: 'add_on' | 'included';
  rates: Array<{
    right_kind: string;
    offered: boolean;
    max_term: string;
    amount_minor: number;
    tiers?: Record<string, number>;
  }>;
  legal_first_name?: string;
  legal_surname?: string;
  handle?: string;
  country?: string;
  city?: string;
  region?: string;
  formats?: string[];
  capabilities?: string[];
  equipment?: string[];
  starting_fee_minor?: number;
  turnaround_days?: number;
  revisions_policy_count?: number;
  max_concurrent_jobs?: number;
  portfolio_use_policy?: string;
  demographic_opt_in?: boolean;
  age_range?: string;
  gender_identity?: string;
  social_links?: Array<{ platform: string; handle: string; url: string }>;
  social_url?: string;
  social_platform?: string;
  clear_private_social?: boolean;
  shipping_address?: {
    recipient_name: string;
    street_line1: string;
    street_line2?: string;
    city: string;
    postal_code: string;
    country: string;
    phone: string;
  };
}) {
  const res = await apiFetch('/api/v1/creator/profile', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function addCreatorPortfolioItem(payload: {
  title: string;
  niche: string;
  format: string;
  duration_seconds: number;
}) {
  const res = await apiFetch('/api/v1/creator/portfolio', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function submitCreatorOnboarding(payload: {
  topic: string;
  video_filename: string;
  notes: string;
}) {
  const res = await apiFetch('/api/v1/creator/onboarding', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function createCreatorSupportTicket(
  subject: string,
  pageLocation?: string,
  body?: string
) {
  const res = await apiFetch('/api/v1/creator/support/tickets', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ subject, page_location: pageLocation, body }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

// ============================================================================
// v2.1 Auth, Verification, Onboarding, Security, Team Insights & Actions
// ============================================================================

export async function verifyEmailCode(code: string) {
  const res = await apiFetch('/api/v1/auth/verify-email', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ email_verified: boolean; user_id: string }>;
}

export async function resendVerificationCode() {
  const res = await apiFetch('/api/v1/auth/resend-verification', { method: 'POST' });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ status: string; dev_code?: string; verification_hint?: string }>;
}

export async function requestPasswordReset(email: string) {
  const res = await apiFetch('/api/v1/auth/password-reset/request', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ status: string; dev_reset_code?: string }>;
}

export async function confirmPasswordReset(payload: {
  email: string;
  code: string;
  new_password: string;
}) {
  const res = await apiFetch('/api/v1/auth/password-reset/confirm', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ status: string }>;
}

export async function socialSignIn(payload: {
  provider: 'google' | 'linkedin';
  email: string;
  full_name?: string;
  role?: 'brand' | 'agency' | 'creator';
  company_name?: string;
  terms_accepted?: boolean;
  age_confirmed_18_plus?: boolean;
}): Promise<CustomerSession> {
  const res = await apiFetch('/api/v1/auth/social', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function fetchInvitationPreview(token: string) {
  const res = await apiFetch(`/api/v1/invitations/${encodeURIComponent(token)}`);
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    token: string;
    email: string;
    role: string;
    workspace_name: string;
    inviter_name: string;
    expires_at: string;
  }>;
}

export async function acceptInvitation(payload: {
  token: string;
  display_name?: string;
  password?: string;
  terms_accepted?: boolean;
}): Promise<CustomerSession> {
  const res = await apiFetch('/api/v1/invitations/accept', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function submitBrandOnboarding(payload: {
  name?: string;
  website_url?: string;
  industry?: string;
  company_stage?: string;
  country?: string;
  vat_id?: string;
  currency?: string;
}) {
  const res = await apiFetch('/api/v1/onboarding/brand', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function submitAgencyOnboarding(payload: {
  name?: string;
  website?: string;
  team_size?: string;
  typical_clients_band?: string;
  focus_niches?: string[];
  country?: string;
  currency?: string;
}) {
  const res = await apiFetch('/api/v1/onboarding/agency', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function submitCreatorOnboardingProfile(payload: {
  short_name?: string;
  legal_first_name?: string;
  legal_surname?: string;
  handle?: string;
  bio?: string;
  city?: string;
  country?: string;
  languages?: string[];
  niches?: string[];
  formats?: string[];
  capabilities?: string[];
  starting_fee_minor?: number;
  turnaround_days?: number;
  usage_rights_12m_minor?: number;
  payout_schedule?: PayoutSchedule;
  social_links?: Array<{ platform: string; handle: string; url: string }>;
  social_url?: string;
  social_platform?: string;
  clear_private_social?: boolean;
  shipping_address?: {
    recipient_name: string;
    street_line1: string;
    street_line2?: string;
    city: string;
    postal_code: string;
    country: string;
    phone: string;
  };
}) {
  const res = await apiFetch('/api/v1/onboarding/creator', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function changeAccountPassword(currentPassword: string, newPassword: string) {
  const res = await apiFetch('/api/v1/account/password', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function enrollAccount2fa() {
  const res = await apiFetch('/api/v1/account/2fa/enroll', { method: 'POST' });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    pending_verification?: boolean;
    mfa_enrolled: boolean;
    secret_base32?: string;
    otpauth_uri?: string;
    qr_svg_data_uri?: string;
    issuer?: string;
    account_email?: string;
    recovery_codes: string[];
  }>;
}

export async function verifyAccount2fa(code: string) {
  const res = await apiFetch('/api/v1/account/2fa/verify', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ mfa_enrolled: boolean; recovery_codes: string[] }>;
}

export async function disableAccount2fa(code: string) {
  const res = await apiFetch('/api/v1/account/2fa/disable', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function revokeAccountSession(sessionId: string) {
  const res = await apiFetch(`/api/v1/account/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function exportAccountData() {
  const res = await apiFetch('/api/v1/account/export');
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function deleteAccount(confirmation: string) {
  const res = await apiFetch('/api/v1/account/delete', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ confirmation }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function togglePushNotifications(enabled: boolean) {
  const res = await apiFetch('/api/v1/account/notifications/push', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ enabled }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ push_notifications_enabled: boolean }>;
}

export async function createAccessRequest(payload: {
  requested_route: string;
  target_scope?: 'workspace_owner' | 'super_admin';
  workspace_id?: string | null;
  reason?: string;
}) {
  const res = await apiFetch('/api/v1/access-requests', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ request_id: string; status: string }>;
}

export async function ackTeamInsight(insightId: string) {
  const res = await apiFetch(`/api/v1/team-insights/${encodeURIComponent(insightId)}/ack`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function requestAgencyClientBilling(workspaceId: string, note?: string) {
  const res = await apiFetch(
    `/api/v1/agency/clients/${encodeURIComponent(workspaceId)}/request-billing`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ note }),
    }
  );
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function shortlistApplicationCreator(workspaceId: string, applicationId: string) {
  const res = await apiFetch(
    `/api/v1/workspaces/${workspaceId}/applications/${applicationId}/shortlist`,
    { method: 'POST' }
  );
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function declineApplicationCreator(workspaceId: string, applicationId: string) {
  const res = await apiFetch(
    `/api/v1/workspaces/${workspaceId}/applications/${applicationId}/decline`,
    { method: 'POST' }
  );
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function acceptOpportunityOneClick(campaignId: string) {
  const res = await apiFetch(`/api/v1/creator/opportunities/${campaignId}/accept`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ application_id: string; status: string; label: string }>;
}

export async function withdrawCreatorApplication(
  applicationId: string,
  payload: { confirmed: boolean; reason_code?: string } = { confirmed: true }
) {
  const res = await apiFetch(
    `/api/v1/creator/applications/${encodeURIComponent(applicationId)}/withdraw`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        confirmed: payload.confirmed ?? true,
        ...(payload.reason_code ? { reason_code: payload.reason_code } : {}),
      }),
    }
  );
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function updateCreatorPayoutSchedule(schedule: PayoutSchedule) {
  const res = await apiFetch('/api/v1/creator/wallet/payout-schedule', {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ payout_schedule: schedule }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ payout_schedule: PayoutSchedule }>;
}

export async function updateCreatorGoal(goalId: string, payload: Record<string, unknown>) {
  const res = await apiFetch(`/api/v1/creator/goals/${encodeURIComponent(goalId)}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function deleteCreatorGoal(goalId: string) {
  const res = await apiFetch(`/api/v1/creator/goals/${encodeURIComponent(goalId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function deleteCreatorPerformanceRecord(recordId: string) {
  const res = await apiFetch(`/api/v1/creator/performance/${encodeURIComponent(recordId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function updateCommunityPost(
  postId: string,
  payload: { title?: string; body: string }
) {
  const res = await apiFetch(`/api/v1/creator/community/posts/${encodeURIComponent(postId)}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function deleteCommunityPost(postId: string) {
  const res = await apiFetch(`/api/v1/creator/community/posts/${encodeURIComponent(postId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function requestCreatorPayoutNow() {
  const res = await apiFetch('/api/v1/creator/wallet/payout-now', { method: 'POST' });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    request_id: string;
    amount_minor: number;
    currency: string;
    status: string;
    fee_absorbed_by: string;
  }>;
}

export async function confirmCreatorShippingReceived(jobId: string) {
  const res = await apiFetch(`/api/v1/creator/jobs/${jobId}/shipping-received`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function openCreatorJobDispute(jobId: string, reason: string) {
  const res = await apiFetch(`/api/v1/creator/jobs/${jobId}/dispute`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ reason }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function deleteCreatorPortfolioItem(itemId: string) {
  const res = await apiFetch(`/api/v1/creator/portfolio/${itemId}`, { method: 'DELETE' });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

// ============================================================================
// corrections_v3 (2026-12-04) Endpoints: Translation, Umbrella Workspaces,
// Payment Methods, EU VAT/VIES, IBAN, Two-Stage Shipping, Usage Agreements,
// DynaBrain Vault, Calendar Notes, Community Polls/Groups, Goal Checklists,
// Creator Brand Reviews & GDPR Export Requests
// ============================================================================

export async function translateMessage(text: string, targetLang: string) {
  const res = await apiFetch('/api/v1/messages/translate', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text, target_lang: targetLang, target_locale: targetLang }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    translated_text: string;
    original_text: string;
    target_lang: string;
    target_lang_label: string;
    target_locale: string;
    masked_before_translation: boolean;
    original_preserved?: string;
    translated_by: string;
  }>;
}

export async function createWorkspace(payload: {
  name: string;
  currency?: 'EUR' | 'USD' | 'GBP' | string;
  industry?: string;
  website_url?: string;
  country?: string;
}) {
  const res = await apiFetch('/api/v1/workspaces', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    workspace_id: string;
    workspace_name: string;
    currency: string;
    industry?: string;
    website_url?: string;
    role: string;
  }>;
}

export async function addWorkspacePaymentMethod(
  workspaceId: string,
  payload: {
    kind: 'card' | 'bank_account' | 'apple_pay' | 'paypal' | 'sepa_debit' | string;
    brand?: string;
    last4?: string;
    exp?: string;
    label?: string;
    is_default?: boolean;
  }
) {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/payment-methods`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    payment_method: SavedPaymentMethodItem;
    saved_payment_methods: SavedPaymentMethodItem[];
    default_payment_method_type?: string;
  }>;
}

export async function deleteWorkspacePaymentMethod(workspaceId: string, pmId: string) {
  const res = await apiFetch(
    `/api/v1/workspaces/${workspaceId}/payment-methods/${encodeURIComponent(pmId)}`,
    { method: 'DELETE' }
  );
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    deleted_id: string;
    saved_payment_methods: SavedPaymentMethodItem[];
  }>;
}

export async function validateWorkspaceVat(
  workspaceId: string,
  payload: { vat_number: string; country?: string }
) {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/validate-vat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    valid: boolean;
    vat_number: string;
    country_code: string;
    status: 'valid_reverse_charge' | 'valid_local_vat' | 'invalid' | string;
    tax_treatment: string;
    vat_rate_pct: number;
    validated_at: string;
  }>;
}

export async function validateIban(iban: string, workspaceId?: string) {
  const res = await apiFetch('/api/v1/validate-iban', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ iban, workspace_id: workspaceId }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    valid: boolean;
    masked_iban: string;
    country_code: string;
    saved: boolean;
  }>;
}

export async function submitCampaignShippingPickup(
  workspaceId: string,
  campaignId: string,
  payload: {
    pickup_address: string;
    package_weight_grams: number;
    package_dimensions: string;
  }
) {
  const res = await apiFetch(
    `/api/v1/workspaces/${workspaceId}/campaigns/${campaignId}/shipping-pickup`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    }
  );
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    campaign_id: string;
    job_id: string | null;
    shipping_task_id: string | null;
    status: string;
    stage: string;
    pickup_address: string;
    package_weight_grams: number;
    package_dimensions: string;
  }>;
}

export async function acceptBrandUsageAgreement(workspaceId: string, campaignId: string) {
  const res = await apiFetch(
    `/api/v1/workspaces/${workspaceId}/campaigns/${campaignId}/usage-agreement`,
    { method: 'POST' }
  );
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    campaign_id: string;
    accepted: boolean;
    accepted_at: string;
    user_id: string;
    ip: string;
  }>;
}

export async function acceptCreatorUsageAgreement(jobId: string) {
  const res = await apiFetch(`/api/v1/creator/jobs/${jobId}/usage-agreement`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    job_id: string;
    accepted: boolean;
    accepted_at: string;
    user_id: string;
    ip: string;
  }>;
}

export async function submitCreatorShippingConsent(
  jobId: string,
  payload: {
    opted_in: boolean;
    recipient_name: string;
    street_line1: string;
    street_line2?: string;
    city: string;
    postal_code: string;
    country: string;
    phone?: string;
  }
) {
  const res = await apiFetch(`/api/v1/creator/jobs/${jobId}/shipping-consent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    job_id: string;
    opted_in: boolean;
    confirmed_at: string | null;
  }>;
}

export interface CreateDynaBrainPayload {
  item_kind?:
    | 'document'
    | 'link'
    | 'note'
    | 'guideline'
    | 'contact'
    | 'image'
    | 'idea'
    | 'campaign_concept'
    | 'metric'
    | string;
  title: string;
  content_or_url?: string;
  file_name?: string;
  mime_type?: string;
  size_bytes?: number;
  category_niche?: string;
  status?: 'pending' | 'in_review' | 'accepted' | 'ready_for_campaign' | 'archived' | string;
  metrics_summary?: string;
  notes_next_steps?: string;
}

export async function fetchWorkspaceDynaBrain(workspaceId: string) {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/dynabrain`);
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ workspace_id: string; items: DynaBrainItem[] }>;
}

export async function createWorkspaceDynaBrainItem(
  workspaceId: string,
  payload: CreateDynaBrainPayload
) {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/dynabrain`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<DynaBrainItem>;
}

export async function deleteWorkspaceDynaBrainItem(workspaceId: string, itemId: string) {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/dynabrain/${itemId}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ id: string; deleted: boolean }>;
}

export async function fetchCreatorDocuments() {
  const res = await apiFetch('/api/v1/creator/documents');
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ items: DynaBrainItem[] }>;
}

export async function createCreatorDocument(payload: CreateDynaBrainPayload) {
  const res = await apiFetch('/api/v1/creator/documents', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<DynaBrainItem>;
}

export async function deleteCreatorDocument(itemId: string) {
  const res = await apiFetch(`/api/v1/creator/documents/${itemId}`, { method: 'DELETE' });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ id: string; deleted: boolean }>;
}

export async function fetchCalendarNotes(workspaceId?: string) {
  const qs = workspaceId ? `?workspace_id=${encodeURIComponent(workspaceId)}` : '';
  const res = await apiFetch(`/api/v1/calendar/notes${qs}`);
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ items: CalendarNoteItem[] }>;
}

export async function createCalendarNote(payload: {
  entry_date: string;
  title: string;
  body?: string;
  category?: string;
  prep_minutes?: number;
  workspace_id?: string;
}) {
  const res = await apiFetch('/api/v1/calendar/notes', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<CalendarNoteItem>;
}

export async function deleteCalendarNote(noteId: string) {
  const res = await apiFetch(`/api/v1/calendar/notes/${noteId}`, { method: 'DELETE' });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ id: string; deleted: boolean }>;
}

export async function voteCommunityPoll(postId: string, optionIndex: number) {
  const res = await apiFetch(`/api/v1/creator/community/posts/${postId}/vote`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ option_index: optionIndex }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    post_id: string;
    my_vote: number;
    tallies: number[];
    total_votes: number;
  }>;
}

export async function fetchCommunityGroups() {
  const res = await apiFetch('/api/v1/creator/community/groups');
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ items: CommunityGroupItem[] }>;
}

export async function createCommunityGroup(payload: {
  name: string;
  description?: string;
  niche_topic?: string;
  is_public?: boolean;
  screening_question?: string;
  category?: string;
}) {
  const res = await apiFetch('/api/v1/creator/community/groups', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    group_id: string;
    name: string;
    description: string;
    niche_topic: string;
    category: string;
    is_public: boolean;
    invite_code: string;
    screening_question: string;
    is_owner: boolean;
    member_count: number;
    my_membership_status: string;
  }>;
}

export async function joinCommunityGroup(
  groupId: string,
  payload?: { screening_answer?: string; invite_code?: string }
) {
  const res = await apiFetch(`/api/v1/creator/community/groups/${groupId}/join`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload ?? {}),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    group_id: string;
    status: string;
    joined_immediately?: boolean;
  }>;
}

export async function decideCommunityGroupMember(
  groupId: string,
  creatorId: string,
  decision: 'accepted' | 'declined'
) {
  const res = await apiFetch(
    `/api/v1/creator/community/groups/${groupId}/members/${creatorId}`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ decision }),
    }
  );
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ group_id: string; creator_id: string; status: string }>;
}

export async function updateCreatorGoalChecklist(goalId: string, checklist: GoalChecklistItem[]) {
  const res = await apiFetch(`/api/v1/creator/goals/${goalId}/checklist`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ checklist }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ goal_id: string; checklist: GoalChecklistItem[] }>;
}

export async function reviewCreatorOnJob(
  workspaceId: string,
  jobId: string,
  payload: { rating: number; comment: string }
) {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/jobs/${jobId}/review-creator`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    review_id: string;
    job_id: string;
    campaign_id: string;
    creator_id: string;
    rating: number;
    comment: string;
  }>;
}

export async function requestGdprExport(notes?: string) {
  const res = await apiFetch('/api/v1/account/gdpr-export-request', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ notes: notes ?? '' }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    request_id: string;
    request_type: string;
    status: string;
    due_at: string;
    message: string;
  }>;
}

// ============================================================================
// correction_v4 (2026-12-07) Endpoints: Brand Brain State Transitions, Brand Goal
// Checklists, Brand Social Handles, US EIN & Flexible Default Payment, Private
// Creator Diary + Calendar Alerts, Creator KPI Progress History, Creator Social
// Accounts, Community Invite Join & Reporting, and Dynamisia MCP Discovery
// ============================================================================

export async function updateBrandBrainItem(
  workspaceId: string,
  itemId: string,
  payload: {
    action?: 'accept' | string;
    status?: 'pending' | 'in_review' | 'accepted' | 'ready_for_campaign' | 'archived' | string;
    category_niche?: string;
    metrics_summary?: string;
    notes_next_steps?: string;
    title?: string;
    content_or_url?: string;
    item_kind?: string;
  }
) {
  const res = await apiFetch(
    `/api/v1/workspaces/${workspaceId}/dynabrain/${encodeURIComponent(itemId)}`,
    {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    }
  );
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<DynaBrainItem>;
}

export async function updateBrandGoalChecklist(
  workspaceId: string,
  goalId: string,
  payload: {
    checklist?: BrandGoalChecklistItem[];
    current_value?: number;
    status?: 'active' | 'completed' | 'archived' | string;
  }
) {
  const res = await apiFetch(
    `/api/v1/workspaces/${workspaceId}/goals/${encodeURIComponent(goalId)}/checklist`,
    {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    }
  );
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    id: string;
    title: string;
    kpi_name: string;
    baseline_value: number;
    target_value: number;
    current_value: number;
    checklist: BrandGoalChecklistItem[];
    deadline: string;
    status: string;
  }>;
}

export async function saveBrandSocialHandles(
  workspaceId: string,
  socialHandles: BrandSocialHandleItem[]
) {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/social-handles`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ social_handles: socialHandles }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    workspace_id: string;
    social_handles: BrandSocialHandleItem[];
  }>;
}

export async function saveBrandBillingPrefs(
  workspaceId: string,
  payload: {
    ein_number?: string;
    tax_mode?: 'us_ein_pending' | 'us_ein_configured' | 'deferred' | string;
    default_payment_method_type?: 'card' | 'bank_account' | string;
    auto_pay_enabled?: boolean;
  }
) {
  const res = await apiFetch(`/api/v1/workspaces/${workspaceId}/billing-prefs`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    workspace_id: string;
    ein_number: string;
    tax_mode: string;
    default_payment_method_type: string;
    auto_pay_enabled: boolean;
  }>;
}

export async function setDefaultWorkspacePaymentMethod(workspaceId: string, pmId: string) {
  const res = await apiFetch(
    `/api/v1/workspaces/${workspaceId}/payment-methods/${encodeURIComponent(pmId)}/default`,
    { method: 'PATCH' }
  );
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    default_id: string;
    default_payment_method_type: string;
    saved_payment_methods: SavedPaymentMethodItem[];
  }>;
}

export async function listCreatorDiary() {
  const res = await apiFetch('/api/v1/creator/diary');
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    items: CreatorDiaryItem[];
    diary_theme?: CreatorDiaryTheme;
    max_media_bytes: number;
    is_private_vault: boolean;
  }>;
}

export async function createCreatorDiaryItem(payload: {
  item_kind?:
    | 'note'
    | 'post_it'
    | 'idea'
    | 'link'
    | 'screenshot'
    | 'image'
    | 'pdf'
    | 'video'
    | 'audio'
    | 'media'
    | string;
  title: string;
  body?: string;
  color_hex?: string;
  position_order?: number;
  media_url?: string;
  file_name?: string;
  mime_type?: string;
  size_bytes?: number;
  calendar_alert_at?: string | null;
  calendar_category?: string;
}) {
  const res = await apiFetch('/api/v1/creator/diary', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<CreatorDiaryItem>;
}

export async function updateCreatorDiaryItem(
  itemId: string,
  payload: {
    title?: string;
    body?: string;
    item_kind?: string;
    color_hex?: string;
    position_order?: number;
    media_url?: string;
    file_name?: string;
    mime_type?: string;
    size_bytes?: number;
    calendar_alert_at?: string | null;
    clear_calendar_alert?: boolean;
    calendar_category?: string;
    alert_completed?: boolean;
  }
) {
  const res = await apiFetch(`/api/v1/creator/diary/${encodeURIComponent(itemId)}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<CreatorDiaryItem>;
}

export async function deleteCreatorDiaryItem(itemId: string) {
  const res = await apiFetch(`/api/v1/creator/diary/${encodeURIComponent(itemId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ id: string; deleted: boolean }>;
}

export async function updateCreatorGoalProgress(
  goalId: string,
  payload: {
    current_value?: number;
    delta?: number;
    note?: string;
    notes?: string;
    metric_unit?: string;
    kpi_category?: string;
    recorded_at?: string;
    title?: string;
    metric_label?: string;
    target_value?: number;
    checklist?: GoalChecklistItem[];
    status?: 'active' | 'completed' | 'archived' | string;
  }
) {
  const res = await apiFetch(`/api/v1/creator/goals/${encodeURIComponent(goalId)}/progress`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    goal_id: string;
    title: string;
    metric_label: string;
    current_value: number;
    target_value: number;
    deadline: string;
    status: string;
    notes: string;
    metric_unit: string;
    kpi_category: string;
    checklist: GoalChecklistItem[];
    history: CreatorGoalHistoryEntry[];
    recent_delta: number;
  }>;
}

export async function listCreatorSocialAccounts() {
  const res = await apiFetch('/api/v1/creator/social-accounts');
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ items: CreatorSocialAccountItem[] }>;
}

export async function createCreatorSocialAccount(payload: {
  platform: string;
  handle: string;
  profile_url?: string;
  channel_kind?: 'owned' | 'sponsored' | 'brand_collab' | string;
  followers_count?: number | null;
  metrics_json?: Record<string, unknown>;
  notes?: string;
}) {
  const res = await apiFetch('/api/v1/creator/social-accounts', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<CreatorSocialAccountItem>;
}

export async function deleteCreatorSocialAccount(accountId: string) {
  const res = await apiFetch(`/api/v1/creator/social-accounts/${encodeURIComponent(accountId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ id: string; deleted: boolean }>;
}

export async function joinCommunityGroupByInvite(inviteCode: string) {
  const res = await apiFetch('/api/v1/creator/community/groups/join-by-invite', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ invite_code: inviteCode }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    group_id: string;
    name: string;
    is_public: boolean;
    status: string;
    joined_immediately: boolean;
  }>;
}

export async function reportCommunityItem(payload: {
  target_kind: 'post' | 'comment';
  target_id: string;
  reason: string;
  details?: string;
}) {
  const res = await apiFetch('/api/v1/creator/community/report', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    report_id: string;
    target_kind: 'post' | 'comment';
    target_id: string;
    status: string;
  }>;
}

export async function getMcpManifest() {
  const res = await apiFetch('/api/v1/mcp/manifest');
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<McpManifestResponse>;
}

// ============================================================================
// correction_v5 (2026-12-07) Endpoints: Diary Virtual Notebook Theme,
// Creator Performance Data Ingestion, Social Account Update & Enrichment,
// Community Group Visibility Update, and MCP JSON-RPC Tool Calls
// ============================================================================

export async function updateCreatorDiaryTheme(theme: Partial<CreatorDiaryTheme>) {
  const res = await apiFetch('/api/v1/creator/diary/theme', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(theme),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ diary_theme: CreatorDiaryTheme }>;
}

export async function fetchCreatorPerformance() {
  const res = await apiFetch('/api/v1/creator/performance');
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    rows: CreatorPerformanceRow[];
    summary: CreatorPerformanceSummary;
  }>;
}

export async function ingestCreatorPerformance(payload: {
  csv_text?: string;
  rows?: CreatorPerformanceRowInput[];
  source_name?: string;
}) {
  const res = await apiFetch('/api/v1/creator/performance/ingest', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    inserted_count: number;
    inserted_rows: CreatorPerformanceRow[];
    rows: CreatorPerformanceRow[];
    summary: CreatorPerformanceSummary;
    synced_goals: Array<{
      goal_id: string;
      title: string;
      previous_value: number;
      current_value: number;
      delta: number;
      status: string;
    }>;
  }>;
}

export async function updateCreatorSocialAccount(
  accountId: string,
  payload: {
    platform?: string;
    handle?: string;
    profile_url?: string;
    channel_kind?: 'owned' | 'sponsored' | 'brand_collab' | string;
    followers_count?: number | null;
    metrics_json?: Record<string, unknown>;
    notes?: string;
  }
) {
  const res = await apiFetch(`/api/v1/creator/social-accounts/${encodeURIComponent(accountId)}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<CreatorSocialAccountItem>;
}

export async function enrichCreatorSocialAccount(accountId: string) {
  const res = await apiFetch(
    `/api/v1/creator/social-accounts/${encodeURIComponent(accountId)}/enrich`,
    { method: 'POST' }
  );
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<CreatorSocialEnrichResult>;
}

export async function updateCommunityGroup(
  groupId: string,
  payload: {
    is_public?: boolean;
    screening_question?: string;
    name?: string;
    description?: string;
    niche_topic?: string;
    category?: string;
  }
) {
  const res = await apiFetch(`/api/v1/creator/community/groups/${encodeURIComponent(groupId)}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{
    group_id: string;
    name: string;
    description: string;
    niche_topic: string;
    category: string;
    owner_creator_id: string;
    is_owner: boolean;
    is_public: boolean;
    invite_code: string;
    screening_question: string;
    member_count: number;
    my_membership_status: string;
    created_at: string;
  }>;
}

export async function callMcpTool<T = Record<string, unknown>>(
  toolName: string,
  args: Record<string, unknown> = {}
): Promise<McpToolCallResult<T>> {
  const res = await apiFetch('/api/v1/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: Date.now(),
      method: 'tools/call',
      params: {
        name: toolName,
        arguments: args,
      },
    }),
  });
  if (!res.ok) throw new Error(await readError(res));
  const rpc = (await res.json()) as {
    result?: {
      content?: Array<{ type: string; text: string }>;
      structuredContent?: T & { message?: string };
      isError?: boolean;
    };
    error?: { code?: number; message?: string };
  };
  if (rpc.error) {
    throw new Error(rpc.error.message || 'MCP request failed');
  }
  const result = rpc.result ?? {};
  const content = Array.isArray(result.content) ? result.content : [];
  const text = content.map((c) => c.text).join('\n');
  const structuredContent = (result.structuredContent ?? {}) as T & { message?: string };
  if (result.isError) {
    throw new Error(structuredContent.message || text || 'MCP tool call failed');
  }
  return {
    ok: true,
    isError: false,
    text,
    structuredContent: structuredContent as T,
    content,
  };
}
