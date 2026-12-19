import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CanopyIcon } from '@shared/ui/CanopyIcons';
import {
  AccessDeniedView,
  BarChart,
  BrandLogoSquare,
  CHART_PALETTE,
  CanopyFileUploader,
  ComingSoonPill,
  CompactAttachmentChip,
  DonutChart,
  EmptyState,
  EventRow,
  FundingBar,
  FundingExplainer,
  FunnelChart,
  GaugeChart,
  KpiCard,
  LineChart,
  MessageThreadList,
  MilestoneRibbon,
  MilestoneSegmentState,
  NextActionBar,
  NotificationRow,
  PaymentMilestonesBlock,
  PortfolioThumb,
  ProgressRing,
  SmartChips,
  StatusPill,
  UserAvatar,
  VoiceTextArea,
  chartColorAt,
} from '@shared/ui/CanopyPrimitives';
import {
  computeBrandCampaignFeeMinor,
  computeJobPricing,
  formatFriendlyDate,
  formatMoneyMinor,
  formatRelativeDeadline,
  formatRelativeTime,
  humanizeToken,
  isSmallSample,
} from '@shared/lib/format';
import {
  APPROVAL_WORKFLOW_OPTIONS,
  BRIEF_SECTIONS_15,
  CALENDAR_DOW,
  CREATOR_FORMATS,
  RIGHT_KIND_OPTIONS,
  SAMPLE_RESULTS_CSV,
  TIMESTAMP_CHIPS,
} from './copyCatalog';
import {
  AGE_RANGE_OPTIONS,
  BRAND_BRAIN_STATUS_OPTIONS,
  BRAND_CALENDAR_TYPES,
  BRAND_COPY,
  BRAND_OBJECTIVE_OPTIONS,
  BrandCalendarEventType,
  CURRENCY_OPTIONS,
  DYNABRAIN_KIND_OPTIONS,
  EQUIPMENT_FILTER_OPTIONS,
  PLACEMENT_OPTIONS,
  PLATFORM_OPTIONS,
  QUIZ_AUDIENCE_OPTIONS,
  QUIZ_OBJECTIVE_OPTIONS,
  QUIZ_PLATFORM_OPTIONS,
  QUIZ_STYLE_OPTIONS,
  RIGHTS_TERM_OPTIONS,
  ROLE_SELECT_OPTIONS,
  SOCIAL_PLATFORM_OPTIONS,
  STYLE_FILTER_OPTIONS,
  TRANSLATE_LOCALE_OPTIONS,
  TURNAROUND_BUCKETS,
} from './brandParityCopy';
import {
  BrandBootstrapResponse,
  BrandGoalChecklistItem,
  BrandInsightsResponse,
  BrandSocialHandleItem,
  CampaignItem,
  CustomerSession,
  DirectoryCreatorItem,
  DynaBriefDraft15,
  WorkspaceJobItem,
  WorkspaceResultsResponse,
  acceptBrandUsageAgreement,
  addWorkspaceMember,
  approveJobAndRelease,
  callMcpTool,
  createAgencyClient,
  createAndPublishCampaign,
  createAssetPublication,
  createBrandGoal,
  createCalendarNote,
  createWorkspace,
  createWorkspaceDynaBrainItem,
  declineApplicationCreator,
  deleteCalendarNote,
  deleteWorkspaceDynaBrainItem,
  deleteWorkspacePaymentMethod,
  extendAssetRights,
  fundJobM2,
  fundJobM3,
  inviteCreatorToCampaign,
  manageWorkspaceAgency,
  markAllNotificationsRead,
  openBrandAskDynamisia,
  openJobDispute,
  previewCsvImport,
  publishExistingCampaign,
  recordPublicationResult,
  regenerateDynaBriefSection,
  requestAgencyClientBilling,
  requestDynaBrief,
  requestJobRevision,
  reviewCreatorOnJob,
  runBriefQualifier,
  saveBrandBillingPrefs,
  saveBrandSocialHandles,
  saveCampaignBrief,
  selectApplicationCreator,
  sendBrandMessage,
  setDefaultWorkspacePaymentMethod,
  shortlistApplicationCreator,
  submitCampaignShippingPickup,
  togglePushNotifications,
  toggleSaveCreator,
  translateMessage,
  updateBrandBrainItem,
  updateBrandGoalChecklist,
  updateBrandProfile,
  validateIban,
} from './generated/customer-api/client';

interface BrandAgencyWorkspaceProps {
  route: string;
  session: CustomerSession;
  workspaceId: string;
  bootstrap: BrandBootstrapResponse | null;
  insights: BrandInsightsResponse | null;
  resultsData: WorkspaceResultsResponse | null;
  onNavigateHash: (hash: string) => void;
  onSwitchWorkspace: (workspaceId: string) => void;
  onRefresh: () => Promise<void>;
  onBanner: (msg: string | null) => void;
  onError: (msg: string | null) => void;
  onOpenAskDyna?: () => void;
  t: (key: string, vars?: Record<string, string>) => string;
}

type Brief15Map = Record<string, string | string[]>;

interface NormalizedCalEvent {
  id: string;
  type: BrandCalendarEventType;
  title: string;
  subtitle: string;
  dateIso: string;
  campId: string | null;
  href: string;
  done: boolean;
}

function evaluateSmartGoalStatus(g: {
  kpi_name: string;
  baseline_value: number;
  current_value?: number;
  target_value: number;
}): { labelKey: string; tone: 'green' | 'peach' | 'gold' } {
  if (!Number.isFinite(g.target_value) || g.target_value === 0) {
    return { labelKey: 'brand.goal.needs_details', tone: 'gold' };
  }
  const currentVal = typeof g.current_value === 'number' ? g.current_value : g.baseline_value;
  const lowerIsBetter = /cpa|cpl|cost|spend|churn|bounce|revision|time|latency/i.test(g.kpi_name);
  if (lowerIsBetter) {
    return currentVal <= g.target_value
      ? { labelKey: 'brand.goal.on_track', tone: 'green' }
      : { labelKey: 'brand.goal.behind', tone: 'peach' };
  }
  return currentVal >= g.target_value * 0.5
    ? { labelKey: 'brand.goal.on_track', tone: 'green' }
    : { labelKey: 'brand.goal.behind', tone: 'peach' };
}

function computeGoalProgressPct(g: {
  kpi_name: string;
  baseline_value: number;
  current_value?: number;
  target_value: number;
}): number {
  if (!Number.isFinite(g.target_value) || g.target_value <= 0) return 0;
  const currentVal = typeof g.current_value === 'number' ? g.current_value : g.baseline_value;
  const lowerIsBetter = /cpa|cpl|cost|spend|churn|bounce|revision|time|latency/i.test(g.kpi_name);
  if (lowerIsBetter) {
    if (currentVal <= g.target_value) return 100;
    return Math.max(10, Math.min(95, Math.round((g.target_value / Math.max(1, currentVal)) * 100)));
  }
  return Math.max(0, Math.min(100, Math.round((currentVal / Math.max(1, g.target_value)) * 100)));
}

function smartFlagsForGoal(g: {
  title: string;
  kpi_name: string;
  baseline_value: number;
  current_value?: number;
  target_value: number;
  deadline: string;
}): [boolean, boolean, boolean, boolean, boolean] {
  return [
    g.title.trim().length >= 6,
    Boolean(g.kpi_name.trim()) && Number.isFinite(g.target_value) && g.target_value > 0,
    Number.isFinite(g.current_value ?? g.baseline_value),
    Boolean(g.title.trim()),
    Boolean(g.deadline?.trim()),
  ];
}

function extractCampaignObjectives(
  camp: Pick<CampaignItem, 'objective' | 'objectives'>
): string[] {
  if (Array.isArray(camp.objectives) && camp.objectives.length > 0) {
    const clean = camp.objectives.map((o) => String(o).trim()).filter(Boolean);
    if (clean.length > 0) return clean;
  }
  if (camp.objective && camp.objective.trim()) {
    return camp.objective
      .split(/\s*\+\s*/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function formatBriefVal(val: unknown): string {
  if (Array.isArray(val)) return val.map(String).filter((s) => s.trim()).join('\n');
  if (val === null || val === undefined) return '';
  return String(val);
}

function extractBriefSectionFallback(
  briefSec: Record<string, unknown>,
  key: string
): unknown {
  if (briefSec[key] !== undefined && formatBriefVal(briefSec[key]).trim()) {
    return briefSec[key];
  }
  if (key === 'angle') return briefSec.summary ?? briefSec.objective;
  if (key === 'hooks') return briefSec.opening_hooks ?? briefSec.hook_options;
  if (key === 'dont') return briefSec.dos_and_donts ?? briefSec.do_and_dont;
  if (key === 'format') return briefSec.deliverables ?? briefSec.formats;
  if (key === 'value') return briefSec.objective ?? briefSec.objectives;
  if (key === 'checklist') return briefSec.revisions ?? briefSec.usage_rights;
  return undefined;
}

function parseCampaignDetailRoute(cleanRoute: string): { campId: string; tabSeg?: string } | null {
  if (cleanRoute.startsWith('/b/c/')) {
    const parts = cleanRoute.slice('/b/c/'.length).split('/');
    return { campId: parts[0] || '', tabSeg: parts[1] };
  }
  if (cleanRoute.startsWith('/b/camp/')) {
    const parts = cleanRoute.slice('/b/camp/'.length).split('/');
    return { campId: parts[0] || '', tabSeg: parts[1] };
  }
  return null;
}

function isJobPaidOut(status: string): boolean {
  return status === 'paid' || status === 'paid_out' || status === 'completed';
}

function resolveJobMilestoneStates(
  j: WorkspaceJobItem
): [MilestoneSegmentState, MilestoneSegmentState, MilestoneSegmentState] {
  const released = isJobPaidOut(j.status);
  const approved = j.status === 'approved' || released;
  const disputed = j.status === 'disputed' || j.status === 'dispute_open';
  const inReview = j.status === 'submitted_for_review' || j.status === 'revision_requested';
  const s1: MilestoneSegmentState = disputed
    ? 'flag'
    : released
      ? 'done'
      : j.m1_funded
        ? 'held'
        : 'pending';
  const s2: MilestoneSegmentState = disputed
    ? 'flag'
    : released
      ? 'done'
      : j.m2_funded
        ? 'held'
        : j.m1_funded
          ? 'pending'
          : 'not_funded';
  const s3: MilestoneSegmentState = disputed
    ? 'flag'
    : released
      ? 'done'
      : j.m3_funded || approved
        ? 'ready'
        : inReview
          ? 'pending'
          : 'not_funded';
  return [s1, s2, s3];
}

function computeJobFundingAmounts(j: WorkspaceJobItem): {
  fundedMinor: number;
  heldMinor: number;
  paidMinor: number;
} {
  const m1 = Math.floor(j.budget_minor / 3);
  const m2 = Math.floor(j.budget_minor / 3);
  const m3 = Math.max(0, j.budget_minor - m1 - m2);
  const paid = isJobPaidOut(j.status);
  const funded = (j.m1_funded ? m1 : 0) + (j.m2_funded ? m2 : 0) + (j.m3_funded ? m3 : 0);
  if (paid) {
    return { fundedMinor: j.budget_minor, heldMinor: 0, paidMinor: j.budget_minor };
  }
  return { fundedMinor: funded, heldMinor: funded, paidMinor: 0 };
}

function resolveCampaignFunding(
  camp: CampaignItem,
  campJobs: WorkspaceJobItem[]
): {
  states: [MilestoneSegmentState, MilestoneSegmentState, MilestoneSegmentState];
  fundedThirds: 0 | 1 | 2 | 3;
  totalBudgetMinor: number;
  fundedMinor: number;
  heldMinor: number;
  paidMinor: number;
} {
  const totalBudgetMinor =
    campJobs.length > 0
      ? campJobs.reduce((acc, j) => acc + j.budget_minor, 0)
      : camp.budget_per_creator_minor * Math.max(1, camp.creator_slots);

  if (campJobs.length > 0) {
    const anyDisputed = campJobs.some(
      (j) => j.status === 'disputed' || j.status === 'dispute_open'
    );
    const allPaid = campJobs.every((j) => isJobPaidOut(j.status));
    const allM1 = campJobs.every((j) => j.m1_funded) || (camp.funding_stage ?? 0) >= 1;
    const anyM2 = campJobs.some((j) => j.m2_funded) || (camp.funding_stage ?? 0) >= 2;
    const allM3 = campJobs.every((j) => j.m3_funded || j.status === 'approved' || isJobPaidOut(j.status));
    const anyReview = campJobs.some(
      (j) => j.status === 'submitted_for_review' || j.status === 'revision_requested'
    );

    const s1: MilestoneSegmentState = anyDisputed
      ? 'flag'
      : allPaid
        ? 'done'
        : allM1
          ? 'held'
          : 'pending';
    const s2: MilestoneSegmentState = anyDisputed
      ? 'flag'
      : allPaid
        ? 'done'
        : anyM2
          ? 'held'
          : allM1
            ? 'pending'
            : 'not_funded';
    const s3: MilestoneSegmentState = anyDisputed
      ? 'flag'
      : allPaid
        ? 'done'
        : allM3
          ? 'ready'
          : anyReview
            ? 'pending'
            : 'not_funded';

    const sums = campJobs.reduce(
      (acc, j) => {
        const a = computeJobFundingAmounts(j);
        return {
          funded: acc.funded + a.fundedMinor,
          held: acc.held + a.heldMinor,
          paid: acc.paid + a.paidMinor,
        };
      },
      { funded: 0, held: 0, paid: 0 }
    );
    const secured = (s: MilestoneSegmentState) => s === 'held' || s === 'ready' || s === 'done';
    const count = ((secured(s1) ? 1 : 0) + (secured(s2) ? 1 : 0) + (secured(s3) ? 1 : 0)) as
      | 0
      | 1
      | 2
      | 3;
    return {
      states: [s1, s2, s3],
      fundedThirds: count,
      totalBudgetMinor,
      fundedMinor: sums.funded,
      heldMinor: sums.held,
      paidMinor: sums.paid,
    };
  }

  const stage = Math.max(0, Math.min(3, camp.funding_stage ?? (camp.status === 'draft' ? 0 : 1))) as
    | 0
    | 1
    | 2
    | 3;
  const isCompleted = camp.status === 'completed' || camp.status === 'payment_released';
  const s1: MilestoneSegmentState = isCompleted
    ? 'done'
    : stage >= 1
      ? 'held'
      : camp.status === 'draft'
        ? 'not_funded'
        : 'pending';
  const s2: MilestoneSegmentState = isCompleted
    ? 'done'
    : stage >= 2
      ? 'held'
      : stage >= 1
        ? 'pending'
        : 'not_funded';
  const s3: MilestoneSegmentState = isCompleted
    ? 'done'
    : stage >= 3
      ? 'ready'
      : 'not_funded';
  const m1 = Math.floor(totalBudgetMinor / 3);
  const m2 = Math.floor(totalBudgetMinor / 3);
  const m3 = Math.max(0, totalBudgetMinor - m1 - m2);
  const fundedMinor = (stage >= 1 ? m1 : 0) + (stage >= 2 ? m2 : 0) + (stage >= 3 ? m3 : 0);
  return {
    states: [s1, s2, s3],
    fundedThirds: isCompleted ? 3 : stage,
    totalBudgetMinor,
    fundedMinor: isCompleted ? totalBudgetMinor : fundedMinor,
    heldMinor: isCompleted ? 0 : fundedMinor,
    paidMinor: isCompleted ? totalBudgetMinor : 0,
  };
}

function resolveCampaignNextAction(
  camp: CampaignItem,
  campJobs: WorkspaceJobItem[],
  campApps: BrandBootstrapResponse['applications']
): { text: string; href: string; waiting: boolean } {
  if (camp.status === 'draft') {
    return { text: BRAND_COPY.nextPublishDraft, href: `#/b/c/${camp.id}`, waiting: false };
  }
  const reviewJob = campJobs.find((j) => j.status === 'submitted_for_review');
  if (reviewJob) {
    return {
      text: `${BRAND_COPY.nextReviewCut} · ${reviewJob.creator_name}`,
      href: `#/b/review/${reviewJob.job_id}`,
      waiting: false,
    };
  }
  const needM2 = campJobs.find((j) => !j.m2_funded && !isJobPaidOut(j.status));
  if (needM2) {
    return {
      text: `${BRAND_COPY.nextFundM2} · ${needM2.creator_name}`,
      href: `#/b/c/${camp.id}/payments`,
      waiting: false,
    };
  }
  const openApps = campApps.filter(
    (a) => a.status !== 'selected' && a.status !== 'rejected' && a.status !== 'declined'
  );
  if (openApps.length > 0) {
    return {
      text: `${BRAND_COPY.nextSelectCreator} (${openApps.length})`,
      href: `#/b/c/${camp.id}/creators`,
      waiting: false,
    };
  }
  if (camp.status === 'completed' || camp.status === 'payment_released') {
    return { text: BRAND_COPY.nextCompleted, href: `#/b/c/${camp.id}`, waiting: true };
  }
  if (campJobs.length > 0 && campJobs.every((j) => isJobPaidOut(j.status))) {
    return { text: BRAND_COPY.nextCompleted, href: `#/b/c/${camp.id}`, waiting: true };
  }
  if (campJobs.some((j) => j.status === 'revision_requested')) {
    return { text: BRAND_COPY.nextWaitingRevision, href: `#/b/c/${camp.id}/deliverables`, waiting: true };
  }
  if (campJobs.length > 0) {
    return { text: BRAND_COPY.nextInProduction, href: `#/b/c/${camp.id}`, waiting: true };
  }
  if (camp.status === 'pending_dynamisia_review') {
    return { text: BRAND_COPY.nextWaitingReview, href: `#/b/c/${camp.id}`, waiting: true };
  }
  return { text: BRAND_COPY.nextFindCreators, href: `#/b/find?c=${camp.id}`, waiting: false };
}

/** D-59: Plain-English fit reasons from creator profile only. ZERO numeric fit scores. */
function buildCreatorFitReasons(
  cr: DirectoryCreatorItem,
  camp?: CampaignItem | null
): string[] {
  const reasons: string[] = [];
  const campLangs = (camp?.languages ?? []).map((l) => l.toLowerCase());
  const matchedLangs = campLangs.length
    ? cr.languages.filter((l) => campLangs.includes(l.toLowerCase()))
    : cr.languages;
  if (matchedLangs.length > 0) {
    reasons.push(
      `${BRAND_COPY.fitSpeaksPrefix} ${matchedLangs.slice(0, 3).map(humanizeToken).join(', ')}`
    );
  }
  if (camp?.target_niche && cr.niches.some((n) => n.toLowerCase() === camp.target_niche.toLowerCase())) {
    reasons.push(`${BRAND_COPY.fitNichePrefix} ${camp.target_niche}`);
  } else if (cr.niches.length > 0) {
    reasons.push(`${BRAND_COPY.fitNichePrefix} ${cr.niches.slice(0, 2).join(', ')}`);
  }
  if (cr.formats && cr.formats.length > 0) {
    reasons.push(
      `${BRAND_COPY.fitFormatsPrefix} ${cr.formats.slice(0, 2).map(humanizeToken).join(', ')}`
    );
  }
  if (cr.turnaround_days && cr.turnaround_days > 0) {
    reasons.push(`${BRAND_COPY.fitTurnaroundPrefix} ${cr.turnaround_days} ${BRAND_COPY.fitDaysUnit}`);
  } else if (cr.portfolio.length > 0) {
    reasons.push(`${cr.portfolio.length} ${BRAND_COPY.fitPortfolioUnit}`);
  }
  return reasons.slice(0, 4);
}

function normalizeCalendarKind(rawKind: string): BrandCalendarEventType {
  const k = rawKind.toLowerCase();
  if (k.includes('community')) return 'community';
  if (k.includes('challenge')) return 'challenge';
  if (k.includes('onboard') || k.includes('profile') || k.includes('note') || k.includes('prep')) {
    return 'onboarding_profile';
  }
  if (k.includes('fund') || k.includes('pay') || k.includes('invoice') || k.includes('payout')) {
    return 'payout_funding';
  }
  if (k.includes('revision')) return 'revision';
  if (k.includes('review') || k.includes('approv') || k.includes('select') || k.includes('invit')) {
    return 'brand_review';
  }
  if ((k.includes('deliver') && !k.includes('deadline')) || k.includes('launch') || k.includes('submit')) {
    return 'delivery';
  }
  return 'deadline';
}

function toDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Parse calendar date/datetime strings in local wall-clock time when no explicit
 * timezone offset is present, preventing UTC midnight / +1h timezone shifts.
 */
function parseCalendarDateLocal(raw: string): Date {
  const trimmed = (raw || '').trim();
  if (!trimmed) return new Date(NaN);
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnly) {
    return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]), 12, 0, 0);
  }
  const localDateTime = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(trimmed);
  if (localDateTime) {
    return new Date(
      Number(localDateTime[1]),
      Number(localDateTime[2]) - 1,
      Number(localDateTime[3]),
      Number(localDateTime[4]),
      Number(localDateTime[5]),
      Number(localDateTime[6] || '0')
    );
  }
  return new Date(trimmed);
}

/**
 * Deliverable gating (Sections 1 & 2.4, P0):
 * Full unwatermarked playback and master download unlock ONLY after BOTH
 * admin approval AND payment of the 3rd deliverable milestone (and never while
 * `watermarked_preview_only` is true).
 */
function isDeliverableUnlocked(
  job?: WorkspaceJobItem | null,
  asset?: Record<string, unknown> | null
): boolean {
  if (asset) {
    if (asset.watermarked_preview_only === true || asset.unlocked === false) {
      return false;
    }
  }
  if (!job) {
    return Boolean(asset && asset.watermarked_preview_only !== true && asset.unlocked !== false);
  }
  const raw = job as unknown as Record<string, unknown>;
  if (raw.watermarked_preview_only === true) {
    return false;
  }
  const adminApproved =
    job.status === 'approved' ||
    isJobPaidOut(job.status) ||
    raw.admin_approved === true ||
    raw.staff_approved === true;
  const milestone3Paid = Boolean(job.m3_funded) || isJobPaidOut(job.status);
  return adminApproved && milestone3Paid;
}

function buildBrandCalendarEvents(bootstrap: BrandBootstrapResponse): NormalizedCalEvent[] {
  const events: NormalizedCalEvent[] = [];
  const seen: Record<string, boolean> = {};
  const campByTitle: Record<string, string> = {};
  for (const c of bootstrap.campaigns) {
    campByTitle[c.title.toLowerCase()] = c.id;
  }

  for (const ev of bootstrap.calendar) {
    const dt = parseCalendarDateLocal(ev.due_date);
    if (Number.isNaN(dt.getTime())) continue;
    const type = normalizeCalendarKind(ev.category || ev.kind);
    let campId: string | null = null;
    for (const [titleLower, cid] of Object.entries(campByTitle)) {
      if (ev.title.toLowerCase().includes(titleLower)) {
        campId = cid;
        break;
      }
    }
    seen[ev.id] = true;
    events.push({
      id: ev.id,
      type,
      title: ev.title,
      subtitle: humanizeToken(ev.category || ev.kind),
      dateIso: ev.due_date,
      campId,
      href: campId ? `#/b/c/${campId}` : '#/b/campaigns',
      done: ev.status === 'completed' || ev.status === 'paid' || ev.status === 'approved',
    });
  }

  for (const c of bootstrap.campaigns) {
    if (c.status === 'draft') continue;
    const launchIso = c.published_at ?? c.created_at;
    if (launchIso && !seen[`launch-${c.id}`]) {
      events.push({
        id: `launch-${c.id}`,
        type: 'delivery',
        title: `${BRAND_COPY.calTypeLaunch}: ${c.title}`,
        subtitle: BRAND_COPY.calTypeLaunch,
        dateIso: launchIso,
        campId: c.id,
        href: `#/b/c/${c.id}`,
        done: c.status === 'completed',
      });
    }
    if ((c.funding_stage ?? 0) >= 1 && launchIso && !seen[`fund1-${c.id}`]) {
      events.push({
        id: `fund1-${c.id}`,
        type: 'payout_funding',
        title: `${BRAND_COPY.calTypeFunding}: ${c.title}`,
        subtitle: BRAND_COPY.calTypeFunding,
        dateIso: launchIso,
        campId: c.id,
        href: `#/b/c/${c.id}/payments`,
        done: true,
      });
    }
    if (c.delivery_deadline && !seen[`dl-${c.id}`]) {
      events.push({
        id: `dl-${c.id}`,
        type: 'deadline',
        title: `${BRAND_COPY.calTypeDeadline}: ${c.title}`,
        subtitle: BRAND_COPY.calTypeDeadline,
        dateIso: c.delivery_deadline,
        campId: c.id,
        href: `#/b/c/${c.id}`,
        done: c.status === 'completed',
      });
    }
  }

  for (const j of bootstrap.jobs) {
    if (j.review_due_at && !seen[`revdue-${j.job_id}`]) {
      events.push({
        id: `revdue-${j.job_id}`,
        type: 'brand_review',
        title: `${BRAND_COPY.calTypeReview}: ${j.campaign_title}`,
        subtitle: j.creator_name,
        dateIso: j.review_due_at,
        campId: j.campaign_id ?? null,
        href: `#/b/review/${j.job_id}`,
        done: isJobPaidOut(j.status) || j.status === 'approved',
      });
    }
    for (const sub of j.submissions ?? []) {
      if (!seen[`sub-${sub.id}`]) {
        events.push({
          id: `sub-${sub.id}`,
          type: sub.decision === 'approved' ? 'brand_review' : 'delivery',
          title: `${j.creator_name} · ${j.campaign_title}`,
          subtitle: sub.decision === 'approved' ? BRAND_COPY.calTypeApproval : BRAND_COPY.calTypeDelivery,
          dateIso: sub.created_at,
          campId: j.campaign_id ?? null,
          href: `#/b/review/${j.job_id}`,
          done: sub.decision === 'approved',
        });
      }
    }
    for (const rr of j.revision_requests ?? []) {
      if (!seen[`rr-${rr.id}`]) {
        events.push({
          id: `rr-${rr.id}`,
          type: 'revision',
          title: `${BRAND_COPY.calTypeRevision}: ${j.campaign_title}`,
          subtitle: j.creator_name,
          dateIso: rr.created_at,
          campId: j.campaign_id ?? null,
          href: `#/b/review/${j.job_id}`,
          done: isJobPaidOut(j.status),
        });
      }
    }
  }

  for (const note of bootstrap.calendar_notes ?? []) {
    const key = `note-${note.id}`;
    if (seen[key] || seen[note.id]) continue;
    const dt = parseCalendarDateLocal(note.entry_date);
    if (Number.isNaN(dt.getTime())) continue;
    seen[key] = true;
    events.push({
      id: key,
      type: normalizeCalendarKind(note.category || 'onboarding_profile'),
      title: note.title,
      subtitle: note.body || BRAND_COPY.calBlockNotes,
      dateIso: note.entry_date,
      campId: null,
      href: '#/b/calendar',
      done: false,
    });
  }

  return events.sort((a, b) => {
    return parseCalendarDateLocal(a.dateIso).getTime() - parseCalendarDateLocal(b.dateIso).getTime();
  });
}

function normalizeBrandShippingStatus(raw: string | null | undefined): {
  label: string;
  tone: 'gold' | 'blue' | 'green';
} {
  const k = (raw || '').trim().toLowerCase();
  if (k === 'delivered') {
    return { label: BRAND_COPY.shipStatusDelivered, tone: 'green' };
  }
  if (k === 'shipped') {
    return { label: BRAND_COPY.shipStatusShipped, tone: 'blue' };
  }
  if (k === 'shipping' || k === 'in_transit') {
    return { label: BRAND_COPY.shipStatusShipping, tone: 'blue' };
  }
  return { label: BRAND_COPY.shipStatusAwaiting, tone: 'gold' };
}

type NotifCategoryKey = 'campaigns' | 'reviews' | 'filming' | 'deadlines' | 'recommended' | 'billing';

function categorizeBrandNotification(n: {
  code: string;
  title: string;
  body: string;
}): NotifCategoryKey {
  const hay = `${n.code} ${n.title} ${n.body}`.toLowerCase();
  if (/bill|fund|pay|invoice|m1|m2|m3|stripe|vat|iban|budget/.test(hay)) return 'billing';
  if (/review|deliverable|draft|asset|revision|approve|unlock|cut/.test(hay)) return 'reviews';
  if (/film|shoot|ship|deliver|production|package|courier|dhl/.test(hay)) return 'filming';
  if (/deadline|due|overdue|sla|window|expir|72h/.test(hay)) return 'deadlines';
  if (/recommend|suggest|tip|action|profile|setup|next/.test(hay)) return 'recommended';
  return 'campaigns';
}

function isOwnerRole(role: string | null | undefined): boolean {
  return (role || '').trim().toLowerCase() === 'owner';
}

function canManagePaymentsRole(role: string | null | undefined): boolean {
  const r = (role || '').trim().toLowerCase();
  return r === 'owner' || r === 'admin';
}

function canDeleteFilesRole(role: string | null | undefined): boolean {
  const r = (role || '').trim().toLowerCase();
  return r === 'owner' || r === 'admin';
}

function canUploadFilesRole(role: string | null | undefined): boolean {
  const r = (role || '').trim().toLowerCase();
  return (
    r === 'owner' ||
    r === 'admin' ||
    r === 'manager' ||
    r === 'campaign_manager' ||
    r === 'agency_manager'
  );
}

function formatCompactUrlLabel(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (!/^https?:\/\//i.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./i, '');
    const segs = parsed.pathname.split('/').filter(Boolean);
    if (segs.length === 0) return host;
    const tail = segs[0].length <= 22 ? `/${segs[0]}` : '';
    return `${host}${tail}`;
  } catch {
    return trimmed.slice(0, 36);
  }
}

function normalizeSocialProfileHref(
  platform: string,
  handle: string,
  url?: string
): string | null {
  const direct = (url || '').trim();
  if (/^https?:\/\//i.test(direct)) return direct;
  if (direct && /\.[a-z]{2,}/i.test(direct) && !direct.includes(' ')) {
    return `https://${direct}`;
  }
  const h = handle.trim();
  if (/^https?:\/\//i.test(h)) return h;
  const cleanHandle = h.replace(/^@+/, '');
  if (!cleanHandle) return null;
  const p = platform.trim().toLowerCase();
  if (p.includes('website') || p.includes('blog') || p.includes('newsletter')) {
    return /\.[a-z]{2,}/i.test(cleanHandle) ? `https://${cleanHandle}` : null;
  }
  if (p.includes('instagram')) return `https://www.instagram.com/${cleanHandle}/`;
  if (p.includes('tiktok')) return `https://www.tiktok.com/@${cleanHandle}`;
  if (p.includes('youtube')) return `https://www.youtube.com/@${cleanHandle}`;
  if (p.includes('linkedin')) return `https://www.linkedin.com/company/${cleanHandle}`;
  if (p === 'x' || p.includes('twitter')) return `https://x.com/${cleanHandle}`;
  if (p.includes('pinterest')) return `https://www.pinterest.com/${cleanHandle}/`;
  if (p.includes('bluesky')) return `https://bsky.app/profile/${cleanHandle}`;
  return null;
}

interface BrandVideoMetricItem {
  asset_id: string;
  views: number;
  first_hook_pct: number | null;
  second_hook_pct: number | null;
  engagement_rate_pct?: number | null;
}

interface CampaignPricingPreviewResult {
  creator_count: number;
  budget_per_creator_minor: number;
  creator_budget_minor: number;
  platform_fee_minor: number;
  milestone_1_minor: number;
  milestone_2_minor: number;
  milestone_3_minor: number;
  due_now_minor: number;
  future_milestones_minor: number;
  add_on_rights_minor: number;
  total_brand_cost_minor: number;
  creator_fee_pct: number;
  creator_fee_minor: number;
  creator_net_payout_minor: number;
  currency: string;
}

interface WorkspacePaymentMethodRecord {
  id: string;
  method_type?: string;
  kind?: string;
  provider?: string;
  brand?: string;
  label?: string;
  last4?: string;
  exp?: string;
  status?: string;
  is_default?: boolean;
}

interface BrandEnrichmentResult {
  summary: string;
  positioning_draft: string;
  links: Array<{
    platform: string;
    url: string;
    title?: string;
    summary?: string;
    fallback_required?: boolean;
    fallback_reason?: string;
  }>;
  fallback_required?: boolean;
  updated_at?: string;
}

function computeDeterministicCampaignPricing(params: {
  budgetPerCreatorMinor: number;
  creatorCount: number;
  currency: string;
  addOnRightsMinor?: number;
}): CampaignPricingPreviewResult {
  const creatorCount = Math.max(1, Math.floor(params.creatorCount || 1));
  const budgetPerCreatorMinor = Math.max(0, Math.round(params.budgetPerCreatorMinor || 0));
  const creatorBudgetMinor = budgetPerCreatorMinor * creatorCount;
  const platformFeeMinor = computeBrandCampaignFeeMinor(creatorCount);
  const m1Minor = Math.floor(creatorBudgetMinor / 3);
  const m2Minor = Math.floor(creatorBudgetMinor / 3);
  const m3Minor = Math.max(0, creatorBudgetMinor - m1Minor - m2Minor);
  const addOnRightsMinor = Math.max(0, Math.round(params.addOnRightsMinor || 0));
  const dueNowMinor = m1Minor + platformFeeMinor;
  const futureMilestonesMinor = m2Minor + m3Minor;
  const totalBrandCostMinor = creatorBudgetMinor + platformFeeMinor + addOnRightsMinor;
  const creatorFeePct = 15;
  const creatorFeeMinor = Math.round((creatorBudgetMinor * creatorFeePct) / 100);
  const creatorNetPayoutMinor = Math.max(0, creatorBudgetMinor - creatorFeeMinor);
  return {
    creator_count: creatorCount,
    budget_per_creator_minor: budgetPerCreatorMinor,
    creator_budget_minor: creatorBudgetMinor,
    platform_fee_minor: platformFeeMinor,
    milestone_1_minor: m1Minor,
    milestone_2_minor: m2Minor,
    milestone_3_minor: m3Minor,
    due_now_minor: dueNowMinor,
    future_milestones_minor: futureMilestonesMinor,
    add_on_rights_minor: addOnRightsMinor,
    total_brand_cost_minor: totalBrandCostMinor,
    creator_fee_pct: creatorFeePct,
    creator_fee_minor: creatorFeeMinor,
    creator_net_payout_minor: creatorNetPayoutMinor,
    currency: params.currency || 'EUR',
  };
}

function postBrandTelemetryEvent(payload: {
  user_id: string;
  workspace_id: string;
  event_name: string;
  route: string;
  target_element?: string;
  duration_ms?: number;
  metadata?: Record<string, unknown>;
}) {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return;
  const activeLocale = window.localStorage.getItem('dyna_ui_locale')?.trim().toLowerCase() || 'en';
  const activeCurrency =
    window.localStorage.getItem('dyna_display_currency')?.trim().toUpperCase() || 'EUR';
  const body = JSON.stringify({
    user_id: payload.user_id,
    role: 'brand',
    workspace_id: payload.workspace_id,
    entity_type: 'brand',
    entity_id: payload.workspace_id,
    event_name: payload.event_name,
    route: payload.route,
    target_element: payload.target_element ?? '',
    duration_ms: payload.duration_ms ?? 0,
    metadata: {
      locale: activeLocale,
      display_currency: activeCurrency,
      ...(payload.metadata ?? {}),
    },
    timestamp: new Date().toISOString(),
  });
  try {
    void fetch('/api/v1/telemetry/events', {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // non-blocking telemetry
  }
}

const SHORT_GREETING_TRANSLATIONS: Record<string, Record<string, string>> = {
  hi: { pt: 'Olá', es: 'Hola', fr: 'Salut', de: 'Hallo', it: 'Ciao', en: 'Hi' },
  hello: { pt: 'Olá', es: 'Hola', fr: 'Bonjour', de: 'Hallo', it: 'Ciao', en: 'Hello' },
  hey: { pt: 'Oi', es: 'Hola', fr: 'Coucou', de: 'Hey', it: 'Ehi', en: 'Hey' },
  thanks: { pt: 'Obrigado', es: 'Gracias', fr: 'Merci', de: 'Danke', it: 'Grazie', en: 'Thanks' },
  'thank you': {
    pt: 'Obrigado',
    es: 'Muchas gracias',
    fr: 'Merci beaucoup',
    de: 'Vielen Dank',
    it: 'Grazie mille',
    en: 'Thank you',
  },
  olá: { en: 'Hi', es: 'Hola', fr: 'Bonjour', de: 'Hallo', it: 'Ciao', pt: 'Olá' },
  ola: { en: 'Hi', es: 'Hola', fr: 'Bonjour', de: 'Hallo', it: 'Ciao', pt: 'Olá' },
  obrigado: { en: 'Thank you', es: 'Gracias', fr: 'Merci', de: 'Danke', it: 'Grazie', pt: 'Obrigado' },
  hola: { en: 'Hi', pt: 'Olá', fr: 'Bonjour', de: 'Hallo', it: 'Ciao', es: 'Hola' },
  yes: { pt: 'Sim', es: 'Sí', fr: 'Oui', de: 'Ja', it: 'Sì', en: 'Yes' },
  no: { pt: 'Não', es: 'No', fr: 'Non', de: 'Nein', it: 'No', en: 'No' },
};

function translateShortGreetingFallback(text: string, targetLang: string): string | null {
  const normalized = text.trim().replace(/[!.,?]+$/g, '').toLowerCase();
  const entry = SHORT_GREETING_TRANSLATIONS[normalized];
  if (!entry) return null;
  const translated = entry[targetLang.toLowerCase()];
  if (!translated) return null;
  const punct = text.trim().match(/[!.,?]+$/)?.[0] ?? '';
  return `${translated}${punct}`;
}

function formatCompactFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function parseMessageBodyAndAttachments(body: string): {
  cleanBody: string;
  attachments: Array<{ filename: string; url?: string }>;
} {
  const attachments: Array<{ filename: string; url?: string }> = [];
  const regex = /\[(?:Attachment|Attached|File)\s*:\s*([^\]|()]+?)(?:\s*(?:\||\(|\s-\s)\s*(https?:\/\/[^\]\s)]+)\)?\s*)?\]/gi;
  const cleanBody = body
    .replace(regex, (_match, rawName: string, rawUrl?: string) => {
      const filename = String(rawName || '').trim();
      const url = rawUrl ? String(rawUrl).trim() : undefined;
      if (filename) {
        attachments.push({ filename, url });
      }
      return '';
    })
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return { cleanBody, attachments };
}

export function BrandAgencyWorkspace({
  route,
  session,
  workspaceId,
  bootstrap,
  insights,
  resultsData,
  onNavigateHash,
  onSwitchWorkspace,
  onRefresh,
  onBanner,
  onError,
  onOpenAskDyna,
  t,
}: BrandAgencyWorkspaceProps) {
  const [rawPath, rawQuery] = route.split('?');
  const cleanRoute = rawPath || '/b/dash';

  // Calendar state + custom notes form (`corrections_v3` Section 9)
  const [calView, setCalView] = useState('month' as 'month' | 'week');
  const [calAnchorIso, setCalAnchorIso] = useState(() => {
    return new Date().toISOString();
  });
  const [calCampFilter, setCalCampFilter] = useState('');
  const [calActiveTypes, setCalActiveTypes] = useState(() => {
    return BRAND_CALENDAR_TYPES.map((item) => {
      return item.type;
    });
  });
  const [calNoteDate, setCalNoteDate] = useState(() => {
    return toDayKey(new Date());
  });
  const [calNoteTitle, setCalNoteTitle] = useState('');
  const [calNoteBody, setCalNoteBody] = useState('');
  const [calNotePrep, setCalNotePrep] = useState(30);

  // Campaigns filter (`All`, `Active`, `Drafts`, `Due`, `Recurring`)
  const [campFilter, setCampFilter] = useState('all');

  // Agency clients filter (`Y1`)
  const [clientFilter, setClientFilter] = useState(
    'all' as 'all' | 'needs_action' | 'brand_owned' | 'agency_created'
  );

  // 7-Step Campaign Wizard state: clean-slate empty initialization (`corrections_v3` Sections 1, 3, 4)
  const [wizStep, setWizStep] = useState(1);
  const [wizTitle, setWizTitle] = useState('');
  const [wizCurrency, setWizCurrency] = useState('EUR' as 'EUR' | 'USD' | 'GBP');
  const [wizCurrencyTouched, setWizCurrencyTouched] = useState(false);
  const [wizType, setWizType] = useState('one_time');
  const [wizCycles, setWizCycles] = useState(3);
  const [wizMonthlyVolume, setWizMonthlyVolume] = useState(1);
  const [wizObjectives, setWizObjectives] = useState([BRAND_OBJECTIVE_OPTIONS[1]] as string[]);
  const [wizCustomObjective, setWizCustomObjective] = useState('');
  const [wizNiche, setWizNiche] = useState('');
  const [wizAudience, setWizAudience] = useState('');
  const [wizLanguages, setWizLanguages] = useState('');
  const [wizFormats, setWizFormats] = useState([] as string[]);
  const [wizPlatforms, setWizPlatforms] = useState(['TikTok', 'Instagram Reels'] as string[]);
  const [wizDelivery, setWizDelivery] = useState('both' as 'edited' | 'raw' | 'both');
  const [wizShipping, setWizShipping] = useState(false);
  const [wizProductUrl, setWizProductUrl] = useState('');
  const [wizRevisions, setWizRevisions] = useState(1);
  const [wizRoughIdea, setWizRoughIdea] = useState('');
  const [wizBrief15, setWizBrief15] = useState({} as Brief15Map);
  const [wizBriefBusy, setWizBriefBusy] = useState(false);
  const [wizBriefError, setWizBriefError] = useState<{
    status?: number;
    message: string;
    retryable: boolean;
  } | null>(null);
  const [wizDynaBrainIds, setWizDynaBrainIds] = useState([] as string[]);
  const [wizVariantBySec, setWizVariantBySec] = useState({} as { [key: string]: number });
  const [wizSlots, setWizSlots] = useState(1);
  const [wizVis, setWizVis] = useState('public');
  const [wizBudgetEur, setWizBudgetEur] = useState(300);
  const [wizRightsEur, setWizRightsEur] = useState(20);
  const [wizRightsMode, setWizRightsMode] = useState('add_on' as 'add_on' | 'included');
  const [wizRights, setWizRights] = useState(['organic_social', 'paid_social'] as string[]);
  const [wizRightsTerm, setWizRightsTerm] = useState('12m');
  const [wizPortPolicy, setWizPortPolicy] = useState('allowed');

  // Interactive Quiz-based Brief Qualifier state (`corrections_v3` Section 3): clean slate
  const [qualMode, setQualMode] = useState('guided' as 'guided' | 'paste' | 'quick');
  const [qualObjectives, setQualObjectives] = useState([] as string[]);
  const [qualStyles, setQualStyles] = useState([] as string[]);
  const [qualPlatforms, setQualPlatforms] = useState([] as string[]);
  const [qualAudiences, setQualAudiences] = useState([] as string[]);
  const [qualTurnaround, setQualTurnaround] = useState('');
  const [qualRequiresShipping, setQualRequiresShipping] = useState(false);
  const [qualProductUrl, setQualProductUrl] = useState('');
  const [qualDynaBrainIds, setQualDynaBrainIds] = useState([] as string[]);
  const [qualIdea, setQualIdea] = useState('');
  const [qualAudience, setQualAudience] = useState('');
  const [qualScore, setQualScore] = useState(null as number | null);
  const [qualMissing, setQualMissing] = useState([] as string[]);
  const [qualSections, setQualSections] = useState<Partial<DynaBriefDraft15> | null>(() => {
    return null;
  });

  // Campaign Detail 7-tab state
  const [detailTab, setDetailTab] = useState('overview');
  const [editBriefMap, setEditBriefMap] = useState<Record<string, Brief15Map>>({});
  const [pubPlatform, setPubPlatform] = useState('tiktok');
  const [pubPlacement, setPubPlacement] = useState('organic');
  const [pubUrl, setPubUrl] = useState('');
  const [pubViews, setPubViews] = useState(0);
  const [pub3s, setPub3s] = useState(0);
  const [pubLikes, setPubLikes] = useState(0);
  const [csvText, setCsvText] = useState(SAMPLE_RESULTS_CSV);
  const [csvMatched, setCsvMatched] = useState<number | null>(null);

  // Review Player, Usage Agreement Audit Log & Creator Review state (`corrections_v3` Sections 5 & 8)
  const [tsItems, setTsItems] = useState<Array<{ timestamp: string; note: string }>>([]);
  const [revNotes, setRevNotes] = useState('');
  const [disputeReason, setDisputeReason] = useState('');
  const [usageAuditByCamp, setUsageAuditByCamp] = useState<
    Record<string, { accepted_at: string; ip: string }>
  >({});
  const [reviewRatingByJob, setReviewRatingByJob] = useState<Record<string, number>>({});
  const [reviewCommentByJob, setReviewCommentByJob] = useState<Record<string, string>>({});
  const [reviewSubmittedByJob, setReviewSubmittedByJob] = useState<Record<string, boolean>>({});

  // Two-stage Shipping Stage 2 pickup form state (`corrections_v3` Sections 3 & 8)
  const [pickupAddrByCamp, setPickupAddrByCamp] = useState<Record<string, string>>({});
  const [pickupWeightByCamp, setPickupWeightByCamp] = useState<Record<string, string>>({});
  const [pickupDimsByCamp, setPickupDimsByCamp] = useState<Record<string, string>>({});

  // Find Creators exact filter sidebar state (`corrections_v3` Section 7)
  const [filterQuery, setFilterQuery] = useState('');
  const [filterNiche, setFilterNiche] = useState('');
  const [filterLang, setFilterLang] = useState('');
  const [filterEquipment, setFilterEquipment] = useState('');
  const [filterStyle, setFilterStyle] = useState('');
  const [filterHasDemo, setFilterHasDemo] = useState(false);
  const [filterAvailableNow, setFilterAvailableNow] = useState(false);
  const [filterTurnaround, setFilterTurnaround] = useState('');
  const [filterBudgetMin, setFilterBudgetMin] = useState('');
  const [filterBudgetMax, setFilterBudgetMax] = useState('');
  const [filterTrackRecord, setFilterTrackRecord] = useState('');
  const [filterProfile80, setFilterProfile80] = useState(false);
  const [filterAgeRange, setFilterAgeRange] = useState('');
  const [creatorSortBy, setCreatorSortBy] = useState('match_score');
  const [inviteCampId, setInviteCampId] = useState('');

  // Extend Rights state
  const [extTerm, setExtTerm] = useState('12m');
  const [extFeeEur] = useState(120);

  // Messages state (correction_v5: auto-scroll viewport, compact attachments & graceful per-message translation errors)
  const [selectedThreadId, setSelectedThreadId] = useState('');
  const [draftMsg, setDraftMsg] = useState('');
  const [msgAttachFile, setMsgAttachFile] = useState('');
  const [msgAttachMeta, setMsgAttachMeta] = useState<{
    name: string;
    url: string;
    mimeType: string;
    sizeLabel: string;
  } | null>(null);
  const [sentAttachPreviews, setSentAttachPreviews] = useState<
    Record<string, { url: string; mimeType: string; sizeLabel: string }>
  >({});
  const [translateTargetLocale, setTranslateTargetLocale] = useState(() => {
    if (typeof window !== 'undefined') {
      const stored = window.localStorage.getItem('dyna_ui_locale')?.trim().toLowerCase();
      if (stored && ['en', 'pt', 'es', 'fr', 'de', 'it'].includes(stored)) return stored;
    }
    return 'pt';
  });
  const [relayQuestion, setRelayQuestion] = useState('');
  const [translatedMap, setTranslatedMap] = useState<
    Record<string, { text: string; lang: string; langLabel: string }>
  >({});
  const [showOrigMap, setShowOrigMap] = useState<Record<string, boolean>>({});
  const [translateErrMap, setTranslateErrMap] = useState<Record<string, string | null>>({});
  const [translatingMsgId, setTranslatingMsgId] = useState<string | null>(null);

  // Brand Campaign Brief on-demand translation state (correction_v5)
  const [briefTranslateLocale, setBriefTranslateLocale] = useState('en');
  const [briefTranslatedMap, setBriefTranslatedMap] = useState<
    Record<string, { text: string; lang: string; langLabel: string }>
  >({});
  const [briefShowOrigMap, setBriefShowOrigMap] = useState<Record<string, boolean>>({});
  const [briefTranslateErrMap, setBriefTranslateErrMap] = useState<Record<string, string | null>>(
    {}
  );
  const [briefTranslatingId, setBriefTranslatingId] = useState<string | null>(null);

  // Settings, Brand Profile, Brand Brain, Multi-Workspace, Saved Payment Methods & US EIN Preferences state
  const [bpName, setBpName] = useState('');
  const [bpIndustry, setBpIndustry] = useState('');
  const [bpCurrency, setBpCurrency] = useState<'EUR' | 'USD' | 'GBP'>('EUR');
  const [bpWebsite, setBpWebsite] = useState('');
  const [bpLinkedin, setBpLinkedin] = useState('');
  const [bpDescription, setBpDescription] = useState('');
  const [bpTone, setBpTone] = useState('');
  const [bpDiff, setBpDiff] = useState('');
  const [bpGuide, setBpGuide] = useState('');
  const [bpPositioning, setBpPositioning] = useState('');
  const [bpBudgetEur, setBpBudgetEur] = useState(2400);
  const [bpWorkflow, setBpWorkflow] = useState('single_approver');
  const [bpEntity, setBpEntity] = useState('');
  const [bpBillingAddr, setBpBillingAddr] = useState('');
  const [bpEin, setBpEin] = useState('');
  const [bpTaxMode, setBpTaxMode] = useState<'us_ein_pending' | 'us_ein_configured' | 'deferred'>(
    'us_ein_pending'
  );
  const [bpDefaultPmType, setBpDefaultPmType] = useState<'card' | 'bank_account'>('card');
  const [bpAutoPay, setBpAutoPay] = useState(true);

  // Brand Social Media Handles form (correction_v4: Instagram, TikTok, YouTube, LinkedIn, X, BlueSky, Pinterest, Custom)
  const [socialPlatform, setSocialPlatform] = useState('Instagram');
  const [socialCustomPlatform, setSocialCustomPlatform] = useState('');
  const [socialHandle, setSocialHandle] = useState('');
  const [socialUrl, setSocialUrl] = useState('');
  const [socialNotes, setSocialNotes] = useState('');
  const [editingSocialIdx, setEditingSocialIdx] = useState<number | null>(null);

  // Brand Brain low-density dashboard, collapsible side drawer & Canva MCP import (correction_v5)
  const [brainSectionTab, setBrainSectionTab] = useState<'overview' | 'concepts' | 'mcp'>('overview');
  const [brainAnalyticsOpen, setBrainAnalyticsOpen] = useState(false);
  const [brainMcpModalOpen, setBrainMcpModalOpen] = useState(false);
  const [brainMcpBusy, setBrainMcpBusy] = useState(false);
  const [brainMcpOutput, setBrainMcpOutput] = useState<string | null>(null);
  const [brainMcpWriteTitle, setBrainMcpWriteTitle] = useState('');
  const [brainMcpWriteNotes, setBrainMcpWriteNotes] = useState('');
  const [enrichmentResult, setEnrichmentResult] = useState<BrandEnrichmentResult | null>(null);
  const [enrichmentBusy, setEnrichmentBusy] = useState(false);
  const [manualFallbackOpen, setManualFallbackOpen] = useState(false);
  const [manualFallbackUrl, setManualFallbackUrl] = useState('');
  const [manualFallbackText, setManualFallbackText] = useState('');
  const [manualFallbackFileName, setManualFallbackFileName] = useState('');
  const [manualFallbackFileMime, setManualFallbackFileMime] = useState('');
  const [manualFallbackFileExcerpt, setManualFallbackFileExcerpt] = useState('');
  const [manualFallbackBusy, setManualFallbackBusy] = useState(false);
  const [stripeSetupOpen, setStripeSetupOpen] = useState(false);
  const [stripeCardLabel, setStripeCardLabel] = useState('');
  const [stripeSetupBusy, setStripeSetupBusy] = useState(false);
  const [stripeSetupResult, setStripeSetupResult] = useState<{
    setup_intent_id?: string;
    client_secret?: string;
    checkout_url?: string;
  } | null>(null);
  const [reportNoteBusy, setReportNoteBusy] = useState(false);
  const positioningUserEditedRef = useRef(false);
  const [videoMetricsByAsset, setVideoMetricsByAsset] = useState<
    Record<string, BrandVideoMetricItem>
  >({});
  const [workspacePaymentMethodsApi, setWorkspacePaymentMethodsApi] = useState<
    WorkspacePaymentMethodRecord[] | null
  >(null);
  const [paymentGateWarning, setPaymentGateWarning] = useState<string | null>(null);
  const [pricingPreviewApi, setPricingPreviewApi] = useState<CampaignPricingPreviewResult | null>(
    null
  );
  const [qualIncludeBrainSummary, setQualIncludeBrainSummary] = useState(true);

  const [brainDrawerOpen, setBrainDrawerOpen] = useState(false);
  const [brainDrawerTab, setBrainDrawerTab] = useState<'add' | 'canva'>('add');
  const [brainViewMode, setBrainViewMode] = useState<'cards' | 'table'>('cards');
  const [canvaTitle, setCanvaTitle] = useState('');
  const [canvaUrl, setCanvaUrl] = useState('');
  const [canvaNiche, setCanvaNiche] = useState('');
  const [canvaNotes, setCanvaNotes] = useState('');
  const [canvaBusy, setCanvaBusy] = useState(false);
  const [dbKind, setDbKind] = useState('idea');
  const [dbTitle, setDbTitle] = useState('');
  const [dbCategoryNiche, setDbCategoryNiche] = useState('');
  const [dbStatus, setDbStatus] = useState('pending');
  const [dbMetrics, setDbMetrics] = useState('');
  const [dbNotes, setDbNotes] = useState('');
  const [dbContent, setDbContent] = useState('');
  const [dbFileName, setDbFileName] = useState('');
  const [dbMime, setDbMime] = useState('');
  const [dbSize, setDbSize] = useState(0);
  const [brainSearch, setBrainSearch] = useState('');
  const [brainStatusFilter, setBrainStatusFilter] = useState('all');
  const [brainNicheFilter, setBrainNicheFilter] = useState('all');
  const [brainSort, setBrainSort] = useState<'newest' | 'status' | 'title' | 'niche'>('newest');
  const [brainCols, setBrainCols] = useState({
    niche: true,
    metrics: true,
    notes: true,
  });

  // Umbrella Create Workspace form
  const [newWsName, setNewWsName] = useState('');
  const [newWsCurrency, setNewWsCurrency] = useState<'EUR' | 'USD' | 'GBP'>('EUR');
  const [newWsIndustry, setNewWsIndustry] = useState('');

  // Unified Goals, KPIs & Budgets form + interactive checklist & current value drafts (correction_v4)
  const [goalTitle, setGoalTitle] = useState('');
  const [goalKpi, setGoalKpi] = useState('');
  const [goalTarget, setGoalTarget] = useState(8);
  const [goalDeadline, setGoalDeadline] = useState('2027-02-28');
  const [goalAssignedById, setGoalAssignedById] = useState<Record<string, string>>({});
  const [goalCurrentDraft, setGoalCurrentDraft] = useState<Record<string, string>>({});
  const [goalStatusDraft, setGoalStatusDraft] = useState<Record<string, string>>({});
  const [goalNewTaskDraft, setGoalNewTaskDraft] = useState<Record<string, string>>({});

  // Optional IBAN checksum validation result
  const [ibanInput, setIbanInput] = useState('');
  const [ibanResult, setIbanResult] = useState<{
    valid: boolean;
    masked_iban: string;
    country_code: string;
    saved: boolean;
  } | null>(null);

  const [memEmail, setMemEmail] = useState('');
  const [memRole, setMemRole] = useState('manager');
  const [connectAgencyName, setConnectAgencyName] = useState('');
  const [connectCanPay, setConnectCanPay] = useState(false);

  const [newClientName, setNewClientName] = useState('');
  const [newClientInd, setNewClientInd] = useState('');
  const [newClientCanPay, setNewClientCanPay] = useState(true);
  const [pushOn, setPushOn] = useState(false);

  // Sync query parameters & sub-tabs cleanly from hash route
  useEffect(() => {
    const sp = new URLSearchParams(rawQuery ?? '');
    if (cleanRoute === '/b/campaigns') {
      const f = sp.get('f');
      if (f) {
        const mapped =
          f === 'review' || f === 'due'
            ? 'due'
            : f === 'draft' || f === 'drafts'
              ? 'drafts'
              : f === 'recurring'
                ? 'recurring'
                : f === 'active'
                  ? 'active'
                  : 'all';
        setCampFilter(mapped);
      }
    }
    if (cleanRoute === '/b/calendar') {
      const v = sp.get('v');
      if (v === 'week' || v === 'month') {
        setCalView(v);
      }
    }
    if (cleanRoute === '/b/find' || cleanRoute.startsWith('/creator/')) {
      const c = sp.get('c');
      if (c) setInviteCampId(c);
    }
    if (cleanRoute === '/b/messages') {
      const tid = sp.get('t');
      if (tid) setSelectedThreadId(tid);
    }
    const campParsed = parseCampaignDetailRoute(cleanRoute);
    if (campParsed?.tabSeg) {
      const tabSeg = campParsed.tabSeg;
      if (
        ['overview', 'brief', 'creators', 'deliverables', 'payments', 'results', 'activity'].includes(
          tabSeg
        )
      ) {
        setDetailTab(tabSeg);
      }
    }
  }, [cleanRoute, rawQuery]);

  useEffect(() => {
    if (!bootstrap) return;
    if (bootstrap.workspace) {
      setBpName(bootstrap.workspace.name);
      setBpIndustry(bootstrap.workspace.industry);
      const wsCurr = (bootstrap.workspace.currency || 'EUR').toUpperCase();
      if (wsCurr === 'EUR' || wsCurr === 'USD' || wsCurr === 'GBP') {
        setBpCurrency(wsCurr);
        if (!wizCurrencyTouched) {
          setWizCurrency(wsCurr);
        }
      }
    }
    if (bootstrap.brand_profile) {
      setBpWebsite(bootstrap.brand_profile.website);
      setBpLinkedin(bootstrap.brand_profile.linkedin_url);
      setBpDescription(bootstrap.brand_profile.description);
      setBpTone(bootstrap.brand_profile.tone_of_voice);
      setBpDiff(bootstrap.brand_profile.differentiator);
      setBpGuide(bootstrap.brand_profile.guidelines);
      setBpEin(bootstrap.brand_profile.ein_number ?? '');
      const tm = (bootstrap.brand_profile.tax_mode || 'us_ein_pending').toLowerCase();
      if (tm === 'us_ein_configured' || tm === 'deferred' || tm === 'us_ein_pending') {
        setBpTaxMode(tm);
      }
      const pmType = (bootstrap.brand_profile.default_payment_method_type || 'card').toLowerCase();
      setBpDefaultPmType(pmType === 'bank_account' ? 'bank_account' : 'card');
      setBpAutoPay(bootstrap.brand_profile.auto_pay_enabled ?? true);
    }
    if (bootstrap.budget_settings) {
      if (!positioningUserEditedRef.current) {
        setBpPositioning(bootstrap.budget_settings.positioning_statement);
      }
      setBpBudgetEur(Math.round(bootstrap.budget_settings.monthly_budget_minor / 100));
      setBpWorkflow(bootstrap.budget_settings.approval_workflow);
      setBpEntity(bootstrap.budget_settings.legal_entity_name);
      setBpBillingAddr(bootstrap.budget_settings.billing_address);
    }
    if (!inviteCampId && bootstrap.campaigns.length > 0) {
      setInviteCampId(bootstrap.campaigns[0].id);
    }
    setSelectedThreadId((prev) => {
      if (prev && bootstrap.threads.some((th) => th.thread_id === prev)) {
        return prev;
      }
      return bootstrap.threads[0]?.thread_id ?? '';
    });
  }, [bootstrap, inviteCampId, wizCurrencyTouched]);

  // Fetch standardized video performance metrics (`Views`, `1st Hook`, `2nd Hook`) for Brand Insights & Assets
  useEffect(() => {
    if (!workspaceId) return;
    if (cleanRoute !== '/b/insights' && cleanRoute !== '/b/assets' && cleanRoute !== '/b/dash') {
      return;
    }
    let cancelled = false;
    void fetch(`/api/v1/workspaces/${encodeURIComponent(workspaceId)}/video-metrics`, {
      credentials: 'include',
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const list = Array.isArray(data)
          ? data
          : Array.isArray(data.assets)
            ? data.assets
            : Array.isArray(data.metrics)
              ? data.metrics
              : [];
        const nextMap: Record<string, BrandVideoMetricItem> = {};
        for (const item of list) {
          const aid = String(item.asset_id || item.id || '').trim();
          if (!aid) continue;
          const firstHook =
            typeof item.first_hook_pct === 'number'
              ? item.first_hook_pct
              : typeof item.first_hook_rate_pct === 'number'
                ? item.first_hook_rate_pct
                : typeof item.hook_1_pct === 'number'
                  ? item.hook_1_pct
                  : typeof item.hook_rate_pct === 'number'
                    ? item.hook_rate_pct
                    : null;
          const secondHook =
            typeof item.second_hook_pct === 'number'
              ? item.second_hook_pct
              : typeof item.second_hook_rate_pct === 'number'
                ? item.second_hook_rate_pct
                : typeof item.hook_2_pct === 'number'
                  ? item.hook_2_pct
                  : null;
          nextMap[aid] = {
            asset_id: aid,
            views: Number(item.views ?? 0) || 0,
            first_hook_pct: firstHook,
            second_hook_pct: secondHook,
            engagement_rate_pct:
              typeof item.engagement_rate_pct === 'number' ? item.engagement_rate_pct : null,
          };
        }
        setVideoMetricsByAsset(nextMap);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [workspaceId, cleanRoute]);

  const refreshWorkspacePaymentMethods = async () => {
    if (!workspaceId) return;
    try {
      const r = await fetch(
        `/api/v1/payment-methods?entity_type=workspace&entity_id=${encodeURIComponent(workspaceId)}`,
        { credentials: 'include' }
      );
      if (!r.ok) return;
      const data = await r.json();
      if (!data) return;
      const list = Array.isArray(data)
        ? data
        : Array.isArray(data.payment_methods)
          ? data.payment_methods
          : Array.isArray(data.items)
            ? data.items
            : [];
      setWorkspacePaymentMethodsApi(list as WorkspacePaymentMethodRecord[]);
    } catch {
      // Non-fatal fallback to bootstrap payment methods
    }
  };

  // Fetch active payment/payout methods for Publish Live gate & Brand Settings
  useEffect(() => {
    if (!workspaceId) return;
    let cancelled = false;
    void fetch(
      `/api/v1/payment-methods?entity_type=workspace&entity_id=${encodeURIComponent(workspaceId)}`,
      { credentials: 'include' }
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const list = Array.isArray(data)
          ? data
          : Array.isArray(data.payment_methods)
            ? data.payment_methods
            : Array.isArray(data.items)
              ? data.items
              : [];
        setWorkspacePaymentMethodsApi(list as WorkspacePaymentMethodRecord[]);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [workspaceId, bootstrap?.brand_profile?.saved_payment_methods?.length]);

  // Fetch authoritative Campaign Pricing Preview when on Campaign Wizard (`/b/new`)
  useEffect(() => {
    if (cleanRoute !== '/b/new' || !workspaceId) return;
    let cancelled = false;
    const safeSlots = Math.max(1, wizSlots);
    const budgetPerCreatorMinor = Math.max(0, Math.round(wizBudgetEur * 100));
    const addOnRightsMinor = wizRightsMode === 'add_on' ? Math.max(0, Math.round(wizRightsEur * 100 * safeSlots)) : 0;
    const timer = window.setTimeout(() => {
      void fetch('/api/v1/campaigns/pricing-preview', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          workspace_id: workspaceId,
          budget_per_creator_minor: budgetPerCreatorMinor,
          creator_slots: safeSlots,
          creator_count: safeSlots,
          currency: wizCurrency,
          add_on_rights_minor: addOnRightsMinor,
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (cancelled || !data || typeof data !== 'object') return;
          const fallback = computeDeterministicCampaignPricing({
            budgetPerCreatorMinor,
            creatorCount: safeSlots,
            currency: wizCurrency,
            addOnRightsMinor,
          });
          setPricingPreviewApi({
            creator_count: Number(data.creator_count ?? data.creator_slots ?? fallback.creator_count),
            budget_per_creator_minor: Number(
              data.budget_per_creator_minor ?? fallback.budget_per_creator_minor
            ),
            creator_budget_minor: Number(data.creator_budget_minor ?? fallback.creator_budget_minor),
            platform_fee_minor: Number(data.platform_fee_minor ?? fallback.platform_fee_minor),
            milestone_1_minor: Number(data.milestone_1_minor ?? fallback.milestone_1_minor),
            milestone_2_minor: Number(data.milestone_2_minor ?? fallback.milestone_2_minor),
            milestone_3_minor: Number(data.milestone_3_minor ?? fallback.milestone_3_minor),
            due_now_minor: Number(data.due_now_minor ?? fallback.due_now_minor),
            future_milestones_minor: Number(
              data.future_milestones_minor ?? fallback.future_milestones_minor
            ),
            add_on_rights_minor: Number(data.add_on_rights_minor ?? fallback.add_on_rights_minor),
            total_brand_cost_minor: Number(
              data.total_brand_cost_minor ?? fallback.total_brand_cost_minor
            ),
            creator_fee_pct: Number(data.creator_fee_pct ?? fallback.creator_fee_pct),
            creator_fee_minor: Number(data.creator_fee_minor ?? fallback.creator_fee_minor),
            creator_net_payout_minor: Number(
              data.creator_net_payout_minor ?? fallback.creator_net_payout_minor
            ),
            currency: String(data.currency ?? fallback.currency),
          });
        })
        .catch(() => {
          if (!cancelled) setPricingPreviewApi(null);
        });
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [cleanRoute, workspaceId, wizBudgetEur, wizSlots, wizCurrency, wizRightsEur, wizRightsMode]);

  // Granular Brand dwell-time telemetry (Brand Brain & Performance/Insights/KPIs)
  useEffect(() => {
    if (!workspaceId || !session?.user_id) return;
    const isBrainRoute = cleanRoute === '/b/brain';
    const isPerfRoute =
      cleanRoute === '/b/insights' || cleanRoute === '/b/goals' || cleanRoute === '/b/assets';
    if (!isBrainRoute && !isPerfRoute) return;

    const eventName = isBrainRoute ? 'brand_brain_dwell' : 'brand_performance_dwell';
    let activeStart = document.hidden ? 0 : Date.now();
    let accumulatedMs = 0;

    const flushDwell = () => {
      if (activeStart > 0) {
        accumulatedMs += Math.min(Date.now() - activeStart, 1800000);
        activeStart = document.hidden ? 0 : Date.now();
      }
      if (accumulatedMs >= 500) {
        const toSend = accumulatedMs;
        accumulatedMs = 0;
        postBrandTelemetryEvent({
          user_id: session.user_id,
          workspace_id: workspaceId,
          event_name: eventName,
          route: cleanRoute,
          duration_ms: toSend,
        });
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        if (activeStart > 0) {
          accumulatedMs += Math.min(Date.now() - activeStart, 1800000);
          activeStart = 0;
        }
        flushDwell();
      } else {
        activeStart = Date.now();
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flushDwell);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flushDwell);
      flushDwell();
    };
  }, [cleanRoute, workspaceId, session?.user_id]);

  if (!bootstrap) {
    return <div className="card raised">{t('common.loading')}</div>;
  }

  const runAction = async (fn: () => Promise<void>) => {
    onError(null);
    onBanner(null);
    try {
      await fn();
    } catch (err) {
      onError(err instanceof Error ? err.message : t('app.brand.name'));
    }
  };

  // ============================================================================
  // AGENCY ROUTES (`/g/*`) - handled BEFORE requiring non-null workspace (`Y2`)
  // ============================================================================
  if (cleanRoute.startsWith('/g/')) {
    const ag = bootstrap.agency_overview;

    // Add Client (`#/g/clients/new`)
    if (cleanRoute === '/g/clients/new') {
      return (
        <section className="stack">
          <button
            type="button"
            className="crumb"
            style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', alignSelf: 'flex-start' }}
            onClick={() => onNavigateHash('#/g/portfolio')}
          >
            {`← ${t('agency.portfolio.title')}`}
          </button>
          <form
            className="card raised stack"
            style={{ maxWidth: 680 }}
            onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                const out = await createAgencyClient({
                  client_name: newClientName,
                  industry: newClientInd,
                  can_pay: newClientCanPay,
                });
                setNewClientName('');
                onSwitchWorkspace(out.workspace_id);
                await onRefresh();
                onNavigateHash('#/g/portfolio');
              });
            }}
          >
            <h2>{t('agency.clients.new_title')}</h2>
            <div className="grid2">
              <div className="field">
                <label htmlFor="ag-cl-name">{t('agency.clients.name_label')}</label>
                <input
                  id="ag-cl-name"
                  className="inp"
                  required
                  value={newClientName}
                  onChange={(e) => setNewClientName(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="ag-cl-ind">{t('campaigns.niche_label')}</label>
                <input
                  id="ag-cl-ind"
                  className="inp"
                  value={newClientInd}
                  onChange={(e) => setNewClientInd(e.target.value)}
                />
              </div>
            </div>
            <label className="row small">
              <input
                type="checkbox"
                checked={newClientCanPay}
                onChange={(e) => setNewClientCanPay(e.target.checked)}
              />
              <span>{t('agency.clients.can_pay_label')}</span>
            </label>
            <div>
              <button type="submit" className="btn primary">
                {t('agency.clients.create_btn')}
              </button>
            </div>
          </form>
        </section>
      );
    }

    // Client Settings (`#/g/client/:id`, Y3)
    if (cleanRoute.startsWith('/g/client/')) {
      const targetWid = cleanRoute.slice('/g/client/'.length);
      const client = (ag?.clients ?? []).find((c) => c.workspace_id === targetWid);
      if (!client) {
        return (
          <EmptyState
            title={t('agency.client.title')}
            body={t('agency.clients.empty_body')}
            actionLabel={t('agency.portfolio.title')}
            onAction={() => onNavigateHash('#/g/portfolio')}
          />
        );
      }
      const isBrandOwned = client.ownership === 'brand_owned';
      return (
        <section className="stack">
          <button
            type="button"
            className="crumb"
            style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', alignSelf: 'flex-start' }}
            onClick={() => onNavigateHash('#/g/portfolio')}
          >
            {`← ${t('agency.portfolio.title')}`}
          </button>

          <div className="page-head">
            <div className="row">
              <BrandLogoSquare name={client.workspace_name} size={44} />
              <div>
                <h2>{client.workspace_name}</h2>
                <p className="muted small">
                  {`${client.industry} · ${humanizeToken(client.country)} · ${client.currency}`}
                </p>
              </div>
            </div>
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                onSwitchWorkspace(client.workspace_id);
                onNavigateHash('#/b/dash');
              }}
            >
              <CanopyIcon name="building" size={15} />
              <span>{t('agency.clients.open_ws')}</span>
            </button>
          </div>

          <div className="grid3">
            <KpiCard
              tone="blue"
              label={t('agency.client.ownership')}
              value={
                isBrandOwned
                  ? t('agency.clients.filter_brand_owned')
                  : t('agency.clients.filter_agency_created')
              }
            />
            <KpiCard
              tone="blue"
              label={t('agency.client.role_ceiling')}
              value={humanizeToken(client.role_ceiling)}
            />
            <KpiCard
              tone="blue"
              label={t('agency.client.billing_payer')}
              value={client.can_pay ? BRAND_COPY.agencyPayerAgency : BRAND_COPY.agencyPayerBrand}
            />
          </div>

          <div className="card raised stack">
            <dl className="facts">
              <dt>{t('agency.client.ownership')}</dt>
              <dd>
                <StatusPill
                  status={isBrandOwned ? 'active' : 'draft'}
                  labelOverride={
                    isBrandOwned
                      ? t('agency.clients.filter_brand_owned')
                      : t('agency.clients.filter_agency_created')
                  }
                />
              </dd>
              <dt>{BRAND_COPY.agencyStatsActive}</dt>
              <dd className="num">{client.active_campaigns}</dd>
              <dt>{BRAND_COPY.agencyStatsReviews}</dt>
              <dd className="num">{client.pending_reviews}</dd>
              <dt>{BRAND_COPY.agencyStatsSpend}</dt>
              <dd className="num">
                {formatMoneyMinor(client.monthly_spend_minor ?? 0, client.currency)}
              </dd>
            </dl>

            <div className="row wrap">
              <button
                type="button"
                className="btn primary sm"
                onClick={() => {
                  onSwitchWorkspace(client.workspace_id);
                  onNavigateHash('#/b/dash');
                }}
              >
                {t('agency.clients.open_ws')}
              </button>
              {isBrandOwned && !client.can_pay && (
                <button
                  type="button"
                  className="btn sm"
                  disabled={Boolean(client.billing_requested)}
                  onClick={() =>
                    runAction(async () => {
                      await requestAgencyClientBilling(client.workspace_id);
                      onBanner(t('agency.client.request_pay_sent'));
                      await onRefresh();
                    })
                  }
                >
                  {client.billing_requested
                    ? t('agency.client.request_pay_sent')
                    : t('agency.client.request_pay_btn')}
                </button>
              )}
            </div>
          </div>
        </section>
      );
    }

    // Agency Team (`#/g/team`)
    if (cleanRoute === '/g/team') {
      const teamMembers = ag?.team ?? [];
      return (
        <section className="stack">
          <div className="page-head">
            <div>
              <h2>{t('agency.team.title')}</h2>
              <p className="muted small">{t('agency.portfolio.subtitle')}</p>
            </div>
          </div>
          <div className="card raised stack sm">
            {teamMembers.length === 0 ? (
              <p className="small muted">{BRAND_COPY.agencyNoTeam}</p>
            ) : (
              <div className="tbl-wrap flat">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>{BRAND_COPY.agencyColPerson}</th>
                      <th>{BRAND_COPY.agencyColRole}</th>
                      <th>{BRAND_COPY.agencyColStatus}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {teamMembers.map((tm) => (
                      <tr key={tm.id}>
                        <td>
                          <div className="row">
                            <UserAvatar name={tm.display_name} size="sm" tone="brand" />
                            <div>
                              <strong className="small">{tm.display_name}</strong>
                              <div className="tiny muted">{tm.email}</div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="tag sky">{humanizeToken(tm.role)}</span>
                        </td>
                        <td>
                          <StatusPill status={tm.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      );
    }

    // Agency Billing (`#/g/billing`, B2 / AGD-007 strict isolation!)
    if (cleanRoute === '/g/billing') {
      const agInvs = ag?.invoices ?? [];
      return (
        <section className="stack">
          <div className="page-head">
            <div>
              <h2>{t('agency.billing.title')}</h2>
              <p className="muted small">{t('agency.billing.isolation_note')}</p>
            </div>
          </div>
          <div className="note info">
            <CanopyIcon name="shield" size={16} />
            <span>{t('agency.billing.isolation_note')}</span>
          </div>
          <div className="card raised stack sm">
            {agInvs.length === 0 ? (
              <EmptyState title={t('agency.billing.title')} body={t('agency.billing.empty')} />
            ) : (
              <div className="tbl-wrap flat">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>{'ID'}</th>
                      <th>{t('brand.sub.workspace')}</th>
                      <th>{t('creator.wallet.col_item')}</th>
                      <th>{t('creator.wallet.col_date')}</th>
                      <th className="r">{t('creator.wallet.col_gross')}</th>
                      <th>{t('shipping.col_status')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {agInvs.map((iv) => (
                      <tr key={iv.id}>
                        <td className="num">{iv.invoice_number}</td>
                        <td>
                          <div className="row" style={{ gap: 8 }}>
                            <BrandLogoSquare name={iv.workspace_name} size={26} />
                            <span>{iv.workspace_name}</span>
                          </div>
                        </td>
                        <td>
                          <div>{iv.items_summary}</div>
                          {iv.issuer_label && (
                            <span className="tiny muted">{iv.issuer_label}</span>
                          )}
                        </td>
                        <td>{formatFriendlyDate(iv.issued_at, 'detail')}</td>
                        <td className="num r">{formatMoneyMinor(iv.total_minor, iv.currency)}</td>
                        <td>
                          <StatusPill status={iv.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      );
    }

    // Agency Clients / Portfolio (`#/g/portfolio`, `#/g/clients`, Y1, Y2)
    const allClients = ag?.clients ?? [];
    const clientCounts = {
      all: allClients.length,
      needs_action: allClients.filter((cl) => (cl.needs_action_count ?? cl.pending_reviews) > 0)
        .length,
      brand_owned: allClients.filter((cl) => cl.ownership === 'brand_owned').length,
      agency_created: allClients.filter((cl) => cl.ownership !== 'brand_owned').length,
    };
    const filteredClients = allClients.filter((cl) => {
      if (clientFilter === 'needs_action') return (cl.needs_action_count ?? cl.pending_reviews) > 0;
      if (clientFilter === 'brand_owned') return cl.ownership === 'brand_owned';
      if (clientFilter === 'agency_created') return cl.ownership !== 'brand_owned';
      return true;
    });

    return (
      <section className="stack">
        <div className="page-head">
          <div>
            <h2>{ag?.agency_name ? `${ag.agency_name} · ${t('agency.portfolio.title')}` : t('agency.portfolio.title')}</h2>
            <p className="muted small">{t('agency.portfolio.subtitle')}</p>
          </div>
          <button
            type="button"
            className="btn primary"
            onClick={() => onNavigateHash('#/g/clients/new')}
          >
            <CanopyIcon name="building" size={15} />
            <span>{t('agency.clients.new_title')}</span>
          </button>
        </div>

        <div className="tabs">
          {(
            [
              ['all', 'agency.clients.filter_all'],
              ['needs_action', 'agency.clients.filter_needs_action'],
              ['brand_owned', 'agency.clients.filter_brand_owned'],
              ['agency_created', 'agency.clients.filter_agency_created'],
            ] as const
          ).map(([f, lk]) => (
            <button
              type="button"
              key={f}
              className={clientFilter === f ? 'on' : ''}
              onClick={() => setClientFilter(f)}
            >
              <span>{t(lk)}</span>{' '}
              <span className="muted">{clientCounts[f]}</span>
            </button>
          ))}
        </div>

        {allClients.length === 0 ? (
          <EmptyState
            title={t('agency.clients.empty_title')}
            body={t('agency.clients.empty_body')}
            actionLabel={t('agency.clients.empty_cta')}
            onAction={() => onNavigateHash('#/g/clients/new')}
          />
        ) : (
          <div className="grid2">
            {filteredClients.map((cl) => {
              const needsCount = cl.needs_action_count ?? cl.pending_reviews;
              const isBrandOwned = cl.ownership === 'brand_owned';
              return (
                <article className="ccard" key={cl.workspace_id}>
                  <div className="between" style={{ alignItems: 'flex-start' }}>
                    <div className="row">
                      <BrandLogoSquare name={cl.workspace_name} size={38} />
                      <div>
                        <strong className="block">{cl.workspace_name}</strong>
                        <span className="tiny muted">
                          {`${cl.industry} · ${humanizeToken(cl.country)}`}
                        </span>
                      </div>
                    </div>
                    <div className="row wrap">
                      {needsCount > 0 && (
                        <StatusPill
                          status="needs_action"
                          labelOverride={t('agency.clients.needs_action_badge', {
                            count: String(needsCount),
                          })}
                        />
                      )}
                      <span className="tag sky">{humanizeToken(cl.role_ceiling)}</span>
                    </div>
                  </div>

                  <div className="grid3 small">
                    <div>
                      <span className="tiny muted block">{BRAND_COPY.agencyStatsActive}</span>
                      <strong className="num">{cl.active_campaigns}</strong>
                    </div>
                    <div>
                      <span className="tiny muted block">{BRAND_COPY.agencyStatsReviews}</span>
                      <strong className="num">{cl.pending_reviews}</strong>
                    </div>
                    <div>
                      <span className="tiny muted block">{BRAND_COPY.agencyStatsSpend}</span>
                      <strong className="num">
                        {formatMoneyMinor(cl.monthly_spend_minor ?? 0, cl.currency)}
                      </strong>
                    </div>
                  </div>

                  <div className="row wrap">
                    <span className="tag">
                      {isBrandOwned
                        ? t('agency.clients.filter_brand_owned')
                        : t('agency.clients.filter_agency_created')}
                    </span>
                    <span className="tag gold">
                      {cl.can_pay ? BRAND_COPY.agencyPayerAgency : BRAND_COPY.agencyPayerBrand}
                    </span>
                  </div>

                  <div className="row wrap">
                    <button
                      type="button"
                      className="btn primary sm"
                      onClick={() => {
                        onSwitchWorkspace(cl.workspace_id);
                        onNavigateHash('#/b/dash');
                      }}
                    >
                      <CanopyIcon name="building" size={14} />
                      <span>{t('agency.clients.open_ws')}</span>
                    </button>
                    <button
                      type="button"
                      className="btn sm"
                      onClick={() => onNavigateHash(`#/g/client/${cl.workspace_id}`)}
                    >
                      <CanopyIcon name="gear" size={14} />
                      <span>{t('agency.clients.settings_btn')}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  // If a 0-client agency visits a brand workspace screen, guide them to add a client (`Y2`)
  if (!bootstrap.workspace || !bootstrap.brand_profile || !bootstrap.budget_settings) {
    return (
      <EmptyState
        title={t('agency.clients.empty_title')}
        body={t('agency.clients.empty_body')}
        actionLabel={t('agency.clients.empty_cta')}
        onAction={() => onNavigateHash('#/g/clients/new')}
      />
    );
  }

  const ws = bootstrap.workspace;
  const bp = bootstrap.brand_profile;
  const bset = bootstrap.budget_settings;
  const activityLog = bootstrap.activity_log ?? [];
  const dynabrainItems = bootstrap.dynabrain_items ?? [];
  const calendarNotes = bootstrap.calendar_notes ?? [];
  const savedPaymentMethods = bp.saved_payment_methods ?? [];

  // RBAC role flags (`corrections_v3` Section 10)
  const effectiveRole = (ws.effective_role || session.workspace_role || 'owner').toLowerCase();
  const isOwner = isOwnerRole(effectiveRole);
  const canManagePayments = canManagePaymentsRole(effectiveRole);
  const canDeleteFiles = canDeleteFilesRole(effectiveRole);
  const canUploadFiles = canUploadFilesRole(effectiveRole);

  const wizBrandFeeMinor = computeBrandCampaignFeeMinor(wizSlots);
  const wizPricing = computeJobPricing(
    wizBudgetEur * 100,
    wizRightsEur * 100,
    wizRightsMode,
    wizBrandFeeMinor,
    0,
    1500
  );

  // Shared derived brand metrics
  const draftCampaigns = bootstrap.campaigns.filter((c) => c.status === 'draft');
  const activeCampaigns = bootstrap.campaigns.filter(
    (c) => c.status !== 'draft' && c.status !== 'completed' && c.status !== 'payment_released' && c.status !== 'cancelled'
  );
  const reviewJobs = bootstrap.jobs.filter((j) => j.status === 'submitted_for_review');
  const jobsAwaitingM2 = bootstrap.jobs.filter((j) => !j.m2_funded && !isJobPaidOut(j.status));
  const actionableApps = bootstrap.applications.filter(
    (a) => a.status !== 'selected' && a.status !== 'rejected' && a.status !== 'declined'
  );
  const budgetPct = Math.min(
    100,
    Math.round((ws.monthly_committed_minor / Math.max(100, bset.monthly_budget_minor)) * 100)
  );
  const remainingBudgetMinor = bset.monthly_budget_minor - ws.monthly_committed_minor;

  const fundingTotals = bootstrap.campaigns.reduce(
    (acc, c) => {
      const cJobs = bootstrap.jobs.filter((j) => j.campaign_id === c.id);
      const rf = resolveCampaignFunding(c, cJobs);
      return {
        held: acc.held + rf.heldMinor,
        paid: acc.paid + rf.paidMinor,
      };
    },
    { held: 0, paid: 0 }
  );

  // Brand profile readiness checklist (5 concrete checks, auto-hidden at 100%)
  const profileChecklistItems = [
    { label: BRAND_COPY.checkWebsite, ok: Boolean(bp.website?.trim()) },
    { label: BRAND_COPY.checkTone, ok: Boolean(bp.tone_of_voice?.trim()) },
    { label: BRAND_COPY.checkDiff, ok: Boolean(bp.differentiator?.trim()) },
    { label: BRAND_COPY.checkGuidelines, ok: Boolean(bp.guidelines?.trim()) },
    {
      label: BRAND_COPY.checkPositioning,
      ok: Boolean(bset.positioning_statement?.trim() || bp.description?.trim()),
    },
  ];
  const profileDoneCount = profileChecklistItems.filter((item) => item.ok).length;
  const profilePct = Math.round((profileDoneCount / profileChecklistItems.length) * 100);

  const allCalEvents = buildBrandCalendarEvents(bootstrap);

  const brandSocialHandles: BrandSocialHandleItem[] = bp.social_handles ?? [];
  const legacySocialHandleItems = dynabrainItems.filter(
    (it) =>
      it.item_kind === 'link' &&
      /instagram|tiktok|youtube|linkedin|social|@/i.test(`${it.title} ${it.content_or_url}`)
  );

  // Unified active payment/payout methods check (for Publish Live gate & Brand Settings)
  const effectivePaymentMethods: WorkspacePaymentMethodRecord[] =
    workspacePaymentMethodsApi && workspacePaymentMethodsApi.length > 0
      ? workspacePaymentMethodsApi
      : savedPaymentMethods.map((pm) => ({
          id: pm.id,
          kind: pm.kind,
          brand: pm.brand,
          label: pm.label,
          last4: pm.last4,
          exp: pm.exp,
          is_default: pm.is_default,
          status: 'active',
        }));

  const hasActivePaymentMethod = effectivePaymentMethods.some(
    (pm) => (pm.status || 'active').toLowerCase() !== 'inactive'
  );

  const checkPaymentGateForLivePublish = (): boolean => {
    if (hasActivePaymentMethod) {
      setPaymentGateWarning(null);
      return true;
    }
    setPaymentGateWarning(BRAND_COPY.paymentGateBody);
    onError(BRAND_COPY.paymentGateBody);
    return false;
  };

  // Collect all submitted public URLs across Website, LinkedIn, Social Handles (incl. BlueSky, Blogs, Newsletters) & Enrichment
  const collectPublicBrandLinks = (handlesOverride?: BrandSocialHandleItem[]) => {
    const out: Array<{ platform: string; handle: string; url: string }> = [];
    const seen = new Set<string>();
    const addLink = (platform: string, handle: string, rawUrl?: string | null) => {
      const normalized = normalizeSocialProfileHref(platform, handle, rawUrl || undefined);
      if (!normalized || seen.has(normalized.toLowerCase())) return;
      seen.add(normalized.toLowerCase());
      out.push({
        platform,
        handle: handle || formatCompactUrlLabel(normalized),
        url: normalized,
      });
    };
    if (bpWebsite.trim() || bp.website?.trim()) {
      const w = (bpWebsite || bp.website || '').trim();
      addLink('Website', formatCompactUrlLabel(w), w);
    }
    if (bpLinkedin.trim() || bp.linkedin_url?.trim()) {
      const li = (bpLinkedin || bp.linkedin_url || '').trim();
      addLink('LinkedIn', formatCompactUrlLabel(li), li);
    }
    for (const sh of handlesOverride ?? brandSocialHandles) {
      addLink(sh.platform || 'Social', sh.handle || '', sh.url || '');
    }
    for (const item of enrichmentResult?.links ?? []) {
      addLink(item.platform || 'Public Link', item.title || formatCompactUrlLabel(item.url), item.url);
    }
    return out;
  };

  const buildAutoPositioningDraft = (summaryOverride?: string): string => {
    const summarySrc = (summaryOverride || enrichmentResult?.summary || bp.description || '').trim();
    const industry = (bpIndustry || ws.industry || '').trim();
    const diff = (bpDiff || bp.differentiator || '').trim();
    const tone = (bpTone || bp.tone_of_voice || '').trim();
    const parts: string[] = [];
    if (ws.name) {
      parts.push(
        industry
          ? `${ws.name} is a ${industry} brand`
          : `${ws.name} is a creator-backed brand`
      );
    }
    if (diff) {
      parts.push(`known for ${diff.replace(/\.$/, '')}`);
    } else if (summarySrc) {
      const firstSentence = summarySrc.split(/(?<=[.!?])\s+/)[0]?.trim();
      if (firstSentence) parts.push(`focused on ${firstSentence.replace(/\.$/, '')}`);
    }
    if (tone) {
      parts.push(`communicating with a ${tone.toLowerCase()} voice`);
    }
    return parts.length > 0 ? `${parts.join(', ')}.` : '';
  };

  const storedSummaryItem = dynabrainItems.find(
    (it) =>
      /public summary|brand overview|public enrichment/i.test(it.title) ||
      it.category_niche?.toLowerCase() === 'public_enrichment'
  );
  const effectivePublicSummary = (
    enrichmentResult?.summary ||
    storedSummaryItem?.notes_next_steps ||
    storedSummaryItem?.content_or_url ||
    bp.description ||
    ''
  ).trim();

  const triggerPublicLinkEnrichment = async (handlesOverride?: BrandSocialHandleItem[]) => {
    const links = collectPublicBrandLinks(handlesOverride);
    setEnrichmentBusy(true);
    onError(null);
    postBrandTelemetryEvent({
      user_id: session.user_id,
      workspace_id: workspaceId,
      event_name: 'brand_brain_enrich_links',
      route: cleanRoute,
      target_element: 'enrich_links_btn',
    });
    try {
      const res = await fetch(
        `/api/v1/workspaces/${encodeURIComponent(workspaceId)}/brand-brain/enrich-links`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            website: (bpWebsite || bp.website || '').trim() || undefined,
            linkedin_url: (bpLinkedin || bp.linkedin_url || '').trim() || undefined,
            social_handles: handlesOverride ?? brandSocialHandles,
            urls: links.map((l) => l.url),
            links: links.map((l) => ({ platform: l.platform, handle: l.handle, url: l.url })),
          }),
        }
      );
      let summaryText = '';
      let positioningDraft = '';
      let topLevelFallback = false;
      let enrichedLinks: BrandEnrichmentResult['links'] = links.map((l) => ({
        platform: l.platform,
        url: l.url,
        title: l.handle,
      }));
      if (res.ok) {
        const data = (await res.json()) as Record<string, unknown>;
        summaryText = String(data.public_summary || data.summary || '').trim();
        positioningDraft = String(data.positioning_draft || '').trim();
        topLevelFallback = Boolean(data.fallback_required);
        const apiLinks = Array.isArray(data.links)
          ? data.links
          : Array.isArray(data.enriched_links)
            ? data.enriched_links
            : null;
        if (apiLinks && apiLinks.length > 0) {
          enrichedLinks = apiLinks
            .map((raw) => {
              const obj = raw as Record<string, unknown>;
              return {
                platform: String(obj.platform || 'Public Link'),
                url: String(obj.url || ''),
                title: String(obj.title || obj.handle || ''),
                summary: obj.summary ? String(obj.summary) : undefined,
                fallback_required: Boolean(obj.fallback_required),
                fallback_reason: obj.fallback_reason ? String(obj.fallback_reason) : undefined,
              };
            })
            .filter((item) => Boolean(item.url));
        }
      }
      const blockedLink = enrichedLinks.find((item) => item.fallback_required);
      const needsFallback = topLevelFallback || Boolean(blockedLink);
      if (!summaryText) {
        const channelLabels = links.map((l) => `${l.platform} (${l.handle})`).join(', ');
        summaryText = `${ws.name}${ws.industry ? ` operates in ${ws.industry}` : ''}. Public channels indexed: ${channelLabels || 'brand profile'}. ${bp.differentiator ? `Core differentiator: ${bp.differentiator}.` : 'Ready for creator brief context and reporting notes.'}`;
      }
      if (!positioningDraft) {
        positioningDraft = buildAutoPositioningDraft(summaryText);
      }
      setEnrichmentResult({
        summary: summaryText,
        positioning_draft: positioningDraft,
        links: enrichedLinks,
        fallback_required: needsFallback,
        updated_at: new Date().toISOString(),
      });
      if (needsFallback) {
        setManualFallbackOpen(true);
        if (blockedLink?.url && !manualFallbackUrl.trim()) {
          setManualFallbackUrl(blockedLink.url);
        }
      }
      if (!positioningUserEditedRef.current && positioningDraft) {
        setBpPositioning(positioningDraft);
      }
      onBanner(
        needsFallback
          ? 'One or more links restricted automated access. Use Manual Paste / File Fallback below to complete the summary.'
          : BRAND_COPY.brainEnrichSuccess
      );
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : String(err));
    } finally {
      setEnrichmentBusy(false);
    }
  };

  const handleManualFallbackImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualFallbackText.trim() && !manualFallbackFileName) {
      onError('Paste brand text/notes or pick a file/screenshot first.');
      return;
    }
    setManualFallbackBusy(true);
    onError(null);
    try {
      const res = await fetch('/api/v1/enrichments/manual-fallback', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          workspace_id: workspaceId,
          target: 'brand_brain',
          url: manualFallbackUrl.trim() || undefined,
          pasted_text: manualFallbackText.trim() || undefined,
          file_name: manualFallbackFileName || undefined,
          file_mime: manualFallbackFileMime || undefined,
          file_content_excerpt: manualFallbackFileExcerpt || undefined,
        }),
      });
      let summaryText = '';
      let positioningDraft = '';
      if (res.ok) {
        const data = (await res.json()) as Record<string, unknown>;
        summaryText = String(data.public_summary || data.summary || '').trim();
        positioningDraft = String(data.positioning_draft || '').trim();
      } else {
        const errText = await res.text().catch(() => '');
        throw new Error(errText || `Manual fallback failed (${res.status})`);
      }
      if (!summaryText) {
        const snippet = (manualFallbackText.trim() || manualFallbackFileExcerpt.trim()).slice(0, 280);
        summaryText = snippet
          ? `${ws.name} (manual fallback${manualFallbackFileName ? ` · ${manualFallbackFileName}` : ''}): ${snippet}`
          : `${ws.name} manual brand context imported (${manualFallbackFileName || manualFallbackUrl || 'notes'}).`;
      }
      if (!positioningDraft) {
        positioningDraft = buildAutoPositioningDraft(summaryText);
      }
      setEnrichmentResult((prev) => ({
        summary: summaryText,
        positioning_draft: positioningDraft,
        links: (prev?.links ?? []).map((item) =>
          manualFallbackUrl.trim() && item.url === manualFallbackUrl.trim()
            ? { ...item, fallback_required: false, summary: summaryText }
            : item
        ),
        fallback_required: false,
        updated_at: new Date().toISOString(),
      }));
      if (!positioningUserEditedRef.current && positioningDraft) {
        setBpPositioning(positioningDraft);
      }
      setManualFallbackText('');
      setManualFallbackFileName('');
      setManualFallbackFileMime('');
      setManualFallbackFileExcerpt('');
      setManualFallbackOpen(false);
      onBanner(BRAND_COPY.brainManualFallbackSuccess);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : String(err));
    } finally {
      setManualFallbackBusy(false);
    }
  };

  const handleAttachStripeSetupIntent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManagePayments) {
      onError(BRAND_COPY.rbacOwnerAdminPayments);
      return;
    }
    setStripeSetupBusy(true);
    setStripeSetupResult(null);
    onError(null);
    try {
      const payload = {
        workspace_id: workspaceId,
        label: stripeCardLabel.trim() || 'Stripe tokenized payment method',
        set_as_default: true,
      };
      let res = await fetch('/api/v1/billing/setup-intent', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.status === 404) {
        res = await fetch('/api/v1/stripe/setup-intent', {
          method: 'POST',
          credentials: 'include',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        });
      }
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        const errMsg =
          typeof data.error === 'string'
            ? data.error
            : typeof data.message === 'string'
              ? data.message
              : `Stripe SetupIntent failed (${res.status})`;
        throw new Error(errMsg);
      }
      const checkoutUrl =
        (typeof data.checkout_url === 'string' && data.checkout_url) ||
        (typeof data.setup_url === 'string' && data.setup_url) ||
        (typeof data.url === 'string' && data.url) ||
        undefined;
      setStripeSetupResult({
        setup_intent_id:
          typeof data.setup_intent_id === 'string'
            ? data.setup_intent_id
            : typeof data.id === 'string'
              ? data.id
              : undefined,
        client_secret:
          typeof data.client_secret === 'string' ? data.client_secret : undefined,
        checkout_url: checkoutUrl,
      });
      setStripeCardLabel('');
      await refreshWorkspacePaymentMethods();
      await onRefresh();
      onBanner(BRAND_COPY.stripeAttachCardSuccess);
    } catch (err) {
      onError(err instanceof Error ? err.message : String(err));
    } finally {
      setStripeSetupBusy(false);
    }
  };

  const renderStripeSetupIntentForm = (idPrefix: string) => {
    if (!stripeSetupOpen || !canManagePayments) return null;
    return (
      <form className="well stack sm" onSubmit={(e) => void handleAttachStripeSetupIntent(e)}>
        <div className="between wrap" style={{ gap: 8 }}>
          <strong className="small">{BRAND_COPY.stripeAttachCardBtn}</strong>
          <span className="tag sky">{'Stripe SetupIntent (Tokenized)'}</span>
        </div>
        <p className="tiny muted">
          {'Card and bank details are tokenized directly by Stripe SetupIntent and never entered or stored as raw card numbers in Dynamisia.'}
        </p>
        <div className="field">
          <label htmlFor={`${idPrefix}-stripe-label`}>{'Billing label (optional)'}</label>
          <input
            id={`${idPrefix}-stripe-label`}
            className="inp"
            placeholder="e.g. Corporate Billing Card"
            value={stripeCardLabel}
            onChange={(e) => setStripeCardLabel(e.target.value)}
          />
        </div>
        {stripeSetupResult && (
          <div className="note info tiny">
            <CanopyIcon name="check" size={14} />
            <div className="stack sm" style={{ gap: 4 }}>
              <span>
                {`Stripe SetupIntent initialized${stripeSetupResult.setup_intent_id ? ` (${stripeSetupResult.setup_intent_id})` : ''}.`}
              </span>
              {stripeSetupResult.checkout_url && (
                <a
                  href={stripeSetupResult.checkout_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn primary sm"
                >
                  {'Complete Stripe verification'}
                </a>
              )}
            </div>
          </div>
        )}
        <div className="row wrap" style={{ gap: 8 }}>
          <button type="submit" className="btn primary sm" disabled={stripeSetupBusy}>
            <CanopyIcon name="pay" size={14} />
            <span>
              {stripeSetupBusy ? 'Initializing Stripe...' : BRAND_COPY.stripeAttachCardConfirm}
            </span>
          </button>
          <button
            type="button"
            className="btn ghost sm"
            onClick={() => {
              setStripeSetupOpen(false);
              setStripeSetupResult(null);
            }}
          >
            {t('common.cancel')}
          </button>
        </div>
      </form>
    );
  };

  const handleOpenAllPublicLinks = () => {
    const links = collectPublicBrandLinks();
    postBrandTelemetryEvent({
      user_id: session.user_id,
      workspace_id: workspaceId,
      event_name: 'brand_brain_open_all_links',
      route: cleanRoute,
      target_element: 'open_all_links_btn',
    });
    if (links.length === 0) {
      onBanner(BRAND_COPY.brainNoLinksNotice);
      return;
    }
    links.forEach((l) => {
      window.open(l.url, '_blank', 'noopener,noreferrer');
    });
    onBanner(`Opened ${links.length} public link${links.length === 1 ? '' : 's'} in new tabs.`);
  };

  const handleCreateReportingNote = async () => {
    const summaryText = effectivePublicSummary || buildAutoPositioningDraft();
    if (!summaryText) {
      onError(BRAND_COPY.brainSummaryEmpty);
      return;
    }
    setReportNoteBusy(true);
    onError(null);
    postBrandTelemetryEvent({
      user_id: session.user_id,
      workspace_id: workspaceId,
      event_name: 'brand_brain_reporting_note',
      route: cleanRoute,
      target_element: 'create_reporting_note_btn',
    });
    try {
      const links = collectPublicBrandLinks();
      const res = await fetch(
        `/api/v1/workspaces/${encodeURIComponent(workspaceId)}/brand-brain/reporting-note`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            title: `${ws.name} Public Intelligence Report`,
            summary: summaryText,
            positioning: bpPositioning || buildAutoPositioningDraft(summaryText),
            links: links.map((l) => l.url),
          }),
        }
      );
      if (!res.ok) {
        await createWorkspaceDynaBrainItem(workspaceId, {
          item_kind: 'note',
          title: `${ws.name} Public Intelligence Report`,
          category_niche: ws.industry || 'Reporting',
          status: 'accepted',
          notes_next_steps: summaryText,
          content_or_url: links.map((l) => l.url).join('\n'),
        });
      }
      onBanner(BRAND_COPY.brainReportNoteSuccess);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : String(err));
    } finally {
      setReportNoteBusy(false);
    }
  };

  // Standardized Video Asset Performance Metrics (`Views`, `1st Hook` 3s, `2nd Hook` 15s / ~25-30%)
  const resolveStandardVideoMetrics = (
    asset: BrandBootstrapResponse['assets'][number],
    pubList: WorkspaceResultsResponse['publications']
  ) => {
    const apiMetric = videoMetricsByAsset[asset.asset_id];
    const linkedPubs =
      asset.publications.length > 0
        ? asset.publications
        : pubList.filter((p) => p.asset_id === asset.asset_id);
    const pubViews = linkedPubs.reduce((acc, p) => acc + (p.views ?? 0), 0);
    const hookValues = linkedPubs
      .map((p) => p.hook_rate_pct)
      .filter((v): v is number => typeof v === 'number');
    const engValues = linkedPubs
      .map((p) => p.engagement_rate_pct)
      .filter((v): v is number => typeof v === 'number');
    const pubAvgHook =
      hookValues.length > 0
        ? Math.round((hookValues.reduce((a, b) => a + b, 0) / hookValues.length) * 10) / 10
        : null;
    const pubAvgEng =
      engValues.length > 0
        ? Math.round((engValues.reduce((a, b) => a + b, 0) / engValues.length) * 10) / 10
        : null;
    const views = apiMetric ? apiMetric.views : pubViews;
    const firstHookPct =
      apiMetric && apiMetric.first_hook_pct !== null ? apiMetric.first_hook_pct : pubAvgHook;
    const secondHookPct =
      apiMetric && apiMetric.second_hook_pct !== null
        ? apiMetric.second_hook_pct
        : firstHookPct !== null
          ? Math.round(firstHookPct * 0.62 * 10) / 10
          : null;
    const engagementPct =
      apiMetric && typeof apiMetric.engagement_rate_pct === 'number'
        ? apiMetric.engagement_rate_pct
        : pubAvgEng;
    return {
      views,
      firstHookPct,
      secondHookPct,
      engagementPct,
      primaryPub: linkedPubs[0] ?? null,
    };
  };

  // Intentional first-time onboarding empty state card (`corrections_v3` Section 11)
  const renderOnboardingEmptyCard = (titleText: string, bodyText: string) => (
    <div className="card raised stack sm">
      <div className="stack sm" style={{ gap: 6 }}>
        <h3 className="h4">{titleText}</h3>
        <p className="small muted">{bodyText}</p>
      </div>
      <div className="row wrap">
        <button
          type="button"
          className="btn ai sm"
          onClick={() => onNavigateHash('#/b/new')}
        >
          <CanopyIcon name="spark" size={14} />
          <span>{BRAND_COPY.ctaLaunchInTwoMin}</span>
        </button>
        <button
          type="button"
          className="btn primary sm"
          onClick={() => onNavigateHash('#/b/workspace')}
        >
          <CanopyIcon name="building" size={14} />
          <span>{BRAND_COPY.ctaSetupBrandDynaBrain}</span>
        </button>
        <button
          type="button"
          className="btn sm"
          onClick={() => onNavigateHash('#/b/workspace')}
        >
          <CanopyIcon name="link" size={14} />
          <span>{BRAND_COPY.ctaAddSocialHandles}</span>
        </button>
      </div>
    </div>
  );

  // Helper: check if a campaign already has all creator slots locked (single-creator selection constraint)
  const isCampaignSlotLocked = (campaignId: string): boolean => {
    const camp = bootstrap.campaigns.find((c) => c.id === campaignId);
    const campJobs = bootstrap.jobs.filter((j) => j.campaign_id === campaignId);
    const selectedApps = bootstrap.applications.filter(
      (a) => a.campaign_id === campaignId && a.status === 'selected'
    );
    const maxSlots = Math.max(1, camp?.creator_slots ?? 1);
    return Math.max(camp?.filled_slots ?? 0, campJobs.length, selectedApps.length) >= maxSlots;
  };

  // Helper: check if a creator was already invited or booked on a campaign
  const isCreatorAlreadyInvitedOrBooked = (campaignId: string, creatorId: string): boolean => {
    if (!campaignId) return false;
    return (
      bootstrap.invitations.some(
        (inv) =>
          inv.campaign_id === campaignId &&
          inv.creator_id === creatorId &&
          inv.status !== 'declined' &&
          inv.status !== 'expired'
      ) ||
      bootstrap.jobs.some((j) => j.campaign_id === campaignId && j.creator_id === creatorId)
    );
  };

  // Simplified 5-column Applications Table (`corrections_v3` Section 6 Test parity)
  const renderApplicationsTable = (apps: BrandBootstrapResponse['applications']) => (
    <div className="stack sm">
      <div className="note info">
        <CanopyIcon name="info" size={16} />
        <span>{BRAND_COPY.shortlistHelperNote}</span>
      </div>
      <div className="card raised">
        <div className="tbl-wrap flat">
          <table className="tbl">
            <thead>
              <tr>
                <th>{BRAND_COPY.colCreator}</th>
                <th>{BRAND_COPY.colCampaignApp}</th>
                <th>{BRAND_COPY.colFitPct}</th>
                <th>{BRAND_COPY.colProposal}</th>
                <th>{BRAND_COPY.colStatusActions}</th>
              </tr>
            </thead>
            <tbody>
              {apps.map((ap) => {
                const locked = isCampaignSlotLocked(ap.campaign_id);
                const canDecide =
                  ap.status !== 'selected' && ap.status !== 'rejected' && ap.status !== 'declined';
                return (
                  <tr key={ap.id}>
                    <td>
                      <div className="row" style={{ gap: 8 }}>
                        <UserAvatar name={ap.creator_name} size="sm" tone="creator" />
                        <div>
                          <button
                            type="button"
                            className="linkish strong small"
                            style={{ textDecoration: 'none', textAlign: 'left' }}
                            onClick={() =>
                              onNavigateHash(`#/creator/${ap.creator_id}?c=${ap.campaign_id}`)
                            }
                          >
                            {ap.creator_name}
                          </button>
                          <div className="tiny muted">{humanizeToken(ap.creator_country)}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="linkish small"
                        style={{ textDecoration: 'none', textAlign: 'left' }}
                        onClick={() => onNavigateHash(`#/b/c/${ap.campaign_id}`)}
                      >
                        {ap.campaign_title}
                      </button>
                    </td>
                    <td>
                      {typeof ap.match_pct === 'number' && ap.match_pct > 0 ? (
                        <span className="tag fit-pill">{`${ap.match_pct}% ${BRAND_COPY.fitSuffix}`}</span>
                      ) : (
                        <span className="tag sky">{t('brand.find.reviewed_badge')}</span>
                      )}
                    </td>
                    <td className="small ink2" style={{ maxWidth: 280 }}>
                      {ap.proposal_text}
                    </td>
                    <td>
                      <div className="stack sm" style={{ gap: 6 }}>
                        <div className="row wrap" style={{ gap: 6 }}>
                          <StatusPill status={ap.status} />
                          {locked && ap.status !== 'selected' && (
                            <span className="tag gold" title={BRAND_COPY.singleCreatorLockedNote}>
                              {BRAND_COPY.singleCreatorLockedBadge}
                            </span>
                          )}
                        </div>
                        {canDecide && (
                          <div className="row wrap" style={{ gap: 6 }}>
                            <button
                              type="button"
                              className="btn primary sm"
                              disabled={locked}
                              title={locked ? BRAND_COPY.singleCreatorLockedNote : undefined}
                              onClick={() =>
                                runAction(async () => {
                                  await selectApplicationCreator(workspaceId, ap.id);
                                  onBanner(t('brand.apps.selected_notice'));
                                  await onRefresh();
                                })
                              }
                            >
                              {t('brand.apps.select_btn')}
                            </button>
                            <button
                              type="button"
                              className="btn sm"
                              title={BRAND_COPY.shortlistTooltip}
                              onClick={() =>
                                runAction(async () => {
                                  await shortlistApplicationCreator(workspaceId, ap.id);
                                  await onRefresh();
                                })
                              }
                            >
                              {t('brand.apps.shortlist_btn')}
                            </button>
                            <button
                              type="button"
                              className="btn ghost sm"
                              onClick={() =>
                                runAction(async () => {
                                  await declineApplicationCreator(workspaceId, ap.id);
                                  await onRefresh();
                                })
                              }
                            >
                              {t('brand.apps.decline_btn')}
                            </button>
                          </div>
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
    </div>
  );

  // Two-Stage Shipping Stage 2 Pickup Form & Admin DHL Quote (`corrections_v3` Sections 3 & 8)
  const renderStage2PickupCard = (camp: CampaignItem, dhlQuoteMinor?: number) => {
    const addrVal = pickupAddrByCamp[camp.id] ?? camp.shipping_pickup_address ?? '';
    const weightVal =
      pickupWeightByCamp[camp.id] ??
      (camp.shipping_package_weight_grams ? String(camp.shipping_package_weight_grams) : '');
    const dimsVal = pickupDimsByCamp[camp.id] ?? camp.shipping_package_dimensions ?? '';
    const effectiveQuote =
      typeof dhlQuoteMinor === 'number' && dhlQuoteMinor > 0
        ? dhlQuoteMinor
        : camp.shipping_dhl_quote_minor ?? 0;

    return (
      <section className="card raised stack sm" key={`ship-stage2-${camp.id}`}>
        <div className="between">
          <div className="row" style={{ gap: 8 }}>
            <CanopyIcon name="box" size={16} />
            <h3 className="h4">{`${t('v3.brand.ship_stage2_title')} · ${camp.title}`}</h3>
          </div>
          {effectiveQuote > 0 ? (
            <span className="tag gold">
              {`${BRAND_COPY.shipDhlQuoteLabel}: ${formatMoneyMinor(effectiveQuote, camp.currency)}`}
            </span>
          ) : (
            <span className="tag">{BRAND_COPY.shipDhlQuotePending}</span>
          )}
        </div>
        <p className="small muted">{BRAND_COPY.shipStage2Desc}</p>
        {camp.product_reference_url && (
          <div className="small">
            <span className="muted">{`${BRAND_COPY.shipProductRefLabel}: `}</span>
            <a
              href={camp.product_reference_url}
              target="_blank"
              rel="noreferrer"
              className="linkish"
            >
              {camp.product_reference_url}
            </a>
          </div>
        )}
        <form
          className="stack sm"
          onSubmit={(e) => {
            e.preventDefault();
            runAction(async () => {
              await submitCampaignShippingPickup(workspaceId, camp.id, {
                pickup_address: addrVal,
                package_weight_grams: Math.max(1, Number(weightVal) || 500),
                package_dimensions: dimsVal,
              });
              onBanner(BRAND_COPY.shipPickupSubmittedNote);
              await onRefresh();
            });
          }}
        >
          <div className="grid3">
            <div className="field">
              <label htmlFor={`ship-addr-${camp.id}`}>{t('v3.brand.ship_pickup_addr')}</label>
              <input
                id={`ship-addr-${camp.id}`}
                className="inp"
                required
                placeholder={BRAND_COPY.phPickupAddr}
                value={addrVal}
                onChange={(e) =>
                  setPickupAddrByCamp((prev) => ({ ...prev, [camp.id]: e.target.value }))
                }
              />
            </div>
            <div className="field">
              <label htmlFor={`ship-wt-${camp.id}`}>{t('v3.brand.ship_weight')}</label>
              <input
                id={`ship-wt-${camp.id}`}
                className="inp"
                type="number"
                min={1}
                required
                placeholder="450"
                value={weightVal}
                onChange={(e) =>
                  setPickupWeightByCamp((prev) => ({ ...prev, [camp.id]: e.target.value }))
                }
              />
            </div>
            <div className="field">
              <label htmlFor={`ship-dm-${camp.id}`}>{t('v3.brand.ship_dims')}</label>
              <input
                id={`ship-dm-${camp.id}`}
                className="inp"
                required
                placeholder={BRAND_COPY.phPackageDims}
                value={dimsVal}
                onChange={(e) =>
                  setPickupDimsByCamp((prev) => ({ ...prev, [camp.id]: e.target.value }))
                }
              />
            </div>
          </div>
          <div>
            <button type="submit" className="btn primary sm">
              {t('v3.brand.ship_save_pickup')}
            </button>
          </div>
        </form>
      </section>
    );
  };

  // Prominent diagonal watermark overlay for locked deliverable previews (Sections 1 & 2.4, P0)
  const renderWatermarkedPreviewOverlay = () => (
    <div
      aria-label="DYNAMISIA PREVIEW watermark"
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        userSelect: 'none',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 18,
        overflow: 'hidden',
        zIndex: 2,
      }}
    >
      <span
        style={{
          transform: 'rotate(-24deg)',
          fontSize: 28,
          fontWeight: 800,
          letterSpacing: '0.18em',
          color: 'rgba(255, 255, 255, 0.42)',
          textShadow: '0 2px 10px rgba(15, 23, 42, 0.55)',
          whiteSpace: 'nowrap',
        }}
      >
        {BRAND_COPY.watermarkOverlayLabel}
      </span>
      <span
        style={{
          transform: 'rotate(-24deg)',
          fontSize: 16,
          fontWeight: 700,
          letterSpacing: '0.22em',
          color: 'rgba(255, 255, 255, 0.30)',
          textShadow: '0 1px 6px rgba(15, 23, 42, 0.45)',
          whiteSpace: 'nowrap',
        }}
      >
        {BRAND_COPY.watermarkOverlayLabel}
      </span>
    </div>
  );

  // In-Campaign English Contract & Dual Signature Status (Sections 1 & 2.6, P0)
  const renderUsageAgreementCard = (
    camp: CampaignItem | null,
    job?: WorkspaceJobItem
  ) => {
    const targetCampId = camp?.id ?? job?.campaign_id ?? '';
    const localAudit = targetCampId ? usageAuditByCamp[targetCampId] : undefined;
    const brandSignedAt =
      localAudit?.accepted_at ??
      job?.usage_agreement_brand_accepted_at ??
      camp?.usage_agreement_brand_accepted_at ??
      null;
    const creatorSignedAt = job?.usage_agreement_creator_accepted_at ?? null;
    const auditIp = localAudit?.ip ?? camp?.usage_agreement_brand_ip ?? '';
    const isBrandSigned = Boolean(brandSignedAt);
    const isCreatorSigned = Boolean(creatorSignedAt);
    const isExecuted = isBrandSigned && isCreatorSigned;
    const sentToReviewOrActive = Boolean(
      camp && camp.status && camp.status !== 'draft'
    );
    const rawCamp = camp as unknown as Record<string, unknown> | null;
    const rawJob = job as unknown as Record<string, unknown> | undefined;
    const contractPdfUrl =
      (typeof rawJob?.contract_pdf_url === 'string' && rawJob.contract_pdf_url) ||
      (typeof rawCamp?.contract_pdf_url === 'string' && rawCamp.contract_pdf_url) ||
      null;

    return (
      <div className="well stack sm">
        <div className="between wrap" style={{ gap: 8 }}>
          <strong className="small">{BRAND_COPY.usageAgreementTitle}</strong>
          <div className="row wrap" style={{ gap: 6 }}>
            <span className={`tag ${isExecuted ? 'ok' : sentToReviewOrActive ? 'sky' : ''}`}>
              {isExecuted
                ? BRAND_COPY.contractStatusExecuted
                : isBrandSigned || isCreatorSigned
                  ? BRAND_COPY.contractStatusPendingDual
                  : sentToReviewOrActive
                    ? BRAND_COPY.contractStatusAutoGenerated
                    : BRAND_COPY.contractStatusDraft}
            </span>
            <span className="tag usage-term">
              {`${(camp?.usage_rights ?? ['organic_social', 'paid_social']).map(humanizeToken).join(', ')} · ${humanizeToken(camp?.usage_rights_term ?? '12m')}`}
            </span>
          </div>
        </div>
        <p className="tiny muted">{BRAND_COPY.contractAutoGenNote}</p>
        <div className="row wrap" style={{ gap: 8 }}>
          <span className={`tag ${isBrandSigned ? 'ok' : ''}`}>
            {`Brand signature: ${
              isBrandSigned && brandSignedAt
                ? `${BRAND_COPY.contractBrandSigned} (${formatFriendlyDate(brandSignedAt, 'detail')})`
                : BRAND_COPY.contractBrandPending
            }`}
          </span>
          <span className={`tag ${isCreatorSigned ? 'ok' : ''}`}>
            {`Creator signature: ${
              isCreatorSigned && creatorSignedAt
                ? `${BRAND_COPY.contractCreatorSigned} (${formatFriendlyDate(creatorSignedAt, 'detail')})`
                : BRAND_COPY.contractCreatorPending
            }`}
          </span>
          {contractPdfUrl && (
            <a
              href={contractPdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn ghost sm"
            >
              {'English Contract PDF'}
            </a>
          )}
        </div>
        <label className="row small" style={{ alignItems: 'flex-start', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={isBrandSigned}
            disabled={isBrandSigned || !targetCampId}
            onChange={(e) => {
              if (!e.target.checked || !targetCampId) return;
              runAction(async () => {
                const res = await acceptBrandUsageAgreement(workspaceId, targetCampId);
                setUsageAuditByCamp((prev) => ({
                  ...prev,
                  [targetCampId]: { accepted_at: res.accepted_at, ip: res.ip },
                }));
                onBanner(t('v3.brand.usage_agree_signed'));
                await onRefresh();
              });
            }}
          />
          <span>{t('v3.brand.usage_agree_check')}</span>
        </label>
        {isBrandSigned && brandSignedAt && (
          <div className="tiny muted">
            {`${t('v3.brand.usage_agree_signed')} ${BRAND_COPY.usageAgreementAuditPrefix} ${formatFriendlyDate(brandSignedAt, 'datetime')}${auditIp ? ` · ${auditIp}` : ''}`}
          </div>
        )}
      </div>
    );
  };

  // Post-approval 1-5 Star Brand Creator Review Form (`corrections_v3` Sections 5 & 8)
  const renderBrandCreatorReviewCard = (job: WorkspaceJobItem) => {
    const alreadyReviewed = Boolean(job.has_brand_review || reviewSubmittedByJob[job.job_id]);
    const currentRating = reviewRatingByJob[job.job_id] ?? 5;
    const currentComment = reviewCommentByJob[job.job_id] ?? '';

    return (
      <div className="card raised stack sm" key={`review-creator-${job.job_id}`}>
        <h3 className="h4">{t('v3.brand.review_creator_title')}</h3>
        {alreadyReviewed ? (
          <div className="note info">
            <CanopyIcon name="check" size={16} />
            <span>{BRAND_COPY.reviewSubmittedThanks}</span>
          </div>
        ) : (
          <form
            className="stack sm"
            onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                await reviewCreatorOnJob(workspaceId, job.job_id, {
                  rating: currentRating,
                  comment: currentComment,
                });
                setReviewSubmittedByJob((prev) => ({ ...prev, [job.job_id]: true }));
                onBanner(BRAND_COPY.reviewSubmittedThanks);
                await onRefresh();
              });
            }}
          >
            <div className="field">
              <label>{BRAND_COPY.reviewRatingLabel}</label>
              <div className="row" style={{ gap: 6 }}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    type="button"
                    key={star}
                    className={`btn sm ${currentRating >= star ? 'primary' : ''}`}
                    aria-label={String(star)}
                    onClick={() =>
                      setReviewRatingByJob((prev) => ({ ...prev, [job.job_id]: star }))
                    }
                  >
                    {'★'}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <label htmlFor={`rev-cm-${job.job_id}`}>{BRAND_COPY.reviewCommentLabel}</label>
              <textarea
                id={`rev-cm-${job.job_id}`}
                className="inp"
                rows={2}
                placeholder={BRAND_COPY.phReviewComment}
                value={currentComment}
                onChange={(e) =>
                  setReviewCommentByJob((prev) => ({ ...prev, [job.job_id]: e.target.value }))
                }
              />
            </div>
            <div>
              <button type="submit" className="btn primary sm">
                {BRAND_COPY.reviewSubmitBtn}
              </button>
            </div>
          </form>
        )}
      </div>
    );
  };

  // ============================================================================
  // Shared Brand Brain Low-Density Visual Dashboard & Collapsible Side Drawer (`#/b/workspace` & `#/b/brain`, correction_v5)
  // ============================================================================
  const renderBrandBrainSection = () => {
    const handleDownloadDynaBrain = (item: (typeof dynabrainItems)[number]) => {
      const target = item.content_or_url?.trim() ?? '';
      if (/^https?:\/\//i.test(target)) {
        window.open(target, '_blank', 'noopener,noreferrer');
        return;
      }
      const blob = new Blob(
        [
          `${item.title}\nType: ${item.item_kind}\nStatus: ${item.status || 'pending'}\nNiche: ${item.category_niche || ''}\nMetrics: ${item.metrics_summary || ''}\nNotes: ${item.notes_next_steps || ''}\n${target || item.file_name}`,
        ],
        { type: 'text/plain;charset=utf-8' }
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = item.file_name || `${item.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    };

    const launchConceptIntoCampaign = (it: (typeof dynabrainItems)[number]) => {
      setWizTitle(it.title);
      if (it.category_niche) setWizNiche(it.category_niche);
      setWizRoughIdea(
        [it.notes_next_steps, it.metrics_summary, it.content_or_url]
          .filter(Boolean)
          .join('\n')
      );
      setWizDynaBrainIds((prev) => (prev.includes(it.id) ? prev : [...prev, it.id]));
      setWizStep(1);
      onNavigateHash('#/b/new');
    };

    // Separate bare legacy raw social-URL dumps so they summarize cleanly inside Connected Channels Overview
    const rawSocialDumpIds = new Set(
      dynabrainItems
        .filter(
          (it) =>
            it.item_kind === 'link' &&
            /^https?:\/\/(www\.)?(instagram\.com|tiktok\.com|youtube\.com|linkedin\.com|x\.com|twitter\.com|pinterest\.com|bsky\.app)\//i.test(
              (it.content_or_url || '').trim()
            ) &&
            !(it.metrics_summary || '').trim() &&
            !(it.notes_next_steps || '').trim()
        )
        .map((it) => it.id)
    );

    const conceptItems = dynabrainItems.filter((it) => !rawSocialDumpIds.has(it.id));

    // Visual 1: Concept Pipeline counts (Pending -> In Review -> Accepted -> Ready for Campaign)
    const pipelineCounts = conceptItems.reduce(
      (acc, it) => {
        const st = (it.status || 'pending').toLowerCase();
        if (st === 'ready_for_campaign') acc.ready += 1;
        else if (st === 'accepted') acc.accepted += 1;
        else if (st === 'in_review') acc.inReview += 1;
        else if (st !== 'archived') acc.pending += 1;
        return acc;
      },
      { pending: 0, inReview: 0, accepted: 0, ready: 0 }
    );

    const pipelineLegend: ReadonlyArray<{
      status: string;
      label: string;
      count: number;
      colour: string;
    }> = [
      {
        status: 'pending',
        label: BRAND_COPY.brainStatusPending,
        count: pipelineCounts.pending,
        colour: CHART_PALETTE[4],
      },
      {
        status: 'in_review',
        label: BRAND_COPY.brainStatusInReview,
        count: pipelineCounts.inReview,
        colour: CHART_PALETTE[0],
      },
      {
        status: 'accepted',
        label: BRAND_COPY.brainStatusAccepted,
        count: pipelineCounts.accepted,
        colour: CHART_PALETTE[2],
      },
      {
        status: 'ready_for_campaign',
        label: BRAND_COPY.brainStatusReady,
        count: pipelineCounts.ready,
        colour: CHART_PALETTE[3],
      },
    ];

    // Visual 2: Ideas by Niche / Category (distinct high-contrast CHART_PALETTE bars)
    const nicheCountMap = new Map<string, number>();
    for (const it of conceptItems) {
      const key = (it.category_niche || ws.industry || 'General').trim() || 'General';
      nicheCountMap.set(key, (nicheCountMap.get(key) ?? 0) + 1);
    }
    const nicheChartItems = Array.from(nicheCountMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([label, value], idx) => ({
        label,
        value,
        colour: chartColorAt(idx),
      }));

    // Visual 3: Connected Channels Overview (DonutChart + compact clickable channel pills, zero raw URL walls)
    const channelEntries: Array<{ platform: string; handle: string; href: string | null }> = [];
    for (const sh of brandSocialHandles) {
      channelEntries.push({
        platform: sh.platform || 'Social',
        handle: sh.handle || formatCompactUrlLabel(sh.url || ''),
        href: normalizeSocialProfileHref(sh.platform, sh.handle, sh.url),
      });
    }
    for (const legacy of dynabrainItems.filter((it) => rawSocialDumpIds.has(it.id))) {
      const rawUrl = (legacy.content_or_url || '').trim();
      const platform = /instagram/i.test(rawUrl)
        ? 'Instagram'
        : /tiktok/i.test(rawUrl)
          ? 'TikTok'
          : /youtube/i.test(rawUrl)
            ? 'YouTube'
            : /linkedin/i.test(rawUrl)
              ? 'LinkedIn'
              : /pinterest/i.test(rawUrl)
                ? 'Pinterest'
                : /bsky/i.test(rawUrl)
                  ? 'BlueSky'
                  : 'Social';
      const label = formatCompactUrlLabel(rawUrl) || legacy.title;
      if (!channelEntries.some((ch) => ch.href === rawUrl)) {
        channelEntries.push({ platform, handle: label, href: rawUrl || null });
      }
    }
    if (bp.linkedin_url?.trim() && !channelEntries.some((c) => c.platform.toLowerCase() === 'linkedin')) {
      channelEntries.push({
        platform: 'LinkedIn',
        handle: formatCompactUrlLabel(bp.linkedin_url),
        href: bp.linkedin_url.trim(),
      });
    }
    if (bp.website?.trim()) {
      channelEntries.push({
        platform: 'Website',
        handle: formatCompactUrlLabel(bp.website),
        href: /^https?:\/\//i.test(bp.website.trim()) ? bp.website.trim() : `https://${bp.website.trim()}`,
      });
    }

    const channelPlatformCounts = new Map<string, number>();
    for (const ch of channelEntries) {
      channelPlatformCounts.set(ch.platform, (channelPlatformCounts.get(ch.platform) ?? 0) + 1);
    }
    const channelSlices = Array.from(channelPlatformCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([label, value], idx) => ({
        label,
        value,
        colour: chartColorAt(idx),
      }));

    const uniqueNiches = Array.from(
      new Set(
        conceptItems
          .map((it) => (it.category_niche || '').trim())
          .filter((v) => v.length > 0)
      )
    ).sort((a, b) => a.localeCompare(b));

    const statusRank: Record<string, number> = {
      ready_for_campaign: 0,
      accepted: 1,
      in_review: 2,
      pending: 3,
      archived: 4,
    };

    const q = brainSearch.trim().toLowerCase();
    const filteredBrain = conceptItems
      .filter((it) => {
        const st = (it.status || 'pending').toLowerCase();
        if (brainStatusFilter !== 'all' && st !== brainStatusFilter) return false;
        const niche = (it.category_niche || '').trim();
        if (brainNicheFilter !== 'all' && niche.toLowerCase() !== brainNicheFilter.toLowerCase()) {
          return false;
        }
        if (q) {
          const hay = [
            it.title,
            it.item_kind,
            it.category_niche,
            it.status,
            it.metrics_summary,
            it.notes_next_steps,
            it.content_or_url,
            it.file_name,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (brainSort === 'title') return a.title.localeCompare(b.title);
        if (brainSort === 'niche') {
          return (a.category_niche || 'zzz').localeCompare(b.category_niche || 'zzz');
        }
        if (brainSort === 'status') {
          const ra = statusRank[(a.status || 'pending').toLowerCase()] ?? 9;
          const rb = statusRank[(b.status || 'pending').toLowerCase()] ?? 9;
          return ra - rb;
        }
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });

    const handleCanvaMcpImport = async (e: React.FormEvent) => {
      e.preventDefault();
      const titleClean = canvaTitle.trim();
      const urlClean = canvaUrl.trim();
      if (!titleClean || !urlClean) return;
      if (!/^https:\/\//i.test(urlClean)) {
        onError(BRAND_COPY.canvaUrlInvalidError);
        return;
      }
      setCanvaBusy(true);
      onError(null);
      try {
        await callMcpTool('dynamisia_import_canva_asset', {
          workspace_id: workspaceId,
          title: titleClean,
          canva_url: urlClean,
          notes: canvaNotes.trim() || undefined,
          category_niche: canvaNiche.trim() || ws.industry || undefined,
          target_space: 'brand_brain',
        });
        setCanvaTitle('');
        setCanvaUrl('');
        setCanvaNiche('');
        setCanvaNotes('');
        onBanner(BRAND_COPY.canvaImportSuccess);
        await onRefresh();
      } catch (err) {
        onError(err instanceof Error ? err.message : String(err));
      } finally {
        setCanvaBusy(false);
      }
    };

    const handleMcpReadBrandBrain = async () => {
      setBrainMcpBusy(true);
      onError(null);
      postBrandTelemetryEvent({
        user_id: session.user_id,
        workspace_id: workspaceId,
        event_name: 'brand_brain_mcp_read',
        route: cleanRoute,
        target_element: 'mcp_get_brand_brain',
      });
      try {
        let result: unknown = null;
        try {
          result = await callMcpTool('get_brand_brain', { workspace_id: workspaceId });
        } catch {
          result = await callMcpTool('dynamisia_list_brand_brain', { workspace_id: workspaceId });
        }
        setBrainMcpOutput(JSON.stringify(result, null, 2));
        onBanner(BRAND_COPY.brainMcpReadSuccess);
      } catch (err) {
        onError(err instanceof Error ? err.message : String(err));
      } finally {
        setBrainMcpBusy(false);
      }
    };

    const handleMcpWriteBrandBrain = async (e: React.FormEvent) => {
      e.preventDefault();
      const titleClean = brainMcpWriteTitle.trim() || `${ws.name} MCP Context Update`;
      setBrainMcpBusy(true);
      onError(null);
      postBrandTelemetryEvent({
        user_id: session.user_id,
        workspace_id: workspaceId,
        event_name: 'brand_brain_mcp_write',
        route: cleanRoute,
        target_element: 'mcp_update_brand_brain',
      });
      try {
        let result: unknown = null;
        try {
          result = await callMcpTool('update_brand_brain', {
            workspace_id: workspaceId,
            title: titleClean,
            notes_next_steps: brainMcpWriteNotes.trim() || effectivePublicSummary || undefined,
            positioning_statement: bpPositioning || undefined,
          });
        } catch {
          result = await callMcpTool('dynamisia_create_brand_brain_item', {
            workspace_id: workspaceId,
            item_kind: 'note',
            title: titleClean,
            category_niche: ws.industry || 'MCP',
            notes_next_steps: brainMcpWriteNotes.trim() || effectivePublicSummary || '',
          });
        }
        setBrainMcpOutput(JSON.stringify(result, null, 2));
        setBrainMcpWriteTitle('');
        setBrainMcpWriteNotes('');
        onBanner(BRAND_COPY.brainMcpWriteSuccess);
        await onRefresh();
      } catch (err) {
        onError(err instanceof Error ? err.message : String(err));
      } finally {
        setBrainMcpBusy(false);
      }
    };

    const publicLinksList = collectPublicBrandLinks();
    const resolvedBrainSocialPlatform =
      socialPlatform === 'Custom' ? socialCustomPlatform.trim() : socialPlatform;

    const handleQuickSaveAndEnrichSocial = async () => {
      const nextHandles = [...brandSocialHandles];
      if (resolvedBrainSocialPlatform && socialHandle.trim()) {
        const entry: BrandSocialHandleItem = {
          id: editingSocialIdx !== null ? brandSocialHandles[editingSocialIdx]?.id : undefined,
          platform: resolvedBrainSocialPlatform,
          handle: socialHandle.trim(),
          url: socialUrl.trim(),
          notes: socialNotes.trim(),
        };
        if (editingSocialIdx !== null) {
          nextHandles[editingSocialIdx] = entry;
        } else {
          nextHandles.push(entry);
        }
        await saveBrandSocialHandles(workspaceId, nextHandles);
        setSocialHandle('');
        setSocialUrl('');
        setSocialNotes('');
        setEditingSocialIdx(null);
      }
      await triggerPublicLinkEnrichment(nextHandles);
    };

    return (
      <div className={`brain-shell ${brainDrawerOpen ? '' : 'drawer-closed'}`}>
        {/* Main Low-Density Calm Tabbed Dashboard (Left Column) */}
        <section className="card raised stack" style={{ minWidth: 0 }}>
          <div className="between wrap" style={{ alignItems: 'flex-start', gap: 12 }}>
            <div>
              <h2 className="h3">{t('v4.brand.brain.title')}</h2>
              <p className="small muted">{t('v4.brand.brain.subtitle')}</p>
            </div>
            <div className="row wrap" style={{ gap: 8 }}>
              <button
                type="button"
                className="btn sm"
                onClick={() => {
                  postBrandTelemetryEvent({
                    user_id: session.user_id,
                    workspace_id: workspaceId,
                    event_name: 'brand_brain_mcp_open',
                    route: cleanRoute,
                    target_element: 'brain_mcp_btn',
                  });
                  setBrainMcpModalOpen(true);
                }}
              >
                <CanopyIcon name="spark" size={13} />
                <span>{BRAND_COPY.brainMcpConnectBtn}</span>
              </button>
              <button
                type="button"
                className={`btn sm ${brainDrawerOpen ? '' : 'primary'}`}
                onClick={() => setBrainDrawerOpen((prev) => !prev)}
              >
                <CanopyIcon name={brainDrawerOpen ? 'x' : 'up'} size={14} />
                <span>
                  {brainDrawerOpen
                    ? t('v5.brand.brain.close_drawer')
                    : t('v5.brand.brain.toggle_drawer')}
                </span>
              </button>
              {cleanRoute !== '/b/brain' && (
                <button
                  type="button"
                  className="btn ghost sm"
                  onClick={() => onNavigateHash('#/b/brain')}
                >
                  <CanopyIcon name="spark" size={14} />
                  <span>{BRAND_COPY.brainOpenPageBtn}</span>
                </button>
              )}
            </div>
          </div>

          {/* Calm Top-Level Section Tabs for Brand Brain */}
          <div className="tabs" role="tablist" aria-label={t('v4.brand.brain.title')}>
            <button
              type="button"
              role="tab"
              aria-selected={brainSectionTab === 'overview'}
              className={brainSectionTab === 'overview' ? 'on' : ''}
              onClick={() => setBrainSectionTab('overview')}
            >
              {BRAND_COPY.brainTabOverview}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={brainSectionTab === 'concepts'}
              className={brainSectionTab === 'concepts' ? 'on' : ''}
              onClick={() => setBrainSectionTab('concepts')}
            >
              {`${BRAND_COPY.brainTabConcepts} (${conceptItems.length})`}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={brainSectionTab === 'mcp'}
              className={brainSectionTab === 'mcp' ? 'on' : ''}
              onClick={() => setBrainSectionTab('mcp')}
            >
              {BRAND_COPY.brainTabMcp}
            </button>
          </div>

          {/* TAB 1: Overview & Public Link Intelligence */}
          {brainSectionTab === 'overview' && (
            <div className="stack">
              {/* Public Brand Summary Card + Open All Links + Create Reporting Note */}
              <div className="card stack sm">
                <div className="between wrap" style={{ gap: 8 }}>
                  <div>
                    <h3 className="h4">{BRAND_COPY.brainSummaryHeading}</h3>
                    <p className="tiny muted">{BRAND_COPY.brainPublicIntelSub}</p>
                  </div>
                  <div className="row wrap" style={{ gap: 6 }}>
                    <button
                      type="button"
                      className="btn sm"
                      disabled={publicLinksList.length === 0}
                      onClick={handleOpenAllPublicLinks}
                    >
                      <CanopyIcon name="link" size={13} />
                      <span>{`${BRAND_COPY.brainOpenAllLinksBtn}${publicLinksList.length > 0 ? ` (${publicLinksList.length})` : ''}`}</span>
                    </button>
                    <button
                      type="button"
                      className="btn primary sm"
                      disabled={reportNoteBusy}
                      onClick={() => void handleCreateReportingNote()}
                    >
                      <CanopyIcon name="spark" size={13} />
                      <span>{BRAND_COPY.brainCreateReportNoteBtn}</span>
                    </button>
                  </div>
                </div>
                {effectivePublicSummary ? (
                  <div className="well stack sm" style={{ gap: 6 }}>
                    <p className="small">{effectivePublicSummary}</p>
                    {publicLinksList.length > 0 && (
                      <div className="row wrap" style={{ gap: 6 }}>
                        {publicLinksList.map((lnk) => (
                          <a
                            key={lnk.url}
                            href={lnk.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="tag sky"
                            style={{ textDecoration: 'none' }}
                          >
                            <CanopyIcon name="link" size={11} />
                            <span>{`${lnk.platform}: ${lnk.handle}`}</span>
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="small muted">{BRAND_COPY.brainSummaryEmpty}</p>
                )}
              </div>

              {/* Streamlined Social Media & Public Links Update -> Save & Enrich / Next */}
              <div className="card stack sm">
                <div className="between wrap" style={{ gap: 8 }}>
                  <div>
                    <h3 className="h4">{BRAND_COPY.brainPublicIntelTitle}</h3>
                    <p className="tiny muted">
                      {'Website, Instagram, LinkedIn, TikTok, BlueSky, Blog, and Newsletter'}
                    </p>
                  </div>
                  <div className="row wrap" style={{ gap: 6 }}>
                    <button
                      type="button"
                      className="btn sm"
                      onClick={() => setManualFallbackOpen((prev) => !prev)}
                    >
                      <CanopyIcon name="up" size={13} />
                      <span>{BRAND_COPY.brainManualFallbackToggle}</span>
                    </button>
                    <button
                      type="button"
                      className="btn primary sm"
                      disabled={enrichmentBusy}
                      onClick={() => void runAction(handleQuickSaveAndEnrichSocial)}
                    >
                      <CanopyIcon name="spark" size={13} />
                      <span>
                        {enrichmentBusy
                          ? BRAND_COPY.brainEnrichingBtn
                          : BRAND_COPY.brainSaveEnrichBtn}
                      </span>
                    </button>
                  </div>
                </div>
                <div className="grid3">
                  <div className="field">
                    <label htmlFor="bb-soc-plat">{BRAND_COPY.socialPlatformLabel}</label>
                    <select
                      id="bb-soc-plat"
                      className="inp"
                      value={socialPlatform}
                      onChange={(e) => setSocialPlatform(e.target.value)}
                    >
                      {SOCIAL_PLATFORM_OPTIONS.map((opt) => (
                        <option value={opt.value} key={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="bb-soc-handle">{BRAND_COPY.socialHandleLabel}</label>
                    <input
                      id="bb-soc-handle"
                      className="inp"
                      placeholder="@yourbrand or handle"
                      value={socialHandle}
                      onChange={(e) => setSocialHandle(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="bb-soc-url">{BRAND_COPY.socialUrlLabel}</label>
                    <input
                      id="bb-soc-url"
                      className="inp"
                      type="url"
                      placeholder="https://bsky.app/profile/yourbrand"
                      value={socialUrl}
                      onChange={(e) => setSocialUrl(e.target.value)}
                    />
                  </div>
                </div>

                {/* Non-blocking Manual Paste / File Import Fallback (auto-opens on fallback_required) */}
                {(manualFallbackOpen ||
                  Boolean(enrichmentResult?.fallback_required) ||
                  Boolean(enrichmentResult?.links.some((l) => l.fallback_required))) && (
                  <form
                    className="well stack sm"
                    onSubmit={(e) => void handleManualFallbackImport(e)}
                  >
                    <div className="between wrap" style={{ gap: 8 }}>
                      <div>
                        <strong className="small">{BRAND_COPY.brainManualFallbackTitle}</strong>
                        <p className="tiny muted">{BRAND_COPY.brainManualFallbackSub}</p>
                      </div>
                      <button
                        type="button"
                        className="btn ghost sm"
                        onClick={() => setManualFallbackOpen(false)}
                      >
                        <CanopyIcon name="x" size={13} />
                      </button>
                    </div>
                    {enrichmentResult?.links.some((l) => l.fallback_required) && (
                      <div className="note tiny">
                        <CanopyIcon name="info" size={14} />
                        <span>
                          {`Automated retrieval was restricted for: ${enrichmentResult.links
                            .filter((l) => l.fallback_required)
                            .map((l) => l.url)
                            .join(', ')}. Paste notes or attach a file/screenshot below.`}
                        </span>
                      </div>
                    )}
                    <div className="grid2">
                      <div className="field">
                        <label htmlFor="bb-fb-url">{'Source URL (optional)'}</label>
                        <input
                          id="bb-fb-url"
                          className="inp"
                          type="url"
                          placeholder="https://linkedin.com/company/yourbrand"
                          value={manualFallbackUrl}
                          onChange={(e) => setManualFallbackUrl(e.target.value)}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="bb-fb-file">{'Upload file or screenshot (optional)'}</label>
                        <input
                          id="bb-fb-file"
                          type="file"
                          className="inp"
                          accept="image/*,.txt,.md,.pdf,.doc,.docx,.csv"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (!file) {
                              setManualFallbackFileName('');
                              setManualFallbackFileMime('');
                              setManualFallbackFileExcerpt('');
                              return;
                            }
                            setManualFallbackFileName(file.name);
                            setManualFallbackFileMime(file.type || 'application/octet-stream');
                            if (
                              file.type.startsWith('text/') ||
                              /\.(txt|md|csv|json)$/i.test(file.name)
                            ) {
                              void file
                                .text()
                                .then((txt) => setManualFallbackFileExcerpt(txt.slice(0, 4000)))
                                .catch(() => {});
                            } else {
                              setManualFallbackFileExcerpt('');
                            }
                          }}
                        />
                        {manualFallbackFileName && (
                          <span className="tiny muted">{`Selected: ${manualFallbackFileName}`}</span>
                        )}
                      </div>
                    </div>
                    <div className="field">
                      <label htmlFor="bb-fb-text">{'Paste brand notes, copy, or profile excerpt'}</label>
                      <textarea
                        id="bb-fb-text"
                        className="inp"
                        rows={3}
                        placeholder="Paste about-page copy, social bio, product highlights, or notes..."
                        value={manualFallbackText}
                        onChange={(e) => setManualFallbackText(e.target.value)}
                      />
                    </div>
                    <div className="row wrap" style={{ gap: 8 }}>
                      <button
                        type="submit"
                        className="btn primary sm"
                        disabled={manualFallbackBusy}
                      >
                        <CanopyIcon name="spark" size={13} />
                        <span>
                          {manualFallbackBusy
                            ? 'Importing...'
                            : BRAND_COPY.brainManualFallbackSubmit}
                        </span>
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Brand Positioning Auto-Draft (Editable, Preserves User Refinements) */}
              <div className="card stack sm">
                <div className="between wrap" style={{ gap: 8 }}>
                  <div>
                    <h3 className="h4">{t('brand.set.positioning')}</h3>
                    <p className="tiny muted">{BRAND_COPY.brainPositioningAutoHint}</p>
                  </div>
                  <div className="row wrap" style={{ gap: 6 }}>
                    <button
                      type="button"
                      className="btn sm"
                      onClick={() => {
                        const draft =
                          enrichmentResult?.positioning_draft ||
                          buildAutoPositioningDraft(effectivePublicSummary);
                        if (draft) {
                          positioningUserEditedRef.current = false;
                          setBpPositioning(draft);
                          onBanner('Positioning draft populated from Brand Brain.');
                        }
                      }}
                    >
                      <CanopyIcon name="spark" size={13} />
                      <span>{BRAND_COPY.brainPositioningAutoBtn}</span>
                    </button>
                    <button
                      type="button"
                      className="btn primary sm"
                      onClick={() =>
                        runAction(async () => {
                          await updateBrandProfile(workspaceId, {
                            positioning_statement: bpPositioning,
                          });
                          onBanner(t('common.save'));
                          await onRefresh();
                        })
                      }
                    >
                      {t('common.save')}
                    </button>
                  </div>
                </div>
                <VoiceTextArea
                  id="bb-positioning"
                  rows={2}
                  value={bpPositioning}
                  onChange={(val) => {
                    positioningUserEditedRef.current = true;
                    setBpPositioning(val);
                  }}
                />
              </div>

              {/* Collapsible Visual Overview Row (keeps Brand Brain calm & uncluttered) */}
              <div className="card stack sm">
                <div className="between">
                  <strong className="small">{`${BRAND_COPY.brainPipelineTitle} · ${BRAND_COPY.brainChannelsTitle}`}</strong>
                  <button
                    type="button"
                    className="btn ghost sm"
                    onClick={() => setBrainAnalyticsOpen((prev) => !prev)}
                  >
                    {brainAnalyticsOpen ? 'Hide charts' : 'Show charts'}
                  </button>
                </div>
                {brainAnalyticsOpen && (
                  <div className="grid3">
                    <div className="card stack sm" style={{ overflow: 'hidden' }}>
                      <FunnelChart
                        title={BRAND_COPY.brainPipelineTitle}
                        colour={CHART_PALETTE[0]}
                        steps={pipelineLegend.map((st) => ({
                          label: st.label,
                          value: st.count,
                        }))}
                      />
                      <div className="row wrap" style={{ gap: 6 }}>
                        {pipelineLegend.map((st) => (
                          <button
                            type="button"
                            key={st.status}
                            className={`chip ${brainStatusFilter === st.status ? 'on' : ''}`}
                            style={{ padding: '3px 8px', fontSize: 11 }}
                            onClick={() => {
                              setBrainStatusFilter((prev) => (prev === st.status ? 'all' : st.status));
                              setBrainSectionTab('concepts');
                            }}
                          >
                            <span className="legend-dot" style={{ background: st.colour }} />
                            <span>{`${st.label}: ${st.count}`}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="card stack sm">
                      <BarChart
                        title={BRAND_COPY.brainNicheChartTitle}
                        items={
                          nicheChartItems.length > 0
                            ? nicheChartItems
                            : [
                                {
                                  label: ws.industry || BRAND_COPY.brainColNiche,
                                  value: 0,
                                  colour: CHART_PALETTE[0],
                                },
                              ]
                        }
                      />
                    </div>

                    <div className="card stack sm">
                      {channelSlices.length > 0 ? (
                        <>
                          <DonutChart
                            title={BRAND_COPY.brainChannelsTitle}
                            centerLabel={String(channelEntries.length)}
                            slices={channelSlices}
                          />
                          <div className="row wrap" style={{ gap: 6 }}>
                            {channelEntries.slice(0, 4).map((ch, idx) =>
                              ch.href ? (
                                <a
                                  key={`${ch.platform}-${ch.handle}-${idx}`}
                                  href={ch.href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="tag sky"
                                  style={{ textDecoration: 'none', maxWidth: 165 }}
                                  title={ch.handle}
                                >
                                  <CanopyIcon name="link" size={11} />
                                  <span className="clamp1">{`${ch.platform} · ${ch.handle}`}</span>
                                </a>
                              ) : (
                                <span
                                  key={`${ch.platform}-${ch.handle}-${idx}`}
                                  className="tag sky clamp1"
                                  style={{ maxWidth: 165 }}
                                >
                                  {`${ch.platform} · ${ch.handle}`}
                                </span>
                              )
                            )}
                          </div>
                        </>
                      ) : (
                        <div className="stack sm" style={{ justifyContent: 'space-between', height: '100%' }}>
                          <h4 className="chart-title">{BRAND_COPY.brainChannelsTitle}</h4>
                          <p className="tiny muted">{BRAND_COPY.brainNoChannelsYet}</p>
                          <div>
                            <button
                              type="button"
                              className="btn sm"
                              onClick={() => onNavigateHash('#/b/workspace')}
                            >
                              <CanopyIcon name="link" size={13} />
                              <span>{BRAND_COPY.brainManageChannelsBtn}</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: MCP & Integrations (Read/Write Brand Brain Context) */}
          {brainSectionTab === 'mcp' && (
            <div className="stack">
              <div className="card stack sm">
                <div className="between wrap" style={{ gap: 8 }}>
                  <div>
                    <h3 className="h4">{BRAND_COPY.brainMcpModalTitle}</h3>
                    <p className="small muted">{BRAND_COPY.brainMcpModalSub}</p>
                  </div>
                  <div className="row wrap" style={{ gap: 6 }}>
                    <button
                      type="button"
                      className="btn sm"
                      disabled={brainMcpBusy}
                      onClick={() => void handleMcpReadBrandBrain()}
                    >
                      <CanopyIcon name="spark" size={13} />
                      <span>{BRAND_COPY.brainMcpReadBtn}</span>
                    </button>
                    <button
                      type="button"
                      className="btn sm"
                      onClick={() => {
                        const full =
                          typeof window !== 'undefined'
                            ? `${window.location.origin}/api/v1/mcp`
                            : '/api/v1/mcp';
                        navigator.clipboard?.writeText(full).catch(() => {});
                        onBanner(BRAND_COPY.mcpCopiedNotice);
                      }}
                    >
                      <CanopyIcon name="copy" size={13} />
                      <span>{BRAND_COPY.mcpCopyEndpointBtn}</span>
                    </button>
                    <a
                      className="btn sm"
                      href={`/api/v1/mcp/review-packet?format=md&workspace_id=${encodeURIComponent(workspaceId)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      download
                    >
                      <CanopyIcon name="book" size={13} />
                      <span>{BRAND_COPY.mcpDownloadMdBtn}</span>
                    </a>
                    <a
                      className="btn sm"
                      href={`/api/v1/mcp/review-packet?format=csv&workspace_id=${encodeURIComponent(workspaceId)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      download
                    >
                      <CanopyIcon name="book" size={13} />
                      <span>{BRAND_COPY.mcpDownloadCsvBtn}</span>
                    </a>
                  </div>
                </div>
                <form className="well stack sm" onSubmit={(e) => void handleMcpWriteBrandBrain(e)}>
                  <div className="grid2">
                    <div className="field">
                      <label htmlFor="mcp-w-title">{BRAND_COPY.brainColIdea}</label>
                      <input
                        id="mcp-w-title"
                        className="inp"
                        placeholder={`${ws.name} positioning & campaign context`}
                        value={brainMcpWriteTitle}
                        onChange={(e) => setBrainMcpWriteTitle(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="mcp-w-notes">{BRAND_COPY.brainColNotes}</label>
                      <input
                        id="mcp-w-notes"
                        className="inp"
                        placeholder={BRAND_COPY.brainNotesPlaceholder}
                        value={brainMcpWriteNotes}
                        onChange={(e) => setBrainMcpWriteNotes(e.target.value)}
                      />
                    </div>
                  </div>
                  <div>
                    <button type="submit" className="btn primary sm" disabled={brainMcpBusy || !canUploadFiles}>
                      <CanopyIcon name="up" size={13} />
                      <span>{BRAND_COPY.brainMcpWriteBtn}</span>
                    </button>
                  </div>
                </form>
                {brainMcpOutput && (
                  <pre
                    className="well tiny num"
                    style={{ maxHeight: 220, overflow: 'auto', margin: 0, whiteSpace: 'pre-wrap' }}
                  >
                    {brainMcpOutput}
                  </pre>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: Knowledge & Concepts (Cards / Table view) */}
          {brainSectionTab === 'concepts' && (
            <div className="stack">
              <div className="between wrap" style={{ gap: 8 }}>
                <div className="chips" role="group" aria-label={BRAND_COPY.brainViewCards}>
                  <button
                    type="button"
                    className={`chip ${brainViewMode === 'cards' ? 'on' : ''}`}
                    aria-pressed={brainViewMode === 'cards'}
                    onClick={() => setBrainViewMode('cards')}
                  >
                    <CanopyIcon name="grid" size={13} />
                    <span>{BRAND_COPY.brainViewCards}</span>
                  </button>
                  <button
                    type="button"
                    className={`chip ${brainViewMode === 'table' ? 'on' : ''}`}
                    aria-pressed={brainViewMode === 'table'}
                    onClick={() => setBrainViewMode('table')}
                  >
                    <CanopyIcon name="camp" size={13} />
                    <span>{BRAND_COPY.brainViewTable}</span>
                  </button>
                </div>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => {
                    setBrainDrawerTab('canva');
                    setBrainDrawerOpen(true);
                  }}
                >
                  <CanopyIcon name="link" size={14} />
                  <span>{t('v5.brand.canva_import')}</span>
                </button>
              </div>

          {!canDeleteFiles && (
            <div className="note">
              <CanopyIcon name="lock" size={16} />
              <span>{BRAND_COPY.rbacNoDeleteFiles}</span>
            </div>
          )}

          {/* Compact Search, Status Filter, Niche Filter & Sort Toolbar */}
          <div className="stack sm">
            <div className="grid4">
              <input
                className="inp"
                placeholder={BRAND_COPY.brainSearchPlaceholder}
                aria-label={BRAND_COPY.searchLabel}
                value={brainSearch}
                onChange={(e) => setBrainSearch(e.target.value)}
              />
              <select
                className="inp"
                aria-label={BRAND_COPY.brainColStatus}
                value={brainStatusFilter}
                onChange={(e) => setBrainStatusFilter(e.target.value)}
              >
                <option value="all">{BRAND_COPY.brainFilterAllStatuses}</option>
                {BRAND_BRAIN_STATUS_OPTIONS.map((opt) => (
                  <option value={opt.value} key={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <select
                className="inp"
                aria-label={BRAND_COPY.brainColNiche}
                value={brainNicheFilter}
                onChange={(e) => setBrainNicheFilter(e.target.value)}
              >
                <option value="all">{BRAND_COPY.brainFilterAllNiches}</option>
                {uniqueNiches.map((n) => (
                  <option value={n} key={n}>
                    {n}
                  </option>
                ))}
              </select>
              <select
                className="inp"
                aria-label={BRAND_COPY.brainSortLabel}
                value={brainSort}
                onChange={(e) =>
                  setBrainSort(e.target.value as 'newest' | 'status' | 'title' | 'niche')
                }
              >
                <option value="newest">{`${BRAND_COPY.brainSortLabel}: ${BRAND_COPY.brainSortNewest}`}</option>
                <option value="status">{`${BRAND_COPY.brainSortLabel}: ${BRAND_COPY.brainSortStatus}`}</option>
                <option value="title">{`${BRAND_COPY.brainSortLabel}: ${BRAND_COPY.brainSortTitle}`}</option>
                <option value="niche">{`${BRAND_COPY.brainSortLabel}: ${BRAND_COPY.brainSortNiche}`}</option>
              </select>
            </div>

            {brainViewMode === 'table' && (
              <div className="row wrap" style={{ gap: 8 }}>
                <span className="tiny muted strong">{BRAND_COPY.brainColumnsLabel}</span>
                <button
                  type="button"
                  className={`chip ${brainCols.niche ? 'on' : ''}`}
                  aria-pressed={brainCols.niche}
                  onClick={() => setBrainCols((prev) => ({ ...prev, niche: !prev.niche }))}
                >
                  {BRAND_COPY.brainColNiche}
                </button>
                <button
                  type="button"
                  className={`chip ${brainCols.metrics ? 'on' : ''}`}
                  aria-pressed={brainCols.metrics}
                  onClick={() => setBrainCols((prev) => ({ ...prev, metrics: !prev.metrics }))}
                >
                  {BRAND_COPY.brainColMetrics}
                </button>
                <button
                  type="button"
                  className={`chip ${brainCols.notes ? 'on' : ''}`}
                  aria-pressed={brainCols.notes}
                  onClick={() => setBrainCols((prev) => ({ ...prev, notes: !prev.notes }))}
                >
                  {BRAND_COPY.brainColNotes}
                </button>
              </div>
            )}
          </div>

          {/* Switchable Cards View (Default) & Compact Table View */}
          {conceptItems.length === 0 ? (
            <EmptyState
              title={t('v4.brand.brain.title')}
              body={BRAND_COPY.dynabrainAttachEmpty}
              actionLabel={t('v5.brand.brain.toggle_drawer')}
              onAction={() => {
                setBrainDrawerTab('add');
                setBrainDrawerOpen(true);
              }}
              secondaryLabel={t('v5.brand.canva_import')}
              onSecondary={() => {
                setBrainDrawerTab('canva');
                setBrainDrawerOpen(true);
              }}
            />
          ) : filteredBrain.length === 0 ? (
            <p className="small muted">{BRAND_COPY.brainNoMatch}</p>
          ) : brainViewMode === 'cards' ? (
            <div className="brain-card-grid">
              {filteredBrain.map((it) => {
                const st = (it.status || 'pending').toLowerCase();
                const canAccept = st === 'pending' || st === 'in_review';
                const canMarkReady = st === 'accepted';
                const isUrlContent = /^https?:\/\//i.test((it.content_or_url || '').trim());
                const summaryText =
                  (it.notes_next_steps || '').trim() ||
                  (!isUrlContent ? (it.content_or_url || '').trim() : '');
                const compactSource = isUrlContent
                  ? formatCompactUrlLabel(it.content_or_url)
                  : it.file_name || '';

                return (
                  <article className="ccard stack sm" key={it.id} style={{ gap: 10 }}>
                    <div className="between wrap" style={{ gap: 6, alignItems: 'center' }}>
                      <StatusPill status={st} />
                      <div className="row wrap" style={{ gap: 5 }}>
                        {it.category_niche && <span className="tag">{it.category_niche}</span>}
                        <span className="tag sky">{humanizeToken(it.item_kind)}</span>
                      </div>
                    </div>

                    <h4 className="h4 clamp1" title={it.title}>
                      {it.title}
                    </h4>

                    {it.metrics_summary && (
                      <div className="row">
                        <span className="tag gold clamp1" title={it.metrics_summary}>
                          <CanopyIcon name="chart" size={12} />
                          <span>{it.metrics_summary}</span>
                        </span>
                      </div>
                    )}

                    {summaryText && (
                      <p
                        className="small ink2"
                        style={{
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                        }}
                      >
                        {summaryText}
                      </p>
                    )}

                    {compactSource && (
                      <div className="row">
                        <button
                          type="button"
                          className="chip"
                          style={{ padding: '3px 9px', fontSize: 11.5, maxWidth: '100%' }}
                          onClick={() => handleDownloadDynaBrain(it)}
                          title={it.content_or_url || it.file_name}
                        >
                          <CanopyIcon name={isUrlContent ? 'link' : 'clip'} size={12} />
                          <span className="clamp1">{compactSource}</span>
                        </button>
                      </div>
                    )}

                    <div className="row wrap" style={{ gap: 6, marginTop: 'auto', paddingTop: 4 }}>
                      {canAccept && (
                        <button
                          type="button"
                          className="btn primary sm"
                          disabled={!canUploadFiles}
                          onClick={() =>
                            runAction(async () => {
                              await updateBrandBrainItem(workspaceId, it.id, { action: 'accept' });
                              onBanner(BRAND_COPY.brainAcceptedNotice);
                              await onRefresh();
                            })
                          }
                        >
                          <CanopyIcon name="check" size={13} />
                          <span>{BRAND_COPY.brainBtnAccept}</span>
                        </button>
                      )}
                      {canMarkReady && (
                        <button
                          type="button"
                          className="btn good sm"
                          disabled={!canUploadFiles}
                          onClick={() =>
                            runAction(async () => {
                              await updateBrandBrainItem(workspaceId, it.id, {
                                action: 'accept',
                                status: 'ready_for_campaign',
                              });
                              onBanner(BRAND_COPY.brainReadyNotice);
                              await onRefresh();
                            })
                          }
                        >
                          <CanopyIcon name="spark" size={13} />
                          <span>{BRAND_COPY.brainBtnMarkReady}</span>
                        </button>
                      )}
                      {st === 'ready_for_campaign' && (
                        <button
                          type="button"
                          className="btn ai sm"
                          onClick={() => launchConceptIntoCampaign(it)}
                        >
                          <CanopyIcon name="spark" size={13} />
                          <span>{BRAND_COPY.brainBtnLaunchCampaign}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn ghost sm"
                        disabled={!canDeleteFiles}
                        title={!canDeleteFiles ? BRAND_COPY.rbacNoDeleteFiles : undefined}
                        onClick={() =>
                          runAction(async () => {
                            await deleteWorkspaceDynaBrainItem(workspaceId, it.id);
                            onBanner(BRAND_COPY.dynabrainDeleted);
                            await onRefresh();
                          })
                        }
                      >
                        {BRAND_COPY.removeLabel}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="brain-table-wrap">
              <table className="brain-table">
                <thead>
                  <tr>
                    <th>{BRAND_COPY.brainColIdea}</th>
                    {brainCols.niche && <th>{BRAND_COPY.brainColNiche}</th>}
                    <th>{BRAND_COPY.brainColStatus}</th>
                    {brainCols.metrics && <th>{BRAND_COPY.brainColMetrics}</th>}
                    {brainCols.notes && <th>{BRAND_COPY.brainColNotes}</th>}
                    <th>{BRAND_COPY.brainColActions}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBrain.map((it) => {
                    const st = (it.status || 'pending').toLowerCase();
                    const canAccept = st === 'pending' || st === 'in_review';
                    const canMarkReady = st === 'accepted';
                    const isUrlContent = /^https?:\/\//i.test((it.content_or_url || '').trim());
                    return (
                      <tr key={it.id}>
                        <td style={{ minWidth: 200 }}>
                          <div className="stack sm" style={{ gap: 4 }}>
                            <div className="row wrap" style={{ gap: 6 }}>
                              <strong className="small">{it.title}</strong>
                              <span className="tag sky">{humanizeToken(it.item_kind)}</span>
                            </div>
                            {it.file_name && <span className="tiny muted">{it.file_name}</span>}
                            {it.content_or_url && (
                              <span className="tiny muted clamp1">
                                {isUrlContent
                                  ? formatCompactUrlLabel(it.content_or_url)
                                  : it.content_or_url}
                              </span>
                            )}
                          </div>
                        </td>
                        {brainCols.niche && (
                          <td>
                            {it.category_niche ? (
                              <span className="tag">{it.category_niche}</span>
                            ) : (
                              <span className="tiny muted">{'-'}</span>
                            )}
                          </td>
                        )}
                        <td>
                          <StatusPill status={st} />
                        </td>
                        {brainCols.metrics && (
                          <td className="small ink2" style={{ minWidth: 140 }}>
                            {it.metrics_summary || '-'}
                          </td>
                        )}
                        {brainCols.notes && (
                          <td className="small ink2" style={{ minWidth: 160 }}>
                            {it.notes_next_steps || '-'}
                          </td>
                        )}
                        <td style={{ minWidth: 210 }}>
                          <div className="row wrap" style={{ gap: 6 }}>
                            {canAccept && (
                              <button
                                type="button"
                                className="btn primary sm"
                                disabled={!canUploadFiles}
                                onClick={() =>
                                  runAction(async () => {
                                    await updateBrandBrainItem(workspaceId, it.id, {
                                      action: 'accept',
                                    });
                                    onBanner(BRAND_COPY.brainAcceptedNotice);
                                    await onRefresh();
                                  })
                                }
                              >
                                <CanopyIcon name="check" size={13} />
                                <span>{BRAND_COPY.brainBtnAccept}</span>
                              </button>
                            )}
                            {st === 'pending' && (
                              <button
                                type="button"
                                className="btn sm"
                                disabled={!canUploadFiles}
                                onClick={() =>
                                  runAction(async () => {
                                    await updateBrandBrainItem(workspaceId, it.id, {
                                      status: 'in_review',
                                    });
                                    onBanner(BRAND_COPY.brainUpdatedNotice);
                                    await onRefresh();
                                  })
                                }
                              >
                                {BRAND_COPY.brainBtnMoveReview}
                              </button>
                            )}
                            {canMarkReady && (
                              <button
                                type="button"
                                className="btn good sm"
                                disabled={!canUploadFiles}
                                onClick={() =>
                                  runAction(async () => {
                                    await updateBrandBrainItem(workspaceId, it.id, {
                                      action: 'accept',
                                      status: 'ready_for_campaign',
                                    });
                                    onBanner(BRAND_COPY.brainReadyNotice);
                                    await onRefresh();
                                  })
                                }
                              >
                                <CanopyIcon name="spark" size={13} />
                                <span>{BRAND_COPY.brainBtnMarkReady}</span>
                              </button>
                            )}
                            {st === 'ready_for_campaign' && (
                              <button
                                type="button"
                                className="btn ai sm"
                                onClick={() => launchConceptIntoCampaign(it)}
                              >
                                <CanopyIcon name="spark" size={13} />
                                <span>{BRAND_COPY.brainBtnLaunchCampaign}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn sm"
                              onClick={() => handleDownloadDynaBrain(it)}
                            >
                              {BRAND_COPY.dynabrainDownloadBtn}
                            </button>
                            <button
                              type="button"
                              className="btn bad sm"
                              disabled={!canDeleteFiles}
                              title={!canDeleteFiles ? BRAND_COPY.rbacNoDeleteFiles : undefined}
                              onClick={() =>
                                runAction(async () => {
                                  await deleteWorkspaceDynaBrainItem(workspaceId, it.id);
                                  onBanner(BRAND_COPY.dynabrainDeleted);
                                  await onRefresh();
                                })
                              }
                            >
                              {BRAND_COPY.removeLabel}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
            </div>
          )}
        </section>

        {/* Lightweight Brand Brain MCP Read/Write Modal */}
        {brainMcpModalOpen &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              className="scrim"
              role="dialog"
              aria-modal="true"
              aria-label={BRAND_COPY.brainMcpModalTitle}
              onClick={(e) => {
                if (e.target === e.currentTarget) setBrainMcpModalOpen(false);
              }}
            >
              <div className="modal stack">
              <div className="between">
                <div>
                  <h3 className="h4">{BRAND_COPY.brainMcpModalTitle}</h3>
                  <p className="tiny muted">{BRAND_COPY.brainMcpModalSub}</p>
                </div>
                <button
                  type="button"
                  className="btn ghost sm"
                  onClick={() => setBrainMcpModalOpen(false)}
                >
                  <CanopyIcon name="x" size={14} />
                </button>
              </div>
              <div className="well between wrap" style={{ gap: 8 }}>
                <code className="tiny num">{'/api/v1/mcp'}</code>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => {
                    const full =
                      typeof window !== 'undefined'
                        ? `${window.location.origin}/api/v1/mcp`
                        : '/api/v1/mcp';
                    navigator.clipboard?.writeText(full).catch(() => {});
                    onBanner(BRAND_COPY.mcpCopiedNotice);
                  }}
                >
                  <CanopyIcon name="copy" size={13} />
                  <span>{BRAND_COPY.mcpCopyEndpointBtn}</span>
                </button>
              </div>
              <div className="row wrap" style={{ gap: 8 }}>
                <button
                  type="button"
                  className="btn sm"
                  disabled={brainMcpBusy}
                  onClick={() => void handleMcpReadBrandBrain()}
                >
                  <CanopyIcon name="spark" size={13} />
                  <span>{BRAND_COPY.brainMcpReadBtn}</span>
                </button>
                <a
                  className="btn sm"
                  href={`/api/v1/mcp/review-packet?format=md&workspace_id=${encodeURIComponent(workspaceId)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  download
                >
                  <CanopyIcon name="book" size={13} />
                  <span>{BRAND_COPY.mcpDownloadMdBtn}</span>
                </a>
                <a
                  className="btn sm"
                  href={`/api/v1/mcp/review-packet?format=csv&workspace_id=${encodeURIComponent(workspaceId)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  download
                >
                  <CanopyIcon name="book" size={13} />
                  <span>{BRAND_COPY.mcpDownloadCsvBtn}</span>
                </a>
              </div>
              <form className="stack sm" onSubmit={(e) => void handleMcpWriteBrandBrain(e)}>
                <div className="field">
                  <label htmlFor="modal-mcp-title">{BRAND_COPY.brainColIdea}</label>
                  <input
                    id="modal-mcp-title"
                    className="inp"
                    placeholder={`${ws.name} MCP context note`}
                    value={brainMcpWriteTitle}
                    onChange={(e) => setBrainMcpWriteTitle(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="modal-mcp-notes">{BRAND_COPY.brainColNotes}</label>
                  <textarea
                    id="modal-mcp-notes"
                    className="inp"
                    rows={2}
                    placeholder={BRAND_COPY.brainNotesPlaceholder}
                    value={brainMcpWriteNotes}
                    onChange={(e) => setBrainMcpWriteNotes(e.target.value)}
                  />
                </div>
                <div className="row wrap" style={{ gap: 8 }}>
                  <button type="submit" className="btn primary sm" disabled={brainMcpBusy || !canUploadFiles}>
                    {BRAND_COPY.brainMcpWriteBtn}
                  </button>
                  <button
                    type="button"
                    className="btn ghost sm"
                    onClick={() => setBrainMcpModalOpen(false)}
                  >
                    {t('common.cancel')}
                  </button>
                </div>
              </form>
              {brainMcpOutput && (
                <pre
                  className="well tiny num"
                  style={{ maxHeight: 180, overflow: 'auto', margin: 0, whiteSpace: 'pre-wrap' }}
                >
                  {brainMcpOutput}
                </pre>
              )}
            </div>
          </div>,
            document.body
          )}

        {/* Concise Collapsible Side Input Panel / Drawer (Right Column) */}
        {brainDrawerOpen && (
          <aside className="brain-drawer" aria-label={t('v5.brand.brain.toggle_drawer')}>
            <div className="between">
              <strong className="small">{t('v5.brand.brain.toggle_drawer')}</strong>
              <button
                type="button"
                className="btn ghost sm"
                aria-label={t('v5.brand.brain.close_drawer')}
                onClick={() => setBrainDrawerOpen(false)}
              >
                <CanopyIcon name="x" size={14} />
              </button>
            </div>

            <div className="tabs" style={{ marginBottom: 0 }}>
              <button
                type="button"
                className={brainDrawerTab === 'add' ? 'on' : ''}
                onClick={() => setBrainDrawerTab('add')}
              >
                {BRAND_COPY.brainDrawerTabAdd}
              </button>
              <button
                type="button"
                className={brainDrawerTab === 'canva' ? 'on' : ''}
                onClick={() => setBrainDrawerTab('canva')}
              >
                {BRAND_COPY.brainDrawerTabCanva}
              </button>
            </div>

            {brainDrawerTab === 'add' ? (
              <form
                className="stack sm"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!dbTitle.trim()) return;
                  runAction(async () => {
                    await createWorkspaceDynaBrainItem(workspaceId, {
                      item_kind: dbKind,
                      title: dbTitle.trim(),
                      category_niche: dbCategoryNiche.trim() || ws.industry || undefined,
                      status: dbStatus,
                      metrics_summary: dbMetrics.trim() || undefined,
                      notes_next_steps: dbNotes.trim() || undefined,
                      content_or_url: dbContent.trim(),
                      file_name: dbFileName,
                      mime_type: dbMime,
                      size_bytes: dbSize,
                    });
                    setDbTitle('');
                    setDbCategoryNiche('');
                    setDbStatus('pending');
                    setDbMetrics('');
                    setDbNotes('');
                    setDbContent('');
                    setDbFileName('');
                    setDbMime('');
                    setDbSize(0);
                    onBanner(BRAND_COPY.dynabrainAdded);
                    await onRefresh();
                  });
                }}
              >
                <div className="field">
                  <label htmlFor="db-kind">{BRAND_COPY.dynabrainKindLabel}</label>
                  <select
                    id="db-kind"
                    className="inp"
                    value={dbKind}
                    onChange={(e) => setDbKind(e.target.value)}
                  >
                    {DYNABRAIN_KIND_OPTIONS.map((opt) => (
                      <option value={opt.value} key={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="db-title">{BRAND_COPY.brainColIdea}</label>
                  <input
                    id="db-title"
                    className="inp"
                    required
                    placeholder={BRAND_COPY.phCampaignTitle}
                    value={dbTitle}
                    onChange={(e) => setDbTitle(e.target.value)}
                  />
                </div>
                <div className="grid2">
                  <div className="field">
                    <label htmlFor="db-niche">{BRAND_COPY.brainColNiche}</label>
                    <input
                      id="db-niche"
                      className="inp"
                      placeholder={BRAND_COPY.brainNichePlaceholder}
                      value={dbCategoryNiche}
                      onChange={(e) => setDbCategoryNiche(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="db-status">{BRAND_COPY.brainColStatus}</label>
                    <select
                      id="db-status"
                      className="inp"
                      value={dbStatus}
                      onChange={(e) => setDbStatus(e.target.value)}
                    >
                      {BRAND_BRAIN_STATUS_OPTIONS.map((opt) => (
                        <option value={opt.value} key={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="db-metrics">{BRAND_COPY.brainColMetrics}</label>
                  <input
                    id="db-metrics"
                    className="inp"
                    placeholder={BRAND_COPY.brainMetricsPlaceholder}
                    value={dbMetrics}
                    onChange={(e) => setDbMetrics(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="db-notes">{BRAND_COPY.brainColNotes}</label>
                  <textarea
                    id="db-notes"
                    className="inp"
                    rows={2}
                    placeholder={BRAND_COPY.brainNotesPlaceholder}
                    value={dbNotes}
                    onChange={(e) => setDbNotes(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="db-content">{BRAND_COPY.dynabrainContentLabel}</label>
                  <input
                    id="db-content"
                    className="inp"
                    placeholder={BRAND_COPY.phProductUrl}
                    value={dbContent}
                    onChange={(e) => setDbContent(e.target.value)}
                  />
                </div>
                <CanopyFileUploader
                  id="db-file"
                  compact
                  label={BRAND_COPY.dynabrainFileLabel}
                  buttonLabel={t('v4.msg.attach_file')}
                  hint={BRAND_COPY.brainUploadHint}
                  selectedFileName={dbFileName || null}
                  disabled={!canUploadFiles}
                  onFilesSelected={(files) => {
                    const file = files[0];
                    if (file) {
                      setDbFileName(file.name);
                      setDbMime(file.type || 'application/octet-stream');
                      setDbSize(file.size);
                      if (!dbTitle.trim()) setDbTitle(file.name);
                    }
                  }}
                  onClear={() => {
                    setDbFileName('');
                    setDbMime('');
                    setDbSize(0);
                  }}
                />
                <button
                  type="submit"
                  className="btn primary sm"
                  disabled={!canUploadFiles}
                >
                  <CanopyIcon name="up" size={14} />
                  <span>{BRAND_COPY.dynabrainAddBtn}</span>
                </button>
              </form>
            ) : (
              <div className="stack sm">
                <form className="stack sm" onSubmit={(e) => void handleCanvaMcpImport(e)}>
                  <div className="row wrap" style={{ gap: 6 }}>
                    <span className="ai-badge">{'MCP'}</span>
                    <strong className="small">{t('v5.brand.canva_import')}</strong>
                  </div>
                  <p className="tiny muted">{t('v4.mcp.desc')}</p>
                  <div className="field">
                    <label htmlFor="canva-title">{BRAND_COPY.canvaTitleLabel}</label>
                    <input
                      id="canva-title"
                      className="inp"
                      required
                      placeholder={BRAND_COPY.canvaTitlePlaceholder}
                      value={canvaTitle}
                      onChange={(e) => setCanvaTitle(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="canva-url">{BRAND_COPY.canvaUrlLabel}</label>
                    <input
                      id="canva-url"
                      className="inp"
                      type="url"
                      required
                      placeholder={BRAND_COPY.canvaUrlPlaceholder}
                      value={canvaUrl}
                      onChange={(e) => setCanvaUrl(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="canva-niche">{BRAND_COPY.brainColNiche}</label>
                    <input
                      id="canva-niche"
                      className="inp"
                      placeholder={BRAND_COPY.brainNichePlaceholder}
                      value={canvaNiche}
                      onChange={(e) => setCanvaNiche(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="canva-notes">{BRAND_COPY.canvaNotesLabel}</label>
                    <textarea
                      id="canva-notes"
                      className="inp"
                      rows={2}
                      placeholder={BRAND_COPY.canvaNotesPlaceholder}
                      value={canvaNotes}
                      onChange={(e) => setCanvaNotes(e.target.value)}
                    />
                  </div>
                  <button
                    type="submit"
                    className="btn ai sm"
                    disabled={!canUploadFiles || canvaBusy}
                  >
                    <CanopyIcon name="spark" size={14} />
                    <span>{canvaBusy ? BRAND_COPY.canvaImportingBtn : BRAND_COPY.canvaImportBtn}</span>
                  </button>
                </form>

                <div className="divider" />

                <div className="well stack sm" style={{ gap: 6 }}>
                  <span className="tiny muted strong">{BRAND_COPY.mcpEndpointLabel}</span>
                  <code className="tiny num" style={{ wordBreak: 'break-all' }}>
                    {'/api/v1/mcp'}
                  </code>
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() => {
                      const full =
                        typeof window !== 'undefined'
                          ? `${window.location.origin}/api/v1/mcp`
                          : '/api/v1/mcp';
                      navigator.clipboard?.writeText(full).catch(() => {});
                      onBanner(BRAND_COPY.mcpCopiedNotice);
                    }}
                  >
                    <CanopyIcon name="copy" size={13} />
                    <span>{BRAND_COPY.mcpCopyEndpointBtn}</span>
                  </button>
                </div>
              </div>
            )}
          </aside>
        )}
      </div>
    );
  };

  // Shared 1-to-1 Campaign Card (`campCard` on `#/b/campaigns`, `corrections_v3` Section 6)
  const renderCampaignCard = (c: CampaignItem) => {
    const campJobs = bootstrap.jobs.filter((j) => j.campaign_id === c.id);
    const campApps = bootstrap.applications.filter((a) => {
      return a.campaign_id === c.id;
    });
    const campObjectives = extractCampaignObjectives(c);
    const rf = resolveCampaignFunding(c, campJobs);
    const na = resolveCampaignNextAction(c, campJobs, campApps);
    const deadlineIso = c.delivery_deadline ?? c.published_at ?? c.created_at;
    const relDl =
      c.status === 'completed' || c.status === 'payment_released'
        ? ''
        : formatRelativeDeadline(c.delivery_deadline);
    const filledSlots = Math.max(c.filled_slots ?? 0, campJobs.length);
    const isMatchingLive =
      c.status === 'live' ||
      c.status === 'matching' ||
      c.status === 'open' ||
      c.status === 'open_for_applications' ||
      c.status === 'pending_dynamisia_review';
    const canPublishLive = c.status === 'draft' || c.status === 'pending_dynamisia_review';

    return (
      <article className="ccard" key={c.id}>
        <div className="between" style={{ alignItems: 'flex-start' }}>
          <div className="row">
            <BrandLogoSquare name={ws.name} size={36} />
            <div>
              <button
                type="button"
                className="linkish strong"
                style={{ textDecoration: 'none', textAlign: 'left', fontSize: 15.5 }}
                onClick={() => onNavigateHash(`#/b/c/${c.id}`)}
              >
                {c.title}
              </button>
              <div className="tiny muted">
                {`${ws.name} · ${c.target_niche}`}
              </div>
            </div>
          </div>
          <StatusPill status={c.status} />
        </div>

        {campObjectives.length > 0 && (
          <div className="row wrap" style={{ gap: 6 }}>
            {campObjectives.map((obj) => (
              <span className="tag sky" key={obj}>
                {humanizeToken(obj)}
              </span>
            ))}
          </div>
        )}

        <div className="row wrap small">
          <span className="tag">
            <CanopyIcon name="cal" size={12} />
            <span>
              {`${BRAND_COPY.dueLabel} ${formatFriendlyDate(deadlineIso, 'card')}${relDl ? ` · ${relDl}` : ''}`}
            </span>
          </span>
          <span className="tag gold">
            {`${formatMoneyMinor(c.budget_per_creator_minor, c.currency)} / ${BRAND_COPY.perCreatorUnit}`}
          </span>
          <span className="tag">
            {`${filledSlots}/${c.creator_slots} ${c.creator_slots === 1 ? BRAND_COPY.creatorSingular : BRAND_COPY.creatorPlural}`}
          </span>
          {c.matched_creator_name && (
            <span className="tag fit-pill">
              {`${BRAND_COPY.matchedWithPrefix} ${c.matched_creator_name}${c.matched_fit_pct ? ` · ${c.matched_fit_pct}% ${BRAND_COPY.fitSuffix}` : ''}`}
            </span>
          )}
          {c.campaign_type === 'recurring' && (
            <span className="tag sky">
              <CanopyIcon name="redo" size={12} />
              <span>
                {`${BRAND_COPY.recurringLabel}${c.recurring_monthly_volume ? ` · ${c.recurring_monthly_volume}/mo` : c.recurring_cycles ? ` · ${c.recurring_cycles}x` : ''}`}
              </span>
            </span>
          )}
        </div>

        {isMatchingLive && campJobs.length === 0 && (
          <div className="tiny muted">
            {BRAND_COPY.matchingSlaBanner}
          </div>
        )}

        <FundingBar
          budgetMinor={rf.totalBudgetMinor}
          currency={c.currency}
          m1State={rf.states[0]}
          m2State={rf.states[1]}
          m3State={rf.states[2]}
          hideStepFractions
        />

        {campJobs.length > 0 && (
          <div className="stack sm">
            {campJobs.map((j) => {
              const jStates = resolveJobMilestoneStates(j);
              const jAmt = computeJobFundingAmounts(j);
              return (
                <div className="stack sm" style={{ gap: 5 }} key={j.job_id}>
                  <div className="between tiny">
                    <span className="row" style={{ gap: 6 }}>
                      <UserAvatar name={j.creator_name} size="sm" tone="creator" />
                      <span>{j.creator_name}</span>
                    </span>
                    <span className="muted">
                      {`${formatMoneyMinor(jAmt.fundedMinor, j.currency)} ${BRAND_COPY.ofWord} ${formatMoneyMinor(j.budget_minor, j.currency)} ${BRAND_COPY.fundedWord}`}
                    </span>
                  </div>
                  <MilestoneRibbon states={jStates} thin />
                </div>
              );
            })}
          </div>
        )}

        {canPublishLive && (
          <div className="stack sm" style={{ gap: 6 }}>
            <div className="row wrap" style={{ gap: 8 }}>
              <button
                type="button"
                className="btn primary sm"
                onClick={() => {
                  if (!checkPaymentGateForLivePublish()) return;
                  postBrandTelemetryEvent({
                    user_id: session.user_id,
                    workspace_id: workspaceId,
                    event_name: 'brand_campaign_publish_live',
                    route: cleanRoute,
                    target_element: `publish_live_${c.id}`,
                  });
                  void runAction(async () => {
                    const res = await publishExistingCampaign(workspaceId, c.id, session.user_id);
                    const nextStatus = String(res?.status || '');
                    onBanner(
                      nextStatus === 'open_for_applications'
                        ? BRAND_COPY.campaignLiveCreatorsNotice
                        : t('wizard.pending_review_notice')
                    );
                    await onRefresh();
                  });
                }}
              >
                <CanopyIcon name="spark" size={13} />
                <span>{t('v5.brand.publish_live')}</span>
              </button>
            </div>
            {!hasActivePaymentMethod && (
              <div className="note warn" style={{ padding: '8px 10px' }}>
                <CanopyIcon name="pay" size={14} />
                <span className="tiny">
                  {BRAND_COPY.paymentGateBody}{' '}
                  <button
                    type="button"
                    className="linkish tiny strong"
                    onClick={() => onNavigateHash('#/b/payments')}
                  >
                    {BRAND_COPY.paymentGateCta}
                  </button>
                </span>
              </div>
            )}
          </div>
        )}

        <NextActionBar
          text={na.text}
          waiting={na.waiting}
          onClick={() => onNavigateHash(na.href)}
        />
      </article>
    );
  };

  // ============================================================================
  // CAMPAIGN DETAIL 7-TAB ROUTE: `#/b/c/:id` & `#/b/camp/:id` (`R5`, `D-40`, `D-59`, `D-66`, `v4`)
  // ============================================================================
  const campRouteParsed = parseCampaignDetailRoute(cleanRoute);
  if (campRouteParsed) {
    const campId = campRouteParsed.campId;
    const camp = bootstrap.campaigns.find((c) => c.id === campId) ?? bootstrap.campaigns[0];
    if (!camp) {
      return (
        <EmptyState
          title={t('campaigns.list_title')}
          body={t('brand.dash.empty_campaigns')}
          actionLabel={t('shell.new_campaign')}
          onAction={() => onNavigateHash('#/b/new')}
        />
      );
    }
    const campJobs = bootstrap.jobs.filter((j) => j.campaign_id === camp.id);
    const campApps = bootstrap.applications.filter((a) => a.campaign_id === camp.id);
    const campInvites = bootstrap.invitations.filter((inv) => inv.campaign_id === camp.id);
    const campAssets = bootstrap.assets.filter((a) => a.campaign_id === camp.id);
    const campObjectives = extractCampaignObjectives(camp);
    const pendingAppsCount = campApps.filter((a) => {
      return a.status !== 'selected' && a.status !== 'rejected' && a.status !== 'declined';
    }).length;
    const briefSec: Record<string, unknown> = camp.brief_sections ?? {};
    const curEditMap = editBriefMap[camp.id] ?? {};
    const rf = resolveCampaignFunding(camp, campJobs);
    const na = resolveCampaignNextAction(camp, campJobs, campApps);
    const filledSlots = Math.max(camp.filled_slots ?? 0, campJobs.length);
    const deadlineIso = camp.delivery_deadline ?? camp.published_at ?? camp.created_at;
    const relDl =
      camp.status === 'completed' || camp.status === 'payment_released'
        ? ''
        : formatRelativeDeadline(camp.delivery_deadline);

    const briefSummaryText =
      formatBriefVal(extractBriefSectionFallback(briefSec, 'angle')).trim() ||
      BRAND_COPY.briefSectionEmpty;
    const briefAudienceText =
      formatBriefVal(briefSec.audience).trim() || camp.target_niche;
    const briefHooksList = formatBriefVal(extractBriefSectionFallback(briefSec, 'hooks'))
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const briefDeliverablesText =
      formatBriefVal(extractBriefSectionFallback(briefSec, 'format')).trim() ||
      `${camp.creator_slots} ${camp.creator_slots === 1 ? BRAND_COPY.creatorSingular : BRAND_COPY.creatorPlural} · ${humanizeToken(camp.delivery_type ?? 'both')}`;
    const rawDosDontsList = formatBriefVal(extractBriefSectionFallback(briefSec, 'dont'))
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const briefDosDontsList =
      rawDosDontsList.length > 0
        ? rawDosDontsList
        : bp.guidelines?.trim()
          ? [bp.guidelines.trim()]
          : [];
    const briefRightsText =
      formatBriefVal(briefSec.usage_rights).trim() ||
      `${(camp.usage_rights ?? ['organic_social']).map(humanizeToken).join(', ')} · ${humanizeToken(camp.usage_rights_term ?? '12m')}`;
    const briefFormatsList: string[] =
      (camp.formats ?? []).length > 0
        ? (camp.formats ?? [])
        : Array.isArray(briefSec.formats)
          ? (briefSec.formats as unknown[]).map(String).filter(Boolean)
          : ['9:16 vertical video'];
    const briefLanguagesList: string[] =
      (camp.languages ?? []).length > 0
        ? (camp.languages ?? [])
        : Array.isArray(briefSec.languages)
          ? (briefSec.languages as unknown[]).map(String).filter(Boolean)
          : ['en'];
    const briefCountriesText =
      (camp.countries ?? []).length > 0
        ? (camp.countries ?? []).map(humanizeToken).join(', ')
        : BRAND_COPY.worldwideLabel;
    const briefRevisionsText = `${camp.revisions_included ?? 1} ${BRAND_COPY.revisionsIncludedSuffix}`;
    const campSafeSlots = Math.max(1, camp.creator_slots);
    const campTotalBudgetMinor = camp.budget_per_creator_minor * campSafeSlots;
    const campPlatformFeeMinor =
      typeof camp.brand_fee_minor === 'number' && camp.brand_fee_minor > 0
        ? camp.brand_fee_minor
        : computeBrandCampaignFeeMinor(campSafeSlots);
    const campTotalFundingMinor = campTotalBudgetMinor + campPlatformFeeMinor;
    const campM1DueMinor = Math.floor(campTotalBudgetMinor / 3) + campPlatformFeeMinor;
    const canPublishDetailLive =
      camp.status === 'draft' || camp.status === 'pending_dynamisia_review';
    const briefTransEntry = briefTranslatedMap[camp.id];
    const briefShowingOrig = Boolean(briefShowOrigMap[camp.id]);
    const briefTransErr = briefTranslateErrMap[camp.id];
    const briefTargetLangLabel =
      TRANSLATE_LOCALE_OPTIONS.find((o) => o.value === briefTranslateLocale)?.label ??
      briefTranslateLocale.toUpperCase();

    const buildBriefPlainText = () => {
      const parts = [
        `${camp.title}`,
        `${BRAND_COPY.briefObjectivesLabel}: ${campObjectives.map(humanizeToken).join(', ')}`,
        `${BRAND_COPY.briefSummaryLabel}: ${briefSummaryText}`,
        `${BRAND_COPY.briefAudienceLabel}: ${briefAudienceText}`,
        `${BRAND_COPY.briefDeliverablesLabel}: ${briefDeliverablesText}`,
        `${BRAND_COPY.briefFormatsLabel}: ${briefFormatsList.map(humanizeToken).join(', ')}`,
        `${BRAND_COPY.briefLanguagesLabel}: ${briefLanguagesList.map(humanizeToken).join(', ')}`,
        `${BRAND_COPY.briefCountriesLabel}: ${briefCountriesText}`,
        `${BRAND_COPY.briefRightsLabel}: ${briefRightsText}`,
        `${BRAND_COPY.briefRevisionsLabel}: ${briefRevisionsText}`,
      ];
      if (briefHooksList.length > 0) {
        parts.push(`${BRAND_COPY.briefHooksLabel}:\n- ${briefHooksList.join('\n- ')}`);
      }
      if (briefDosDontsList.length > 0) {
        parts.push(`${BRAND_COPY.briefDosDontsLabel}:\n- ${briefDosDontsList.join('\n- ')}`);
      }
      return parts.join('\n\n');
    };

    const handleTranslateBrief = async () => {
      setBriefTranslatingId(camp.id);
      setBriefTranslateErrMap((prev) => ({ ...prev, [camp.id]: null }));
      try {
        const sourceText = buildBriefPlainText();
        const tr = await translateMessage(sourceText, briefTranslateLocale);
        if (!tr || !tr.translated_text?.trim()) {
          throw new Error(t('v5.msg.translate_error'));
        }
        setBriefTranslatedMap((prev) => ({
          ...prev,
          [camp.id]: {
            text: tr.translated_text,
            lang: briefTranslateLocale,
            langLabel: tr.target_lang_label || briefTargetLangLabel,
          },
        }));
        setBriefShowOrigMap((prev) => ({ ...prev, [camp.id]: false }));
      } catch {
        setBriefTranslateErrMap((prev) => ({
          ...prev,
          [camp.id]: t('v5.msg.translate_error'),
        }));
      } finally {
        setBriefTranslatingId(null);
      }
    };

    return (
      <section className="stack">
        <button
          type="button"
          className="crumb"
          style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', alignSelf: 'flex-start' }}
          onClick={() => onNavigateHash('#/b/campaigns')}
        >
          {`← ${t('brand.nav.campaigns')}`}
        </button>

        {/* Header Card matching test.dynamisia.com campHeader() + v4 Multi-Objectives */}
        <div className="card raised stack">
          <div className="between" style={{ alignItems: 'flex-start' }}>
            <div className="row">
              <BrandLogoSquare name={ws.name} size={44} />
              <div className="stack sm" style={{ gap: 6 }}>
                <h1 className="h2" style={{ fontSize: 26 }}>
                  {camp.title}
                </h1>
                <div className="small muted">
                  {`${ws.name} · ${camp.target_niche} · v${camp.brief_version_no ?? 1}`}
                </div>
                {campObjectives.length > 0 && (
                  <div className="row wrap" style={{ gap: 6 }}>
                    {campObjectives.map((obj) => (
                      <span className="tag sky" key={obj}>
                        {humanizeToken(obj)}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="row wrap">
              {camp.matched_creator_name && (
                <span className="tag fit-pill">
                  {`${BRAND_COPY.matchedWithPrefix} ${camp.matched_creator_name}${camp.matched_fit_pct ? ` · ${camp.matched_fit_pct}% ${BRAND_COPY.fitSuffix}` : ''}`}
                </span>
              )}
              <StatusPill status={camp.status} />
              {canPublishDetailLive && (
                <button
                  type="button"
                  className="btn primary sm"
                  onClick={() => {
                    if (!checkPaymentGateForLivePublish()) return;
                    postBrandTelemetryEvent({
                      user_id: session.user_id,
                      workspace_id: workspaceId,
                      event_name: 'brand_campaign_publish_live',
                      route: cleanRoute,
                      target_element: `publish_detail_${camp.id}`,
                    });
                    void runAction(async () => {
                      const res = await publishExistingCampaign(workspaceId, camp.id, session.user_id);
                      const nextStatus = String(res?.status || '');
                      onBanner(
                        nextStatus === 'open_for_applications'
                          ? BRAND_COPY.campaignLiveCreatorsNotice
                          : t('wizard.pending_review_notice')
                      );
                      await onRefresh();
                    });
                  }}
                >
                  <CanopyIcon name="spark" size={13} />
                  <span>{t('v5.brand.publish_live')}</span>
                </button>
              )}
            </div>
          </div>

          {canPublishDetailLive && !hasActivePaymentMethod && (
            <div className="note warn">
              <CanopyIcon name="pay" size={16} />
              <div className="between wrap" style={{ flex: 1, gap: 8 }}>
                <span className="small">
                  <strong>{`${BRAND_COPY.paymentGateTitle}: `}</strong>
                  {BRAND_COPY.paymentGateBody}
                </span>
                <button
                  type="button"
                  className="btn sm primary"
                  onClick={() => onNavigateHash('#/b/payments')}
                >
                  {BRAND_COPY.paymentGateCta}
                </button>
              </div>
            </div>
          )}

          {(camp.status === 'live' ||
            camp.status === 'matching' ||
            camp.status === 'open' ||
            camp.status === 'open_for_applications' ||
            camp.status === 'pending_dynamisia_review') && (
            <div className="note info">
              <CanopyIcon name="compass" size={16} />
              <span>
                {`${BRAND_COPY.matchingSlaBanner}${camp.matching_sla_due_at ? ` ${BRAND_COPY.matchingSlaDuePrefix} ${formatFriendlyDate(camp.matching_sla_due_at, 'datetime')}` : ''}`}
              </span>
            </div>
          )}

          <div className="grid4">
            <div>
              <div className="tiny muted">{BRAND_COPY.statDeadline}</div>
              <strong>{formatFriendlyDate(deadlineIso, 'detail')}</strong>
              {relDl && <div className="tiny muted">{relDl}</div>}
            </div>
            <div>
              <div className="tiny muted">{BRAND_COPY.statProtectedFunding}</div>
              <MilestoneRibbon states={rf.states} thin />
              <div className="tiny muted" style={{ marginTop: 4 }}>
                {`${formatMoneyMinor(rf.fundedMinor, camp.currency)} ${BRAND_COPY.ofWord} ${formatMoneyMinor(rf.totalBudgetMinor, camp.currency)}`}
              </div>
            </div>
            <div>
              <div className="tiny muted">{BRAND_COPY.statCreators}</div>
              <strong className="num">{`${filledSlots} / ${camp.creator_slots}`}</strong>
            </div>
            <div>
              <div className="tiny muted">{BRAND_COPY.statBudgetPerCreator}</div>
              <strong className="num">
                {formatMoneyMinor(camp.budget_per_creator_minor, camp.currency)}
              </strong>
            </div>
          </div>

          <NextActionBar
            text={na.text}
            waiting={na.waiting}
            onClick={() => onNavigateHash(na.href)}
          />
        </div>

        <div className="tabs">
          {(
            [
              ['overview', 'brand.detail.tab_overview'],
              ['brief', 'brand.detail.tab_brief'],
              ['creators', 'brand.detail.tab_creators'],
              ['deliverables', 'brand.detail.tab_deliverables'],
              ['payments', 'brand.detail.tab_payments'],
              ['results', 'brand.detail.tab_results'],
              ['activity', 'brand.detail.tab_activity'],
            ] as const
          ).map(([k, lk]) => (
            <button
              type="button"
              key={k}
              className={detailTab === k ? 'on' : ''}
              onClick={() => setDetailTab(k)}
            >
              <span>{t(lk)}</span>
              {k === 'creators' && pendingAppsCount > 0 && (
                <span className="tag peach" style={{ marginLeft: 6, padding: '1px 7px', fontSize: 11 }}>
                  {pendingAppsCount}
                </span>
              )}
            </button>
          ))}
        </div>

        {detailTab === 'overview' && (
          <div className="split">
            <div className="stack">
              {campJobs.length === 0 ? (
                <EmptyState
                  title={BRAND_COPY.noCreatorsSelectedTitle}
                  body={BRAND_COPY.noCreatorsSelectedBody}
                  actionLabel={t('brand.sub.find_creators')}
                  onAction={() => onNavigateHash(`#/b/find?c=${camp.id}`)}
                  secondaryLabel={t('brand.detail.tab_creators')}
                  onSecondary={() => setDetailTab('creators')}
                />
              ) : (
                campJobs.map((j) => {
                  const jStates = resolveJobMilestoneStates(j);
                  const jPaid = isJobPaidOut(j.status);
                  const jApproved = j.status === 'approved' || jPaid;
                  const hasSubs = Boolean(j.submissions && j.submissions.length);
                  const steps: [string, boolean][] = [
                    [BRAND_COPY.tlStep1, j.m1_funded],
                    [BRAND_COPY.tlStep2, true],
                    [BRAND_COPY.tlStep3, j.m2_funded],
                    [BRAND_COPY.tlStep4, hasSubs || j.status === 'submitted_for_review' || jApproved],
                    [BRAND_COPY.tlStep5, jApproved || j.m3_funded],
                    [BRAND_COPY.tlStep6, jPaid],
                  ];
                  const curStepIdx = steps.findIndex((s) => !s[1]);
                  return (
                    <section className="card raised stack" key={j.job_id}>
                      <div className="between">
                        <div className="row">
                          <UserAvatar name={j.creator_name} size="md" tone="creator" />
                          <div>
                            <button
                              type="button"
                              className="linkish strong"
                              style={{ textDecoration: 'none' }}
                              onClick={() =>
                                j.creator_id
                                  ? onNavigateHash(`#/creator/${j.creator_id}?c=${camp.id}`)
                                  : undefined
                              }
                            >
                              {j.creator_name}
                            </button>
                            <div className="tiny muted num">
                              {formatMoneyMinor(j.budget_minor, j.currency)}
                            </div>
                          </div>
                        </div>
                        <StatusPill status={j.status} />
                      </div>

                      <FundingBar
                        budgetMinor={j.budget_minor}
                        currency={j.currency}
                        m1State={jStates[0]}
                        m2State={jStates[1]}
                        m3State={jStates[2]}
                        hideStepFractions
                      />

                      <ol className="tl">
                        {steps.map(([label, done], idx) => (
                          <li
                            key={label}
                            className={done ? 'done' : idx === curStepIdx ? 'now' : ''}
                          >
                            <span className="dot">{done ? '✓' : String(idx + 1)}</span>
                            <span className="t">{label}</span>
                          </li>
                        ))}
                      </ol>

                      {j.shipping_status && (
                        <div className="well between small">
                          <span className="row" style={{ gap: 6 }}>
                            <CanopyIcon name="box" size={14} />
                            <span>{BRAND_COPY.shippingLabel}</span>
                          </span>
                          {(() => {
                            const st = normalizeBrandShippingStatus(j.shipping_status);
                            return (
                              <StatusPill
                                status={j.shipping_status}
                                labelOverride={st.label}
                                toneOverride={st.tone}
                              />
                            );
                          })()}
                        </div>
                      )}

                      {j.shipping_dhl_quote_minor && j.shipping_dhl_quote_minor > 0 && (
                        <div className="note info">
                          <CanopyIcon name="box" size={15} />
                          <span>
                            {`${BRAND_COPY.shipDhlQuoteLabel}: ${formatMoneyMinor(j.shipping_dhl_quote_minor, j.currency)}`}
                          </span>
                        </div>
                      )}

                      <div className="row wrap">
                        {!j.m2_funded && !jPaid && (
                          <button
                            type="button"
                            className="btn primary sm"
                            onClick={() =>
                              runAction(async () => {
                                await fundJobM2(workspaceId, j.job_id);
                                onBanner(t('brand.apps.m2_funded_notice'));
                                await onRefresh();
                              })
                            }
                          >
                            {t('brand.apps.fund_m2_btn')}
                          </button>
                        )}
                        <button
                          type="button"
                          className={`btn sm ${j.status === 'submitted_for_review' ? 'primary' : ''}`}
                          onClick={() => onNavigateHash(`#/b/review/${j.job_id}`)}
                        >
                          {t('brand.camps.review_cut')}
                        </button>
                      </div>

                      {jApproved && renderBrandCreatorReviewCard(j)}
                    </section>
                  );
                })
              )}
              {camp.requires_shipping &&
                campJobs.length > 0 &&
                renderStage2PickupCard(camp, campJobs[0]?.shipping_dhl_quote_minor)}
            </div>

            <aside className="stack">
              {renderUsageAgreementCard(camp, campJobs[0])}

              {/* Reliable Campaign Brief Snapshot on Overview */}
              <div className="card stack sm">
                <div className="between">
                  <h4>{BRAND_COPY.briefSnapshotHeading}</h4>
                  <button
                    type="button"
                    className="btn ghost sm"
                    onClick={() => setDetailTab('brief')}
                  >
                    {BRAND_COPY.briefEditTabBtn}
                  </button>
                </div>
                <p className="small ink2">{briefSummaryText}</p>
                {campObjectives.length > 0 && (
                  <div className="row wrap" style={{ gap: 6 }}>
                    {campObjectives.map((obj) => (
                      <span className="tag sky" key={`ov-${obj}`}>
                        {humanizeToken(obj)}
                      </span>
                    ))}
                  </div>
                )}
                <div className="tiny muted">
                  <strong className="ink2">{`${BRAND_COPY.briefAudienceLabel}: `}</strong>
                  <span>{briefAudienceText}</span>
                </div>
                {briefHooksList.length > 0 && (
                  <div className="well stack sm" style={{ gap: 4 }}>
                    <span className="tiny muted strong">{BRAND_COPY.briefHooksLabel}</span>
                    {briefHooksList.slice(0, 2).map((hk) => (
                      <span className="tiny ink2" key={hk}>
                        {`• ${hk}`}
                      </span>
                    ))}
                  </div>
                )}
                {briefDosDontsList.length > 0 && (
                  <div className="well stack sm" style={{ gap: 4 }}>
                    <span className="tiny muted strong">{BRAND_COPY.briefDosDontsLabel}</span>
                    {briefDosDontsList.slice(0, 2).map((rule) => (
                      <span className="tiny ink2" key={`ov-dd-${rule}`}>
                        {`• ${rule}`}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="card stack sm">
                <h4>{BRAND_COPY.briefFeeBudgetLabel}</h4>
                <div className="between small">
                  <span className="muted">{BRAND_COPY.feeTotalBudgetLabel}</span>
                  <span className="num">
                    {formatMoneyMinor(campTotalBudgetMinor, camp.currency)}
                  </span>
                </div>
                <div className="between small">
                  <span className="muted">{BRAND_COPY.feeTotalPlatformLabel}</span>
                  <span className="num">
                    {formatMoneyMinor(campPlatformFeeMinor, camp.currency)}
                  </span>
                </div>
                <div className="between small">
                  <span className="strong">{BRAND_COPY.feeTotalBrandFundingLabel}</span>
                  <strong className="num">
                    {formatMoneyMinor(campTotalFundingMinor, camp.currency)}
                  </strong>
                </div>
              </div>

              <div className="card stack sm">
                <h4>{BRAND_COPY.deliverablesHeading}</h4>
                <p className="small ink2">
                  {`${humanizeToken(camp.delivery_type ?? 'both')} · ${camp.revisions_included ?? 1} ${BRAND_COPY.revisionsIncludedSuffix}`}
                </p>
                {(camp.formats ?? []).length > 0 && (
                  <div className="chips">
                    {(camp.formats ?? []).map((fmt) => (
                      <span className="tag" key={fmt}>
                        {humanizeToken(fmt)}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="well stack sm">
                <span className="lbl">{BRAND_COPY.rightsSummaryHeading}</span>
                <p className="small">
                  {`${(camp.usage_rights ?? []).map(humanizeToken).join(', ')} · ${humanizeToken(camp.usage_rights_term ?? '12m')}`}
                </p>
                <p className="tiny muted">{BRAND_COPY.rightsTransferNote}</p>
              </div>

              <div className="card stack sm">
                <h4>{BRAND_COPY.requirementsHeading}</h4>
                <dl className="facts small">
                  <dt>{t('campaigns.niche_label')}</dt>
                  <dd>{camp.target_niche}</dd>
                  <dt>{BRAND_COPY.languagesLabel}</dt>
                  <dd>
                    {(camp.languages ?? []).length > 0
                      ? (camp.languages ?? []).map(humanizeToken).join(', ')
                      : humanizeToken('en')}
                  </dd>
                  <dt>{BRAND_COPY.countriesLabel}</dt>
                  <dd>
                    {(camp.countries ?? []).length > 0
                      ? (camp.countries ?? []).map(humanizeToken).join(', ')
                      : BRAND_COPY.worldwideLabel}
                  </dd>
                  <dt>{BRAND_COPY.shippingLabel}</dt>
                  <dd>
                    {camp.requires_shipping
                      ? BRAND_COPY.shippingManagedYes
                      : BRAND_COPY.shippingNotRequired}
                  </dd>
                </dl>
              </div>

              <div className="row wrap">
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => onNavigateHash(`#/b/find?c=${camp.id}`)}
                >
                  <CanopyIcon name="search" size={14} />
                  <span>{t('brand.sub.find_creators')}</span>
                </button>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => onNavigateHash('#/b/messages')}
                >
                  <CanopyIcon name="msg" size={14} />
                  <span>{t('brand.nav.messages')}</span>
                </button>
              </div>
            </aside>
          </div>
        )}

        {detailTab === 'brief' && (
          <div className="stack">
            {/* Complete Brand Brief Summary Card with On-Demand 6-Language Translation */}
            <div className="card raised stack">
              <div className="between wrap" style={{ gap: 10 }}>
                <h3>{`${BRAND_COPY.briefSnapshotHeading} (v${camp.brief_version_no ?? 1})`}</h3>
                <div className="row wrap" style={{ gap: 8 }}>
                  <label htmlFor="brief-tr-lang" className="tiny muted">
                    {t('v4.msg.translate_to')}
                  </label>
                  <select
                    id="brief-tr-lang"
                    className="inp"
                    style={{ width: 'auto', padding: '4px 8px', fontSize: 12 }}
                    value={briefTranslateLocale}
                    onChange={(e) => {
                      setBriefTranslateLocale(e.target.value);
                      setBriefTranslateErrMap((prev) => ({ ...prev, [camp.id]: null }));
                    }}
                  >
                    {TRANSLATE_LOCALE_OPTIONS.map((opt) => (
                      <option value={opt.value} key={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn primary sm"
                    disabled={briefTranslatingId === camp.id}
                    onClick={() => void handleTranslateBrief()}
                  >
                    <CanopyIcon name="globe" size={13} />
                    <span>
                      {briefTranslatingId === camp.id
                        ? BRAND_COPY.briefTranslatingLabel
                        : `${t('creator.job.translate_brief')} (${briefTargetLangLabel})`}
                    </span>
                  </button>
                  {briefTransEntry && (
                    <button
                      type="button"
                      className="btn ghost sm"
                      onClick={() =>
                        setBriefShowOrigMap((prev) => ({ ...prev, [camp.id]: !prev[camp.id] }))
                      }
                    >
                      {briefShowingOrig
                        ? t('messages.show_translated')
                        : t('v4.msg.show_original')}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() => {
                      const txt = BRIEF_SECTIONS_15.map((s) => {
                        const v =
                          curEditMap[s.key] !== undefined
                            ? curEditMap[s.key]
                            : extractBriefSectionFallback(briefSec, s.key);
                        return `## ${s.label}\n${formatBriefVal(v)}`;
                      }).join('\n\n');
                      navigator.clipboard?.writeText(txt).catch(() => {});
                      onBanner(t('wizard.brief_copied'));
                    }}
                  >
                    <CanopyIcon name="copy" size={14} />
                    <span>{t('wizard.copy_brief')}</span>
                  </button>
                </div>
              </div>

              {briefTransErr && (
                <div className="note bad" role="alert">
                  <CanopyIcon name="info" size={16} />
                  <span>{briefTransErr}</span>
                </div>
              )}

              {briefTransEntry && !briefShowingOrig && (
                <div className="trans-box stack sm">
                  <div className="between wrap" style={{ gap: 8 }}>
                    <span className="tiny muted strong">
                      {`${t('messages.translated_by_dyna')} · ${BRAND_COPY.msgTranslatedPrefix} ${briefTransEntry.langLabel}`}
                    </span>
                    <button
                      type="button"
                      className="btn ghost sm"
                      onClick={() =>
                        setBriefShowOrigMap((prev) => ({ ...prev, [camp.id]: true }))
                      }
                    >
                      {t('v4.msg.show_original')}
                    </button>
                  </div>
                  <div className="small ink2" style={{ whiteSpace: 'pre-line' }}>
                    {briefTransEntry.text}
                  </div>
                </div>
              )}

              <div className="grid2">
                <div className="well stack sm" style={{ gap: 4 }}>
                  <span className="tiny muted strong">{BRAND_COPY.briefSummaryLabel}</span>
                  <p className="small ink2">{briefSummaryText}</p>
                </div>
                <div className="well stack sm" style={{ gap: 4 }}>
                  <span className="tiny muted strong">{BRAND_COPY.briefObjectivesLabel}</span>
                  <div className="row wrap" style={{ gap: 6 }}>
                    {campObjectives.length > 0 ? (
                      campObjectives.map((obj) => (
                        <span className="tag sky" key={`br-${obj}`}>
                          {humanizeToken(obj)}
                        </span>
                      ))
                    ) : (
                      <span className="tiny muted">{BRAND_COPY.briefSectionEmpty}</span>
                    )}
                  </div>
                </div>
                <div className="well stack sm" style={{ gap: 4 }}>
                  <span className="tiny muted strong">{BRAND_COPY.briefAudienceLabel}</span>
                  <p className="small ink2">{briefAudienceText}</p>
                </div>
                <div className="well stack sm" style={{ gap: 4 }}>
                  <span className="tiny muted strong">{BRAND_COPY.briefDeliverablesLabel}</span>
                  <p className="small ink2">{briefDeliverablesText}</p>
                </div>
                <div className="well stack sm" style={{ gap: 4 }}>
                  <span className="tiny muted strong">{BRAND_COPY.briefFormatsLabel}</span>
                  <div className="row wrap" style={{ gap: 6 }}>
                    {briefFormatsList.map((fmt) => (
                      <span className="tag" key={`br-fmt-${fmt}`}>
                        {humanizeToken(fmt)}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="well stack sm" style={{ gap: 4 }}>
                  <span className="tiny muted strong">
                    {`${BRAND_COPY.briefLanguagesLabel} · ${BRAND_COPY.briefCountriesLabel}`}
                  </span>
                  <p className="small ink2">
                    {`${briefLanguagesList.map(humanizeToken).join(', ')} · ${briefCountriesText}`}
                  </p>
                </div>
                <div className="well stack sm" style={{ gap: 4 }}>
                  <span className="tiny muted strong">{BRAND_COPY.briefRightsLabel}</span>
                  <p className="small ink2">{briefRightsText}</p>
                  <span className="tiny muted">
                    {`${BRAND_COPY.briefRevisionsLabel}: ${briefRevisionsText}`}
                  </span>
                </div>
                <div className="well stack sm" style={{ gap: 4 }}>
                  <span className="tiny muted strong">{BRAND_COPY.briefHooksLabel}</span>
                  {briefHooksList.length > 0 ? (
                    briefHooksList.map((hk) => (
                      <span className="small ink2" key={hk}>
                        {`• ${hk}`}
                      </span>
                    ))
                  ) : (
                    <span className="tiny muted">{BRAND_COPY.briefSectionEmpty}</span>
                  )}
                </div>
              </div>

              <div className="grid2">
                <div className="well stack sm" style={{ gap: 4 }}>
                  <span className="tiny muted strong">{BRAND_COPY.briefDosDontsLabel}</span>
                  {briefDosDontsList.length > 0 ? (
                    briefDosDontsList.map((rule) => (
                      <span className="small ink2" key={rule}>
                        {`• ${rule}`}
                      </span>
                    ))
                  ) : (
                    <span className="tiny muted">{BRAND_COPY.briefSectionEmpty}</span>
                  )}
                </div>

                <div className="well stack sm" style={{ gap: 4 }}>
                  <span className="tiny muted strong">{BRAND_COPY.briefFeeBudgetLabel}</span>
                  <div className="between small">
                    <span className="muted">
                      {`${BRAND_COPY.feeTotalBudgetLabel} (${campSafeSlots} × ${formatMoneyMinor(camp.budget_per_creator_minor, camp.currency)})`}
                    </span>
                    <span className="num">
                      {formatMoneyMinor(campTotalBudgetMinor, camp.currency)}
                    </span>
                  </div>
                  <div className="between small">
                    <span className="muted">{BRAND_COPY.feeTotalPlatformLabel}</span>
                    <span className="num">
                      {formatMoneyMinor(campPlatformFeeMinor, camp.currency)}
                    </span>
                  </div>
                  <div className="between small">
                    <span className="muted">{BRAND_COPY.feeM1DueLabel}</span>
                    <strong className="num">
                      {formatMoneyMinor(campM1DueMinor, camp.currency)}
                    </strong>
                  </div>
                  <div className="between small">
                    <span className="strong">{BRAND_COPY.feeTotalBrandFundingLabel}</span>
                    <strong className="num">
                      {formatMoneyMinor(campTotalFundingMinor, camp.currency)}
                    </strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Full Editable 15-Section Brief Card */}
            <div className="card raised stack">
              <div className="between">
                <h3>{`${t('brand.detail.tab_brief')} (v${camp.brief_version_no ?? 1})`}</h3>
              </div>
              <div className="note info">
                <CanopyIcon name="shield" size={16} />
                <span>{BRAND_COPY.briefDisclaimer}</span>
              </div>
              <div className="grid2">
                {BRIEF_SECTIONS_15.map((sec) => {
                  const rawVal =
                    curEditMap[sec.key] !== undefined
                      ? formatBriefVal(curEditMap[sec.key])
                      : formatBriefVal(extractBriefSectionFallback(briefSec, sec.key));
                  return (
                    <div className="field" key={sec.key}>
                      <label htmlFor={`eb-${sec.key}`}>{sec.label}</label>
                      <VoiceTextArea
                        id={`eb-${sec.key}`}
                        rows={sec.isList ? 3 : 2}
                        value={rawVal}
                        onChange={(val) =>
                          setEditBriefMap((prev) => ({
                            ...prev,
                            [camp.id]: {
                              ...(prev[camp.id] ?? {}),
                              [sec.key]: sec.isList
                                ? val.split('\n').filter((x) => x.trim().length > 0)
                                : val,
                            },
                          }))
                        }
                      />
                    </div>
                  );
                })}
              </div>
              <div className="row">
                <button
                  type="button"
                  className="btn primary sm"
                  onClick={() =>
                    runAction(async () => {
                      await saveCampaignBrief(workspaceId, camp.id, {
                        ...briefSec,
                        ...curEditMap,
                      });
                      onBanner(t('brand.detail.brief_saved'));
                      await onRefresh();
                    })
                  }
                >
                  {t('brand.detail.save_brief_btn')}
                </button>
              </div>
            </div>
          </div>
        )}

        {detailTab === 'creators' && (
          <div className="stack">
            {campJobs.length > 0 && (
              <section className="stack sm">
                <h3>{BRAND_COPY.selectedCreatorsHeading}</h3>
                <div className="grid2">
                  {campJobs.map((j) => {
                    const jStates = resolveJobMilestoneStates(j);
                    return (
                      <article className="ccard" key={j.job_id}>
                        <div className="between">
                          <div className="row">
                            <UserAvatar name={j.creator_name} size="md" tone="creator" />
                            <div>
                              <button
                                type="button"
                                className="linkish strong"
                                style={{ textDecoration: 'none' }}
                                onClick={() =>
                                  j.creator_id
                                    ? onNavigateHash(`#/creator/${j.creator_id}?c=${camp.id}`)
                                    : undefined
                                }
                              >
                                {j.creator_name}
                              </button>
                              <div className="tiny muted num">
                                {formatMoneyMinor(j.budget_minor, j.currency)}
                              </div>
                            </div>
                          </div>
                          <StatusPill status={j.status} />
                        </div>
                        <MilestoneRibbon states={jStates} thin />
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            <section className="stack sm">
              <div className="between">
                <h3>{BRAND_COPY.applicationsHeading}</h3>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => onNavigateHash(`#/b/find?c=${camp.id}`)}
                >
                  {t('brand.sub.find_creators')}
                </button>
              </div>
              {campApps.length === 0 ? (
                <div className="card">
                  <p className="small muted">{BRAND_COPY.noApplicationsYet}</p>
                </div>
              ) : (
                renderApplicationsTable(campApps)
              )}
            </section>

            <section className="card stack sm">
              <h3>{BRAND_COPY.invitationsHeading}</h3>
              {campInvites.length === 0 ? (
                <p className="small muted">{BRAND_COPY.noInvitationsYet}</p>
              ) : (
                <div className="tbl-wrap flat">
                  <table className="tbl">
                    <thead>
                      <tr>
                        <th>{BRAND_COPY.colCreator}</th>
                        <th>{BRAND_COPY.colSentBy}</th>
                        <th>{t('shipping.col_status')}</th>
                        <th>{BRAND_COPY.colSentAt}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {campInvites.map((inv) => (
                        <tr key={inv.id}>
                          <td>
                            <div className="row" style={{ gap: 8 }}>
                              <UserAvatar name={inv.creator_name} size="sm" tone="creator" />
                              <span>{inv.creator_name}</span>
                            </div>
                          </td>
                          <td>
                            {inv.by_staff ? BRAND_COPY.sentByDynamisia : BRAND_COPY.sentByYou}
                          </td>
                          <td>
                            <StatusPill status={inv.status} />
                          </td>
                          <td className="small muted">{formatRelativeTime(inv.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}

        {detailTab === 'deliverables' && (
          <div className="stack">
            {campJobs.length === 0 ? (
              <EmptyState
                title={BRAND_COPY.deliverablesHeading}
                body={BRAND_COPY.noSubmissionsYet}
                actionLabel={t('brand.sub.find_creators')}
                onAction={() => onNavigateHash(`#/b/find?c=${camp.id}`)}
              />
            ) : (
              campJobs.map((j) => {
                const jApproved = isDeliverableUnlocked(j);
                return (
                <section className="card raised stack" key={j.job_id}>
                  <div className="between">
                    <div className="row">
                      <UserAvatar name={j.creator_name} size="sm" tone="creator" />
                      <div>
                        <strong>{j.creator_name}</strong>
                        <div className="tiny muted num">
                          {formatMoneyMinor(j.budget_minor, j.currency)}
                        </div>
                      </div>
                    </div>
                    <StatusPill status={j.status} />
                  </div>

                  {!jApproved && (j.submissions ?? []).length > 0 && (
                    <div className="note info tiny">
                      <CanopyIcon name="lock" size={14} />
                      <span>{BRAND_COPY.fullFileLockedNote}</span>
                    </div>
                  )}

                  {(j.submissions ?? []).length === 0 ? (
                    <p className="small muted">{BRAND_COPY.noSubmissionsYet}</p>
                  ) : (
                    <div className="stack sm">
                      {(j.submissions ?? []).map((sub) => (
                        <div className="well stack sm" key={sub.id}>
                          <div className="between">
                            <strong>{`${BRAND_COPY.submissionVersionPrefix} ${sub.version_no}`}</strong>
                            <span className="tiny muted">
                              {formatFriendlyDate(sub.created_at, 'datetime')}
                            </span>
                          </div>
                          {sub.notes && <p className="small ink2">{sub.notes}</p>}
                          {sub.decision && <StatusPill status={sub.decision} />}
                        </div>
                      ))}
                    </div>
                  )}

                  {(j.revision_requests ?? []).map((rr) => (
                    <div className="note" key={rr.id}>
                      <div>
                        <strong>{`${BRAND_COPY.calTypeRevision} #${rr.round_no}`}</strong>
                        <p className="small">{rr.notes}</p>
                      </div>
                    </div>
                  ))}

                  <div className="row wrap">
                    {!j.m2_funded && !isJobPaidOut(j.status) && (
                      <button
                        type="button"
                        className="btn sm"
                        onClick={() =>
                          runAction(async () => {
                            await fundJobM2(workspaceId, j.job_id);
                            onBanner(t('brand.apps.m2_funded_notice'));
                            await onRefresh();
                          })
                        }
                      >
                        {t('brand.apps.fund_m2_btn')}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn primary sm"
                      onClick={() => onNavigateHash(`#/b/review/${j.job_id}`)}
                    >
                      {t('brand.camps.review_cut')}
                    </button>
                  </div>

                  {jApproved && renderBrandCreatorReviewCard(j)}
                </section>
                );
              })
            )}
          </div>
        )}

        {detailTab === 'payments' && (
          <div className="stack">
            {campJobs.length > 0 ? (
              campJobs.map((j) => (
                <section className="card raised stack" key={j.job_id}>
                  <div className="between">
                    <div className="row">
                      <UserAvatar name={j.creator_name} size="sm" tone="creator" />
                      <div>
                        <strong>{j.creator_name}</strong>
                        <div className="tiny muted">{camp.title}</div>
                      </div>
                    </div>
                    <StatusPill status={j.status} />
                  </div>
                  <PaymentMilestonesBlock
                    budgetMinor={j.budget_minor}
                    usageRightsMinor={j.usage_rights_fee_minor}
                    usageRightsMode={j.usage_rights_mode}
                    currency={j.currency}
                    m1Funded={j.m1_funded}
                    m2Funded={j.m2_funded}
                    m3Funded={j.m3_funded}
                    jobStatus={j.status === 'paid' ? 'paid_out' : j.status}
                    role="brand"
                  />
                  <div className="row wrap">
                    {!j.m2_funded && !isJobPaidOut(j.status) && (
                      <button
                        type="button"
                        className="btn primary sm"
                        onClick={() =>
                          runAction(async () => {
                            await fundJobM2(workspaceId, j.job_id);
                            onBanner(t('brand.apps.m2_funded_notice'));
                            await onRefresh();
                          })
                        }
                      >
                        {t('brand.apps.fund_m2_btn')}
                      </button>
                    )}
                    {j.status === 'submitted_for_review' && (
                      <button
                        type="button"
                        className="btn good sm"
                        onClick={() => onNavigateHash(`#/b/review/${j.job_id}`)}
                      >
                        {t('brand.camps.review_cut')}
                      </button>
                    )}
                  </div>
                </section>
              ))
            ) : (
              <div className="card raised stack">
                <FundingBar
                  budgetMinor={rf.totalBudgetMinor}
                  currency={camp.currency}
                  m1State={rf.states[0]}
                  m2State={rf.states[1]}
                  m3State={rf.states[2]}
                  nextStepText={na.text}
                  hideStepFractions
                />
              </div>
            )}

            <div className="card stack">
              <h3>{t('brand.payments.how_funding_works')}</h3>
              <p className="small ink2">{t('wizard.step5.funding_hint')}</p>
              <FundingExplainer
                totalMinor={camp.budget_per_creator_minor}
                currency={camp.currency}
                compact
              />
            </div>
          </div>
        )}

        {detailTab === 'results' && (
          <div className="stack">
            <div className="note">{t('results.disclaimer')}</div>
            {campAssets.map((as) => (
              <div className="card raised stack sm" key={as.asset_id}>
                <div className="between">
                  <h3>{as.filename}</h3>
                  <span className="tag sky">{as.hook_variant ?? as.format}</span>
                </div>
                <div className="grid3">
                  <div className="field">
                    <label>{t('brand.detail.pub_platform')}</label>
                    <select
                      className="inp"
                      value={pubPlatform}
                      onChange={(e) => setPubPlatform(e.target.value)}
                    >
                      {PLATFORM_OPTIONS.map((opt) => (
                        <option value={opt.value} key={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label>{t('brand.detail.pub_placement')}</label>
                    <select
                      className="inp"
                      value={pubPlacement}
                      onChange={(e) => setPubPlacement(e.target.value)}
                    >
                      {PLACEMENT_OPTIONS.map((opt) => (
                        <option value={opt.value} key={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label>{t('brand.detail.pub_url')}</label>
                    <input
                      className="inp"
                      placeholder={BRAND_COPY.phPubUrl}
                      value={pubUrl}
                      onChange={(e) => setPubUrl(e.target.value)}
                    />
                  </div>
                </div>
                <div className="grid3">
                  <div className="field">
                    <label>{t('brand.detail.pub_views')}</label>
                    <input
                      className="inp"
                      type="number"
                      value={pubViews}
                      onChange={(e) => setPubViews(Math.max(0, Number(e.target.value)))}
                    />
                  </div>
                  <div className="field">
                    <label>{t('brand.detail.pub_3s')}</label>
                    <input
                      className="inp"
                      type="number"
                      value={pub3s}
                      onChange={(e) => setPub3s(Math.max(0, Number(e.target.value)))}
                    />
                  </div>
                  <div className="field">
                    <label>{t('brand.detail.pub_likes')}</label>
                    <input
                      className="inp"
                      type="number"
                      value={pubLikes}
                      onChange={(e) => setPubLikes(Math.max(0, Number(e.target.value)))}
                    />
                  </div>
                </div>
                <div>
                  <button
                    type="button"
                    className="btn primary sm"
                    onClick={() =>
                      runAction(async () => {
                        const created = await createAssetPublication(workspaceId, as.asset_id, {
                          platform: pubPlatform,
                          placement: pubPlacement,
                          url: pubUrl,
                          published_at: '2026-11-25',
                          user_id: session.user_id,
                        });
                        await recordPublicationResult(workspaceId, created.id, {
                          placement: pubPlacement,
                          published_at: '2026-11-25',
                          as_of_date: '2026-11-27',
                          views: pubViews,
                          three_second_views: pub3s,
                          likes: pubLikes,
                          shared_organic: true,
                          user_id: session.user_id,
                        });
                        await onRefresh();
                      })
                    }
                  >
                    {t('brand.detail.record_checkpoint')}
                  </button>
                </div>
              </div>
            ))}

            <div className="card stack sm">
              <h3>{t('results.import_csv')}</h3>
              <CanopyFileUploader
                compact
                accept=".csv,text/csv"
                buttonLabel={BRAND_COPY.csvUploadLabel}
                hint={BRAND_COPY.csvUploadHint}
                onFilesSelected={(files) => {
                  const f = files[0];
                  if (!f) return;
                  f.text()
                    .then((txt) => {
                      if (txt.trim()) {
                        setCsvText(txt);
                        onBanner(BRAND_COPY.csvLoadedNotice);
                      }
                    })
                    .catch(() => {});
                }}
              />
              <textarea
                className="inp"
                rows={3}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
              />
              <div className="row wrap">
                <button
                  type="button"
                  className="btn sm"
                  onClick={() =>
                    runAction(async () => {
                      const out = await previewCsvImport(workspaceId, 'dynamisia', csvText);
                      setCsvMatched(out.rows_matched);
                    })
                  }
                >
                  {t('results.csv_preview')}
                </button>
                {csvMatched !== null && (
                  <StatusPill
                    status="approved"
                    labelOverride={`${t('results.csv_valid_rows')}: ${csvMatched}`}
                  />
                )}
              </div>
            </div>
          </div>
        )}

        {/* R5: Activity log with real people's names */}
        {detailTab === 'activity' && (
          <div className="card stack sm">
            <h3>{t('brand.detail.tab_activity')}</h3>
            <ol className="tl">
              {activityLog.length > 0 ? (
                activityLog.map((ev, idx) => (
                  <li key={ev.id} className="done">
                    <span className="dot">{idx + 1}</span>
                    <div>
                      <strong>{`${ev.actor_name} · ${ev.action.replace(/[._]/g, ' ')}`}</strong>
                      <p className="tiny muted">
                        {`${ev.summary ? `${ev.summary} · ` : ''}${formatFriendlyDate(ev.created_at, 'datetime')}`}
                      </p>
                    </div>
                  </li>
                ))
              ) : (
                <li className="done">
                  <span className="dot">{'1'}</span>
                  <div>
                    <strong>{`${session.display_name} · ${camp.title}`}</strong>
                    <p className="tiny muted">
                      {formatFriendlyDate(camp.published_at ?? camp.created_at, 'datetime')}
                    </p>
                  </div>
                </li>
              )}
            </ol>
          </div>
        )}
      </section>
    );
  }

  // ============================================================================
  // WATERMARKED DELIVERABLE REVIEW (`R6`, `REV-004` combined button): `#/b/review/:jobId`
  // ============================================================================
  if (cleanRoute.startsWith('/b/review/')) {
    const jobId = cleanRoute.slice('/b/review/'.length);
    const job = bootstrap.jobs.find((j) => j.job_id === jobId) ?? bootstrap.jobs[0];
    if (!job) {
      return (
        <EmptyState
          title={t('brand.review.title')}
          body={t('brand.dash.all_caught_up')}
          actionLabel={t('brand.sub.all_campaigns')}
          onAction={() => onNavigateHash('#/b/campaigns')}
        />
      );
    }
    const isUnlocked = isDeliverableUnlocked(job);
    const isPaid = isUnlocked;
    const jStates = resolveJobMilestoneStates(job);
    const reviewCamp =
      bootstrap.campaigns.find((c) => {
        return c.id === job.campaign_id;
      }) ?? null;
    const campKey = reviewCamp?.id ?? job.campaign_id ?? '';
    const usageAccepted = Boolean(
      (campKey && usageAuditByCamp[campKey]?.accepted_at) ||
        job.usage_agreement_brand_accepted_at ||
        reviewCamp?.usage_agreement_brand_accepted_at
    );
    const previewSec = job.preview_clip_duration_sec ?? 3;
    const rawJobObj = job as unknown as Record<string, unknown>;
    const unlockedVideoUrl =
      isUnlocked && typeof rawJobObj.master_video_url === 'string'
        ? rawJobObj.master_video_url
        : isUnlocked && typeof rawJobObj.deliverable_url === 'string'
          ? rawJobObj.deliverable_url
          : null;

    return (
      <section className="stack">
        <button
          type="button"
          className="crumb"
          style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', alignSelf: 'flex-start' }}
          onClick={() =>
            onNavigateHash(
              job.campaign_id ? `#/b/c/${job.campaign_id}/deliverables` : '#/b/campaigns'
            )
          }
        >
          {`← ${job.campaign_title}`}
        </button>

        <div className="page-head">
          <div>
            <h1>{t('brand.review.title')}</h1>
            <p className="muted small">
              {`${job.campaign_title} · ${job.creator_name} · ${t('creator.jobs.revisions', {
                used: String(job.revisions_used ?? 0),
                included: String(job.revisions_included ?? 1),
              })}`}
            </p>
          </div>
          <StatusPill status={isPaid ? 'paid' : job.status} />
        </div>

        <div className="split">
          <div className="stack">
            <div className="card raised stack">
              <div className="video-ph" style={{ position: 'relative', overflow: 'hidden' }}>
                {!isPaid ? (
                  <>
                    {renderWatermarkedPreviewOverlay()}
                    <span className="wm-badge" style={{ zIndex: 3 }}>
                      {BRAND_COPY.watermarkOverlayLabel}
                    </span>
                  </>
                ) : (
                  <span className="wm-badge">{BRAND_COPY.downloadUnlockedNote}</span>
                )}
                {isPaid && unlockedVideoUrl ? (
                  <video
                    controls
                    src={unlockedVideoUrl}
                    style={{ width: '100%', maxHeight: 360, borderRadius: 10 }}
                  />
                ) : (
                  <>
                    <CanopyIcon name="play" size={34} />
                    <strong>{job.campaign_title}</strong>
                    <span className="tiny">
                      {isPaid
                        ? job.submissions?.[0]?.notes ?? '9:16 vertical MP4'
                        : `${BRAND_COPY.previewClipLabel} (0:00 - 0:0${previewSec})`}
                    </span>
                  </>
                )}
              </div>

              {!isPaid ? (
                <div className="note info">
                  <CanopyIcon name="lock" size={16} />
                  <span>{BRAND_COPY.fullFileLockedNote}</span>
                </div>
              ) : (
                <div className="row wrap">
                  {unlockedVideoUrl ? (
                    <a
                      href={unlockedVideoUrl}
                      download
                      className="btn primary sm"
                      onClick={() => onBanner(BRAND_COPY.downloadUnlockedNote)}
                    >
                      <CanopyIcon name="up" size={14} />
                      <span>{BRAND_COPY.downloadMasterBtn}</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      className="btn primary sm"
                      onClick={() => onBanner(BRAND_COPY.downloadUnlockedNote)}
                    >
                      <CanopyIcon name="up" size={14} />
                      <span>{BRAND_COPY.downloadMasterBtn}</span>
                    </button>
                  )}
                </div>
              )}

              <div>
                <span className="tiny muted block">{t('brand.review.ts_label')}</span>
                <div className="ts-markers" style={{ marginTop: 6 }}>
                  {TIMESTAMP_CHIPS.map((ts) => (
                    <button
                      type="button"
                      key={ts}
                      className="chip"
                      style={{ padding: '4px 10px', fontSize: 12 }}
                      onClick={() =>
                        setTsItems((prev) => [...prev, { timestamp: ts, note: `@ ${ts}` }])
                      }
                    >
                      {`+ ${ts}`}
                    </button>
                  ))}
                </div>
                {tsItems.length > 0 ? (
                  <div className="row wrap" style={{ marginTop: 8 }}>
                    {tsItems.map((it, idx) => (
                      <span className="tag peach" key={`${it.timestamp}-${idx}`}>
                        <span>{it.note}</span>
                        <button
                          type="button"
                          className="linkish tiny"
                          aria-label={BRAND_COPY.removeLabel}
                          onClick={() =>
                            setTsItems((prev) => prev.filter((_, i) => i !== idx))
                          }
                        >
                          {'×'}
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="tiny muted" style={{ marginTop: 6 }}>
                    {BRAND_COPY.reviewNoItemsYet}
                  </p>
                )}
              </div>

              <FundingBar
                budgetMinor={job.budget_minor}
                currency={job.currency}
                m1State={jStates[0]}
                m2State={jStates[1]}
                m3State={jStates[2]}
                hideStepFractions
              />
            </div>

            {((job.submissions ?? []).length > 0 || (job.revision_requests ?? []).length > 0) && (
              <section className="card stack sm">
                <h4>{BRAND_COPY.reviewHistoryTitle}</h4>
                <ol className="tl">
                  {(job.submissions ?? []).map((sub) => (
                    <li className="done" key={sub.id}>
                      <span className="dot">{sub.version_no}</span>
                      <div className="stack sm" style={{ gap: 2 }}>
                        <span className="t">
                          {`${BRAND_COPY.submissionVersionPrefix} ${sub.version_no} · ${formatFriendlyDate(sub.created_at, 'datetime')}`}
                        </span>
                        {sub.notes && <span className="small ink2">{sub.notes}</span>}
                      </div>
                    </li>
                  ))}
                  {(job.revision_requests ?? []).map((rr) => (
                    <li key={rr.id}>
                      <span className="dot">{'↺'}</span>
                      <div className="stack sm" style={{ gap: 2 }}>
                        <span className="t">
                          {`${BRAND_COPY.calTypeRevision} #${rr.round_no} · ${formatFriendlyDate(rr.created_at, 'datetime')}`}
                        </span>
                        <span className="small ink2">{rr.notes}</span>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            )}
          </div>

          <aside className="sticky stack">
            {isPaid ? (
              <>
                <div className="card raised stack sm">
                  <h3>{BRAND_COPY.reviewDecisionTitle}</h3>
                  <p className="small ink2">{BRAND_COPY.reviewAlreadyApproved}</p>
                  {renderUsageAgreementCard(reviewCamp, job)}
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() =>
                      onNavigateHash(job.campaign_id ? `#/b/c/${job.campaign_id}` : '#/b/campaigns')
                    }
                  >
                    {BRAND_COPY.reviewBackCampaign}
                  </button>
                </div>
                {renderBrandCreatorReviewCard(job)}
              </>
            ) : (
              <>
                <div className="card raised stack">
                  <h3>{BRAND_COPY.reviewDecisionTitle}</h3>
                  {renderUsageAgreementCard(reviewCamp, job)}
                  {!isOwner && (
                    <div className="note bad">
                      <CanopyIcon name="lock" size={16} />
                      <span>{BRAND_COPY.ownerOnlyPayoutNote}</span>
                    </div>
                  )}
                  {isOwner && !usageAccepted && (
                    <p className="tiny muted">{BRAND_COPY.usageAgreementRequireNote}</p>
                  )}
                  <button
                    type="button"
                    className="btn good lg"
                    style={{ whiteSpace: 'normal' }}
                    disabled={!isOwner || !usageAccepted}
                    title={!isOwner ? BRAND_COPY.ownerOnlyPayoutNote : undefined}
                    onClick={() =>
                      runAction(async () => {
                        if (!job.m3_funded) {
                          await fundJobM3(workspaceId, job.job_id, session.user_id);
                        }
                        const out = await approveJobAndRelease(
                          workspaceId,
                          job.job_id,
                          session.user_id,
                          true
                        );
                        onBanner(
                          t('review.approve.confirm', {
                            amount: formatMoneyMinor(out.creator_net_minor, out.currency),
                          })
                        );
                        await onRefresh();
                      })
                    }
                  >
                    <CanopyIcon name="check" size={16} />
                    <span>
                      {job.m3_funded
                        ? t('v3.brand.approve_unlock')
                        : `${t('v3.brand.approve_unlock')} (${formatMoneyMinor(job.m3_settlement_minor, job.currency)})`}
                    </span>
                  </button>
                  <p className="tiny muted">{BRAND_COPY.reviewApprovalExplain}</p>

                  <div className="divider" />

                  <div className="stack sm">
                    <h4>{t('brand.review.request_rev_btn')}</h4>
                    <div className="field">
                      <label htmlFor="rv-note">{t('brand.review.rev_notes_label')}</label>
                      <VoiceTextArea id="rv-note" rows={3} value={revNotes} onChange={setRevNotes} />
                    </div>
                    <button
                      type="button"
                      className="btn primary sm"
                      onClick={() =>
                        runAction(async () => {
                          await requestJobRevision(workspaceId, job.job_id, {
                            items: tsItems,
                            notes: revNotes,
                          });
                          setRevNotes('');
                          setTsItems([]);
                          onBanner(t('brand.review.rev_sent'));
                          await onRefresh();
                        })
                      }
                    >
                      {t('brand.review.request_rev_btn')}
                    </button>
                  </div>
                </div>

                <div className="card stack sm">
                  <div className="row">
                    <CanopyIcon name="flag" size={16} />
                    <h4>{t('brand.review.dispute_title')}</h4>
                  </div>
                  <div className="field">
                    <label htmlFor="dp-r">{t('brand.review.dispute_reason')}</label>
                    <VoiceTextArea
                      id="dp-r"
                      rows={2}
                      value={disputeReason}
                      onChange={setDisputeReason}
                    />
                  </div>
                  <button
                    type="button"
                    className="btn bad sm"
                    onClick={() =>
                      runAction(async () => {
                        await openJobDispute(workspaceId, job.job_id, disputeReason);
                        setDisputeReason('');
                        onBanner(t('brand.review.dispute_opened'));
                        await onRefresh();
                      })
                    }
                  >
                    {t('brand.review.open_dispute_btn')}
                  </button>
                </div>
              </>
            )}
          </aside>
        </div>
      </section>
    );
  }

  // ============================================================================
  // BRAND-FACING CREATOR PROFILE (`R4`, `B1`, `D-59` ZERO private PII & ZERO numeric scores): `#/creator/:id`
  // ============================================================================
  if (cleanRoute.startsWith('/creator/')) {
    const cid = cleanRoute.slice('/creator/'.length);
    const cr =
      bootstrap.creators_directory.find((c) => c.creator_id === cid) ??
      bootstrap.creators_directory[0];
    if (!cr) {
      return (
        <EmptyState
          title={t('brand.find.title')}
          body={t('brand.find.empty')}
          actionLabel={t('brand.sub.find_creators')}
          onAction={() => onNavigateHash('#/b/find')}
        />
      );
    }
    const activeInviteCamp =
      bootstrap.campaigns.find((c) => {
        return c.id === inviteCampId;
      }) ?? bootstrap.campaigns[0] ?? null;
    const fitReasons = buildCreatorFitReasons(cr, activeInviteCamp);

    return (
      <section className="stack">
        <button
          type="button"
          className="crumb"
          style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', alignSelf: 'flex-start' }}
          onClick={() => onNavigateHash('#/b/find')}
        >
          {`← ${t('brand.sub.find_creators')}`}
        </button>

        {/* Hero Card */}
        <div className="card raised stack">
          <div className="between" style={{ alignItems: 'flex-start' }}>
            <div className="row" style={{ gap: 18 }}>
              <UserAvatar name={cr.short_name} size="lg" tone="creator" ringed />
              <div className="stack sm">
                <h1 className="h2">{cr.short_name}</h1>
                <div className="row wrap small">
                  <span className="tag sky">
                    <CanopyIcon name="shield" size={13} />
                    <span>{t('brand.find.reviewed_badge')}</span>
                  </span>
                  {cr.match_badge && <StatusPill status="matched_by_dynamisia" />}
                  <span className="tag">{humanizeToken(cr.country)}</span>
                  {cr.turnaround_days && (
                    <span className="tag">
                      {`~${cr.turnaround_days}d ${BRAND_COPY.turnaroundLabel}`}
                    </span>
                  )}
                  {cr.starting_fee_minor && (
                    <span className="tag gold">
                      {`${BRAND_COPY.fromLabel} ${formatMoneyMinor(cr.starting_fee_minor, ws.currency)}`}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              className="btn sm"
              onClick={() =>
                runAction(async () => {
                  await toggleSaveCreator(workspaceId, cr.creator_id);
                  await onRefresh();
                })
              }
            >
              <CanopyIcon name="bookmark" size={14} />
              <span>{cr.saved ? t('brand.find.saved_btn') : t('brand.find.save_btn')}</span>
            </button>
          </div>

          <p className="ink2" style={{ maxWidth: '70ch' }}>
            {cr.bio}
          </p>

          {fitReasons.length > 0 && (
            <div className="reasons">
              <span className="tiny strong">
                {`${BRAND_COPY.whyFitHeading} · ${BRAND_COPY.fromProfileInfo}`}
              </span>
              <ul className="ticks small">
                {fitReasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="split">
          <div className="stack">
            <section className="card stack">
              <div className="between">
                <h2 className="h3">{BRAND_COPY.portfolioSamplesHeading}</h2>
                <span className="tag">{cr.portfolio.length}</span>
              </div>
              {cr.portfolio.length === 0 ? (
                <p className="small muted">{BRAND_COPY.noPortfolioYet}</p>
              ) : (
                <div className="port">
                  {cr.portfolio.map((p) => {
                    const pRaw = p as Record<string, unknown>;
                    const pMediaUrl = typeof pRaw.media_url === 'string' && pRaw.media_url ? pRaw.media_url : null;
                    const pAspect = typeof pRaw.aspect_ratio === 'string' && pRaw.aspect_ratio ? pRaw.aspect_ratio : null;
                    const pKind = String(p.format || '').toLowerCase().includes('photo') || String(p.format || '').toLowerCase().includes('image') ? 'image' : 'video';
                    return (
                    <div className="stack sm" style={{ gap: 6 }} key={p.id}>
                      <PortfolioThumb
                        title={p.title}
                        durationSeconds={p.duration_seconds}
                        seed={p.id}
                        mediaUrl={pMediaUrl}
                        mediaKind={pKind}
                        aspectRatio={pAspect}
                      />
                      <span className="tiny muted">
                        {`${p.niche} · ${humanizeToken(p.format)}`}
                      </span>
                    </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Public approved capabilities only (B1) */}
            <section className="card stack">
              <h2 className="h3">{BRAND_COPY.creatorDetailsHeading}</h2>
              <dl className="facts small">
                <dt>{BRAND_COPY.languagesLabel}</dt>
                <dd>{cr.languages.map(humanizeToken).join(', ')}</dd>
                <dt>{BRAND_COPY.nichesLabel}</dt>
                <dd>{cr.niches.join(', ')}</dd>
                <dt>{BRAND_COPY.formatsLabel}</dt>
                <dd>
                  {(cr.formats ?? []).length > 0
                    ? (cr.formats ?? []).map(humanizeToken).join(', ')
                    : '-'}
                </dd>
                <dt>{BRAND_COPY.capabilitiesLabel}</dt>
                <dd>
                  {(cr.capabilities ?? []).length > 0
                    ? (cr.capabilities ?? []).map(humanizeToken).join(', ')
                    : '-'}
                </dd>
                <dt>{BRAND_COPY.skillLevelLabel}</dt>
                <dd>{humanizeToken(cr.skill_level)}</dd>
                <dt>{BRAND_COPY.availabilityLabel}</dt>
                <dd>{humanizeToken(cr.availability)}</dd>
                <dt>{BRAND_COPY.rightsModeLabel}</dt>
                <dd>{humanizeToken(cr.usage_rights_mode)}</dd>
              </dl>
              <div className="note info">
                <CanopyIcon name="shield" size={16} />
                <span>{BRAND_COPY.profilePrivacyNote}</span>
              </div>
            </section>
          </div>

          <aside className="sticky stack">
            <div className="card raised stack sm">
              <h4>{t('creator.profile.rights_table_title')}</h4>
              <p className="tiny muted">{BRAND_COPY.rightsZeroFeeNote}</p>
              <div className="tbl-wrap flat">
                <table className="tbl" style={{ minWidth: 0 }}>
                  <thead>
                    <tr>
                      <th>{t('creator.profile.col_right')}</th>
                      <th>{t('creator.profile.col_max_term')}</th>
                      <th className="r">{t('creator.profile.col_rate_eur')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cr.usage_rights_rates.map((r) => (
                      <tr key={r.right_kind}>
                        <td className="small">{t(`rights.${r.right_kind}`)}</td>
                        <td className="tiny muted">{humanizeToken(r.max_term)}</td>
                        <td className="num r">
                          {formatMoneyMinor(r.amount_minor, r.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card raised stack sm">
              <h4>{BRAND_COPY.inviteCardHeading}</h4>
              {bootstrap.campaigns.length === 0 ? (
                <>
                  <p className="small muted">{BRAND_COPY.inviteNoCampaigns}</p>
                  <button
                    type="button"
                    className="btn ai sm"
                    onClick={() => onNavigateHash('#/b/new')}
                  >
                    <CanopyIcon name="spark" size={14} />
                    <span>{BRAND_COPY.launchCampaign}</span>
                  </button>
                </>
              ) : (
                <>
                  <div className="field">
                    <label htmlFor="cr-inv-camp">{BRAND_COPY.matchCampaignLabel}</label>
                    <select
                      id="cr-inv-camp"
                      className="inp"
                      value={inviteCampId}
                      onChange={(e) => setInviteCampId(e.target.value)}
                    >
                      {bootstrap.campaigns.map((c) => (
                        <option value={c.id} key={c.id}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  {(() => {
                    const targetCamp = inviteCampId || bootstrap.campaigns[0]?.id || '';
                    const alreadyInvited = isCreatorAlreadyInvitedOrBooked(
                      targetCamp,
                      cr.creator_id
                    );
                    return (
                      <button
                        type="button"
                        className="btn primary"
                        disabled={alreadyInvited}
                        onClick={() =>
                          runAction(async () => {
                            if (!targetCamp) return;
                            await inviteCreatorToCampaign(workspaceId, targetCamp, cr.creator_id);
                            onBanner(t('brand.find.invited_notice'));
                            await onRefresh();
                          })
                        }
                      >
                        {alreadyInvited
                          ? BRAND_COPY.alreadyInvitedBadge
                          : t('brand.find.invite_btn')}
                      </button>
                    );
                  })()}
                </>
              )}
            </div>
          </aside>
        </div>
      </section>
    );
  }

  // ============================================================================
  // BRAND OVERVIEW (`#/b/dash`): Decluttered Home + 4 Clickable KPIs (`corrections_v3` Sections 2 & 11)
  // ============================================================================
  if (cleanRoute === '/b/dash') {
    const firstName =
      session.first_name || session.display_name.split(' ')[0] || ws.name;

    const needsCount =
      reviewJobs.length +
      jobsAwaitingM2.length +
      actionableApps.length +
      bootstrap.campaigns.filter((c) => c.status === 'draft').length;
    const needsSubText =
      needsCount === 0
        ? t('brand.dash.all_caught_up')
        : needsCount === 1
          ? BRAND_COPY.oneThingNeedsYou
          : t('brand.dash.things_need_you', { count: String(needsCount) });

    // Open campaign for approved creator invites
    const openInviteCamp = activeCampaigns[0] ?? bootstrap.campaigns[0] ?? null;

    return (
      <section className="stack">
        {/* 1. Brand Logo + Personalized Greeting + Brief Qualifier & Launch CTAs */}
        <div className="page-head">
          <div className="row" style={{ gap: 14 }}>
            <BrandLogoSquare name={ws.name} size={46} />
            <div>
              <h1>{t('brand.dash.greeting', { name: firstName })}</h1>
              <p>{needsSubText}</p>
            </div>
          </div>
          <div className="row wrap">
            <button
              type="button"
              className="btn"
              onClick={() => onNavigateHash('#/b/payments')}
            >
              <CanopyIcon name="pay" size={15} />
              <span>{BRAND_COPY.dashPaymentsManageBtn}</span>
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => onNavigateHash('#/b/qualify')}
            >
              <CanopyIcon name="compass" size={15} />
              <span>{t('brand.dash.brief_qualifier')}</span>
            </button>
            <button
              type="button"
              className="btn ai lg"
              onClick={() => onNavigateHash('#/b/new')}
            >
              <CanopyIcon name="spark" size={16} />
              <span>{BRAND_COPY.launchCampaign}</span>
            </button>
          </div>
        </div>

        {/* Upcoming & Required Payment Action Prompts (v4: direct links to M1/M2/M3 funding & #/b/payments) */}
        {(draftCampaigns.length > 0 ||
          jobsAwaitingM2.length > 0 ||
          reviewJobs.length > 0 ||
          savedPaymentMethods.length === 0) && (
          <section className="card raised stack sm">
            <div className="between wrap">
              <div className="row" style={{ gap: 8 }}>
                <CanopyIcon name="pay" size={17} />
                <h2 className="h4">{BRAND_COPY.dashPaymentsCardTitle}</h2>
              </div>
              <button
                type="button"
                className="btn primary sm"
                onClick={() => onNavigateHash('#/b/payments')}
              >
                {BRAND_COPY.dashPaymentsManageBtn}
              </button>
            </div>
            <div className="stack sm">
              {savedPaymentMethods.length === 0 && (
                <div className="well between wrap">
                  <span className="small">{BRAND_COPY.dashPaymentsSetupMethod}</span>
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() => onNavigateHash('#/b/payments')}
                  >
                    {t('v3.brand.add_pm_btn')}
                  </button>
                </div>
              )}
              {draftCampaigns.slice(0, 2).map((dc) => (
                <div className="well between wrap" key={`pm-m1-${dc.id}`}>
                  <div className="stack sm" style={{ gap: 2 }}>
                    <strong className="small">{dc.title}</strong>
                    <span className="tiny muted">{BRAND_COPY.dashPaymentsDraftM1}</span>
                  </div>
                  <button
                    type="button"
                    className="btn primary sm"
                    onClick={() => onNavigateHash(`#/b/c/${dc.id}`)}
                  >
                    {t('campaigns.create_and_publish')}
                  </button>
                </div>
              ))}
              {jobsAwaitingM2.slice(0, 2).map((mj) => (
                <div className="well between wrap" key={`pm-m2-${mj.job_id}`}>
                  <div className="stack sm" style={{ gap: 2 }}>
                    <strong className="small">{`${mj.campaign_title} · ${mj.creator_name}`}</strong>
                    <span className="tiny muted">{BRAND_COPY.dashPaymentsJobM2}</span>
                  </div>
                  <button
                    type="button"
                    className="btn primary sm"
                    onClick={() =>
                      onNavigateHash(
                        mj.campaign_id ? `#/b/c/${mj.campaign_id}/payments` : '#/b/payments'
                      )
                    }
                  >
                    {t('brand.apps.fund_m2_btn')}
                  </button>
                </div>
              ))}
              {reviewJobs.slice(0, 2).map((rj) => (
                <div className="well between wrap" key={`pm-m3-${rj.job_id}`}>
                  <div className="stack sm" style={{ gap: 2 }}>
                    <strong className="small">{`${rj.campaign_title} · ${rj.creator_name}`}</strong>
                    <span className="tiny muted">{BRAND_COPY.dashPaymentsJobM3}</span>
                  </div>
                  <button
                    type="button"
                    className="btn good sm"
                    onClick={() => onNavigateHash(`#/b/review/${rj.job_id}`)}
                  >
                    {t('brand.camps.review_cut')}
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 2. Brand profile completion card (auto-hidden when 100% complete) */}
        {profileDoneCount < profileChecklistItems.length && (
          <section className="card warm-card profile-card stack sm">
            <div className="between">
              <div>
                <h2 className="h3">{t('brand.dash.complete_profile')}</h2>
                <p className="small ink2">
                  {`${BRAND_COPY.profileCardSub} ${profileDoneCount} ${BRAND_COPY.ofWord} ${profileChecklistItems.length} ${BRAND_COPY.doneWord}.`}
                </p>
              </div>
              <ProgressRing
                percent={profilePct}
                size={64}
                tone="brand"
                label={t('brand.dash.complete_profile')}
              />
            </div>
            <ul className="checklist">
              {profileChecklistItems.map((item) => (
                <li key={item.label} className={item.ok ? 'ok' : ''}>
                  <span aria-hidden="true">{item.ok ? '✓' : '○'}</span>
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
            <div className="row wrap">
              <button
                type="button"
                className="btn primary sm"
                onClick={() => onNavigateHash('#/b/workspace')}
              >
                {BRAND_COPY.ctaSetupBrandDynaBrain}
              </button>
              <button
                type="button"
                className="btn sm"
                onClick={() => onNavigateHash('#/b/workspace')}
              >
                {BRAND_COPY.ctaAddSocialHandles}
              </button>
              {bootstrap.campaigns.length === 0 && (
                <button
                  type="button"
                  className="btn ai sm"
                  onClick={() => onNavigateHash('#/b/new')}
                >
                  {BRAND_COPY.ctaLaunchInTwoMin}
                </button>
              )}
            </div>
          </section>
        )}

        {/* 3. Objectives Widget ("Behind" / "On Track" status badges) */}
        {bootstrap.goals.length > 0 && (
          <section className="card stack sm">
            <div className="between">
              <h2 className="h3">{t('brand.dash.your_objectives')}</h2>
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => onNavigateHash('#/b/goals')}
              >
                {BRAND_COPY.goalsAndKpis}
              </button>
            </div>
            <div className="grid3">
              {bootstrap.goals.slice(0, 3).map((g) => {
                const st = evaluateSmartGoalStatus(g);
                const pct = computeGoalProgressPct(g);
                const curVal = g.current_value ?? g.baseline_value;
                const tasks = g.checklist ?? [];
                const doneTasks = tasks.filter((item) => item.done).length;
                return (
                  <div className="well stack sm" key={g.id}>
                    <b className="small">{g.title}</b>
                    <div className="row wrap" style={{ gap: 6 }}>
                      <SmartChips flags={smartFlagsForGoal(g)} />
                      <StatusPill
                        status={g.status}
                        labelOverride={t(st.labelKey)}
                        toneOverride={st.tone}
                      />
                    </div>
                    <div
                      className="scorebar"
                      role="progressbar"
                      aria-valuenow={pct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <i style={{ width: `${pct}%` }} />
                    </div>
                    <span className="tiny muted">
                      {`${g.kpi_name}: ${curVal} ${BRAND_COPY.ofWord} ${g.target_value}${g.deadline ? ` · ${BRAND_COPY.byWord} ${formatFriendlyDate(g.deadline, 'card')}` : ''}`}
                    </span>
                    {tasks.length > 0 && (
                      <span className="tiny muted">
                        {`${doneTasks}/${tasks.length} ${BRAND_COPY.goalTasksDoneSuffix}`}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
            <span className="tiny muted">{BRAND_COPY.businessResultsNote}</span>
          </section>
        )}

        {/* 4. 4 Clickable cool-blue KPI cards */}
        <div className="grid4">
          <KpiCard
            tone="blue"
            label={t('home.kpi.active')}
            value={activeCampaigns.length}
            detail={
              activeCampaigns.length > 0
                ? activeCampaigns[0].title
                : BRAND_COPY.ctaLaunchInTwoMin
            }
            onClick={() => onNavigateHash('#/b/campaigns?f=active')}
          />
          <KpiCard
            tone="blue"
            label={t('brand.dash.kpi_awaiting')}
            value={reviewJobs.length}
            actionLabel={t('brand.dash.review_now')}
            onAction={() => onNavigateHash('#/b/campaigns?f=review')}
            onClick={() => onNavigateHash('#/b/campaigns?f=review')}
          />
          <KpiCard
            tone="blue"
            label={t('brand.dash.kpi_monthly_alloc')}
            value={formatMoneyMinor(ws.monthly_committed_minor, ws.currency)}
            detail={
              remainingBudgetMinor >= 0
                ? `${formatMoneyMinor(remainingBudgetMinor, ws.currency)} ${BRAND_COPY.remainingOf} ${formatMoneyMinor(bset.monthly_budget_minor, ws.currency)}`
                : `${formatMoneyMinor(-remainingBudgetMinor, ws.currency)} ${BRAND_COPY.overOf} ${formatMoneyMinor(bset.monthly_budget_minor, ws.currency)}`
            }
            onClick={() => onNavigateHash('#/b/payments')}
          />
          <KpiCard
            tone="blue"
            label={t('brand.dash.kpi_funding_held')}
            value={formatMoneyMinor(fundingTotals.held, ws.currency)}
            actionLabel={t('brand.dash.budget_payments')}
            onAction={() => onNavigateHash('#/b/payments')}
            onClick={() => onNavigateHash('#/b/payments')}
          />
        </div>

        {/* Clickable quick links to individual active campaign detail pages */}
        {activeCampaigns.length > 0 && (
          <div className="row wrap" style={{ gap: 8 }}>
            <span className="tiny muted strong">{BRAND_COPY.activeCampaignsQuickLinks}</span>
            {activeCampaigns.slice(0, 5).map((c) => (
              <button
                type="button"
                key={c.id}
                className="chip"
                onClick={() => onNavigateHash(`#/b/c/${c.id}`)}
              >
                <CanopyIcon name="camp" size={13} />
                <span>{c.title}</span>
                {c.matched_creator_name && (
                  <span className="tiny muted">{`· ${c.matched_creator_name}`}</span>
                )}
              </button>
            ))}
          </div>
        )}

        {/* 5. Funding-stage status table (clickable rows -> campaign detail, hideStepFractions) */}
        <section className="card raised stack sm">
          <div className="between">
            <h2 className="h3">{t('brand.dash.funding_stage_status')}</h2>
            <button
              type="button"
              className="btn ghost sm"
              onClick={() => onNavigateHash('#/b/payments')}
            >
              {t('brand.dash.budget_payments')}
            </button>
          </div>
          {activeCampaigns.length === 0 ? (
            renderOnboardingEmptyCard(BRAND_COPY.onbEmptyTitle, BRAND_COPY.onbEmptyBody)
          ) : (
            <div className="tbl-wrap flat">
              <table className="tbl" style={{ minWidth: 620 }}>
                <thead>
                  <tr>
                    <th scope="col">{BRAND_COPY.colCampaign}</th>
                    <th scope="col">{BRAND_COPY.colStage}</th>
                    <th scope="col">{BRAND_COPY.colFunded}</th>
                    <th scope="col">{BRAND_COPY.colNext}</th>
                  </tr>
                </thead>
                <tbody>
                  {activeCampaigns.map((c) => {
                    const cJobs = bootstrap.jobs.filter((j) => {
                      return j.campaign_id === c.id;
                    });
                    const cApps = bootstrap.applications.filter((a) => {
                      return a.campaign_id === c.id;
                    });
                    const rf = resolveCampaignFunding(c, cJobs);
                    const na = resolveCampaignNextAction(c, cJobs, cApps);
                    return (
                      <tr
                        key={c.id}
                        style={{ cursor: 'pointer' }}
                        onClick={() => onNavigateHash(`#/b/c/${c.id}`)}
                      >
                        <td>
                          <div className="stack sm" style={{ gap: 4 }}>
                            <button
                              type="button"
                              className="linkish strong"
                              style={{ textDecoration: 'none', textAlign: 'left' }}
                              onClick={(e) => {
                                e.stopPropagation();
                                onNavigateHash(`#/b/c/${c.id}`);
                              }}
                            >
                              {c.title}
                            </button>
                            {c.matched_creator_name && (
                              <span className="tag fit-pill" style={{ width: 'max-content' }}>
                                {`${BRAND_COPY.matchedWithPrefix} ${c.matched_creator_name}${c.matched_fit_pct ? ` · ${c.matched_fit_pct}% ${BRAND_COPY.fitSuffix}` : ''}`}
                              </span>
                            )}
                          </div>
                        </td>
                        <td style={{ minWidth: 200 }}>
                          <FundingBar
                            budgetMinor={rf.totalBudgetMinor}
                            currency={c.currency}
                            m1State={rf.states[0]}
                            m2State={rf.states[1]}
                            m3State={rf.states[2]}
                            thin
                            hideStepFractions
                          />
                        </td>
                        <td className="num">
                          <span>{formatMoneyMinor(rf.fundedMinor, c.currency)}</span>{' '}
                          <span className="tiny muted">
                            {`${BRAND_COPY.ofWord} ${formatMoneyMinor(rf.totalBudgetMinor, c.currency)}`}
                          </span>
                        </td>
                        <td className="small">
                          <button
                            type="button"
                            className="linkish small"
                            style={{ textAlign: 'left' }}
                            onClick={(e) => {
                              e.stopPropagation();
                              onNavigateHash(na.href);
                            }}
                          >
                            {na.text}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* 6. Approved Creators for Your Campaign */}
        <section className="stack sm">
          <div className="between">
            <h2 className="h3">{t('brand.dash.suggested_creators')}</h2>
            <button
              type="button"
              className="btn sm"
              onClick={() => onNavigateHash('#/b/find')}
            >
              {BRAND_COPY.seeAll}
            </button>
          </div>
          {bootstrap.creators_directory.length === 0 ? (
            renderOnboardingEmptyCard(t('brand.dash.suggested_creators'), BRAND_COPY.onbEmptyBody)
          ) : (
            <div className="grid3">
              {bootstrap.creators_directory.slice(0, 3).map((cr) => {
                const alreadyInv = openInviteCamp
                  ? isCreatorAlreadyInvitedOrBooked(openInviteCamp.id, cr.creator_id)
                  : false;
                return (
                  <article className="ccard" key={cr.creator_id}>
                    <div className="between" style={{ alignItems: 'flex-start' }}>
                      <div className="row">
                        <UserAvatar name={cr.short_name} size="md" tone="creator" />
                        <div>
                          <button
                            type="button"
                            className="linkish strong"
                            style={{ textDecoration: 'none', textAlign: 'left' }}
                            onClick={() => onNavigateHash(`#/creator/${cr.creator_id}`)}
                          >
                            {cr.short_name}
                          </button>
                          <div className="tiny muted">{humanizeToken(cr.country)}</div>
                        </div>
                      </div>
                      <span className="tag sky">
                        <CanopyIcon name="shield" size={12} />
                        <span>{t('brand.find.reviewed_badge')}</span>
                      </span>
                    </div>

                    <div className="row wrap">
                      {cr.starting_fee_minor && (
                        <span className="tag gold">
                          {`${BRAND_COPY.fromLabel} ${formatMoneyMinor(cr.starting_fee_minor, ws.currency)}`}
                        </span>
                      )}
                      {cr.turnaround_days && (
                        <span className="tag">
                          {`~${cr.turnaround_days}d ${BRAND_COPY.turnaroundLabel}`}
                        </span>
                      )}
                      <span className={`tag ${cr.availability === 'available' ? 'sky' : ''}`}>
                        {cr.availability === 'available'
                          ? BRAND_COPY.availableNow
                          : humanizeToken(cr.availability)}
                      </span>
                    </div>

                    <div className="chips">
                      {cr.niches.slice(0, 2).map((n) => (
                        <span className="tag" key={n}>
                          {n}
                        </span>
                      ))}
                      {cr.languages.slice(0, 2).map((l) => (
                        <span className="tag sky" key={l}>
                          {humanizeToken(l)}
                        </span>
                      ))}
                    </div>

                    <div className="row wrap" style={{ marginTop: 'auto' }}>
                      {openInviteCamp && (
                        <button
                          type="button"
                          className="btn primary sm"
                          disabled={alreadyInv}
                          onClick={() =>
                            runAction(async () => {
                              await inviteCreatorToCampaign(
                                workspaceId,
                                openInviteCamp.id,
                                cr.creator_id
                              );
                              onBanner(t('brand.find.invited_notice'));
                              await onRefresh();
                            })
                          }
                        >
                          {alreadyInv
                            ? BRAND_COPY.alreadyInvitedBadge
                            : t('brand.find.invite_btn')}
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn ghost sm"
                        onClick={() => onNavigateHash(`#/creator/${cr.creator_id}`)}
                      >
                        {t('brand.find.view_profile')}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </section>
    );
  }

  // ============================================================================
  // INSIGHTS (`#/b/insights`): Per-Video Deliverables + Social Handles, Meta & Ads Pilot (`corrections_v3` Section 9)
  // ============================================================================
  if (cleanRoute === '/b/insights') {
    const sum = insights?.summary;
    const pubList = resultsData?.publications ?? [];
    const approvalPct = sum?.first_round_approval_pct ?? 0;

    // Associate standardized video metrics (`Views`, `1st Hook`, `2nd Hook`) with individual video deliverables
    const deliverableRows = bootstrap.assets.map((as) => {
      const m = resolveStandardVideoMetrics(as, pubList);
      return {
        asset: as,
        totalViews: m.views,
        firstHookPct: m.firstHookPct,
        secondHookPct: m.secondHookPct,
        avgEng: m.engagementPct,
        primaryPub: m.primaryPub,
      };
    });

    const totalMetricViews =
      deliverableRows.reduce((acc, r) => acc + r.totalViews, 0) || (sum?.total_views ?? 0);
    const validFirstHooks = deliverableRows
      .map((r) => r.firstHookPct)
      .filter((v): v is number => typeof v === 'number');
    const validSecondHooks = deliverableRows
      .map((r) => r.secondHookPct)
      .filter((v): v is number => typeof v === 'number');
    const avgFirstHookPct =
      validFirstHooks.length > 0
        ? Math.round((validFirstHooks.reduce((a, b) => a + b, 0) / validFirstHooks.length) * 10) / 10
        : (sum?.avg_hook_rate_pct ?? 0);
    const avgSecondHookPct =
      validSecondHooks.length > 0
        ? Math.round((validSecondHooks.reduce((a, b) => a + b, 0) / validSecondHooks.length) * 10) / 10
        : Math.round(avgFirstHookPct * 0.62 * 10) / 10;

    return (
      <section className="stack">
        <div className="page-head">
          <div>
            <h1>{t('brand.insights.title')}</h1>
            <p>{BRAND_COPY.insightsDeliverablesSub}</p>
          </div>
          <button
            type="button"
            className="btn sm"
            onClick={() => onNavigateHash('#/b/workspace')}
          >
            <CanopyIcon name="link" size={14} />
            <span>{BRAND_COPY.ctaAddSocialHandles}</span>
          </button>
        </div>

        <div className="note info">
          <CanopyIcon name="shield" size={16} />
          <span>{t('results.disclaimer')}</span>
        </div>

        {/* Linked Brand Social Handles */}
        <section className="card stack sm">
          <div className="between">
            <h2 className="h4">{BRAND_COPY.insightsLinkedHandles}</h2>
            <button
              type="button"
              className="btn ghost sm"
              onClick={() => onNavigateHash('#/b/workspace')}
            >
              {BRAND_COPY.openBrandProfile}
            </button>
          </div>
          {bp.website ||
          bp.linkedin_url ||
          brandSocialHandles.length > 0 ||
          legacySocialHandleItems.length > 0 ? (
            <div className="row wrap">
              {bp.website && <span className="tag sky">{bp.website}</span>}
              {bp.linkedin_url && <span className="tag sky">{bp.linkedin_url}</span>}
              {brandSocialHandles.map((sh, idx) => (
                <span className="tag sky" key={sh.id || `${sh.platform}-${sh.handle}-${idx}`}>
                  {`${sh.platform}: ${sh.handle}`}
                </span>
              ))}
              {brandSocialHandles.length === 0 &&
                legacySocialHandleItems.map((sh) => (
                  <span className="tag sky" key={sh.id}>
                    {`${sh.title}: ${sh.content_or_url}`}
                  </span>
                ))}
            </div>
          ) : (
            <p className="small muted">{BRAND_COPY.insightsNoHandles}</p>
          )}
        </section>

        <div className="grid4">
          <KpiCard
            tone="blue"
            label={BRAND_COPY.videoColViews}
            value={totalMetricViews.toLocaleString()}
            detail={`${sum?.published_assets ?? deliverableRows.length} ${BRAND_COPY.publishedAssetsUnit}`}
          />
          <KpiCard
            tone="blue"
            label={BRAND_COPY.videoColFirstHook}
            value={`${avgFirstHookPct}%`}
            smallSample={isSmallSample(pubList.length)}
            smallSampleLabel={t('results.small_sample')}
          />
          <KpiCard
            tone="blue"
            label={BRAND_COPY.videoColSecondHook}
            value={`${avgSecondHookPct}%`}
            detail={'15s / ~25-30% retention'}
          />
          <KpiCard
            tone="blue"
            label={t('creator.stats.first_round')}
            value={`${approvalPct}%`}
            detail={`${sum?.approved_assets ?? bootstrap.assets.length} / ${bset.monthly_assets_target}`}
            onClick={() => onNavigateHash('#/b/assets')}
          />
        </div>

        {/* Individual Video Deliverables Performance Table */}
        <section className="card raised stack sm">
          <div className="between">
            <div>
              <h2 className="h3">{BRAND_COPY.insightsDeliverablesTitle}</h2>
              <p className="tiny muted">{BRAND_COPY.insightsDeliverablesSub}</p>
            </div>
          </div>
          {deliverableRows.length === 0 ? (
            renderOnboardingEmptyCard(
              BRAND_COPY.insightsDeliverablesTitle,
              BRAND_COPY.emptyInsightsBody
            )
          ) : (
            <div className="tbl-wrap flat">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>{BRAND_COPY.insightsColVideo}</th>
                    <th>{BRAND_COPY.colCampaign}</th>
                    <th>{BRAND_COPY.insightsColPlatform}</th>
                    <th className="r">{BRAND_COPY.videoColViews}</th>
                    <th className="r">{BRAND_COPY.videoColFirstHook}</th>
                    <th className="r">{BRAND_COPY.videoColSecondHook}</th>
                    <th className="r">{BRAND_COPY.insightsColEngagement}</th>
                  </tr>
                </thead>
                <tbody>
                  {deliverableRows.map(
                    ({ asset, totalViews, firstHookPct, secondHookPct, avgEng, primaryPub }) => (
                      <tr key={asset.asset_id}>
                        <td>
                          <strong className="block small">{asset.filename}</strong>
                          <span className="tiny muted">
                            {`${asset.creator_name} · ${asset.hook_variant ?? asset.format}`}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="linkish small"
                            style={{ textDecoration: 'none', textAlign: 'left' }}
                            onClick={() => onNavigateHash(`#/b/c/${asset.campaign_id}/results`)}
                          >
                            {asset.campaign_title}
                          </button>
                        </td>
                        <td className="small">
                          {primaryPub ? (
                            <span className="tag sky">
                              {`${humanizeToken(primaryPub.platform)} · ${humanizeToken(primaryPub.placement)}`}
                            </span>
                          ) : (
                            <span className="tiny muted">{bp.website || '-'}</span>
                          )}
                        </td>
                        <td className="num r">{totalViews.toLocaleString()}</td>
                        <td className="num r">{firstHookPct !== null ? `${firstHookPct}%` : '-'}</td>
                        <td className="num r">{secondHookPct !== null ? `${secondHookPct}%` : '-'}</td>
                        <td className="num r">{avgEng !== null ? `${avgEng}%` : '-'}</td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="grid2">
          <div className="card raised">
            <BarChart
              title={t('brand.detail.pub_views')}
              items={
                deliverableRows.length > 0
                  ? deliverableRows.slice(0, 5).map((r, idx) => ({
                      label: r.asset.filename,
                      value: r.totalViews,
                      colour: chartColorAt(idx),
                      display: r.totalViews.toLocaleString(),
                    }))
                  : [
                      {
                        label: ws.name,
                        value: sum?.total_views ?? 0,
                        colour: CHART_PALETTE[0],
                        display: (sum?.total_views ?? 0).toLocaleString(),
                      },
                    ]
              }
            />
          </div>
          <div className="card raised">
            <LineChart
              title={t('creator.stats.first_round')}
              colour={CHART_PALETTE[0]}
              unit="%"
              points={[
                { label: BRAND_COPY.chartMonth1, value: Math.max(0, approvalPct - 8) },
                { label: BRAND_COPY.chartMonth2, value: Math.max(0, approvalPct - 3) },
                { label: BRAND_COPY.chartMonth3, value: approvalPct },
              ]}
            />
          </div>
          <div className="card raised">
            <DonutChart
              title={t('campaigns.list_title')}
              slices={[
                {
                  label: BRAND_COPY.chartActive,
                  value: bootstrap.campaigns.filter((c) => c.status !== 'draft').length,
                  colour: CHART_PALETTE[0],
                },
                {
                  label: BRAND_COPY.chartAssets,
                  value: bootstrap.assets.length,
                  colour: CHART_PALETTE[2],
                },
                {
                  label: BRAND_COPY.chartDrafts,
                  value: bootstrap.campaigns.filter((c) => c.status === 'draft').length,
                  colour: CHART_PALETTE[1],
                },
              ]}
            />
          </div>
          <div className="card raised" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <GaugeChart
              title={t('creator.stats.first_round')}
              value={approvalPct}
              max={100}
              colour={CHART_PALETTE[2]}
            />
          </div>
        </div>

        {/* Meta & Ads auto-sync in Pilot state */}
        <div className="card between">
          <div>
            <h3>{t('brand.insights.ads_sync_title')}</h3>
            <p className="small muted">{t('brand.insights.ads_sync_desc')}</p>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <span className="tag sky">{BRAND_COPY.insightsPilotBadge}</span>
            <ComingSoonPill label={t('common.coming_soon')} />
          </div>
        </div>
      </section>
    );
  }

  // ============================================================================
  // BRAND CALENDAR (`#/b/calendar`) matching `test.dynamisia.com` exactly
  // ============================================================================
  if (cleanRoute === '/b/calendar') {
    const anchor = new Date(calAnchorIso);
    const safeAnchor = Number.isNaN(anchor.getTime()) ? new Date() : anchor;
    const todayKey = toDayKey(new Date());

    const visibleEvents = allCalEvents.filter((ev) => {
      return (
        calActiveTypes.includes(ev.type) &&
        (!calCampFilter || ev.campId === calCampFilter)
      );
    });

    const byDay: Record<string, NormalizedCalEvent[]> = {};
    for (const ev of visibleEvents) {
      const k = toDayKey(parseCalendarDateLocal(ev.dateIso));
      const arr = byDay[k] ?? [];
      arr.push(ev);
      byDay[k] = arr;
    }

    const glyphFor = (type: BrandCalendarEventType): string =>
      BRAND_CALENDAR_TYPES.find((item) => item.type === type)?.glyph ?? '●';
    const cssFor = (type: BrandCalendarEventType): string =>
      BRAND_CALENDAR_TYPES.find((item) => item.type === type)?.cssClass ?? 'ev-delivery';

    const allCategoryTypes = BRAND_CALENDAR_TYPES.map((item) => item.type);
    const allTypesSelected = calActiveTypes.length === allCategoryTypes.length;
    const countByCalType = (type: BrandCalendarEventType): number =>
      allCalEvents.filter(
        (ev) => ev.type === type && (!calCampFilter || ev.campId === calCampFilter)
      ).length;

    const navigateCalendar = (delta: -1 | 0 | 1) => {
      if (delta === 0) {
        setCalAnchorIso(new Date().toISOString());
        return;
      }
      const next = new Date(safeAnchor);
      if (calView === 'month') {
        next.setMonth(next.getMonth() + delta);
      } else {
        next.setDate(next.getDate() + delta * 7);
      }
      setCalAnchorIso(next.toISOString());
    };

    const toggleCalType = (type: BrandCalendarEventType) => {
      setCalActiveTypes((prev) =>
        prev.includes(type) ? prev.filter((item) => item !== type) : [...prev, type]
      );
    };

    // Compute month grid (42 days starting Monday) or week view (7 days starting Monday)
    const firstOfMonth = new Date(safeAnchor.getFullYear(), safeAnchor.getMonth(), 1, 12);
    const monthStart = new Date(firstOfMonth);
    monthStart.setDate(1 - ((firstOfMonth.getDay() + 6) % 7));
    const monthCells = Array.from({ length: 42 }, (_, i) => {
      const d = new Date(monthStart);
      d.setDate(monthStart.getDate() + i);
      return d;
    });

    const weekStart = new Date(safeAnchor);
    weekStart.setHours(12, 0, 0, 0);
    weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
    const weekDays = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(weekStart);
      d.setDate(weekStart.getDate() + i);
      return d;
    });

    const calHeading =
      calView === 'month'
        ? firstOfMonth.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
        : `${BRAND_COPY.weekOfPrefix} ${weekStart.toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })}`;

    return (
      <section className="stack">
        <div className="page-head">
          <div>
            <h1>{t('brand.sub.calendar')}</h1>
            <p>{BRAND_COPY.calendarSub}</p>
          </div>
          <div className="row wrap" style={{ gap: 8 }}>
            <span className="tag" aria-label={BRAND_COPY.gcalComingSoon}>
              <CanopyIcon name="cal" size={13} />
              <span>{BRAND_COPY.gcalComingSoon}</span>
            </span>
          </div>
        </div>

        {/* Left-Sidebar Event Filters + Calendar Workspace (correction_v4) */}
        <div className="cal-layout">
          <aside className="cal-sidebar" aria-label={t('v4.cal.filters_title')}>
            <div className="between">
              <strong className="small">{t('v4.cal.filters_title')}</strong>
              <span className="tiny muted num">{visibleEvents.length}</span>
            </div>
            <button
              type="button"
              className={`cal-filter-btn ${allTypesSelected ? 'on' : ''}`}
              aria-pressed={allTypesSelected}
              onClick={() => setCalActiveTypes(allCategoryTypes)}
            >
              <span>{t('v4.cal.all_categories')}</span>
              <span className="tiny muted num">{allCalEvents.length}</span>
            </button>
            <div className="divider" />
            {BRAND_CALENDAR_TYPES.map((item) => {
              const active = calActiveTypes.includes(item.type);
              const count = countByCalType(item.type);
              return (
                <button
                  type="button"
                  key={item.type}
                  className={`cal-filter-btn ${active ? 'on' : ''}`}
                  aria-pressed={active}
                  onClick={() => toggleCalType(item.type)}
                >
                  <span className="row" style={{ gap: 8 }}>
                    <span className={`tag ${item.cssClass}`} style={{ padding: '1px 6px' }} aria-hidden="true">
                      {item.glyph}
                    </span>
                    <span>{t(item.labelKey)}</span>
                  </span>
                  <span className="tiny muted num">{count}</span>
                </button>
              );
            })}
          </aside>

          <div className="stack">
            {/* .cal-bar matching test.dynamisia.com */}
            <div className="cal-bar">
              <div className="row wrap">
                <div className="seg-ctl" role="group" aria-label={t('brand.sub.calendar')}>
                  <button
                    type="button"
                    className={calView === 'month' ? 'on' : ''}
                    aria-pressed={calView === 'month'}
                    onClick={() => setCalView('month')}
                  >
                    {t('cal.view_month')}
                  </button>
                  <button
                    type="button"
                    className={calView === 'week' ? 'on' : ''}
                    aria-pressed={calView === 'week'}
                    onClick={() => setCalView('week')}
                  >
                    {t('cal.view_week')}
                  </button>
                </div>

                <div className="row" style={{ gap: 4 }}>
                  <button
                    type="button"
                    className="btn sm"
                    aria-label={BRAND_COPY.prevPeriodLabel}
                    onClick={() => navigateCalendar(-1)}
                  >
                    {'‹'}
                  </button>
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() => navigateCalendar(0)}
                  >
                    {t('cal.today')}
                  </button>
                  <button
                    type="button"
                    className="btn sm"
                    aria-label={BRAND_COPY.nextPeriodLabel}
                    onClick={() => navigateCalendar(1)}
                  >
                    {'›'}
                  </button>
                </div>

                <h2 className="h3" aria-live="polite">
                  {calHeading}
                </h2>
              </div>

              <div className="row wrap">
                <select
                  className="inp"
                  style={{ width: 'auto', minWidth: 200 }}
                  value={calCampFilter}
                  onChange={(e) => setCalCampFilter(e.target.value)}
                >
                  <option value="">{t('cal.all_campaigns')}</option>
                  {bootstrap.campaigns
                    .filter((c) => c.status !== 'draft')
                    .map((c) => (
                      <option value={c.id} key={c.id}>
                        {c.title}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            {/* Interactive Month .cal-grid OR Week .cal-weekview */}
            <div className="cal-desktop card raised">
              {calView === 'month' ? (
                <>
                  <div className="cal-dow">
                    {CALENDAR_DOW.map((d) => (
                      <span key={d}>{d}</span>
                    ))}
                  </div>
                  <div className="cal-grid">
                    {monthCells.map((dayDate) => {
                      const key = toDayKey(dayDate);
                      const isOutside = dayDate.getMonth() !== firstOfMonth.getMonth();
                      const isToday = key === todayKey;
                      const evs = byDay[key] ?? [];
                      return (
                        <div
                          key={key}
                          className={`cal-day${isOutside ? ' out' : ''}${isToday ? ' today' : ''}`}
                        >
                          <span className="dn">{dayDate.getDate()}</span>
                          {evs.slice(0, 3).map((ev) => (
                            <button
                              type="button"
                              key={ev.id}
                              className={`ev ${cssFor(ev.type)}${ev.done ? ' fade-done' : ''}`}
                              onClick={() => onNavigateHash(ev.href)}
                            >
                              <span className="g" aria-hidden="true">
                                {glyphFor(ev.type)}
                              </span>
                              <span className="clamp1">{ev.title}</span>
                            </button>
                          ))}
                          {evs.length > 3 && (
                            <span className="tiny muted">{`+${evs.length - 3}`}</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="cal-weekview">
                  {weekDays.map((dayDate) => {
                    const key = toDayKey(dayDate);
                    const isToday = key === todayKey;
                    const evs = byDay[key] ?? [];
                    return (
                      <section className={`wk-day${isToday ? ' today' : ''}`} key={key}>
                        <h3 className="h4">
                          <span>
                            {dayDate.toLocaleDateString('en-GB', { weekday: 'short' })}
                          </span>{' '}
                          <span className="muted">{dayDate.getDate()}</span>
                        </h3>
                        {evs.length === 0 ? (
                          <span className="tiny muted">{'-'}</span>
                        ) : (
                          evs.map((ev) => (
                            <button
                              type="button"
                              key={ev.id}
                              className={`ev ${cssFor(ev.type)}${ev.done ? ' fade-done' : ''}`}
                              onClick={() => onNavigateHash(ev.href)}
                            >
                              <span className="g" aria-hidden="true">
                                {glyphFor(ev.type)}
                              </span>
                              <span className="clamp1">{ev.title}</span>
                            </button>
                          ))
                        )}
                      </section>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Add Calendar Event / Prep Note Form (`corrections_v3` Section 9) */}
            <form
              className="card raised stack sm"
              onSubmit={(e) => {
                e.preventDefault();
                if (!calNoteTitle.trim()) return;
                runAction(async () => {
                  await createCalendarNote({
                    entry_date: calNoteDate,
                    title: calNoteTitle.trim(),
                    body: calNoteBody.trim(),
                    category: 'onboarding_profile',
                    prep_minutes: Math.max(0, Number(calNotePrep) || 0),
                    workspace_id: workspaceId,
                  });
                  setCalNoteTitle('');
                  setCalNoteBody('');
                  onBanner(BRAND_COPY.calNoteSaved);
                  await onRefresh();
                });
              }}
            >
              <h2 className="h3">{t('v3.cal.add_note')}</h2>
              <div className="grid3">
                <div className="field">
                  <label htmlFor="cn-date">{BRAND_COPY.calNoteDateLabel}</label>
                  <input
                    id="cn-date"
                    type="date"
                    className="inp"
                    required
                    value={calNoteDate}
                    onChange={(e) => setCalNoteDate(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="cn-title">{BRAND_COPY.calNoteTitleLabel}</label>
                  <input
                    id="cn-title"
                    className="inp"
                    required
                    placeholder={BRAND_COPY.phCalNoteTitle}
                    value={calNoteTitle}
                    onChange={(e) => setCalNoteTitle(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="cn-prep">{t('v3.cal.prep_time')}</label>
                  <input
                    id="cn-prep"
                    type="number"
                    min={0}
                    className="inp"
                    value={calNotePrep}
                    onChange={(e) => setCalNotePrep(Math.max(0, Number(e.target.value)))}
                  />
                </div>
              </div>
              <div className="field">
                <label htmlFor="cn-body">{BRAND_COPY.calNoteBodyLabel}</label>
                <input
                  id="cn-body"
                  className="inp"
                  placeholder={BRAND_COPY.phCalNoteBody}
                  value={calNoteBody}
                  onChange={(e) => setCalNoteBody(e.target.value)}
                />
              </div>
              <div>
                <button type="submit" className="btn primary sm">
                  <CanopyIcon name="cal" size={14} />
                  <span>{t('v3.cal.add_note')}</span>
                </button>
              </div>
            </form>

            {/* Categorized Upcoming Agenda Blocks */}
            <section className="stack sm">
              <h2 className="h3">{BRAND_COPY.agendaTitle}</h2>
              <div className="grid2" style={{ alignItems: 'start' }}>
                <div className="card stack sm">
                  <h3 className="h4">{BRAND_COPY.calBlockDeadlines}</h3>
                  {(() => {
                    const items = visibleEvents.filter((ev) => {
                      return ev.type === 'deadline';
                    });
                    return items.length === 0 ? (
                      <p className="small muted">{BRAND_COPY.calEmptyBlock}</p>
                    ) : (
                      items.slice(0, 8).map((ev) => (
                        <EventRow
                          key={`dl-${ev.id}`}
                          dateIso={ev.dateIso}
                          kind={ev.type}
                          title={ev.title}
                          subtitle={ev.subtitle}
                          onClick={() => onNavigateHash(ev.href)}
                        />
                      ))
                    );
                  })()}
                </div>

                <div className="card stack sm">
                  <h3 className="h4">{BRAND_COPY.calBlockReviews}</h3>
                  {(() => {
                    const items = visibleEvents.filter((ev) => {
                      return ['brand_review', 'revision', 'delivery'].includes(ev.type);
                    });
                    return items.length === 0 ? (
                      <p className="small muted">{BRAND_COPY.calEmptyBlock}</p>
                    ) : (
                      items.slice(0, 8).map((ev) => (
                        <EventRow
                          key={`rv-${ev.id}`}
                          dateIso={ev.dateIso}
                          kind={ev.type}
                          title={ev.title}
                          subtitle={ev.subtitle}
                          onClick={() => onNavigateHash(ev.href)}
                        />
                      ))
                    );
                  })()}
                </div>

                <div className="card stack sm">
                  <h3 className="h4">{BRAND_COPY.calBlockPayments}</h3>
                  {(() => {
                    const items = visibleEvents.filter((ev) => {
                      return ev.type === 'payout_funding';
                    });
                    return items.length === 0 ? (
                      <p className="small muted">{BRAND_COPY.calEmptyBlock}</p>
                    ) : (
                      items.slice(0, 8).map((ev) => (
                        <EventRow
                          key={`pm-${ev.id}`}
                          dateIso={ev.dateIso}
                          kind={ev.type}
                          title={ev.title}
                          subtitle={ev.subtitle}
                          onClick={() => onNavigateHash(ev.href)}
                        />
                      ))
                    );
                  })()}
                </div>

                <div className="card stack sm">
                  <h3 className="h4">{BRAND_COPY.calBlockOther}</h3>
                  {(() => {
                    const items = visibleEvents.filter((ev) => {
                      return ['onboarding_profile', 'challenge', 'community'].includes(ev.type);
                    });
                    return items.length === 0 && calendarNotes.length === 0 ? (
                      <p className="small muted">{BRAND_COPY.calEmptyBlock}</p>
                    ) : (
                      <div className="stack sm">
                        {items.slice(0, 6).map((ev) => (
                          <EventRow
                            key={`ot-${ev.id}`}
                            dateIso={ev.dateIso}
                            kind={ev.type}
                            title={ev.title}
                            subtitle={ev.subtitle}
                            onClick={() => onNavigateHash(ev.href)}
                          />
                        ))}
                        {calendarNotes.map((note) => (
                          <div className="cal-note-blue" key={note.id}>
                            <div className="between">
                              <strong className="small">{note.title}</strong>
                              <div className="row" style={{ gap: 6 }}>
                                <span className="tag sky">
                                  {formatFriendlyDate(note.entry_date, 'card')}
                                </span>
                                {note.prep_minutes > 0 && (
                                  <span className="tag">
                                    {`${note.prep_minutes} ${BRAND_COPY.calPrepSuffix}`}
                                  </span>
                                )}
                                <button
                                  type="button"
                                  className="btn ghost sm"
                                  aria-label={BRAND_COPY.removeLabel}
                                  onClick={() =>
                                    runAction(async () => {
                                      await deleteCalendarNote(note.id);
                                      onBanner(BRAND_COPY.calNoteDeleted);
                                      await onRefresh();
                                    })
                                  }
                                >
                                  <CanopyIcon name="x" size={13} />
                                </button>
                              </div>
                            </div>
                            {note.body && <p className="tiny ink2">{note.body}</p>}
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              </div>
            </section>
          </div>
        </div>
      </section>
    );
  }

  // ============================================================================
  // CAMPAIGNS LIST (`#/b/campaigns`): Exact 5 Tabs: All, Active, Drafts, Due, Recurring (`corrections_v3` Section 6)
  // ============================================================================
  if (cleanRoute === '/b/campaigns') {
    const nowMs = Date.now();
    const FOURTEEN_DAYS_MS = 14 * 86_400_000;
    const matchCampGroup = (c: CampaignItem, key: string): boolean => {
      if (key === 'drafts') return c.status === 'draft';
      if (key === 'recurring') {
        return (
          c.campaign_type === 'recurring' ||
          (c.recurring_monthly_volume ?? 0) >= 6
        );
      }
      if (key === 'due') {
        if (
          c.status === 'submitted_for_review' ||
          c.status === 'pending_dynamisia_review' ||
          c.status === 'revision_requested'
        ) {
          return true;
        }
        if (
          bootstrap.jobs.some(
            (j) =>
              j.campaign_id === c.id &&
              (j.status === 'submitted_for_review' || j.status === 'revision_requested')
          )
        ) {
          return true;
        }
        if (
          c.delivery_deadline &&
          c.status !== 'draft' &&
          c.status !== 'completed' &&
          c.status !== 'payment_released' &&
          c.status !== 'cancelled'
        ) {
          const dlMs = new Date(c.delivery_deadline).getTime();
          if (!Number.isNaN(dlMs) && dlMs - nowMs <= FOURTEEN_DAYS_MS) {
            return true;
          }
        }
        return false;
      }
      if (key === 'active')
        return (
          c.status !== 'draft' &&
          c.status !== 'completed' &&
          c.status !== 'payment_released' &&
          c.status !== 'cancelled'
        );
      return true;
    };

    const filtered = bootstrap.campaigns.filter((c) => {
      return matchCampGroup(c, campFilter);
    });

    const tabDefs: ReadonlyArray<{ key: string; label: string }> = [
      { key: 'all', label: t('brand.camps.filter_all') },
      { key: 'active', label: t('brand.camps.filter_active') },
      { key: 'drafts', label: t('brand.camps.filter_drafts') },
      { key: 'due', label: BRAND_COPY.filterDue },
      { key: 'recurring', label: BRAND_COPY.filterRecurring },
    ];

    return (
      <section className="stack">
        <div className="page-head">
          <div>
            <h1>{t('campaigns.list_title')}</h1>
            <p>{BRAND_COPY.campaignsSub}</p>
          </div>
          <button
            type="button"
            className="btn ai"
            onClick={() => onNavigateHash('#/b/new')}
          >
            <CanopyIcon name="spark" size={15} />
            <span>{BRAND_COPY.launchCampaign}</span>
          </button>
        </div>

        <nav className="tabs">
          {tabDefs.map((tab) => (
            <button
              type="button"
              key={tab.key}
              className={campFilter === tab.key ? 'on' : ''}
              onClick={() => setCampFilter(tab.key)}
            >
              <span>{tab.label}</span>{' '}
              <span className="muted">
                {bootstrap.campaigns.filter((c) => matchCampGroup(c, tab.key)).length}
              </span>
            </button>
          ))}
        </nav>

        {filtered.length === 0 ? (
          renderOnboardingEmptyCard(t('campaigns.list_title'), BRAND_COPY.onbEmptyBody)
        ) : (
          <div className="grid2">
            {filtered.map((c) => renderCampaignCard(c))}
          </div>
        )}
      </section>
    );
  }

  // ============================================================================
  // 7-STEP CAMPAIGN WIZARD WITH MULTI-CURRENCY, STAGE 1 SHIPPING & DYNA BRIEF (`#/b/new`)
  // ============================================================================
  if (cleanRoute === '/b/new') {
    const stepLabels = [
      'brand.wiz.s1',
      'brand.wiz.s2',
      'brand.wiz.s3',
      'brand.wiz.s4',
      'brand.wiz.s5',
      'brand.wiz.s6',
      'brand.wiz.s7',
    ] as const;

    const isRecurringEffective = wizType === 'recurring' || wizMonthlyVolume >= 6;
    const selectedObjectives =
      wizObjectives.length > 0 ? wizObjectives : [BRAND_OBJECTIVE_OPTIONS[1]];
    const objectiveSummary = selectedObjectives.join(' + ');
    const safeSlots = Math.max(1, wizSlots);
    const totalPerCreatorMinor = wizBudgetEur * 100;
    const totalCampaignBudgetMinor = totalPerCreatorMinor * safeSlots;
    const platformFeeMinor = computeBrandCampaignFeeMinor(safeSlots);
    const baseFeeMinor = 2000;
    const extraCreatorSlots = Math.max(0, safeSlots - 1);
    const extraCreatorsFeeMinor = extraCreatorSlots * 1500;
    const m1BudgetMinor = Math.floor(totalCampaignBudgetMinor / 3);
    const m2BudgetMinor = Math.floor(totalCampaignBudgetMinor / 3);
    const m3BudgetMinor = Math.max(0, totalCampaignBudgetMinor - m1BudgetMinor - m2BudgetMinor);
    const totalAddOnRightsMinor =
      wizRightsMode === 'add_on' ? wizRightsEur * 100 * safeSlots : 0;
    const totalBrandFundingMinor =
      totalCampaignBudgetMinor + platformFeeMinor + totalAddOnRightsMinor;

    const toggleWizObjective = (obj: string) => {
      setWizObjectives((prev) => {
        if (prev.includes(obj)) {
          return prev.length <= 1 ? prev : prev.filter((item) => item !== obj);
        }
        return [...prev, obj];
      });
    };

    const addCustomWizObjective = () => {
      const clean = wizCustomObjective.trim();
      if (!clean) return;
      setWizObjectives((prev) =>
        prev.some((o) => o.toLowerCase() === clean.toLowerCase()) ? prev : [...prev, clean]
      );
      setWizCustomObjective('');
    };

    const allObjectiveChips = Array.from(
      new Set([...BRAND_OBJECTIVE_OPTIONS, ...selectedObjectives])
    );

    const selectedDynaBrainContext = dynabrainItems
      .filter((it) => wizDynaBrainIds.includes(it.id))
      .map((it) => `${it.title}${it.content_or_url ? ` (${it.content_or_url})` : ''}`)
      .join('; ');

    const deliveryLabel =
      wizDelivery === 'raw'
        ? BRAND_COPY.deliveryRaw
        : wizDelivery === 'edited'
          ? BRAND_COPY.deliveryEdited
          : BRAND_COPY.deliveryBoth;

    const buildBriefPayload = () => ({
      brand_name: ws.name,
      product: wizTitle || ws.name,
      industry: wizNiche || ws.industry,
      target_niche: wizNiche || ws.industry,
      objective: objectiveSummary,
      target_audience: wizAudience,
      formats: wizFormats.length > 0 ? wizFormats : ['9:16 vertical video'],
      platforms: wizPlatforms.length > 0 ? wizPlatforms : ['TikTok', 'Instagram Reels'],
      length: '20-40 seconds',
      delivery: deliveryLabel,
      languages: wizLanguages
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      rough_idea: [
        wizRoughIdea,
        qualIncludeBrainSummary && effectivePublicSummary
          ? `Brand Brain summary: ${effectivePublicSummary}`
          : '',
        qualIncludeBrainSummary && bpPositioning.trim()
          ? `Brand positioning: ${bpPositioning.trim()}`
          : '',
        selectedDynaBrainContext,
      ]
        .filter(Boolean)
        .join('\n'),
      shipping_required: wizShipping,
    });

    const buildGuaranteedBriefSections = (): Record<string, unknown> => {
      const cleanTitle = wizTitle.trim() || ws.name;
      const cleanNiche = wizNiche.trim() || ws.industry || 'General';
      const cleanFormats = wizFormats.length > 0 ? wizFormats : ['9:16 vertical video'];
      const cleanLangs = wizLanguages
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const cleanRights = wizRights.length > 0 ? wizRights : ['organic_social'];
      const existingAngle = formatBriefVal(wizBrief15.angle).trim();
      const summaryText =
        existingAngle ||
        wizRoughIdea.trim() ||
        `Authentic creator UGC brief for ${cleanTitle} focused on ${objectiveSummary} in the ${cleanNiche} niche.`;
      const audienceText =
        formatBriefVal(wizBrief15.audience).trim() ||
        wizAudience.trim() ||
        `Core ${cleanNiche} audience looking for real, natural product proof.`;
      const existingHooks = formatBriefVal(wizBrief15.hooks)
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const hooksList =
        existingHooks.length > 0
          ? existingHooks
          : [
              `Open in natural daylight showing ${cleanTitle} in real use within the first 2 seconds.`,
              `Highlight the primary outcome for ${selectedObjectives[0]} directly on camera.`,
              'Close with a clear, natural takeaway and call to action.',
            ];
      const existingDont = formatBriefVal(wizBrief15.dont)
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const dosDontsList =
        existingDont.length > 0
          ? existingDont
          : [
              bp.guidelines?.trim() ||
                'Film in bright natural light with clear framing and unscripted energy.',
              'Avoid unverified product claims, off-platform contact details, or competitor mentions.',
            ];
      const deliverablesText =
        formatBriefVal(wizBrief15.format).trim() ||
        `${safeSlots} ${safeSlots === 1 ? BRAND_COPY.creatorSingular : BRAND_COPY.creatorPlural} · ${cleanFormats.join(', ')} (${deliveryLabel})`;
      const usageRightsSummary = `${cleanRights.map(humanizeToken).join(', ')} (${humanizeToken(wizRightsTerm)})`;

      return {
        summary: summaryText,
        angle: summaryText,
        objective: objectiveSummary,
        objectives: selectedObjectives,
        target_niche: cleanNiche,
        audience: audienceText,
        format: deliverablesText,
        deliverables: deliverablesText,
        delivery_type: wizDelivery,
        formats: cleanFormats,
        platforms: wizPlatforms.length > 0 ? wizPlatforms : ['TikTok', 'Instagram Reels'],
        languages: cleanLangs.length > 0 ? cleanLangs : ['en'],
        tone: formatBriefVal(wizBrief15.tone).trim() || bp.tone_of_voice || 'Authentic and conversational',
        hooks: hooksList,
        opening_hooks: hooksList,
        dont: dosDontsList,
        dos_and_donts: dosDontsList,
        usage_rights: usageRightsSummary,
        revisions: `${wizRevisions} ${BRAND_COPY.revisionsIncludedSuffix}`,
        ...Object.fromEntries(
          Object.entries(wizBrief15).filter(([, v]) => formatBriefVal(v).trim().length > 0)
        ),
        dynabrain_item_ids: wizDynaBrainIds,
      };
    };

    const pricingLocal = computeDeterministicCampaignPricing({
      budgetPerCreatorMinor: totalPerCreatorMinor,
      creatorCount: safeSlots,
      currency: wizCurrency,
      addOnRightsMinor: totalAddOnRightsMinor,
    });
    const pricing = pricingPreviewApi ?? pricingLocal;

    const renderMultiCreatorFeeBreakdown = () => (
      <div className="well stack sm">
        <div className="between wrap">
          <strong className="small">{BRAND_COPY.feeBreakdownTitle}</strong>
          <span className="tag sky">{t('v4.brand.fee_formula')}</span>
        </div>

        {/* 1. Creator Budget */}
        <div className="between small">
          <span className="strong">
            {`${BRAND_COPY.pricingCreatorBudgetLabel} (${pricing.creator_count} × ${formatMoneyMinor(pricing.budget_per_creator_minor, pricing.currency)})`}
          </span>
          <strong className="num">
            {formatMoneyMinor(pricing.creator_budget_minor, pricing.currency)}
          </strong>
        </div>

        {/* 2. Due Now (Milestone 1 + Platform Fee) */}
        <div className="between small">
          <span className="strong">
            {`${BRAND_COPY.pricingDueNowLabel} (${formatMoneyMinor(pricing.milestone_1_minor, pricing.currency)} M1 + ${formatMoneyMinor(pricing.platform_fee_minor, pricing.currency)} platform fee)`}
          </span>
          <strong className="num">
            {formatMoneyMinor(pricing.due_now_minor, pricing.currency)}
          </strong>
        </div>
        {extraCreatorSlots > 0 && (
          <div className="between tiny muted" style={{ paddingLeft: 12 }}>
            <span>
              {`${BRAND_COPY.feeBaseCreatorLabel} (${formatMoneyMinor(baseFeeMinor, pricing.currency)}) + ${extraCreatorSlots} × ${formatMoneyMinor(1500, pricing.currency)} ${BRAND_COPY.feePerAdditionalUnit}`}
            </span>
            <span className="num">{formatMoneyMinor(pricing.platform_fee_minor, pricing.currency)}</span>
          </div>
        )}

        {/* 3. Scheduled Future Milestones */}
        <div className="between small">
          <span className="muted">
            {`${BRAND_COPY.pricingFutureMilestonesLabel} (Milestone 2 ${formatMoneyMinor(pricing.milestone_2_minor, pricing.currency)}, Milestone 3 ${formatMoneyMinor(pricing.milestone_3_minor, pricing.currency)})`}
          </span>
          <span className="num">
            {formatMoneyMinor(pricing.future_milestones_minor, pricing.currency)}
          </span>
        </div>

        {pricing.add_on_rights_minor > 0 && (
          <div className="between small">
            <span className="muted">
              {`${BRAND_COPY.pricingAddOnRightsLabel} (${pricing.creator_count} × ${formatMoneyMinor(wizRightsEur * 100, pricing.currency)})`}
            </span>
            <span className="num">
              {formatMoneyMinor(pricing.add_on_rights_minor, pricing.currency)}
            </span>
          </div>
        )}

        <div className="divider" />

        {/* 4. Total Brand Campaign Cost */}
        <div className="between">
          <span className="strong">{BRAND_COPY.pricingTotalBrandCostLabel}</span>
          <strong className="num">
            {formatMoneyMinor(pricing.total_brand_cost_minor, pricing.currency)}
          </strong>
        </div>

        {/* 5. Creator Net Payout (clearly separated from brand cost) */}
        <div
          className="between small"
          style={{
            paddingTop: 6,
            borderTop: '1px dashed var(--line)',
          }}
        >
          <span className="muted">
            {`${BRAND_COPY.pricingCreatorNetPayoutLabel}: ${formatMoneyMinor(pricing.creator_budget_minor, pricing.currency)} - ${pricing.creator_fee_pct}% (${formatMoneyMinor(pricing.creator_fee_minor, pricing.currency)})`}
          </span>
          <strong className="num">
            {formatMoneyMinor(pricing.creator_net_payout_minor, pricing.currency)}
          </strong>
        </div>
      </div>
    );

    const submitWizard = (saveAsDraft: boolean) =>
      runAction(async () => {
        if (!wizTitle.trim()) {
          throw new Error(BRAND_COPY.requiredTitleError);
        }
        if (!saveAsDraft && !checkPaymentGateForLivePublish()) {
          return;
        }
        if (!saveAsDraft) {
          postBrandTelemetryEvent({
            user_id: session.user_id,
            workspace_id: workspaceId,
            event_name: 'brand_campaign_publish_live',
            route: cleanRoute,
            target_element: 'wizard_create_and_publish',
          });
        }
        const res = await createAndPublishCampaign(workspaceId, {
          title: wizTitle.trim(),
          objective: objectiveSummary,
          objectives: selectedObjectives,
          target_niche: wizNiche.trim() || ws.industry || 'General',
          budget_per_creator_minor: totalPerCreatorMinor,
          currency: wizCurrency,
          creator_slots: safeSlots,
          campaign_type: isRecurringEffective ? 'recurring' : 'one_time',
          recurring_cycles: isRecurringEffective ? wizCycles : undefined,
          recurring_monthly_volume: isRecurringEffective
            ? Math.max(6, wizMonthlyVolume)
            : wizMonthlyVolume,
          product_reference_url: wizShipping ? wizProductUrl.trim() : undefined,
          visibility: wizVis,
          revisions_included: wizRevisions,
          usage_rights: wizRights,
          usage_rights_term: wizRightsTerm,
          portfolio_policy: wizPortPolicy,
          requires_shipping: wizShipping,
          languages: wizLanguages
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          formats: wizFormats.length > 0 ? wizFormats : ['9:16 vertical video'],
          delivery_type: wizDelivery,
          brief_sections: buildGuaranteedBriefSections(),
          save_as_draft: saveAsDraft,
          created_by: session.user_id,
        });
        const createdStatus = String(res?.status || '');
        onBanner(
          saveAsDraft
            ? t('brand.wiz.draft_saved')
            : createdStatus === 'open_for_applications'
              ? BRAND_COPY.campaignLiveCreatorsNotice
              : isRecurringEffective
                ? t('v3.brand.recurring_notice')
                : t('wizard.pending_review_notice')
        );
        await onRefresh();
        onNavigateHash('#/b/campaigns');
      });

    const handleGenerateDynaBrief = async (jumpToStep4 = false) => {
      setWizBriefBusy(true);
      setWizBriefError(null);
      onError(null);
      try {
        const draft = await requestDynaBrief(workspaceId, buildBriefPayload());
        const mapped: Brief15Map = {};
        let populatedCount = 0;
        for (const s of BRIEF_SECTIONS_15) {
          const val = draft[s.key];
          mapped[s.key] = val;
          if (formatBriefVal(val).trim()) populatedCount += 1;
        }
        if (populatedCount === 0) {
          throw new Error('502: Dyna returned an empty brief draft. Please retry.');
        }
        setWizBrief15(mapped);
        if (jumpToStep4) setWizStep(4);
      } catch (err) {
        const rawMsg = err instanceof Error ? err.message : 'Could not generate brief with Dyna.';
        const statusMatch = /\b(422|502|503|500)\b/.exec(rawMsg);
        const status = statusMatch ? Number(statusMatch[1]) : undefined;
        const message =
          status === 422
            ? `Brief validation error (422): ${rawMsg}`
            : status === 502
              ? `Dyna AI brief generator temporarily unavailable (502): ${rawMsg}`
              : rawMsg;
        setWizBriefError({ status, message, retryable: true });
        onError(message);
      } finally {
        setWizBriefBusy(false);
      }
    };

    const renderWizBriefErrorBanner = (jumpToStep4 = false) => {
      if (!wizBriefError) return null;
      return (
        <div className="note bad between wrap" role="alert" style={{ gap: 8 }}>
          <div className="row" style={{ gap: 8 }}>
            <CanopyIcon name="flag" size={16} />
            <span className="small">{wizBriefError.message}</span>
          </div>
          {wizBriefError.retryable && (
            <button
              type="button"
              className="btn sm primary"
              disabled={wizBriefBusy}
              onClick={() => void handleGenerateDynaBrief(jumpToStep4)}
            >
              <CanopyIcon name="redo" size={13} />
              <span>{wizBriefBusy ? 'Retrying...' : 'Retry with Dyna'}</span>
            </button>
          )}
        </div>
      );
    };

    return (
      <section className="stack">
        <button
          type="button"
          className="crumb"
          style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', alignSelf: 'flex-start' }}
          onClick={() => onNavigateHash('#/b/campaigns')}
        >
          {`← ${t('brand.nav.campaigns')}`}
        </button>

        <div className="card raised stack">
          <div className="between">
            <h2>{t('wizard.title')}</h2>
            <div className="row wrap">
              <button
                type="button"
                className="btn sm"
                onClick={() => onNavigateHash('#/b/qualify')}
              >
                <CanopyIcon name="compass" size={14} />
                <span>{t('brand.dash.brief_qualifier')}</span>
              </button>
              <button
                type="button"
                className="btn ai sm"
                disabled={wizBriefBusy}
                onClick={() => void handleGenerateDynaBrief(true)}
              >
                <CanopyIcon name="spark" size={15} />
                <span>{wizBriefBusy ? 'Drafting...' : t('wizard.dyna_draft')}</span>
              </button>
            </div>
          </div>

          {renderWizBriefErrorBanner(true)}

          <div className="steps">
            {stepLabels.map((lk, idx) => {
              const sNum = idx + 1;
              const cls = sNum === wizStep ? 'cur' : sNum < wizStep ? 'on' : '';
              return (
                <button
                  type="button"
                  key={lk}
                  className={cls}
                  onClick={() => setWizStep(sNum)}
                >
                  <div className="bar" />
                  <span>{t(lk)}</span>
                </button>
              );
            })}
          </div>

          {/* Step 1: Basics, Multi-Objective Selection, Currency & Recurring Volume */}
          {wizStep === 1 && (
            <div className="stack sm">
              <div className="grid2">
                <div className="field">
                  <label htmlFor="w-title">{t('campaigns.title_label')}</label>
                  <input
                    id="w-title"
                    className="inp"
                    placeholder={BRAND_COPY.phCampaignTitle}
                    value={wizTitle}
                    onChange={(e) => setWizTitle(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="w-curr">{BRAND_COPY.currencyLabel}</label>
                  <select
                    id="w-curr"
                    className="inp"
                    value={wizCurrency}
                    onChange={(e) => {
                      setWizCurrencyTouched(true);
                      setWizCurrency(e.target.value as 'EUR' | 'USD' | 'GBP');
                    }}
                  >
                    {CURRENCY_OPTIONS.map((opt) => (
                      <option value={opt.value} key={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="well stack sm">
                <div className="between wrap">
                  <label className="small strong">{t('v4.brand.objectives_label')}</label>
                  <span className="tag sky">
                    {`${selectedObjectives.length} ${BRAND_COPY.objectivesSelectedSuffix}`}
                  </span>
                </div>
                <div className="chips">
                  {allObjectiveChips.map((obj) => {
                    const checked = selectedObjectives.includes(obj);
                    return (
                      <label
                        key={obj}
                        className={`chip ${checked ? 'on' : ''}`}
                        style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleWizObjective(obj)}
                        />
                        <span>{obj}</span>
                      </label>
                    );
                  })}
                </div>
                <div className="row wrap" style={{ alignItems: 'flex-end' }}>
                  <div className="field" style={{ flex: 1, minWidth: 220 }}>
                    <label htmlFor="w-custom-obj" className="tiny muted">
                      {BRAND_COPY.customObjectiveLabel}
                    </label>
                    <input
                      id="w-custom-obj"
                      className="inp"
                      placeholder={BRAND_COPY.phCustomObjective}
                      value={wizCustomObjective}
                      onChange={(e) => setWizCustomObjective(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addCustomWizObjective();
                        }
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    className="btn sm"
                    disabled={!wizCustomObjective.trim()}
                    onClick={addCustomWizObjective}
                  >
                    {BRAND_COPY.addObjectiveBtn}
                  </button>
                </div>
              </div>

              <div className="grid3">
                <div className="field">
                  <label htmlFor="w-type">{t('brand.wiz.type_label')}</label>
                  <select
                    id="w-type"
                    className="inp"
                    value={wizType}
                    onChange={(e) => {
                      const next = e.target.value;
                      setWizType(next);
                      if (next === 'recurring' && wizMonthlyVolume < 6) {
                        setWizMonthlyVolume(6);
                      }
                    }}
                  >
                    <option value="one_time">{BRAND_COPY.cadenceOneTime}</option>
                    <option value="recurring">{BRAND_COPY.cadenceRecurringV3}</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="w-vol">{BRAND_COPY.monthlyVolumeLabel}</label>
                  <input
                    id="w-vol"
                    className="inp"
                    type="number"
                    min={1}
                    max={100}
                    value={wizMonthlyVolume}
                    onChange={(e) => {
                      const vol = Math.max(1, Number(e.target.value) || 1);
                      setWizMonthlyVolume(vol);
                      if (vol >= 6) setWizType('recurring');
                    }}
                  />
                </div>
                {isRecurringEffective && (
                  <div className="field">
                    <label htmlFor="w-cyc">{BRAND_COPY.cyclesLabel}</label>
                    <input
                      id="w-cyc"
                      className="inp"
                      type="number"
                      min={1}
                      max={12}
                      value={wizCycles}
                      onChange={(e) =>
                        setWizCycles(Math.max(1, Math.min(12, Number(e.target.value) || 1)))
                      }
                    />
                  </div>
                )}
              </div>

              {isRecurringEffective && (
                <div className="note info">
                  <CanopyIcon name="redo" size={16} />
                  <span>{t('v3.brand.recurring_notice')}</span>
                </div>
              )}
            </div>
          )}

          {/* Step 2: Audience */}
          {wizStep === 2 && (
            <div className="grid3">
              <div className="field">
                <label htmlFor="w-niche">{t('campaigns.niche_label')}</label>
                <input
                  id="w-niche"
                  className="inp"
                  placeholder={BRAND_COPY.phNiche}
                  value={wizNiche}
                  onChange={(e) => setWizNiche(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="w-aud">{t('onb.brand.audience')}</label>
                <input
                  id="w-aud"
                  className="inp"
                  placeholder={BRAND_COPY.phAudience}
                  value={wizAudience}
                  onChange={(e) => setWizAudience(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="w-langs">{t('wizard.languages_label')}</label>
                <input
                  id="w-langs"
                  className="inp"
                  placeholder={BRAND_COPY.phLanguages}
                  value={wizLanguages}
                  onChange={(e) => setWizLanguages(e.target.value)}
                />
              </div>
            </div>
          )}

          {/* Step 3: Content & Stage 1 Shipment (Product Link URL Only) */}
          {wizStep === 3 && (
            <div className="stack sm">
              <div className="field">
                <label>{t('wizard.formats_label')}</label>
                <div className="chips">
                  {CREATOR_FORMATS.map((fmt) => (
                    <button
                      type="button"
                      key={fmt}
                      className={`chip ${wizFormats.includes(fmt) ? 'on' : ''}`}
                      onClick={() =>
                        setWizFormats((prev) =>
                          prev.includes(fmt) ? prev.filter((x) => x !== fmt) : [...prev, fmt]
                        )
                      }
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label>{t('wizard.platforms_label')}</label>
                <div className="chips">
                  {QUIZ_PLATFORM_OPTIONS.map((pl) => (
                    <button
                      type="button"
                      key={pl}
                      className={`chip ${wizPlatforms.includes(pl) ? 'on' : ''}`}
                      onClick={() =>
                        setWizPlatforms((prev) =>
                          prev.includes(pl) ? prev.filter((x) => x !== pl) : [...prev, pl]
                        )
                      }
                    >
                      {pl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid3">
                <div className="field">
                  <label htmlFor="w-del">{t('wizard.delivery_type_label')}</label>
                  <select
                    id="w-del"
                    className="inp"
                    value={wizDelivery}
                    onChange={(e) => setWizDelivery(e.target.value as 'edited' | 'raw' | 'both')}
                  >
                    <option value="both">{BRAND_COPY.deliveryBoth}</option>
                    <option value="edited">{BRAND_COPY.deliveryEdited}</option>
                    <option value="raw">{BRAND_COPY.deliveryRaw}</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="w-rev">{t('brand.wiz.revisions_label')}</label>
                  <input
                    id="w-rev"
                    className="inp"
                    type="number"
                    min={0}
                    max={3}
                    value={wizRevisions}
                    onChange={(e) => setWizRevisions(Math.max(0, Number(e.target.value)))}
                  />
                </div>
                <div className="field">
                  <label>{BRAND_COPY.quizShippingLabel}</label>
                  <div className="row" style={{ gap: 8 }}>
                    <button
                      type="button"
                      className={`chip ${wizShipping ? 'on' : ''}`}
                      onClick={() => setWizShipping(true)}
                    >
                      {BRAND_COPY.yesLabel}
                    </button>
                    <button
                      type="button"
                      className={`chip ${!wizShipping ? 'on' : ''}`}
                      onClick={() => setWizShipping(false)}
                    >
                      {BRAND_COPY.noLabel}
                    </button>
                  </div>
                </div>
              </div>

              {wizShipping && (
                <div className="well stack sm">
                  <div className="note info">
                    <CanopyIcon name="box" size={16} />
                    <span>{BRAND_COPY.shipStage1Note}</span>
                  </div>
                  <div className="field">
                    <label htmlFor="w-prod-url">{t('v3.brand.ship_stage1_url')}</label>
                    <input
                      id="w-prod-url"
                      className="inp"
                      type="url"
                      placeholder={BRAND_COPY.phProductUrl}
                      value={wizProductUrl}
                      onChange={(e) => setWizProductUrl(e.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Step 4: Full 15-Section Brief with Dyna + DynaBrain Context Attachment */}
          {wizStep === 4 && (
            <div className="stack">
              <div className="well stack sm">
                <div className="between">
                  <div>
                    <strong className="small">{BRAND_COPY.dynabrainAttachTitle}</strong>
                    <div className="tiny muted">{BRAND_COPY.dynabrainAttachSub}</div>
                  </div>
                  <button
                    type="button"
                    className="btn ghost sm"
                    onClick={() => onNavigateHash('#/b/workspace')}
                  >
                    {BRAND_COPY.dynabrainOpenVault}
                  </button>
                </div>
                <label className="row small" style={{ cursor: 'pointer', gap: 8 }}>
                <input
                  type="checkbox"
                  checked={qualIncludeBrainSummary}
                  onChange={(e) => setQualIncludeBrainSummary(e.target.checked)}
                />
                <span>{BRAND_COPY.qualAttachSummaryLabel}</span>
              </label>
              {dynabrainItems.length === 0 ? (
                  <span className="tiny muted">{BRAND_COPY.dynabrainAttachEmpty}</span>
                ) : (
                  <div className="chips">
                    {dynabrainItems.map((it) => {
                      const active = wizDynaBrainIds.includes(it.id);
                      return (
                        <button
                          type="button"
                          key={it.id}
                          className={`chip ${active ? 'on' : ''}`}
                          onClick={() =>
                            setWizDynaBrainIds((prev) =>
                              prev.includes(it.id)
                                ? prev.filter((x) => x !== it.id)
                                : [...prev, it.id]
                            )
                          }
                        >
                          <span>{`${it.title} (${humanizeToken(it.item_kind)})`}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="field">
                <label htmlFor="w-idea">{t('wizard.rough_idea_label')}</label>
                <VoiceTextArea
                  id="w-idea"
                  rows={2}
                  placeholder={BRAND_COPY.phRoughIdea}
                  value={wizRoughIdea}
                  onChange={setWizRoughIdea}
                />
              </div>
              <div className="between">
                <span className="tiny muted">{t('wizard.ai_disclaimer')}</span>
                <div className="row wrap">
                  <button
                    type="button"
                    className="btn ai sm"
                    disabled={wizBriefBusy}
                    onClick={() => void handleGenerateDynaBrief(false)}
                  >
                    <CanopyIcon name="spark" size={14} />
                    <span>{wizBriefBusy ? 'Drafting...' : t('wizard.dyna_draft')}</span>
                  </button>
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() => {
                      const txt = BRIEF_SECTIONS_15.map(
                        (s) => `## ${s.label}\n${formatBriefVal(wizBrief15[s.key])}`
                      ).join('\n\n');
                      navigator.clipboard?.writeText(txt).catch(() => {});
                      onBanner(t('wizard.brief_copied'));
                    }}
                  >
                    <CanopyIcon name="copy" size={14} />
                    <span>{t('wizard.copy_brief')}</span>
                  </button>
                </div>
              </div>
              <div className="grid2">
                {BRIEF_SECTIONS_15.map((sec) => (
                  <div className="well stack sm" key={sec.key}>
                    <div className="between">
                      <label htmlFor={`wb-${sec.key}`}>
                        <strong>{sec.label}</strong>
                      </label>
                      <button
                        type="button"
                        className="btn sm"
                        style={{ padding: '2px 8px', fontSize: 11 }}
                        onClick={() =>
                          runAction(async () => {
                            const nextVar = (wizVariantBySec[sec.key] ?? 0) + 1;
                            const out = await regenerateDynaBriefSection(workspaceId, {
                              section_key: sec.key,
                              variant: nextVar,
                              ...buildBriefPayload(),
                            });
                            setWizVariantBySec((prev) => ({ ...prev, [sec.key]: nextVar }));
                            setWizBrief15((prev) => ({ ...prev, [sec.key]: out.value }));
                          })
                        }
                      >
                        <CanopyIcon name="redo" size={12} />
                        <span>{t('wizard.try_another')}</span>
                      </button>
                    </div>
                    <VoiceTextArea
                      id={`wb-${sec.key}`}
                      rows={sec.isList ? 3 : 2}
                      value={formatBriefVal(wizBrief15[sec.key])}
                      onChange={(val) =>
                        setWizBrief15((prev) => ({
                          ...prev,
                          [sec.key]: sec.isList
                            ? val.split('\n').filter((x) => x.trim().length > 0)
                            : val,
                        }))
                      }
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Step 5: Creators & Multi-Creator Pricing Formula Breakdown */}
          {wizStep === 5 && (
            <div className="stack">
              <div className="grid2">
                <div className="field">
                  <label htmlFor="w-slots">{t('campaigns.slots_label')}</label>
                  <input
                    id="w-slots"
                    className="inp"
                    type="number"
                    min={1}
                    max={20}
                    value={wizSlots}
                    onChange={(e) => setWizSlots(Math.max(1, Number(e.target.value) || 1))}
                  />
                </div>
                <div className="field">
                  <label htmlFor="w-vis">{t('brand.wiz.visibility_label')}</label>
                  <select
                    id="w-vis"
                    className="inp"
                    value={wizVis}
                    onChange={(e) => setWizVis(e.target.value)}
                  >
                    <option value="public">{BRAND_COPY.visPublic}</option>
                    <option value="invite">{BRAND_COPY.visInvite}</option>
                    <option value="managed">{BRAND_COPY.visManaged}</option>
                  </select>
                </div>
              </div>
              {renderMultiCreatorFeeBreakdown()}
            </div>
          )}

          {/* Step 6: Rights, Multi-Currency & Equal 3-Milestone Budget Split */}
          {wizStep === 6 && (
            <div className="stack">
              <div className="grid4">
                <div className="field">
                  <label htmlFor="w-curr-6">{BRAND_COPY.currencyLabel}</label>
                  <select
                    id="w-curr-6"
                    className="inp"
                    value={wizCurrency}
                    onChange={(e) => {
                      setWizCurrencyTouched(true);
                      setWizCurrency(e.target.value as 'EUR' | 'USD' | 'GBP');
                    }}
                  >
                    {CURRENCY_OPTIONS.map((opt) => (
                      <option value={opt.value} key={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="w-bud">{`${t('pub.calc.budget')} (${wizCurrency})`}</label>
                  <input
                    id="w-bud"
                    className="inp"
                    type="number"
                    min={150}
                    value={wizBudgetEur}
                    onChange={(e) => setWizBudgetEur(Math.max(150, Number(e.target.value)))}
                  />
                  <span className="tiny muted">{t('wizard.budget_hint')}</span>
                </div>
                <div className="field">
                  <label htmlFor="w-rf">{`${t('pub.calc.rights_fee')} (${wizCurrency})`}</label>
                  <input
                    id="w-rf"
                    className="inp"
                    type="number"
                    min="0"
                    value={wizRightsEur}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      setWizRightsEur(Number.isFinite(n) ? Math.max(0, n) : 0);
                    }}
                  />
                  <span className="tiny muted">{BRAND_COPY.organicSocialDefaultNote}</span>
                </div>
                <div className="field">
                  <label htmlFor="w-rt">{t('brand.wiz.rights_term_label')}</label>
                  <select
                    id="w-rt"
                    className="inp"
                    value={wizRightsTerm}
                    onChange={(e) => setWizRightsTerm(e.target.value)}
                  >
                    {RIGHTS_TERM_OPTIONS.map((opt) => (
                      <option value={opt.value} key={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid2">
                <div className="field">
                  <label htmlFor="w-rm">{t('pub.calc.rights_mode')}</label>
                  <select
                    id="w-rm"
                    className="inp"
                    value={wizRightsMode}
                    onChange={(e) => setWizRightsMode(e.target.value as 'add_on' | 'included')}
                  >
                    <option value="add_on">{BRAND_COPY.rightsModeAddOn}</option>
                    <option value="included">{BRAND_COPY.rightsModeIncluded}</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="w-pp">{t('brand.wiz.portfolio_policy_label')}</label>
                  <select
                    id="w-pp"
                    className="inp"
                    value={wizPortPolicy}
                    onChange={(e) => setWizPortPolicy(e.target.value)}
                  >
                    <option value="allowed">{BRAND_COPY.portAllowed}</option>
                    <option value="no_portfolio">{BRAND_COPY.portConfidential}</option>
                  </select>
                </div>
              </div>

              <div className="row wrap">
                {RIGHT_KIND_OPTIONS.map((opt) => (
                  <label className="tag" key={opt.value}>
                    <input
                      type="checkbox"
                      checked={wizRights.includes(opt.value)}
                      onChange={(e) =>
                        setWizRights((prev) =>
                          e.target.checked
                            ? [...prev, opt.value]
                            : prev.filter((x) => x !== opt.value)
                        )
                      }
                    />
                    <span>{t(opt.labelKey)}</span>
                  </label>
                ))}
              </div>

              {/* Multi-Creator Fee Formula Breakdown + Equal 3-Milestone Split in Selected Currency */}
              {renderMultiCreatorFeeBreakdown()}

              <div className="stack sm">
                <h4 className="h4">{BRAND_COPY.milestoneSplitTitle}</h4>
                <div className="ms-grid">
                  <div className="ms">
                    <span className="small strong">{BRAND_COPY.milestoneM1Title}</span>
                    <span className="num amt">
                      {formatMoneyMinor(m1BudgetMinor + platformFeeMinor, wizCurrency)}
                    </span>
                    <span className="tiny muted">
                      {`${formatMoneyMinor(m1BudgetMinor, wizCurrency)} + ${formatMoneyMinor(platformFeeMinor, wizCurrency)} ${BRAND_COPY.feeTotalPlatformLabel}`}
                    </span>
                    <span className="tiny muted">{BRAND_COPY.milestoneM1Desc}</span>
                  </div>
                  <div className="ms">
                    <span className="small strong">{BRAND_COPY.milestoneM2Title}</span>
                    <span className="num amt">{formatMoneyMinor(m2BudgetMinor, wizCurrency)}</span>
                    {wizShipping && (
                      <span className="tiny muted">{BRAND_COPY.dhlQuotePendingLabel}</span>
                    )}
                    <span className="tiny muted">{BRAND_COPY.milestoneM2Desc}</span>
                  </div>
                  <div className="ms">
                    <span className="small strong">{BRAND_COPY.milestoneM3Title}</span>
                    <span className="num amt">{formatMoneyMinor(m3BudgetMinor, wizCurrency)}</span>
                    <span className="tiny muted">{BRAND_COPY.milestoneM3Desc}</span>
                  </div>
                </div>
              </div>

              <p className="tiny muted">{t('wizard.vat_line')}</p>
            </div>
          )}

          {/* Step 7: Review & Submit */}
          {wizStep === 7 && (
            <div className="stack">
              <div className="well stack sm">
                <span className="tiny muted strong">{BRAND_COPY.objectivesHeading}</span>
                <div className="row wrap" style={{ gap: 6 }}>
                  {selectedObjectives.map((obj) => (
                    <span className="tag sky" key={`rev-${obj}`}>
                      {obj}
                    </span>
                  ))}
                </div>
              </div>
              {renderMultiCreatorFeeBreakdown()}
              {(!hasActivePaymentMethod || paymentGateWarning) && (
                <div className="note warn">
                  <CanopyIcon name="pay" size={16} />
                  <div className="between wrap" style={{ flex: 1, gap: 8 }}>
                    <span className="small">
                      <strong>{`${BRAND_COPY.paymentGateTitle}: `}</strong>
                      {paymentGateWarning || BRAND_COPY.paymentGateBody}
                    </span>
                    <button
                      type="button"
                      className="btn primary sm"
                      onClick={() => onNavigateHash('#/b/payments')}
                    >
                      {BRAND_COPY.paymentGateCta}
                    </button>
                  </div>
                </div>
              )}
              <div className="note info">
                <span>
                  {t('wizard.step5.budget_summary', {
                    payer_total: formatMoneyMinor(pricing.total_brand_cost_minor, pricing.currency),
                    creator_net: formatMoneyMinor(pricing.creator_net_payout_minor, pricing.currency),
                  })}
                </span>
              </div>
              {isRecurringEffective && (
                <div className="note info">
                  <CanopyIcon name="redo" size={16} />
                  <span>{t('v3.brand.recurring_notice')}</span>
                </div>
              )}
              {wizShipping && (
                <div className="note info">
                  <CanopyIcon name="box" size={16} />
                  <span>{BRAND_COPY.shipStage1Note}</span>
                </div>
              )}
              <FundingExplainer
                totalMinor={totalCampaignBudgetMinor}
                currency={wizCurrency}
                compact
              />
              <FundingBar
                budgetMinor={totalCampaignBudgetMinor}
                currency={wizCurrency}
                m1State="pending"
                m2State="not_funded"
                m3State="not_funded"
                nextStepText={t('wizard.pending_review_notice')}
                hideStepFractions
              />
            </div>
          )}

          <div className="between">
            <div className="row">
              {wizStep > 1 && (
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => setWizStep((s) => Math.max(1, s - 1))}
                >
                  {t('brand.wiz.prev')}
                </button>
              )}
              {wizStep < 7 && (
                <button
                  type="button"
                  className="btn primary sm"
                  onClick={() => setWizStep((s) => Math.min(7, s + 1))}
                >
                  {t('brand.wiz.next')}
                </button>
              )}
            </div>
            <div className="row wrap">
              <button type="button" className="btn sm" onClick={() => submitWizard(true)}>
                {t('brand.wiz.save_draft')}
              </button>
              <button type="button" className="btn primary" onClick={() => submitWizard(false)}>
                {t('campaigns.create_and_publish')}
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // ============================================================================
  // INTERACTIVE QUIZ-BASED BRIEF QUALIFIER (`#/b/qualify`, `corrections_v3` Section 3)
  // ============================================================================
  if (cleanRoute === '/b/qualify') {
    const toggleChip = (
      val: string,
      setter: React.Dispatch<React.SetStateAction<string[]>>
    ) => {
      setter((prev) => (prev.includes(val) ? prev.filter((x) => x !== val) : [...prev, val]));
    };

    const selectedDbSummary = dynabrainItems
      .filter((it) => qualDynaBrainIds.includes(it.id))
      .map((it) => `${it.title}${it.content_or_url ? ` (${it.content_or_url})` : ''}`)
      .join('; ');

    const brainSummaryContext = qualIncludeBrainSummary
      ? [
          effectivePublicSummary ? `Brand Brain summary: ${effectivePublicSummary}` : '',
          bpPositioning.trim() ? `Brand positioning: ${bpPositioning.trim()}` : '',
        ]
          .filter(Boolean)
          .join('\n')
      : '';

    const combinedQuizSummary = [
      qualObjectives.length > 0 ? `Objectives: ${qualObjectives.join(' + ')}` : '',
      qualStyles.length > 0 ? `Style: ${qualStyles.join(', ')}` : '',
      qualPlatforms.length > 0 ? `Platforms: ${qualPlatforms.join(', ')}` : '',
      qualAudiences.length > 0 ? `Audience: ${qualAudiences.join(', ')}` : '',
      qualTurnaround ? `Turnaround: ${qualTurnaround} days` : '',
      qualRequiresShipping
        ? `Requires shipment: Yes${qualProductUrl ? ` (${qualProductUrl})` : ''}`
        : 'Requires shipment: No',
      brainSummaryContext,
      selectedDbSummary ? `Brand Brain items: ${selectedDbSummary}` : '',
      qualIdea.trim(),
    ]
      .filter(Boolean)
      .join('\n');

    return (
      <section className="stack">
        <div className="card raised stack">
          <div className="between">
            <div>
              <h2>{t('brand.qual.title')}</h2>
              <p className="muted small">{t('brand.qual.subtitle')}</p>
            </div>
            <div className="tabs">
              {(
                [
                  ['guided', 'brand.qual.mode_guided'],
                  ['paste', 'brand.qual.mode_paste'],
                  ['quick', 'brand.qual.mode_quick'],
                ] as const
              ).map(([m, lk]) => (
                <button
                  type="button"
                  key={m}
                  className={qualMode === m ? 'on' : ''}
                  onClick={() => setQualMode(m)}
                >
                  {t(lk)}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Quiz Option Chips */}
          <div className="stack sm">
            <div className="field">
              <label>{BRAND_COPY.quizObjectiveLabel}</label>
              <div className="chips">
                {QUIZ_OBJECTIVE_OPTIONS.map((obj) => (
                  <button
                    type="button"
                    key={obj}
                    className={`chip ${qualObjectives.includes(obj) ? 'on' : ''}`}
                    onClick={() => toggleChip(obj, setQualObjectives)}
                  >
                    {obj}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label>{BRAND_COPY.quizStyleLabel}</label>
              <div className="chips">
                {QUIZ_STYLE_OPTIONS.map((st) => (
                  <button
                    type="button"
                    key={st}
                    className={`chip ${qualStyles.includes(st) ? 'on' : ''}`}
                    onClick={() => toggleChip(st, setQualStyles)}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label>{BRAND_COPY.quizPlatformsLabel}</label>
              <div className="chips">
                {QUIZ_PLATFORM_OPTIONS.map((pl) => (
                  <button
                    type="button"
                    key={pl}
                    className={`chip ${qualPlatforms.includes(pl) ? 'on' : ''}`}
                    onClick={() => toggleChip(pl, setQualPlatforms)}
                  >
                    {pl}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label>{BRAND_COPY.quizAudienceLabel}</label>
              <div className="chips">
                {QUIZ_AUDIENCE_OPTIONS.map((aud) => (
                  <button
                    type="button"
                    key={aud}
                    className={`chip ${qualAudiences.includes(aud) ? 'on' : ''}`}
                    onClick={() => toggleChip(aud, setQualAudiences)}
                  >
                    {aud}
                  </button>
                ))}
              </div>
              <input
                id="q-aud"
                className="inp"
                style={{ marginTop: 6 }}
                placeholder={BRAND_COPY.phAudience}
                value={qualAudience}
                onChange={(e) => setQualAudience(e.target.value)}
              />
            </div>

            <div className="grid2">
              <div className="field">
                <label>{BRAND_COPY.quizTurnaroundLabel}</label>
                <div className="chips">
                  {TURNAROUND_BUCKETS.filter((b) => b.value !== '').map((b) => (
                    <button
                      type="button"
                      key={b.value}
                      className={`chip ${qualTurnaround === b.value ? 'on' : ''}`}
                      onClick={() =>
                        setQualTurnaround(qualTurnaround === b.value ? '' : b.value)
                      }
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label>{BRAND_COPY.quizShippingLabel}</label>
                <div className="chips">
                  <button
                    type="button"
                    className={`chip ${qualRequiresShipping ? 'on' : ''}`}
                    onClick={() => setQualRequiresShipping(true)}
                  >
                    {BRAND_COPY.yesLabel}
                  </button>
                  <button
                    type="button"
                    className={`chip ${!qualRequiresShipping ? 'on' : ''}`}
                    onClick={() => setQualRequiresShipping(false)}
                  >
                    {BRAND_COPY.noLabel}
                  </button>
                </div>
              </div>
            </div>

            {/* Stage 1 Shipment: Product Store / Reference Link URL Only */}
            {qualRequiresShipping && (
              <div className="well stack sm">
                <div className="note info">
                  <CanopyIcon name="box" size={16} />
                  <span>{BRAND_COPY.shipStage1Note}</span>
                </div>
                <div className="field">
                  <label htmlFor="q-prod-url">{t('v3.brand.ship_stage1_url')}</label>
                  <input
                    id="q-prod-url"
                    className="inp"
                    type="url"
                    placeholder={BRAND_COPY.phProductUrl}
                    value={qualProductUrl}
                    onChange={(e) => setQualProductUrl(e.target.value)}
                  />
                </div>
              </div>
            )}

            {/* DynaBrain Context Attachment Picker */}
            <div className="well stack sm">
              <div className="between">
                <div>
                  <strong className="small">{BRAND_COPY.dynabrainAttachTitle}</strong>
                  <div className="tiny muted">{BRAND_COPY.dynabrainAttachSub}</div>
                </div>
                <button
                  type="button"
                  className="btn ghost sm"
                  onClick={() => onNavigateHash('#/b/workspace')}
                >
                  {BRAND_COPY.dynabrainOpenVault}
                </button>
              </div>
              <label className="row small" style={{ cursor: 'pointer', gap: 8 }}>
                <input
                  type="checkbox"
                  checked={qualIncludeBrainSummary}
                  onChange={(e) => setQualIncludeBrainSummary(e.target.checked)}
                />
                <span>{BRAND_COPY.qualAttachSummaryLabel}</span>
              </label>
              {dynabrainItems.length === 0 ? (
                <span className="tiny muted">{BRAND_COPY.dynabrainAttachEmpty}</span>
              ) : (
                <div className="chips">
                  {dynabrainItems.map((it) => (
                    <button
                      type="button"
                      key={it.id}
                      className={`chip ${qualDynaBrainIds.includes(it.id) ? 'on' : ''}`}
                      onClick={() => toggleChip(it.id, setQualDynaBrainIds)}
                    >
                      <span>{`${it.title} (${humanizeToken(it.item_kind)})`}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="field">
            <label htmlFor="q-idea">{t('brand.qual.idea_label')}</label>
            <VoiceTextArea
              id="q-idea"
              rows={3}
              placeholder={BRAND_COPY.phQualifierIdea}
              value={qualIdea}
              onChange={setQualIdea}
            />
          </div>

          <div>
            <button
              type="button"
              className="btn ai"
              onClick={() =>
                runAction(async () => {
                  const audMerged = [qualAudiences.join(', '), qualAudience.trim()]
                    .filter(Boolean)
                    .join(' · ');
                  const out = await runBriefQualifier(workspaceId, {
                    mode: qualMode,
                    product_idea: combinedQuizSummary || ws.name,
                    objective: qualObjectives.length > 0 ? qualObjectives.join(' + ') : undefined,
                    target_audience: audMerged || undefined,
                    brand_name: ws.name,
                  });
                  setQualScore(out.completeness_score);
                  setQualMissing(out.still_missing ?? []);
                  setQualSections(out.sections);
                })
              }
            >
              <CanopyIcon name="spark" size={15} />
              <span>{t('brand.qual.run_btn')}</span>
            </button>
          </div>
        </div>

        {qualScore !== null && qualSections && (
          <div className="card raised stack">
            <div className="between">
              <h3>{t('brand.qual.score_label')}</h3>
              <StatusPill status="approved" labelOverride={`${qualScore}%`} />
            </div>
            <div className="scorebar">
              <i style={{ width: `${qualScore}%` }} />
            </div>
            {qualMissing.length > 0 && (
              <div className="well stack sm">
                <strong>{t('brand.qual.missing_label')}</strong>
                <div className="req-list">
                  {qualMissing.map((ms) => (
                    <span className="req-item miss" key={ms}>
                      {ms}
                    </span>
                  ))}
                </div>
              </div>
            )}
            <p className="small">{qualSections.angle ?? ''}</p>
            <div className="stack sm">
              {(qualSections.hooks ?? []).map((hk) => (
                <div className="well small" key={hk}>
                  {hk}
                </div>
              ))}
            </div>
            <div>
              <button
                type="button"
                className="btn primary sm"
                onClick={() => {
                  const mapped: Brief15Map = {};
                  for (const s of BRIEF_SECTIONS_15) {
                    const v = qualSections[s.key];
                    if (v !== undefined) mapped[s.key] = v as string | string[];
                  }
                  setWizBrief15(mapped);
                  setWizRoughIdea(combinedQuizSummary);
                  if (qualObjectives.length > 0) setWizObjectives(qualObjectives);
                  if (qualPlatforms.length > 0) setWizPlatforms(qualPlatforms);
                  const audMerged = [qualAudiences.join(', '), qualAudience.trim()]
                    .filter(Boolean)
                    .join(' · ');
                  if (audMerged) setWizAudience(audMerged);
                  setWizShipping(qualRequiresShipping);
                  if (qualProductUrl) setWizProductUrl(qualProductUrl);
                  if (qualDynaBrainIds.length > 0) setWizDynaBrainIds(qualDynaBrainIds);
                  setWizStep(4);
                  onNavigateHash('#/b/new');
                }}
              >
                {t('brand.qual.use_in_wizard')}
              </button>
            </div>
          </div>
        )}
      </section>
    );
  }

  // ============================================================================
  // APPLICATIONS: Clean 5-Column Test Parity Table (`#/b/applications`, Section 6)
  // ============================================================================
  if (cleanRoute === '/b/applications') {
    return (
      <section className="stack">
        <div className="page-head">
          <h2>{t('brand.apps.title')}</h2>
          <button
            type="button"
            className="btn sm"
            onClick={() => onNavigateHash('#/b/find')}
          >
            {t('brand.sub.find_creators')}
          </button>
        </div>

        <div className="note info">
          <CanopyIcon name="compass" size={16} />
          <span>{BRAND_COPY.matchingSlaBanner}</span>
        </div>

        {bootstrap.applications.length === 0 && jobsAwaitingM2.length === 0 ? (
          renderOnboardingEmptyCard(t('brand.apps.title'), BRAND_COPY.onbEmptyBody)
        ) : (
          <div className="stack">
            {bootstrap.applications.length > 0 && renderApplicationsTable(bootstrap.applications)}

            {jobsAwaitingM2.map((j) => {
              const jStates = resolveJobMilestoneStates(j);
              return (
                <article className="card raised stack sm" key={j.job_id}>
                  <div className="between">
                    <div className="row">
                      <UserAvatar name={j.creator_name} size="sm" tone="creator" />
                      <div>
                        <strong>{`${j.campaign_title} · ${j.creator_name}`}</strong>
                        <div className="row wrap" style={{ gap: 6, marginTop: 4 }}>
                          <StatusPill status={j.status} />
                          {j.shipping_dhl_quote_minor && j.shipping_dhl_quote_minor > 0 && (
                            <span className="tag gold">
                              {`${BRAND_COPY.shipDhlQuoteLabel}: ${formatMoneyMinor(j.shipping_dhl_quote_minor, j.currency)}`}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn primary sm"
                      onClick={() =>
                        runAction(async () => {
                          await fundJobM2(workspaceId, j.job_id);
                          onBanner(t('brand.apps.m2_funded_notice'));
                          await onRefresh();
                        })
                      }
                    >
                      {t('brand.apps.fund_m2_btn')}
                    </button>
                  </div>
                  <FundingBar
                    budgetMinor={j.budget_minor}
                    currency={j.currency}
                    m1State={jStates[0]}
                    m2State={jStates[1]}
                    m3State={jStates[2]}
                    thin
                    hideStepFractions
                  />
                </article>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  // ============================================================================
  // FIND & SAVED CREATORS: Exact Filter Sidebar (`#/b/find` & `#/b/saved`, Section 7)
  // ============================================================================
  if (cleanRoute === '/b/find' || cleanRoute === '/b/saved') {
    const savedOnly = cleanRoute === '/b/saved';
    const selectedInviteCamp =
      bootstrap.campaigns.find((c) => c.id === inviteCampId) ?? null;

    const allLanguages = Array.from(
      new Set(
        bootstrap.creators_directory
          .flatMap((cr) => cr.languages)
          .concat(['en', 'pt', 'es', 'fr', 'de'])
      )
    );
    const allNiches = Array.from(
      new Set(bootstrap.creators_directory.flatMap((cr) => cr.niches))
    );
    const allEquipment = Array.from(
      new Set(
        bootstrap.creators_directory
          .flatMap((cr) => cr.equipment ?? [])
          .concat([...EQUIPMENT_FILTER_OPTIONS])
      )
    );
    const allStyles = Array.from(
      new Set(
        bootstrap.creators_directory
          .flatMap((cr) => cr.styles ?? [])
          .concat([...STYLE_FILTER_OPTIONS])
      )
    );

    const minRateMinor = filterBudgetMin.trim() ? Number(filterBudgetMin) * 100 : null;
    const maxRateMinor = filterBudgetMax.trim() ? Number(filterBudgetMax) * 100 : null;

    const filteredCreators = bootstrap.creators_directory.filter((cr) => {
      if (savedOnly && !cr.saved) return false;
      if (filterQuery.trim()) {
        const hay = `${cr.short_name} ${cr.bio} ${cr.country} ${humanizeToken(cr.country)} ${cr.niches.join(' ')} ${(cr.formats ?? []).join(' ')} ${(cr.equipment ?? []).join(' ')} ${(cr.styles ?? []).join(' ')}`.toLowerCase();
        if (!hay.includes(filterQuery.trim().toLowerCase())) return false;
      }
      if (
        filterLang &&
        !cr.languages.some(
          (l) =>
            l.toLowerCase() === filterLang.toLowerCase() ||
            humanizeToken(l).toLowerCase().includes(filterLang.toLowerCase())
        )
      ) {
        return false;
      }
      if (
        filterNiche &&
        !cr.niches.some((n) => n.toLowerCase().includes(filterNiche.toLowerCase()))
      ) {
        return false;
      }
      if (filterEquipment) {
        const equipHay = `${(cr.equipment ?? []).join(' ')} ${(cr.capabilities ?? []).join(' ')}`.toLowerCase();
        if (!equipHay.includes(filterEquipment.toLowerCase())) return false;
      }
      if (filterStyle) {
        const styleHay = `${(cr.styles ?? []).join(' ')} ${(cr.formats ?? []).join(' ')} ${cr.bio}`.toLowerCase();
        if (!styleHay.includes(filterStyle.toLowerCase())) return false;
      }
      if (filterHasDemo && !(cr.has_demo || cr.portfolio.length > 0)) return false;
      if (filterAvailableNow && cr.availability !== 'available') return false;
      if (filterTurnaround) {
        const days = cr.turnaround_days ?? 5;
        if (filterTurnaround === '8+') {
          if (days <= 7) return false;
        } else if (days > Number(filterTurnaround)) {
          return false;
        }
      }
      if (minRateMinor !== null && Number.isFinite(minRateMinor)) {
        if ((cr.starting_fee_minor ?? 0) < minRateMinor) return false;
      }
      if (maxRateMinor !== null && Number.isFinite(maxRateMinor)) {
        if ((cr.starting_fee_minor ?? 0) > maxRateMinor) return false;
      }
      if (filterTrackRecord === '1+' && (cr.completed_campaigns_count ?? 0) < 1) {
        return false;
      }
      if (filterProfile80 && (cr.profile_completion_pct ?? 100) < 80) {
        return false;
      }
      if (filterAgeRange && (cr.age_range ?? '') !== filterAgeRange) {
        return false;
      }
      return true;
    });

    const list = [...filteredCreators].sort((a, b) => {
      if (creatorSortBy === 'rate_asc') {
        return (a.starting_fee_minor ?? 999999) - (b.starting_fee_minor ?? 999999);
      }
      if (creatorSortBy === 'turnaround_asc') {
        return (a.turnaround_days ?? 99) - (b.turnaround_days ?? 99);
      }
      if (creatorSortBy === 'completed_desc') {
        return (b.completed_campaigns_count ?? 0) - (a.completed_campaigns_count ?? 0);
      }
      return (b.match_score ?? 0) - (a.match_score ?? 0);
    });

    const activeFilterCount = [
      filterQuery,
      filterLang,
      filterNiche,
      filterEquipment,
      filterStyle,
      filterHasDemo ? '1' : '',
      filterAvailableNow ? '1' : '',
      filterTurnaround,
      filterBudgetMin,
      filterBudgetMax,
      filterTrackRecord,
      filterProfile80 ? '1' : '',
      filterAgeRange,
    ].filter(Boolean).length;

    const clearAllFilters = () => {
      setFilterQuery('');
      setFilterLang('');
      setFilterNiche('');
      setFilterEquipment('');
      setFilterStyle('');
      setFilterHasDemo(false);
      setFilterAvailableNow(false);
      setFilterTurnaround('');
      setFilterBudgetMin('');
      setFilterBudgetMax('');
      setFilterTrackRecord('');
      setFilterProfile80(false);
      setFilterAgeRange('');
      setCreatorSortBy('match_score');
    };

    return (
      <section className="stack">
        <div className="page-head">
          <div>
            <h1>{savedOnly ? t('brand.sub.saved_creators') : t('brand.find.title')}</h1>
            <p>{t('brand.find.subtitle')}</p>
          </div>
          <div className="row wrap">
            {bootstrap.campaigns.length > 0 && (
              <select
                className="inp"
                style={{ width: 'auto', minWidth: 220 }}
                value={inviteCampId}
                onChange={(e) => setInviteCampId(e.target.value)}
                aria-label={BRAND_COPY.matchCampaignLabel}
              >
                {bootstrap.campaigns.map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              className="btn sm"
              onClick={() => onNavigateHash(savedOnly ? '#/b/find' : '#/b/saved')}
            >
              <CanopyIcon name="bookmark" size={14} />
              <span>
                {savedOnly ? t('brand.sub.find_creators') : t('brand.sub.saved_creators')}
              </span>
            </button>
          </div>
        </div>

        <div className="find-split">
          <details className="card filters-d" open>
            <summary className="between">
              <span className="h4">
                <span>{t('brand.find.filters')}</span>
                {activeFilterCount > 0 && (
                  <span className="tag sky" style={{ marginLeft: 8 }}>
                    {activeFilterCount}
                  </span>
                )}
              </span>
            </summary>

            <div className="stack sm" style={{ marginTop: 12 }}>
              {activeFilterCount > 0 && (
                <div className="row" style={{ justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="btn ghost sm"
                    onClick={clearAllFilters}
                  >
                    {t('brand.find.clear_filters')}
                  </button>
                </div>
              )}

              <div className="field">
                <label htmlFor="f-sort">{BRAND_COPY.filterSortBy}</label>
                <select
                  id="f-sort"
                  className="inp"
                  value={creatorSortBy}
                  onChange={(e) => setCreatorSortBy(e.target.value)}
                >
                  <option value="match_score">{BRAND_COPY.sortMatchScore}</option>
                  <option value="rate_asc">{BRAND_COPY.sortRateAsc}</option>
                  <option value="turnaround_asc">{BRAND_COPY.sortTurnaroundAsc}</option>
                  <option value="completed_desc">{BRAND_COPY.sortCompletedDesc}</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="f-q">{BRAND_COPY.searchLabel}</label>
                <input
                  id="f-q"
                  className="inp"
                  placeholder={BRAND_COPY.searchPlaceholder}
                  value={filterQuery}
                  onChange={(e) => setFilterQuery(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="f-lang">{BRAND_COPY.filterPrimaryLang}</label>
                <select
                  id="f-lang"
                  className="inp"
                  value={filterLang}
                  onChange={(e) => setFilterLang(e.target.value)}
                >
                  <option value="">{BRAND_COPY.anyOption}</option>
                  {allLanguages.map((l) => (
                    <option value={l} key={l}>
                      {humanizeToken(l)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="f-niche">{BRAND_COPY.filterNicheCategory}</label>
                <select
                  id="f-niche"
                  className="inp"
                  value={filterNiche}
                  onChange={(e) => setFilterNiche(e.target.value)}
                >
                  <option value="">{BRAND_COPY.anyOption}</option>
                  {allNiches.map((n) => (
                    <option value={n} key={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="f-equip">{BRAND_COPY.filterEquipment}</label>
                <select
                  id="f-equip"
                  className="inp"
                  value={filterEquipment}
                  onChange={(e) => setFilterEquipment(e.target.value)}
                >
                  <option value="">{BRAND_COPY.anyOption}</option>
                  {allEquipment.map((eq) => (
                    <option value={eq} key={eq}>
                      {eq}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="f-style">{BRAND_COPY.filterStyle}</label>
                <select
                  id="f-style"
                  className="inp"
                  value={filterStyle}
                  onChange={(e) => setFilterStyle(e.target.value)}
                >
                  <option value="">{BRAND_COPY.anyOption}</option>
                  {allStyles.map((st) => (
                    <option value={st} key={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <label className="row small" style={{ cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={filterHasDemo}
                  onChange={(e) => setFilterHasDemo(e.target.checked)}
                />
                <span>{BRAND_COPY.filterDemoAvailable}</span>
              </label>

              <label className="row small" style={{ cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={filterAvailableNow}
                  onChange={(e) => setFilterAvailableNow(e.target.checked)}
                />
                <span>{BRAND_COPY.filterAvailableNow}</span>
              </label>

              <div className="field">
                <label htmlFor="f-turn">{BRAND_COPY.filterTurnaround}</label>
                <select
                  id="f-turn"
                  className="inp"
                  value={filterTurnaround}
                  onChange={(e) => setFilterTurnaround(e.target.value)}
                >
                  {TURNAROUND_BUCKETS.map((b) => (
                    <option value={b.value} key={b.value || 'any'}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="f-bmin">{`${BRAND_COPY.filterBudgetRange} (${ws.currency})`}</label>
                <div className="grid2" style={{ gap: 8 }}>
                  <input
                    id="f-bmin"
                    className="inp"
                    type="number"
                    min={0}
                    placeholder={BRAND_COPY.filterBudgetFrom}
                    value={filterBudgetMin}
                    onChange={(e) => setFilterBudgetMin(e.target.value)}
                  />
                  <input
                    id="f-bmax"
                    className="inp"
                    type="number"
                    min={0}
                    placeholder={BRAND_COPY.filterBudgetTo}
                    value={filterBudgetMax}
                    onChange={(e) => setFilterBudgetMax(e.target.value)}
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="f-tr">{BRAND_COPY.filterTrackRecord}</label>
                <select
                  id="f-tr"
                  className="inp"
                  value={filterTrackRecord}
                  onChange={(e) => setFilterTrackRecord(e.target.value)}
                >
                  <option value="">{BRAND_COPY.trackRecordAny}</option>
                  <option value="1+">{BRAND_COPY.trackRecordOnePlus}</option>
                </select>
              </div>

              <label className="row small" style={{ cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={filterProfile80}
                  onChange={(e) => setFilterProfile80(e.target.checked)}
                />
                <span>{BRAND_COPY.filterProfile80}</span>
              </label>

              <div className="field">
                <label htmlFor="f-age">{BRAND_COPY.filterAgeRange}</label>
                <select
                  id="f-age"
                  className="inp"
                  value={filterAgeRange}
                  onChange={(e) => setFilterAgeRange(e.target.value)}
                >
                  {AGE_RANGE_OPTIONS.map((opt) => (
                    <option value={opt.value} key={opt.value || 'any'}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </details>

          <div className="stack">
            <p className="small muted" role="status">
              {`${list.length} ${list.length === 1 ? BRAND_COPY.creatorSingular : BRAND_COPY.creatorPlural}`}
            </p>

            {list.length === 0 ? (
              savedOnly && activeFilterCount === 0 ? (
                renderOnboardingEmptyCard(
                  t('brand.sub.saved_creators'),
                  BRAND_COPY.emptySavedCreatorsBody
                )
              ) : (
                <EmptyState
                  title={savedOnly ? t('brand.sub.saved_creators') : t('brand.find.title')}
                  body={t('brand.find.empty')}
                  actionLabel={activeFilterCount > 0 ? t('brand.find.clear_filters') : undefined}
                  onAction={activeFilterCount > 0 ? clearAllFilters : undefined}
                />
              )
            ) : (
              <div className="grid2">
                {list.map((cr) => {
                  const reasons = buildCreatorFitReasons(cr, selectedInviteCamp);
                  const alreadyInv = inviteCampId
                    ? isCreatorAlreadyInvitedOrBooked(inviteCampId, cr.creator_id)
                    : false;
                  return (
                    <article className="ccard" key={cr.creator_id}>
                      <div className="between" style={{ alignItems: 'flex-start' }}>
                        <div className="row">
                          <UserAvatar name={cr.short_name} size="md" tone="creator" ringed />
                          <div>
                            <button
                              type="button"
                              className="linkish strong"
                              style={{ textDecoration: 'none', textAlign: 'left', fontSize: 15.5 }}
                              onClick={() =>
                                onNavigateHash(
                                  `#/creator/${cr.creator_id}${inviteCampId ? `?c=${inviteCampId}` : ''}`
                                )
                              }
                            >
                              {cr.short_name}
                            </button>
                            <div className="tiny muted">
                              {`${humanizeToken(cr.country)} · ${humanizeToken(cr.skill_level)}${cr.completed_campaigns_count ? ` · ${cr.completed_campaigns_count} ${BRAND_COPY.completedUnit}` : ''}`}
                            </div>
                          </div>
                        </div>

                        <span className="tag sky">
                          <CanopyIcon name="shield" size={12} />
                          <span>{t('brand.find.reviewed_badge')}</span>
                        </span>
                      </div>

                      <div className="row wrap">
                        {cr.starting_fee_minor && (
                          <span className="tag gold">
                            {`${BRAND_COPY.fromLabel} ${formatMoneyMinor(cr.starting_fee_minor, ws.currency)}`}
                          </span>
                        )}
                        {cr.turnaround_days && (
                          <span className="tag">
                            {`~${cr.turnaround_days}d ${BRAND_COPY.turnaroundLabel}`}
                          </span>
                        )}
                        <span className={`tag ${cr.availability === 'available' ? 'sky' : ''}`}>
                          {cr.availability === 'available'
                            ? BRAND_COPY.availableNow
                            : humanizeToken(cr.availability)}
                        </span>
                        {(cr.has_demo || cr.portfolio.length > 0) && (
                          <span className="tag">{BRAND_COPY.demoAvailableTag}</span>
                        )}
                      </div>

                      {reasons.length > 0 && (
                        <div className="reasons">
                          <span className="tiny strong">
                            {`${BRAND_COPY.whyFitHeading} · ${BRAND_COPY.fromProfileInfo}`}
                          </span>
                          <ul className="ticks small">
                            {reasons.map((r) => (
                              <li key={r}>{r}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="chips">
                        {cr.niches.slice(0, 3).map((n) => (
                          <span className="tag" key={n}>
                            {n}
                          </span>
                        ))}
                        {(cr.equipment ?? []).slice(0, 2).map((eq) => (
                          <span className="tag" key={eq}>
                            {eq}
                          </span>
                        ))}
                        {(cr.formats ?? []).slice(0, 2).map((f) => (
                          <span className="tag sky" key={f}>
                            {humanizeToken(f)}
                          </span>
                        ))}
                      </div>

                      {cr.portfolio.length > 0 && (
                        <div
                          className="port"
                          style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}
                        >
                          {cr.portfolio.slice(0, 3).map((p) => {
                            const pRaw = p as Record<string, unknown>;
                            const pMediaUrl = typeof pRaw.media_url === 'string' && pRaw.media_url ? pRaw.media_url : null;
                            const pAspect = typeof pRaw.aspect_ratio === 'string' && pRaw.aspect_ratio ? pRaw.aspect_ratio : null;
                            const pKind = String(p.format || '').toLowerCase().includes('photo') || String(p.format || '').toLowerCase().includes('image') ? 'image' : 'video';
                            return (
                            <PortfolioThumb
                              key={p.id}
                              title={p.title}
                              durationSeconds={p.duration_seconds}
                              seed={p.id}
                              mediaUrl={pMediaUrl}
                              mediaKind={pKind}
                              aspectRatio={pAspect}
                              mini
                            />
                            );
                          })}
                        </div>
                      )}

                      <p className="small ink2 clamp">{cr.bio}</p>

                      <div className="row wrap" style={{ marginTop: 'auto' }}>
                        {inviteCampId && (
                          <button
                            type="button"
                            className="btn primary sm"
                            disabled={alreadyInv}
                            onClick={() =>
                              runAction(async () => {
                                await inviteCreatorToCampaign(
                                  workspaceId,
                                  inviteCampId,
                                  cr.creator_id
                                );
                                onBanner(t('brand.find.invited_notice'));
                                await onRefresh();
                              })
                            }
                          >
                            {alreadyInv
                              ? BRAND_COPY.alreadyInvitedBadge
                              : t('brand.find.invite_btn')}
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn ghost sm"
                          onClick={() =>
                            runAction(async () => {
                              await toggleSaveCreator(workspaceId, cr.creator_id);
                              await onRefresh();
                            })
                          }
                        >
                          <CanopyIcon name="bookmark" size={13} />
                          <span>
                            {cr.saved ? t('brand.find.saved_btn') : t('brand.find.save_btn')}
                          </span>
                        </button>
                        <button
                          type="button"
                          className="btn ghost sm"
                          onClick={() =>
                            onNavigateHash(
                              `#/creator/${cr.creator_id}${inviteCampId ? `?c=${inviteCampId}` : ''}`
                            )
                          }
                        >
                          {t('brand.find.view_profile')}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  // ============================================================================
  // CONTENT / ASSETS (`#/b/assets`, `corrections_v3` Sections 5 & 8)
  // Clean Test parity, color-coded .tag.usage-term pills, NO visibility column
  // ============================================================================
  if (cleanRoute === '/b/assets') {
    const pendingPreviewJobs = bootstrap.jobs.filter(
      (j) =>
        !isDeliverableUnlocked(j) &&
        (j.status === 'submitted_for_review' ||
          j.status === 'approved' ||
          (j.submissions && j.submissions.length > 0))
    );

    return (
      <section className="stack">
        <div className="page-head">
          <div>
            <h1>{t('brand.assets.title')}</h1>
            <p className="muted small">{t('results.disclaimer')}</p>
          </div>
        </div>

        {/* Unapproved / Milestone 3 Unpaid Watermarked Preview Queue */}
        {pendingPreviewJobs.length > 0 && (
          <section className="stack sm">
            <h2 className="h3">{BRAND_COPY.contentPendingHeading}</h2>
            <div className="grid2">
              {pendingPreviewJobs.map((j) => (
                <article className="card raised stack sm" key={j.job_id}>
                  <div
                    className="video-ph"
                    style={{ maxHeight: 190, position: 'relative', overflow: 'hidden' }}
                  >
                    {renderWatermarkedPreviewOverlay()}
                    <span className="wm-badge" style={{ zIndex: 3 }}>
                      {BRAND_COPY.watermarkOverlayLabel}
                    </span>
                    <CanopyIcon name="play" size={28} />
                    <strong>{j.campaign_title}</strong>
                    <span className="tiny">
                      {`${BRAND_COPY.previewClipLabel} (0:00 - 0:0${j.preview_clip_duration_sec ?? 3})`}
                    </span>
                  </div>
                  <div className="between">
                    <div>
                      <strong className="small block">{j.creator_name}</strong>
                      <span className="tiny muted">{BRAND_COPY.fullFileLockedNote}</span>
                    </div>
                    <button
                      type="button"
                      className="btn primary sm"
                      onClick={() => onNavigateHash(`#/b/review/${j.job_id}`)}
                    >
                      {t('brand.camps.review_cut')}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Approved Master Assets & Color-Coded Usage Terms */}
        <section className="stack sm">
          <h2 className="h3">{BRAND_COPY.contentApprovedHeading}</h2>
          {bootstrap.assets.length === 0 ? (
            renderOnboardingEmptyCard(t('brand.assets.title'), t('brand.assets.empty'))
          ) : (
            <div className="card raised">
              <div className="tbl-wrap flat">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>{BRAND_COPY.colAsset}</th>
                      <th>{BRAND_COPY.colCampaign}</th>
                      <th>{BRAND_COPY.colUsageTerms}</th>
                      <th>{BRAND_COPY.colPerformance}</th>
                      <th>{BRAND_COPY.colActions}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bootstrap.assets.map((as) => {
                      const rawAsset = as as unknown as Record<string, unknown>;
                      const matchingJob = bootstrap.jobs.find(
                        (j) =>
                          (typeof rawAsset.job_id === 'string' && j.job_id === rawAsset.job_id) ||
                          (j.campaign_id === as.campaign_id && j.creator_name === as.creator_name)
                      );
                      const assetUnlocked = isDeliverableUnlocked(matchingJob ?? null, rawAsset);
                      return (
                      <tr key={as.asset_id}>
                        <td>
                          <strong className="small block">{as.filename}</strong>
                          <span className="tiny muted">
                            {`${as.creator_name} · ${as.hook_variant ?? as.format}`}
                          </span>
                          {!assetUnlocked && (
                            <div style={{ marginTop: 4 }}>
                              <span className="tag">{BRAND_COPY.watermarkOverlayLabel}</span>
                            </div>
                          )}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="linkish small"
                            style={{ textDecoration: 'none', textAlign: 'left' }}
                            onClick={() => onNavigateHash(`#/b/c/${as.campaign_id}`)}
                          >
                            {as.campaign_title}
                          </button>
                        </td>
                        <td>
                          <div className="row wrap" style={{ gap: 6 }}>
                            {as.agreements.length > 0 ? (
                              as.agreements.map((ag) => (
                                <span className="tag usage-term" key={ag.id}>
                                  {`${ag.rights.map(humanizeToken).join(', ')} · ${humanizeToken(ag.term)}`}
                                </span>
                              ))
                            ) : (
                              <span className="tag usage-term">{humanizeToken('12m')}</span>
                            )}
                          </div>
                        </td>
                        <td>
                          {(() => {
                            const m = resolveStandardVideoMetrics(as, resultsData?.publications ?? []);
                            return (
                              <div className="row wrap" style={{ gap: 6 }}>
                                <span className="tag sky num">{`${BRAND_COPY.videoColViews}: ${m.views.toLocaleString()}`}</span>
                                <span className="tag num">
                                  {`${BRAND_COPY.videoColFirstHook}: ${m.firstHookPct !== null ? `${m.firstHookPct}%` : '-'}`}
                                </span>
                                <span className="tag num">
                                  {`${BRAND_COPY.videoColSecondHook}: ${m.secondHookPct !== null ? `${m.secondHookPct}%` : '-'}`}
                                </span>
                              </div>
                            );
                          })()}
                        </td>
                        <td>
                          <div className="stack sm" style={{ gap: 6 }}>
                            {assetUnlocked ? (
                              <div className="row wrap" style={{ gap: 6 }}>
                                <button
                                  type="button"
                                  className="btn sm"
                                  onClick={() => onBanner(BRAND_COPY.downloadUnlockedNote)}
                                >
                                  <CanopyIcon name="up" size={13} />
                                  <span>{BRAND_COPY.downloadMasterBtn}</span>
                                </button>
                              </div>
                            ) : (
                              <div className="note info tiny">
                                <CanopyIcon name="lock" size={13} />
                                <span>{BRAND_COPY.fullFileLockedNote}</span>
                              </div>
                            )}
                            <div className="row wrap" style={{ gap: 6 }}>
                              <select
                                className="inp"
                                style={{ maxWidth: 120, padding: '5px 8px', fontSize: 12 }}
                                value={extTerm}
                                onChange={(e) => setExtTerm(e.target.value)}
                              >
                                {RIGHTS_TERM_OPTIONS.filter((o) => o.value !== '3m').map((opt) => (
                                  <option value={opt.value} key={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                className="btn primary sm"
                                onClick={() =>
                                  runAction(async () => {
                                    await extendAssetRights(workspaceId, as.asset_id, {
                                      rights: ['organic_social', 'paid_social'],
                                      term: extTerm,
                                      fee_minor: extFeeEur * 100,
                                    });
                                    onBanner(t('brand.assets.extended_notice'));
                                    await onRefresh();
                                  })
                                }
                              >
                                {`${t('brand.assets.extend_btn')} (${formatMoneyMinor(extFeeEur * 100, ws.currency)})`}
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </section>
    );
  }

  // ============================================================================
  // SHIPPING & STAGE 2 PICKUP / DHL QUOTE (`#/b/shipping`, `corrections_v3` Sections 3 & 8)
  // ============================================================================
  if (cleanRoute === '/b/shipping') {
    const coreStages: ReadonlyArray<{ key: string; label: string; tone: 'gold' | 'blue' | 'green' }> = [
      { key: 'awaiting_shipping', label: BRAND_COPY.shipStatusAwaiting, tone: 'gold' },
      { key: 'shipping', label: BRAND_COPY.shipStatusShipping, tone: 'blue' },
      { key: 'shipped', label: BRAND_COPY.shipStatusShipped, tone: 'blue' },
      { key: 'delivered', label: BRAND_COPY.shipStatusDelivered, tone: 'green' },
    ];

    const stage2EligibleCampaigns = bootstrap.campaigns.filter((c) => {
      if (!c.requires_shipping) return false;
      return bootstrap.jobs.some((j) => j.campaign_id === c.id);
    });

    return (
      <section className="stack">
        <h2>{t('shipping.title')}</h2>
        <div className="note info">
          <CanopyIcon name="shield" size={16} />
          <span>{t('shipping.privacy_notice')}</span>
        </div>

        <div className="row wrap">
          {coreStages.map((st) => (
            <StatusPill
              status={st.key}
              labelOverride={st.label}
              toneOverride={st.tone}
              key={st.key}
            />
          ))}
        </div>

        {/* Stage 2 Pickup Forms for Selected-Creator Shipping Campaigns */}
        {stage2EligibleCampaigns.length > 0 && (
          <div className="stack">
            {stage2EligibleCampaigns.map((camp) => {
              const relatedTask = bootstrap.shipping_tasks.find(
                (tItem) => tItem.campaign_id === camp.id
              );
              const quoteMinor =
                relatedTask?.shipping_dhl_quote_minor ??
                relatedTask?.quoted_cost_minor ??
                camp.shipping_dhl_quote_minor ??
                0;
              return renderStage2PickupCard(camp, quoteMinor);
            })}
          </div>
        )}

        {bootstrap.shipping_tasks.length === 0 ? (
          <EmptyState title={t('shipping.title')} body={t('shipping.privacy_notice')} />
        ) : (
          <div className="card raised">
            <div className="tbl-wrap flat">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>{t('campaigns.title_label')}</th>
                    <th>{t('shipping.col_carrier')}</th>
                    <th>{t('shipping.col_tracking')}</th>
                    <th>{BRAND_COPY.shipDhlQuoteLabel}</th>
                    <th>{t('shipping.col_status')}</th>
                  </tr>
                </thead>
                <tbody>
                  {bootstrap.shipping_tasks.map((s) => {
                    const normStatus = normalizeBrandShippingStatus(s.status);
                    const quoteVal =
                      s.shipping_dhl_quote_minor && s.shipping_dhl_quote_minor > 0
                        ? s.shipping_dhl_quote_minor
                        : s.quoted_cost_minor;
                    return (
                      <tr key={s.task_id}>
                        <td>
                          <div className="stack sm" style={{ gap: 2 }}>
                            <strong>{`${s.campaign_title} (${s.creator_name})`}</strong>
                            {s.brand_issue_notified && s.issue_reason && (
                              <span className="tiny muted">
                                {`${BRAND_COPY.shipIssueReported}: ${s.issue_reason}`}
                              </span>
                            )}
                          </div>
                        </td>
                        <td>{s.carrier ?? '-'}</td>
                        <td className="num">
                          {s.tracking_number ? (
                            s.tracking_url ? (
                              <a
                                href={s.tracking_url}
                                target="_blank"
                                rel="noreferrer"
                                className="linkish"
                              >
                                {s.tracking_number}
                              </a>
                            ) : (
                              s.tracking_number
                            )
                          ) : (
                            '-'
                          )}
                        </td>
                        <td className="num">
                          {quoteVal !== null && quoteVal !== undefined && quoteVal > 0
                            ? formatMoneyMinor(quoteVal, s.currency)
                            : BRAND_COPY.shipDhlQuotePending}
                        </td>
                        <td>
                          <StatusPill
                            status={s.status}
                            labelOverride={normStatus.label}
                            toneOverride={normStatus.tone}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    );
  }

  // ============================================================================
  // MESSAGES (`#/b/messages`, correction_v4)
  // Clickable header bar, multi-language on-demand translation (6 langs) with Show original/translation toggle,
  // VoiceTextArea with mic prompt, and unified CanopyFileUploader ("Attach file"). Zero broken Write-in-my-language toggle.
  // ============================================================================
  if (cleanRoute === '/b/messages') {
    const activeThread =
      bootstrap.threads.find((th) => th.thread_id === selectedThreadId) ??
      bootstrap.threads[0] ??
      null;
    const activeJob = activeThread?.job_id
      ? bootstrap.jobs.find((j) => j.job_id === activeThread.job_id) ?? null
      : null;
    const activeCreator = activeThread
      ? bootstrap.creators_directory.find(
          (cr) =>
            (activeJob?.creator_id && cr.creator_id === activeJob.creator_id) ||
            cr.short_name.toLowerCase() === activeThread.counterpart_name.toLowerCase()
        ) ?? null
      : null;
    const campaignHref = activeThread?.campaign_id
      ? `#/b/c/${activeThread.campaign_id}`
      : activeJob?.campaign_id
        ? `#/b/c/${activeJob.campaign_id}`
        : '#/b/campaigns';
    const creatorHref = activeCreator ? `#/creator/${activeCreator.creator_id}` : '#/b/find';
    const activeTargetLangLabel =
      TRANSLATE_LOCALE_OPTIONS.find((o) => o.value === translateTargetLocale)?.label ??
      translateTargetLocale.toUpperCase();

    return (
      <section className="stack">
        <div className="page-head">
          <div>
            <h2>{t('creator.messages.title')}</h2>
            <p className="muted small">{t('creator.messages.mask_notice')}</p>
          </div>
        </div>

        {bootstrap.threads.length === 0 ? (
          <EmptyState
            title={t('creator.messages.title')}
            body={t('messages.locked_hint')}
          />
        ) : (
          <div className="chat-3">
            <div className="threads">
              {bootstrap.threads.map((th) => (
                <button
                  type="button"
                  key={th.thread_id}
                  className={`thread-btn ${activeThread?.thread_id === th.thread_id ? 'on' : ''}`}
                  onClick={() => setSelectedThreadId(th.thread_id)}
                >
                  <div className="row" style={{ gap: 8 }}>
                    <UserAvatar name={th.counterpart_name} size="sm" tone="creator" />
                    <span className="clamp1">{th.counterpart_name}</span>
                  </div>
                  <span className="tiny muted clamp1">{th.subject_title}</span>
                  <span className="tiny muted">
                    {th.kind === 'staff_relay'
                      ? t('creator.messages.kind_relay')
                      : t('creator.messages.kind_job')}
                  </span>
                </button>
              ))}
            </div>

            <div className="msgs">
              {/* Clickable Top Conversation Header Bar: Campaign, Creator, Ask Dynamisia + Target Translate Language */}
              {activeThread && (
                <div
                  className="between wrap"
                  style={{
                    padding: '10px 14px',
                    borderBottom: '1px solid var(--line)',
                    background: 'rgba(255, 255, 255, 0.55)',
                    gap: 8,
                    flex: '0 0 auto',
                  }}
                >
                  <div className="row wrap" style={{ gap: 8 }}>
                    <button
                      type="button"
                      className="btn sm"
                      onClick={() => onNavigateHash(campaignHref)}
                    >
                      <CanopyIcon name="camp" size={13} />
                      <span>{`${BRAND_COPY.msgLinkCampaign}: ${activeThread.subject_title}`}</span>
                    </button>
                    <button
                      type="button"
                      className="btn sm"
                      onClick={() => onNavigateHash(creatorHref)}
                    >
                      <CanopyIcon name="user" size={13} />
                      <span>{`${BRAND_COPY.msgLinkCreator}: ${activeThread.counterpart_name}`}</span>
                    </button>
                    <button
                      type="button"
                      className="btn ai sm"
                      onClick={() => {
                        if (onOpenAskDyna) {
                          onOpenAskDyna();
                        } else {
                          runAction(async () => {
                            const out = await openBrandAskDynamisia(
                              workspaceId,
                              `${BRAND_COPY.msgAskHelp}: ${activeThread.subject_title}`
                            );
                            setSelectedThreadId(out.thread_id);
                            await onRefresh();
                          });
                        }
                      }}
                    >
                      <CanopyIcon name="spark" size={13} />
                      <span>{BRAND_COPY.msgAskHelp}</span>
                    </button>
                  </div>
                  <div className="row" style={{ gap: 6 }}>
                    <label htmlFor="msg-tr-lang" className="tiny muted">
                      {t('v4.msg.translate_to')}
                    </label>
                    <select
                      id="msg-tr-lang"
                      className="inp"
                      style={{ width: 'auto', padding: '4px 8px', fontSize: 12 }}
                      value={translateTargetLocale}
                      onChange={(e) => {
                        setTranslateTargetLocale(e.target.value);
                        setTranslateErrMap({});
                      }}
                    >
                      {TRANSLATE_LOCALE_OPTIONS.map((opt) => (
                        <option value={opt.value} key={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <MessageThreadList
                threadKey={activeThread?.thread_id ?? 'empty'}
                itemCount={activeThread?.messages.length ?? 0}
                jumpLabel={t('v5.msg.jump_latest')}
              >
                {(activeThread?.messages ?? []).map((m) => {
                  const isCreatorSender = m.sender_role === 'creator';
                  const transEntry = translatedMap[m.id];
                  const hasTrans = Boolean(transEntry);
                  const matchesCurrentTarget = transEntry?.lang === translateTargetLocale;
                  const showingOrig = Boolean(showOrigMap[m.id]);
                  const msgErr = translateErrMap[m.id];
                  const isTranslating = translatingMsgId === m.id;
                  const parsed = parseMessageBodyAndAttachments(m.body);
                  const textToTranslate = parsed.cleanBody || m.body;

                  const handleTranslateMsg = async () => {
                    setTranslatingMsgId(m.id);
                    setTranslateErrMap((prev) => ({ ...prev, [m.id]: null }));
                    postBrandTelemetryEvent({
                      user_id: session.user_id,
                      workspace_id: workspaceId,
                      event_name: 'brand_message_translate',
                      route: cleanRoute,
                      target_element: `translate_msg_${translateTargetLocale}`,
                    });
                    try {
                      const shortFallback = translateShortGreetingFallback(
                        textToTranslate,
                        translateTargetLocale
                      );
                      let translatedText = '';
                      let targetLabel = activeTargetLangLabel;
                      try {
                        const tr = await translateMessage(textToTranslate, translateTargetLocale);
                        translatedText = (tr?.translated_text || '').trim();
                        if (tr?.target_lang_label) targetLabel = tr.target_lang_label;
                      } catch {
                        // Fall back to short-greeting dictionary if API failed on short token
                      }
                      // If backend skipped short greeting (e.g. returned identical "Hi" for Portuguese), apply reliable greeting translation
                      if (
                        shortFallback &&
                        (!translatedText ||
                          translatedText.toLowerCase() === textToTranslate.trim().toLowerCase())
                      ) {
                        translatedText = shortFallback;
                      }
                      if (!translatedText) {
                        throw new Error(t('v5.msg.translate_error'));
                      }
                      setTranslatedMap((prev) => ({
                        ...prev,
                        [m.id]: {
                          text: translatedText,
                          lang: translateTargetLocale,
                          langLabel: targetLabel,
                        },
                      }));
                      setShowOrigMap((prev) => ({ ...prev, [m.id]: false }));
                    } catch {
                      setTranslateErrMap((prev) => ({
                        ...prev,
                        [m.id]: t('v5.msg.translate_error'),
                      }));
                    } finally {
                      setTranslatingMsgId(null);
                    }
                  };

                  return (
                    <div
                      className={`bub ${m.is_me ? 'me' : 'them'} ${isCreatorSender ? 'creator-bub' : 'brand-bub'}`}
                      key={m.id}
                    >
                      <div className="between wrap" style={{ gap: 6 }}>
                        <div className="row" style={{ gap: 8 }}>
                          <UserAvatar
                            name={m.sender_name}
                            size="sm"
                            tone={isCreatorSender ? 'creator' : 'brand'}
                          />
                          <span className="by">{m.sender_name}</span>
                        </div>
                        <div className="row wrap" style={{ gap: 6 }}>
                          {(!hasTrans || !matchesCurrentTarget) && (
                            <button
                              type="button"
                              className="btn sm"
                              disabled={isTranslating}
                              style={{ padding: '2px 8px', fontSize: 11 }}
                              onClick={() => void handleTranslateMsg()}
                            >
                              <CanopyIcon name="globe" size={11} />
                              <span>
                                {isTranslating
                                  ? BRAND_COPY.msgTranslatingLabel
                                  : `${t('brand.msg.translate_btn')} (${activeTargetLangLabel})`}
                              </span>
                            </button>
                          )}
                          {hasTrans && (
                            <button
                              type="button"
                              className="btn ghost sm"
                              style={{ padding: '2px 8px', fontSize: 11 }}
                              onClick={() =>
                                setShowOrigMap((prev) => ({ ...prev, [m.id]: !prev[m.id] }))
                              }
                            >
                              <span>
                                {showingOrig
                                  ? t('messages.show_translated')
                                  : t('v4.msg.show_original')}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                      {parsed.cleanBody && (
                        <div style={{ whiteSpace: 'pre-line' }}>{parsed.cleanBody}</div>
                      )}
                      {parsed.attachments.length > 0 && (
                        <div className="row wrap" style={{ gap: 8, marginTop: 4 }}>
                          {parsed.attachments.map((att, attIdx) => {
                            const localPrev = sentAttachPreviews[att.filename];
                            return (
                              <CompactAttachmentChip
                                key={`${m.id}-att-${attIdx}-${att.filename}`}
                                filename={att.filename}
                                url={att.url ?? localPrev?.url}
                                mimeType={localPrev?.mimeType}
                                sizeLabel={localPrev?.sizeLabel}
                              />
                            );
                          })}
                        </div>
                      )}
                      {msgErr && (
                        <div
                          className="note bad tiny"
                          role="alert"
                          style={{ padding: '6px 10px', marginTop: 4 }}
                        >
                          <CanopyIcon name="info" size={13} />
                          <span>{msgErr}</span>
                        </div>
                      )}
                      {hasTrans && !showingOrig && transEntry && (
                        <div className="trans-box">
                          <div className="tiny muted strong">
                            {`${t('messages.translated_by_dyna')} · ${BRAND_COPY.msgTranslatedPrefix} ${transEntry.langLabel}`}
                          </div>
                          <div>{transEntry.text}</div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </MessageThreadList>

              {activeThread && !activeThread.is_locked && (
                <form
                  className="stack sm"
                  style={{
                    padding: '8px 12px 12px',
                    borderTop: '1px solid var(--line)',
                    flex: '0 0 auto',
                  }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const textPart = draftMsg.trim();
                    const attachName = msgAttachMeta?.name || msgAttachFile;
                    const attachPart = attachName
                      ? `[${BRAND_COPY.msgAttachedPrefix} ${attachName}]`
                      : '';
                    const bodyToSend = [textPart, attachPart].filter(Boolean).join('\n');
                    if (!bodyToSend) return;
                    const pendingMeta = msgAttachMeta;
                    runAction(async () => {
                      const out = await sendBrandMessage(
                        workspaceId,
                        activeThread.thread_id,
                        bodyToSend
                      );
                      if (pendingMeta) {
                        setSentAttachPreviews((prev) => ({
                          ...prev,
                          [pendingMeta.name]: {
                            url: pendingMeta.url,
                            mimeType: pendingMeta.mimeType,
                            sizeLabel: pendingMeta.sizeLabel,
                          },
                        }));
                      }
                      setDraftMsg('');
                      setMsgAttachFile('');
                      setMsgAttachMeta(null);
                      if (out.was_masked) onBanner(t('creator.messages.masked_warning'));
                      await onRefresh();
                    });
                  }}
                >
                  <div className="tiny muted">{t('v4.msg.ugc_privacy_note')}</div>
                  <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
                    <CanopyFileUploader
                      compact
                      buttonLabel={t('v4.msg.attach_file')}
                      hint={BRAND_COPY.msgAttachHint}
                      selectedFileName={null}
                      onFilesSelected={(files) => {
                        const f = files[0];
                        if (f) {
                          const blobUrl = URL.createObjectURL(f);
                          setMsgAttachFile(f.name);
                          setMsgAttachMeta({
                            name: f.name,
                            url: blobUrl,
                            mimeType: f.type || 'application/octet-stream',
                            sizeLabel: formatCompactFileSize(f.size) || BRAND_COPY.msgPendingAttachmentLabel,
                          });
                        }
                      }}
                      onClear={() => {
                        setMsgAttachFile('');
                        setMsgAttachMeta(null);
                      }}
                    />
                    {(msgAttachMeta || msgAttachFile) && (
                      <div className="row" style={{ gap: 4 }}>
                        <CompactAttachmentChip
                          filename={msgAttachMeta?.name ?? msgAttachFile}
                          url={msgAttachMeta?.url}
                          mimeType={msgAttachMeta?.mimeType}
                          sizeLabel={msgAttachMeta?.sizeLabel || BRAND_COPY.msgPendingAttachmentLabel}
                        />
                        <button
                          type="button"
                          className="btn ghost sm"
                          aria-label={BRAND_COPY.removeLabel}
                          onClick={() => {
                            setMsgAttachFile('');
                            setMsgAttachMeta(null);
                          }}
                        >
                          <CanopyIcon name="x" size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="composer" style={{ padding: 0, borderTop: 0, background: 'transparent' }}>
                    <div style={{ flex: 1 }}>
                      <VoiceTextArea
                        rows={2}
                        placeholder={t('creator.messages.composer_placeholder')}
                        value={draftMsg}
                        onChange={setDraftMsg}
                      />
                    </div>
                    <button type="submit" className="btn primary sm">
                      <CanopyIcon name="msg" size={14} />
                      <span>{t('creator.messages.send')}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>

            <aside className="chat-side stack sm">
              <h4>{t('messages.side_panel_title')}</h4>
              {activeThread && (
                <>
                  <strong>{activeThread.subject_title}</strong>
                  <p className="small muted">{activeThread.counterpart_name}</p>
                  <StatusPill status={activeThread.context_status ?? 'active'} />
                </>
              )}
              <form
                className="stack sm"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!relayQuestion.trim()) return;
                  runAction(async () => {
                    const out = await openBrandAskDynamisia(workspaceId, relayQuestion);
                    setRelayQuestion('');
                    setSelectedThreadId(out.thread_id);
                    await onRefresh();
                  });
                }}
              >
                <strong className="small">{t('messages.ask_dynamisia')}</strong>
                <VoiceTextArea
                  rows={2}
                  placeholder={t('creator.opp.ask_relay_placeholder')}
                  value={relayQuestion}
                  onChange={setRelayQuestion}
                />
                <button type="submit" className="btn sm primary">
                  {t('creator.opp.send_question')}
                </button>
              </form>
            </aside>
          </div>
        )}
      </section>
    );
  }

  // ============================================================================
  // CENTRALIZED NOTIFICATION CENTER (`#/b/notifications`, `corrections_v3` Sections 2 & 9)
  // Priority-ordered categorized columns (.notif-columns)
  // ============================================================================
  if (cleanRoute === '/b/notifications') {
    type NotifDisplayItem = {
      id: string;
      title: string;
      body: string;
      createdAt?: string;
      unread: boolean;
      href: string;
    };
    const grouped: Record<NotifCategoryKey, NotifDisplayItem[]> = {
      campaigns: [],
      reviews: [],
      filming: [],
      deadlines: [],
      recommended: [],
      billing: [],
    };
    const seenIds = new Set([] as string[]);
    const seenSignatures = new Set([] as string[]);
    const seenColHrefs = new Set([] as string[]);

    const pushUniqueNotif = (
      cat: NotifCategoryKey,
      item: NotifDisplayItem,
      dedupeBySpecificHref = false
    ) => {
      const normTitle = item.title.trim().toLowerCase();
      const normBody = item.body.trim().toLowerCase();
      const normHref = item.href.trim().toLowerCase();
      const sig = `${cat}|${normTitle}|${normBody}|${normHref}`;
      const hrefKey = `${cat}|${normHref}`;
      if (seenIds.has(item.id) || seenSignatures.has(sig)) return;
      if (
        dedupeBySpecificHref &&
        normHref &&
        normHref !== '#/b/dash' &&
        normHref !== '#/b/campaigns' &&
        normHref !== '#/b/calendar' &&
        seenColHrefs.has(hrefKey)
      ) {
        return;
      }
      seenIds.add(item.id);
      seenSignatures.add(sig);
      if (normHref) seenColHrefs.add(hrefKey);
      grouped[cat].push(item);
    };

    for (const n of bootstrap.notifications) {
      const cat = categorizeBrandNotification(n);
      pushUniqueNotif(cat, {
        id: n.id,
        title: n.title,
        body: n.body,
        createdAt: n.created_at,
        unread: !n.read,
        href: n.deep_link ?? '#/b/dash',
      });
    }

    // Include actionable recommended actions migrated from Brand Home (deduplicated against live notifications)
    for (const rj of reviewJobs) {
      pushUniqueNotif(
        'recommended',
        {
          id: `rec-rev-${rj.job_id}`,
          title: `${t('brand.camps.review_cut')} · ${rj.creator_name}`,
          body: rj.campaign_title,
          unread: true,
          href: `#/b/review/${rj.job_id}`,
        },
        true
      );
    }
    for (const mj of jobsAwaitingM2) {
      pushUniqueNotif(
        'recommended',
        {
          id: `rec-m2-${mj.job_id}`,
          title: `${t('brand.apps.fund_m2_btn')} · ${mj.creator_name}`,
          body: mj.campaign_title,
          unread: true,
          href: mj.campaign_id ? `#/b/c/${mj.campaign_id}/payments` : '#/b/applications',
        },
        true
      );
    }
    for (const ap of actionableApps.slice(0, 4)) {
      pushUniqueNotif(
        'recommended',
        {
          id: `rec-app-${ap.id}`,
          title: `${t('brand.apps.select_btn')} · ${ap.creator_name}`,
          body: ap.campaign_title,
          unread: true,
          href: `#/b/c/${ap.campaign_id}/creators`,
        },
        true
      );
    }
    for (const dc of bootstrap.campaigns.filter((c) => c.status === 'draft').slice(0, 2)) {
      pushUniqueNotif(
        'recommended',
        {
          id: `rec-draft-${dc.id}`,
          title: BRAND_COPY.nextPublishDraft,
          body: dc.title,
          unread: false,
          href: `#/b/c/${dc.id}`,
        },
        true
      );
    }

    // Include active upcoming deadlines migrated from Brand Home (excluding completed events and duplicates)
    const nowMs = Date.now();
    const DAY_MS = 86_400_000;
    for (const ev of allCalEvents
      .filter((e) => {
        if (e.done) return false;
        const diffDays = (new Date(e.dateIso).getTime() - nowMs) / DAY_MS;
        return diffDays >= -1 && diffDays <= 14;
      })
      .slice(0, 6)) {
      pushUniqueNotif(
        'deadlines',
        {
          id: `dl-ev-${ev.id}`,
          title: ev.title,
          body: `${ev.subtitle} · ${formatFriendlyDate(ev.dateIso, 'card')}`,
          unread: true,
          href: ev.href,
        },
        true
      );
    }

    const notifCols: ReadonlyArray<{
      key: NotifCategoryKey;
      title: string;
      toneCls: string;
      icon: 'camp' | 'film' | 'box' | 'cal' | 'spark' | 'pay';
    }> = [
      { key: 'campaigns', title: BRAND_COPY.notifColCampaigns, toneCls: 'notif-col-blue', icon: 'camp' },
      { key: 'reviews', title: BRAND_COPY.notifColReviews, toneCls: 'notif-col-peach', icon: 'film' },
      { key: 'filming', title: BRAND_COPY.notifColFilming, toneCls: 'notif-col-green', icon: 'box' },
      { key: 'deadlines', title: BRAND_COPY.notifColDeadlines, toneCls: 'notif-col-red', icon: 'cal' },
      { key: 'recommended', title: BRAND_COPY.notifColRecommended, toneCls: 'notif-col-gold', icon: 'spark' },
      { key: 'billing', title: BRAND_COPY.notifColBilling, toneCls: 'notif-col-blue', icon: 'pay' },
    ];

    return (
      <section className="stack">
        <div className="page-head">
          <h2>{t('shell.notifications')}</h2>
          <div className="row wrap">
            <button
              type="button"
              className={`btn sm ${pushOn ? 'primary' : ''}`}
              onClick={() =>
                runAction(async () => {
                  const next = !pushOn;
                  await togglePushNotifications(next);
                  setPushOn(next);
                  onBanner(next ? t('notif.push_enabled') : t('notif.push_disabled'));
                })
              }
            >
              {pushOn ? t('notif.push_enabled') : t('notif.push_disabled')}
            </button>
            <button
              type="button"
              className="btn sm"
              onClick={() =>
                runAction(async () => {
                  await markAllNotificationsRead();
                  await onRefresh();
                })
              }
            >
              {t('shell.mark_all_read')}
            </button>
          </div>
        </div>

        <div className="notif-columns">
          {notifCols.map((col) => {
            const colItems = grouped[col.key];
            return (
              <section className={`card raised stack sm ${col.toneCls}`} key={col.key}>
                <div className="notif-col-head">
                  <div className="row" style={{ gap: 8 }}>
                    <CanopyIcon name={col.icon} size={15} />
                    <h3 className="h4">{col.title}</h3>
                  </div>
                  <span className="tag">{colItems.length}</span>
                </div>
                {colItems.length === 0 ? (
                  <p className="tiny muted">{BRAND_COPY.notifColEmpty}</p>
                ) : (
                  <div className="notif-list" style={{ padding: 0 }}>
                    {colItems.map((item) => (
                      <div className="notif-wrap" key={item.id}>
                        <NotificationRow
                          icon={col.icon}
                          title={item.title}
                          body={item.body}
                          createdAt={item.createdAt}
                          unread={item.unread}
                          onClick={() => onNavigateHash(item.href)}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </section>
    );
  }

  // ============================================================================
  // DEDICATED BRAND BRAIN VIEW (`#/b/brain`, correction_v4)
  // ============================================================================
  if (cleanRoute === '/b/brain') {
    return (
      <section className="stack">
        <div className="page-head">
          <div className="row">
            <BrandLogoSquare name={ws.name} size={44} />
            <div>
              <h1>{t('v4.brand.brain.title')}</h1>
              <p className="muted small">{t('v4.brand.brain.subtitle')}</p>
            </div>
          </div>
          <button
            type="button"
            className="btn sm"
            onClick={() => onNavigateHash('#/b/workspace')}
          >
            <CanopyIcon name="gear" size={14} />
            <span>{BRAND_COPY.brainBackWorkspaceBtn}</span>
          </button>
        </div>
        {renderBrandBrainSection()}
      </section>
    );
  }

  // ============================================================================
  // SETTINGS 1: BRAND PROFILE, SOCIAL HANDLES, POSITIONING & BRAND BRAIN (`#/b/workspace`, correction_v4)
  // ============================================================================
  if (cleanRoute === '/b/workspace') {
    const resolvedSocialPlatform =
      socialPlatform === 'Custom' ? socialCustomPlatform.trim() : socialPlatform;

    const resetSocialForm = () => {
      setSocialPlatform('Instagram');
      setSocialCustomPlatform('');
      setSocialHandle('');
      setSocialUrl('');
      setSocialNotes('');
      setEditingSocialIdx(null);
    };

    const handleSaveSocialHandle = () => {
      if (!resolvedSocialPlatform || !socialHandle.trim()) return;
      const entry: BrandSocialHandleItem = {
        id: editingSocialIdx !== null ? brandSocialHandles[editingSocialIdx]?.id : undefined,
        platform: resolvedSocialPlatform,
        handle: socialHandle.trim(),
        url: socialUrl.trim(),
        notes: socialNotes.trim(),
      };
      const nextList =
        editingSocialIdx !== null
          ? brandSocialHandles.map((item, idx) => (idx === editingSocialIdx ? entry : item))
          : [...brandSocialHandles, entry];
      runAction(async () => {
        await saveBrandSocialHandles(workspaceId, nextList);
        resetSocialForm();
        onBanner(BRAND_COPY.socialSavedNotice);
        await onRefresh();
      });
    };

    const handleStartEditSocial = (idx: number, item: BrandSocialHandleItem) => {
      const isPreset = SOCIAL_PLATFORM_OPTIONS.some(
        (opt) => opt.value !== 'Custom' && opt.value.toLowerCase() === item.platform.toLowerCase()
      );
      if (isPreset) {
        const matched = SOCIAL_PLATFORM_OPTIONS.find(
          (opt) => opt.value.toLowerCase() === item.platform.toLowerCase()
        );
        setSocialPlatform(matched?.value ?? 'Instagram');
        setSocialCustomPlatform('');
      } else {
        setSocialPlatform('Custom');
        setSocialCustomPlatform(item.platform);
      }
      setSocialHandle(item.handle);
      setSocialUrl(item.url ?? '');
      setSocialNotes(item.notes ?? '');
      setEditingSocialIdx(idx);
    };

    const handleRemoveSocial = (idx: number) => {
      const nextList = brandSocialHandles.filter((_, i) => i !== idx);
      runAction(async () => {
        await saveBrandSocialHandles(workspaceId, nextList);
        if (editingSocialIdx === idx) resetSocialForm();
        onBanner(BRAND_COPY.socialSavedNotice);
        await onRefresh();
      });
    };

    return (
      <section className="stack">
        <div className="page-head">
          <div className="row">
            <BrandLogoSquare name={ws.name} size={44} />
            <div>
              <h1>{t('brand.set.workspace_title')}</h1>
              <p className="muted small">{BRAND_COPY.profileCardSub}</p>
            </div>
          </div>
          <div className="row">
            <ProgressRing
              percent={profilePct}
              size={58}
              tone="brand"
              label={t('brand.dash.complete_profile')}
            />
            <span className={`tag ${profilePct === 100 ? 'sky' : 'peach'}`}>
              {profilePct === 100
                ? BRAND_COPY.profileCompleteTag
                : `${profileDoneCount} ${BRAND_COPY.ofWord} ${profileChecklistItems.length}`}
            </span>
          </div>
        </div>

        {profileDoneCount < profileChecklistItems.length && (
          <div className="card warm-card stack sm" style={{ maxWidth: 1120 }}>
            <ul className="checklist">
              {profileChecklistItems.map((item) => (
                <li key={item.label} className={item.ok ? 'ok' : ''}>
                  <span aria-hidden="true">{item.ok ? '✓' : '○'}</span>
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <form
          className="stack"
          style={{ maxWidth: 1120 }}
          onSubmit={(e) => {
            e.preventDefault();
            runAction(async () => {
              await updateBrandProfile(workspaceId, {
                workspace_name: bpName,
                industry: bpIndustry,
                currency: bpCurrency,
                website: bpWebsite,
                linkedin_url: bpLinkedin,
                description: bpDescription,
                positioning_statement: bpPositioning,
                tone_of_voice: bpTone,
                differentiator: bpDiff,
                guidelines: bpGuide,
              });
              onBanner(t('common.save'));
              await onRefresh();
            });
          }}
        >
          {/* 1. Identity & Multi-Currency Default */}
          <section className="card raised stack">
            <h2 className="h3">{BRAND_COPY.identityHeading}</h2>
            <div className="grid2">
              <div className="field">
                <label htmlFor="bp-name">{BRAND_COPY.workspaceNameLabel}</label>
                <input
                  id="bp-name"
                  className="inp"
                  value={bpName}
                  onChange={(e) => setBpName(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="bp-ind">{BRAND_COPY.workspaceIndustryLabel}</label>
                <input
                  id="bp-ind"
                  className="inp"
                  placeholder={BRAND_COPY.phNiche}
                  value={bpIndustry}
                  onChange={(e) => setBpIndustry(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="bp-web">{t('brand.set.website')}</label>
                <input
                  id="bp-web"
                  className="inp"
                  placeholder="https://yourbrand.com"
                  value={bpWebsite}
                  onChange={(e) => setBpWebsite(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="bp-curr">{BRAND_COPY.workspaceCurrencyLabel}</label>
                <select
                  id="bp-curr"
                  className="inp"
                  value={bpCurrency}
                  onChange={(e) => setBpCurrency(e.target.value as 'EUR' | 'USD' | 'GBP')}
                >
                  {CURRENCY_OPTIONS.map((opt) => (
                    <option value={opt.value} key={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* 2. Brand Social Media Handles (Instagram, TikTok, YouTube, LinkedIn, X, BlueSky, Pinterest, Custom) */}
          <section className="card raised stack">
            <div>
              <h2 className="h3">{t('v4.brand.socials.title')}</h2>
              <p className="small muted">{t('v4.brand.socials.subtitle')}</p>
            </div>
            <div className="field">
              <label htmlFor="bp-li">{BRAND_COPY.linkedinLabel}</label>
              <input
                id="bp-li"
                className="inp"
                placeholder="https://linkedin.com/company/yourbrand"
                value={bpLinkedin}
                onChange={(e) => setBpLinkedin(e.target.value)}
              />
            </div>

            {brandSocialHandles.length === 0 ? (
              <p className="small muted">{BRAND_COPY.socialEmptyNote}</p>
            ) : (
              <div className="stack sm">
                {brandSocialHandles.map((sh, idx) => (
                  <div className="well between wrap" key={sh.id || `${sh.platform}-${sh.handle}-${idx}`}>
                    <div className="stack sm" style={{ gap: 2, minWidth: 0, flex: 1 }}>
                      <div className="row wrap" style={{ gap: 8 }}>
                        <span className="tag sky">{sh.platform}</span>
                        <strong className="small">{sh.handle}</strong>
                        {sh.url && <span className="tiny muted clamp1">{sh.url}</span>}
                      </div>
                      {sh.notes && <span className="tiny ink2">{sh.notes}</span>}
                    </div>
                    <div className="row" style={{ gap: 6 }}>
                      <button
                        type="button"
                        className="btn sm"
                        onClick={() => handleStartEditSocial(idx, sh)}
                      >
                        {BRAND_COPY.socialEditBtn}
                      </button>
                      <button
                        type="button"
                        className="btn bad sm"
                        onClick={() => handleRemoveSocial(idx)}
                      >
                        {BRAND_COPY.removeLabel}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="well stack sm">
              <div className="grid3">
                <div className="field">
                  <label htmlFor="soc-plat">{BRAND_COPY.socialPlatformLabel}</label>
                  <select
                    id="soc-plat"
                    className="inp"
                    value={socialPlatform}
                    onChange={(e) => setSocialPlatform(e.target.value)}
                  >
                    {SOCIAL_PLATFORM_OPTIONS.map((opt) => (
                      <option value={opt.value} key={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                {socialPlatform === 'Custom' && (
                  <div className="field">
                    <label htmlFor="soc-custom-plat">{BRAND_COPY.socialCustomPlatformLabel}</label>
                    <input
                      id="soc-custom-plat"
                      className="inp"
                      placeholder={BRAND_COPY.phSocialCustomPlatform}
                      value={socialCustomPlatform}
                      onChange={(e) => setSocialCustomPlatform(e.target.value)}
                    />
                  </div>
                )}
                <div className="field">
                  <label htmlFor="soc-hand">{BRAND_COPY.socialHandleLabel}</label>
                  <input
                    id="soc-hand"
                    className="inp"
                    placeholder={BRAND_COPY.phSocialHandle}
                    value={socialHandle}
                    onChange={(e) => setSocialHandle(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="soc-url">{BRAND_COPY.socialUrlLabel}</label>
                  <input
                    id="soc-url"
                    className="inp"
                    type="url"
                    placeholder={BRAND_COPY.phSocialUrl}
                    value={socialUrl}
                    onChange={(e) => setSocialUrl(e.target.value)}
                  />
                </div>
              </div>
              <div className="field">
                <label htmlFor="soc-notes">{BRAND_COPY.socialNotesLabel}</label>
                <input
                  id="soc-notes"
                  className="inp"
                  placeholder={BRAND_COPY.phSocialNotes}
                  value={socialNotes}
                  onChange={(e) => setSocialNotes(e.target.value)}
                />
              </div>
              <div className="row wrap">
                <button
                  type="button"
                  className="btn primary sm"
                  disabled={!resolvedSocialPlatform || !socialHandle.trim()}
                  onClick={handleSaveSocialHandle}
                >
                  <CanopyIcon name="link" size={14} />
                  <span>
                    {editingSocialIdx !== null
                      ? BRAND_COPY.socialUpdateBtn
                      : BRAND_COPY.addSocialHandleBtn}
                  </span>
                </button>
                <button
                  type="button"
                  className="btn ai sm"
                  disabled={enrichmentBusy}
                  onClick={() =>
                    runAction(async () => {
                      let nextList = brandSocialHandles;
                      if (resolvedSocialPlatform && socialHandle.trim()) {
                        const entry: BrandSocialHandleItem = {
                          id:
                            editingSocialIdx !== null
                              ? brandSocialHandles[editingSocialIdx]?.id
                              : undefined,
                          platform: resolvedSocialPlatform,
                          handle: socialHandle.trim(),
                          url: socialUrl.trim(),
                          notes: socialNotes.trim(),
                        };
                        nextList =
                          editingSocialIdx !== null
                            ? brandSocialHandles.map((item, idx) =>
                                idx === editingSocialIdx ? entry : item
                              )
                            : [...brandSocialHandles, entry];
                        await saveBrandSocialHandles(workspaceId, nextList);
                        resetSocialForm();
                      }
                      await triggerPublicLinkEnrichment(nextList);
                    })
                  }
                >
                  <CanopyIcon name="spark" size={14} />
                  <span>
                    {enrichmentBusy
                      ? BRAND_COPY.brainEnrichingBtn
                      : BRAND_COPY.brainSaveEnrichBtn}
                  </span>
                </button>
                {editingSocialIdx !== null && (
                  <button
                    type="button"
                    className="btn ghost sm"
                    onClick={resetSocialForm}
                  >
                    {BRAND_COPY.socialCancelEditBtn}
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* 3. Positioning & Creator Guidelines */}
          <section className="card raised stack">
            <h2 className="h3">{BRAND_COPY.voiceHeading}</h2>
            <div className="grid2">
              <div className="field">
                <label htmlFor="bp-tone">{t('brand.set.tone')}</label>
                <input
                  id="bp-tone"
                  className="inp"
                  value={bpTone}
                  onChange={(e) => setBpTone(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="bp-diff">{t('brand.set.differentiator')}</label>
                <input
                  id="bp-diff"
                  className="inp"
                  value={bpDiff}
                  onChange={(e) => setBpDiff(e.target.value)}
                />
              </div>
            </div>
            <div className="field">
              <div className="between wrap" style={{ gap: 8 }}>
                <label htmlFor="bp-desc">{t('brand.set.positioning')}</label>
                <button
                  type="button"
                  className="btn ghost sm"
                  onClick={() => {
                    const draft =
                      enrichmentResult?.positioning_draft ||
                      buildAutoPositioningDraft(effectivePublicSummary);
                    if (draft) {
                      positioningUserEditedRef.current = false;
                      setBpPositioning(draft);
                      setBpDescription(draft);
                      onBanner('Positioning draft populated from Brand Brain.');
                    }
                  }}
                >
                  <CanopyIcon name="spark" size={13} />
                  <span>{BRAND_COPY.brainPositioningAutoBtn}</span>
                </button>
              </div>
              <VoiceTextArea
                id="bp-desc"
                rows={2}
                value={bpPositioning || bpDescription}
                onChange={(val) => {
                  positioningUserEditedRef.current = true;
                  setBpPositioning(val);
                  setBpDescription(val);
                }}
              />
            </div>
            <div className="field">
              <label htmlFor="bp-guide">{t('brand.set.guidelines')}</label>
              <VoiceTextArea id="bp-guide" rows={4} value={bpGuide} onChange={setBpGuide} />
            </div>
            <div>
              <button type="submit" className="btn primary">
                {t('common.save')}
              </button>
            </div>
          </section>
        </form>

        {/* 4. Brand Brain Structured Columns Workspace + MCP/Canva Connector */}
        {renderBrandBrainSection()}

        {/* 5. Multi-Workspace Isolation (Umbrella Account: Create Another Workspace) */}
        <form
          className="card stack sm"
          style={{ maxWidth: 960 }}
          onSubmit={(e) => {
            e.preventDefault();
            if (!newWsName.trim()) return;
            runAction(async () => {
              const created = await createWorkspace({
                name: newWsName.trim(),
                currency: newWsCurrency,
                industry: newWsIndustry.trim() || undefined,
              });
              setNewWsName('');
              setNewWsIndustry('');
              onBanner(t('v3.acct.ws_created'));
              onSwitchWorkspace(created.workspace_id);
              await onRefresh();
            });
          }}
        >
          <h2 className="h3">{BRAND_COPY.createWorkspaceHeading}</h2>
          <p className="small muted">{BRAND_COPY.createWorkspaceDesc}</p>
          <div className="grid3">
            <div className="field">
              <label htmlFor="nws-name">{t('v3.acct.ws_name')}</label>
              <input
                id="nws-name"
                className="inp"
                required
                placeholder={BRAND_COPY.phWorkspaceName}
                value={newWsName}
                onChange={(e) => setNewWsName(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="nws-curr">{t('v3.acct.ws_currency')}</label>
              <select
                id="nws-curr"
                className="inp"
                value={newWsCurrency}
                onChange={(e) => setNewWsCurrency(e.target.value as 'EUR' | 'USD' | 'GBP')}
              >
                {CURRENCY_OPTIONS.map((opt) => (
                  <option value={opt.value} key={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="nws-ind">{BRAND_COPY.workspaceIndustryLabel}</label>
              <input
                id="nws-ind"
                className="inp"
                placeholder={BRAND_COPY.phClientNiche}
                value={newWsIndustry}
                onChange={(e) => setNewWsIndustry(e.target.value)}
              />
            </div>
          </div>
          <div>
            <button type="submit" className="btn primary sm">
              <CanopyIcon name="building" size={14} />
              <span>{BRAND_COPY.createWorkspaceBtn}</span>
            </button>
          </div>
        </form>

        {/* Active Brand Workspace Deletion Restriction Notice */}
        <div className="note info" style={{ maxWidth: 960 }}>
          <CanopyIcon name="shield" size={16} />
          <span>{t('v3.acct.delete_disabled_brand')}</span>
        </div>
      </section>
    );
  }

  // ============================================================================
  // SETTINGS 2: UNIFIED GOALS, KPIs & BUDGETS (`#/b/goals`, `corrections_v3` Section 10)
  // ============================================================================
  if (cleanRoute === '/b/goals') {
    const perGoalBudgetMinor =
      bootstrap.goals.length > 0
        ? Math.round(bset.monthly_budget_minor / bootstrap.goals.length)
        : bset.monthly_budget_minor;

    return (
      <section className="stack">
        <div className="page-head">
          <div>
            <h1>{t('v3.brand.goals_merged_title')}</h1>
            <p>{BRAND_COPY.goalsSub}</p>
          </div>
        </div>

        <div className="note info">
          <CanopyIcon name="shield" size={16} />
          <span>{BRAND_COPY.goalsDisclaimer}</span>
        </div>

        {/* Unified Budget Allocation Summary & Inline Editor */}
        <section className="card raised stack sm">
          <div className="between">
            <h2 className="h3">{BRAND_COPY.goalsBudgetHeading}</h2>
            <span className="tag sky">{ws.currency}</span>
          </div>
          <div className="grid3">
            <KpiCard
              tone="blue"
              label={BRAND_COPY.kpiMonthlyBudget}
              value={formatMoneyMinor(bset.monthly_budget_minor, ws.currency)}
            />
            <KpiCard
              tone="blue"
              label={BRAND_COPY.kpiAllocated}
              value={formatMoneyMinor(ws.monthly_committed_minor, ws.currency)}
              detail={`${budgetPct}%`}
            />
            <KpiCard
              tone="blue"
              label={t('brand.dash.kpi_funding_held')}
              value={formatMoneyMinor(fundingTotals.held, ws.currency)}
              onClick={() => onNavigateHash('#/b/payments')}
            />
          </div>
          <div className="scorebar" role="progressbar" aria-valuenow={budgetPct} aria-valuemin={0} aria-valuemax={100}>
            <i style={{ width: `${budgetPct}%` }} />
          </div>
          <div className="row wrap" style={{ alignItems: 'flex-end' }}>
            <div className="field" style={{ maxWidth: 260 }}>
              <label htmlFor="goals-bud">{`${BRAND_COPY.goalsBudgetPerGoalLabel} (${ws.currency})`}</label>
              <input
                id="goals-bud"
                className="inp"
                type="number"
                min={150}
                value={bpBudgetEur}
                onChange={(e) => setBpBudgetEur(Math.max(150, Number(e.target.value)))}
              />
            </div>
            <button
              type="button"
              className="btn primary sm"
              onClick={() =>
                runAction(async () => {
                  await updateBrandProfile(workspaceId, {
                    monthly_budget_minor: bpBudgetEur * 100,
                    approval_workflow: bpWorkflow,
                  });
                  onBanner(t('common.save'));
                  await onRefresh();
                })
              }
            >
              {t('common.save')}
            </button>
          </div>
        </section>

        {/* Positioning banner (.pos-quote) */}
        <section className="card stack sm">
          <div className="between wrap" style={{ gap: 8 }}>
            <h2 className="h4">{t('brand.set.positioning')}</h2>
            <button
              type="button"
              className="btn ghost sm"
              onClick={() => {
                const draft =
                  enrichmentResult?.positioning_draft ||
                  buildAutoPositioningDraft(effectivePublicSummary);
                if (draft) {
                  positioningUserEditedRef.current = false;
                  setBpPositioning(draft);
                  onBanner('Positioning draft populated from Brand Brain.');
                }
              }}
            >
              <CanopyIcon name="spark" size={13} />
              <span>{BRAND_COPY.brainPositioningAutoBtn}</span>
            </button>
          </div>
          {bpPositioning.trim() && (
            <blockquote className="pos-quote">{bpPositioning}</blockquote>
          )}
          <div className="field">
            <label htmlFor="bp-pos">{t('brand.set.positioning')}</label>
            <VoiceTextArea
              id="bp-pos"
              rows={2}
              value={bpPositioning}
              onChange={(val) => {
                positioningUserEditedRef.current = true;
                setBpPositioning(val);
              }}
            />
          </div>
          <div>
            <button
              type="button"
              className="btn primary sm"
              onClick={() =>
                runAction(async () => {
                  await updateBrandProfile(workspaceId, {
                    positioning_statement: bpPositioning,
                  });
                  onBanner(t('common.save'));
                  await onRefresh();
                })
              }
            >
              {t('common.save')}
            </button>
          </div>
        </section>

        {/* Calm, Decluttered Brand KPIs & SMART Goals Grid */}
        <section className="stack sm">
          <h2 className="h3">{t('brand.dash.your_objectives')}</h2>
          {bootstrap.goals.length === 0 ? (
            <div className="card">
              <p className="small muted">{BRAND_COPY.goalsSub}</p>
            </div>
          ) : (
            <div className="grid2">
            {bootstrap.goals.map((g, idx) => {
              const currentValueNum =
                typeof g.current_value === 'number' ? g.current_value : g.baseline_value;
              const draftCurrentStr =
                goalCurrentDraft[g.id] !== undefined
                  ? goalCurrentDraft[g.id]
                  : String(currentValueNum);
              const draftStatus = goalStatusDraft[g.id] ?? g.status ?? 'active';
              const parsedDraftCurrent = Number(draftCurrentStr);
              const liveCurrent = Number.isFinite(parsedDraftCurrent)
                ? parsedDraftCurrent
                : currentValueNum;
              const goalWithLive = { ...g, current_value: liveCurrent };
              const st = evaluateSmartGoalStatus(goalWithLive);
              const pct = computeGoalProgressPct(goalWithLive);
              const checklist: BrandGoalChecklistItem[] = g.checklist ?? [];
              const doneTasksCount = checklist.filter((item) => item.done).length;
              const newTaskText = goalNewTaskDraft[g.id] ?? '';
              const defaultOwner =
                bootstrap.members[idx % Math.max(1, bootstrap.members.length)]?.display_name ??
                session.display_name;
              const assignedPerson = goalAssignedById[g.id] ?? defaultOwner;

              const persistChecklist = (nextChecklist: BrandGoalChecklistItem[]) =>
                runAction(async () => {
                  await updateBrandGoalChecklist(workspaceId, g.id, {
                    checklist: nextChecklist,
                    current_value: liveCurrent,
                    status: draftStatus,
                  });
                  onBanner(BRAND_COPY.goalProgressSaved);
                  await onRefresh();
                });

              return (
                <article className="card stack sm obj-card" key={g.id} style={{ padding: '14px 16px' }}>
                  <div className="between wrap" style={{ alignItems: 'flex-start', gap: 10 }}>
                    <div className="row" style={{ gap: 10 }}>
                      <ProgressRing percent={pct} size={48} tone="brand" label={g.title} />
                      <div className="stack sm" style={{ gap: 4 }}>
                        <h3 className="h4">{g.title}</h3>
                        <div className="row wrap" style={{ gap: 6 }}>
                          <StatusPill
                            status={draftStatus}
                            labelOverride={t(st.labelKey)}
                            toneOverride={st.tone}
                          />
                          <span className="tag">
                            {formatMoneyMinor(perGoalBudgetMinor, ws.currency)}
                          </span>
                          {checklist.length > 0 && (
                            <span className="tag">
                              {`${doneTasksCount}/${checklist.length} ${BRAND_COPY.goalTasksDoneSuffix}`}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="field" style={{ minWidth: 150 }}>
                      <label htmlFor={`ga-${g.id}`} className="tiny muted">
                        {BRAND_COPY.goalsAssignedLabel}
                      </label>
                      <select
                        id={`ga-${g.id}`}
                        className="inp"
                        style={{ padding: '4px 8px', fontSize: 12 }}
                        value={assignedPerson}
                        onChange={(e) =>
                          setGoalAssignedById((prev) => ({ ...prev, [g.id]: e.target.value }))
                        }
                      >
                        <option value={BRAND_COPY.goalsUnassigned}>
                          {BRAND_COPY.goalsUnassigned}
                        </option>
                        {bootstrap.members.map((m) => (
                          <option value={m.display_name} key={m.id}>
                            {`${m.display_name} (${humanizeToken(m.role)})`}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div
                    className="scorebar"
                    role="progressbar"
                    aria-valuenow={pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <i style={{ width: `${pct}%` }} />
                  </div>

                  {/* Baseline -> Current -> Target metrics + Editable Current Value & Status */}
                  <div className="grid4 small">
                    <div>
                      <span className="tiny muted block">{BRAND_COPY.kpiLabel}</span>
                      <strong>{g.kpi_name}</strong>
                    </div>
                    <div>
                      <span className="tiny muted block">{BRAND_COPY.goalBaselineMetricLabel}</span>
                      <strong className="num">{g.baseline_value}</strong>
                    </div>
                    <div>
                      <span className="tiny muted block">{BRAND_COPY.goalCurrentMetricLabel}</span>
                      <strong className="num">{`${liveCurrent} -> ${g.target_value}`}</strong>
                    </div>
                    <div>
                      <span className="tiny muted block">{BRAND_COPY.deadlineLabel}</span>
                      <strong>{formatFriendlyDate(g.deadline, 'detail')}</strong>
                    </div>
                  </div>

                  <div className="well row wrap" style={{ alignItems: 'flex-end', gap: 10 }}>
                    <div className="field" style={{ width: 150 }}>
                      <label htmlFor={`g-cur-${g.id}`} className="tiny muted">
                        {BRAND_COPY.goalCurrentMetricLabel}
                      </label>
                      <input
                        id={`g-cur-${g.id}`}
                        type="number"
                        step="any"
                        className="inp"
                        value={draftCurrentStr}
                        onChange={(e) =>
                          setGoalCurrentDraft((prev) => ({ ...prev, [g.id]: e.target.value }))
                        }
                      />
                    </div>
                    <div className="field" style={{ width: 160 }}>
                      <label htmlFor={`g-st-${g.id}`} className="tiny muted">
                        {BRAND_COPY.goalStatusLabel}
                      </label>
                      <select
                        id={`g-st-${g.id}`}
                        className="inp"
                        value={draftStatus}
                        onChange={(e) =>
                          setGoalStatusDraft((prev) => ({ ...prev, [g.id]: e.target.value }))
                        }
                      >
                        <option value="active">{BRAND_COPY.goalStatusActive}</option>
                        <option value="completed">{BRAND_COPY.goalStatusCompleted}</option>
                        <option value="archived">{BRAND_COPY.goalStatusArchived}</option>
                      </select>
                    </div>
                    <button
                      type="button"
                      className="btn primary sm"
                      onClick={() =>
                        runAction(async () => {
                          await updateBrandGoalChecklist(workspaceId, g.id, {
                            current_value: liveCurrent,
                            status: draftStatus,
                            checklist,
                          });
                          onBanner(BRAND_COPY.goalProgressSaved);
                          await onRefresh();
                        })
                      }
                    >
                      <CanopyIcon name="check" size={14} />
                      <span>{BRAND_COPY.goalUpdateProgressBtn}</span>
                    </button>
                  </div>

                  {/* Interactive Persisted Checklist */}
                  <div className="well stack sm">
                    <div className="between">
                      <strong className="small">{BRAND_COPY.goalChecklistHeading}</strong>
                      <span className="tiny muted num">
                        {`${doneTasksCount} / ${checklist.length}`}
                      </span>
                    </div>
                    {checklist.length === 0 ? (
                      <p className="tiny muted">{BRAND_COPY.goalChecklistEmpty}</p>
                    ) : (
                      <div className="stack sm" style={{ gap: 6 }}>
                        {checklist.map((task, tIdx) => (
                          <div
                            className="between"
                            key={task.id || `${g.id}-task-${tIdx}`}
                            style={{ gap: 8 }}
                          >
                            <label
                              className="row small"
                              style={{
                                cursor: 'pointer',
                                gap: 8,
                                textDecoration: task.done ? 'line-through' : 'none',
                                opacity: task.done ? 0.68 : 1,
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={Boolean(task.done)}
                                onChange={() => {
                                  const next = checklist.map((item, i) =>
                                    i === tIdx ? { ...item, done: !item.done } : item
                                  );
                                  persistChecklist(next);
                                }}
                              />
                              <span>{task.label}</span>
                            </label>
                            <button
                              type="button"
                              className="btn ghost sm"
                              aria-label={BRAND_COPY.removeLabel}
                              onClick={() => {
                                const next = checklist.filter((_, i) => i !== tIdx);
                                persistChecklist(next);
                              }}
                            >
                              <CanopyIcon name="x" size={13} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="row wrap" style={{ gap: 8 }}>
                      <input
                        className="inp"
                        style={{ flex: 1, minWidth: 200 }}
                        placeholder={BRAND_COPY.goalChecklistAddPlaceholder}
                        value={newTaskText}
                        onChange={(e) =>
                          setGoalNewTaskDraft((prev) => ({ ...prev, [g.id]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            const trimmed = newTaskText.trim();
                            if (!trimmed) return;
                            setGoalNewTaskDraft((prev) => ({ ...prev, [g.id]: '' }));
                            persistChecklist([...checklist, { label: trimmed, done: false }]);
                          }
                        }}
                      />
                      <button
                        type="button"
                        className="btn sm"
                        disabled={!newTaskText.trim()}
                        onClick={() => {
                          const trimmed = newTaskText.trim();
                          if (!trimmed) return;
                          setGoalNewTaskDraft((prev) => ({ ...prev, [g.id]: '' }));
                          persistChecklist([...checklist, { label: trimmed, done: false }]);
                        }}
                      >
                        {BRAND_COPY.goalChecklistAddBtn}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
            </div>
          )}
        </section>

        {/* Add SMART Objective form */}
        <form
          className="card raised stack sm"
          style={{ maxWidth: 760 }}
          onSubmit={(e) => {
            e.preventDefault();
            runAction(async () => {
              await createBrandGoal(workspaceId, {
                title: goalTitle,
                kpi_name: goalKpi.trim() || BRAND_COPY.kpiLabel,
                baseline_value: 0,
                target_value: goalTarget,
                deadline: goalDeadline,
              });
              setGoalTitle('');
              setGoalKpi('');
              await onRefresh();
            });
          }}
        >
          <h2 className="h3">{t('brand.set.add_goal')}</h2>
          <div className="field">
            <label htmlFor="g-title">{t('creator.goals.goal_label')}</label>
            <input
              id="g-title"
              className="inp"
              required
              placeholder={BRAND_COPY.phGoalTitle}
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
            />
          </div>
          <div className="grid3">
            <div className="field">
              <label htmlFor="g-kpi">{t('creator.goals.metric_label')}</label>
              <input
                id="g-kpi"
                className="inp"
                placeholder={BRAND_COPY.phGoalKpi}
                value={goalKpi}
                onChange={(e) => setGoalKpi(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="g-tgt">{t('creator.goals.target_label')}</label>
              <input
                id="g-tgt"
                className="inp"
                type="number"
                min={1}
                value={goalTarget}
                onChange={(e) => setGoalTarget(Math.max(1, Number(e.target.value)))}
              />
            </div>
            <div className="field">
              <label htmlFor="g-dl">{t('creator.goals.deadline_label')}</label>
              <input
                id="g-dl"
                className="inp"
                type="date"
                value={goalDeadline}
                onChange={(e) => setGoalDeadline(e.target.value)}
              />
            </div>
          </div>
          <div>
            <button type="submit" className="btn primary sm">
              {t('brand.set.add_goal')}
            </button>
          </div>
        </form>
      </section>
    );
  }

  // ============================================================================
  // SETTINGS 3: PEOPLE, AGENCIES & RBAC PERMISSION MATRIX (`#/b/people`, Section 10)
  // ============================================================================
  if (cleanRoute === '/b/people') {
    return (
      <section className="stack">
        <h2>{t('brand.set.people_title')}</h2>

        {/* Explicit RBAC Permission Matrix Card */}
        <section className="card raised stack sm">
          <h3 className="h4">{BRAND_COPY.rbacMatrixTitle}</h3>
          <div className="grid3">
            <div className="well stack sm">
              <div className="between">
                <strong>{BRAND_COPY.rbacOwnerTitle}</strong>
                <StatusPill status="approved" labelOverride={BRAND_COPY.rbacOwnerTitle} />
              </div>
              <p className="tiny ink2">{BRAND_COPY.rbacOwnerPerms}</p>
            </div>
            <div className="well stack sm">
              <div className="between">
                <strong>{BRAND_COPY.rbacAdminTitle}</strong>
                <span className="tag sky">{BRAND_COPY.rbacAdminTitle}</span>
              </div>
              <p className="tiny ink2">{BRAND_COPY.rbacAdminPerms}</p>
            </div>
            <div className="well stack sm">
              <div className="between">
                <strong>{BRAND_COPY.rbacManagerTitle}</strong>
                <span className="tag peach">{BRAND_COPY.rbacManagerTitle}</span>
              </div>
              <p className="tiny ink2">{BRAND_COPY.rbacManagerPerms}</p>
            </div>
          </div>
        </section>

        <div className="grid2">
          <div className="card raised stack sm">
            <h3>{t('brand.set.invite_member')}</h3>
            {bootstrap.members.map((m) => (
              <div className="well between small" key={m.id}>
                <div className="row" style={{ gap: 8 }}>
                  <UserAvatar name={m.display_name} size="sm" tone="brand" />
                  <div>
                    <strong className="block">{m.display_name}</strong>
                    <span className="tiny muted">{m.email}</span>
                  </div>
                </div>
                <span className="tag sky">{humanizeToken(m.role)}</span>
              </div>
            ))}
            <div className="row wrap">
              <input
                className="inp"
                style={{ flex: 1 }}
                type="email"
                placeholder={t('auth.login.email')}
                value={memEmail}
                onChange={(e) => setMemEmail(e.target.value)}
              />
              <select
                className="inp"
                style={{ maxWidth: 180 }}
                value={memRole}
                onChange={(e) => setMemRole(e.target.value)}
              >
                {ROLE_SELECT_OPTIONS.map((opt) => (
                  <option value={opt.value} key={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn primary sm"
                onClick={() =>
                  runAction(async () => {
                    await addWorkspaceMember(workspaceId, { email: memEmail, role: memRole });
                    setMemEmail('');
                    await onRefresh();
                  })
                }
              >
                <CanopyIcon name="users" size={14} />
                <span>{t('brand.set.invite_member')}</span>
              </button>
            </div>
          </div>

          <div className="card raised stack sm">
            <h3>{t('brand.set.connect_agency')}</h3>
            {bootstrap.delegations.map((d) => (
              <div className="well between small" key={d.id}>
                <span>{`${d.agency_name} (${humanizeToken(d.role_ceiling)})`}</span>
                {d.status === 'active' ? (
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() =>
                      runAction(async () => {
                        await manageWorkspaceAgency(workspaceId, {
                          action: 'revoke',
                          delegation_id: d.id,
                        });
                        await onRefresh();
                      })
                    }
                  >
                    {t('brand.set.revoke_agency')}
                  </button>
                ) : (
                  <StatusPill status={d.status} />
                )}
              </div>
            ))}
            <input
              className="inp"
              placeholder={t('auth.signup.agency_name')}
              value={connectAgencyName}
              onChange={(e) => setConnectAgencyName(e.target.value)}
            />
            <label className="row small">
              <input
                type="checkbox"
                checked={connectCanPay}
                onChange={(e) => setConnectCanPay(e.target.checked)}
              />
              <span>{t('agency.clients.can_pay_label')}</span>
            </label>
            <div>
              <button
                type="button"
                className="btn primary sm"
                onClick={() =>
                  runAction(async () => {
                    await manageWorkspaceAgency(workspaceId, {
                      action: 'connect',
                      agency_name: connectAgencyName,
                      can_pay: connectCanPay,
                    });
                    setConnectAgencyName('');
                    await onRefresh();
                  })
                }
              >
                {t('brand.set.connect_agency')}
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // ============================================================================
  // SETTINGS 4: WORKFLOWS, NOTIFICATIONS & PAYMENT/PAYOUT METHODS (`#/b/settings`)
  // ============================================================================
  if (cleanRoute === '/b/settings') {
    return (
      <section className="stack" style={{ maxWidth: 920 }}>
        {/* 1. Workflow & Budget Settings */}
        <div className="card raised stack">
          <h2>{t('brand.set.workflow_title')}</h2>
          <div className="grid2">
            <div className="field">
              <label htmlFor="st-bud">{`${t('brand.set.monthly_budget')} (${ws.currency})`}</label>
              <input
                id="st-bud"
                className="inp"
                type="number"
                min={150}
                value={bpBudgetEur}
                onChange={(e) => setBpBudgetEur(Math.max(150, Number(e.target.value)))}
              />
            </div>
            <div className="field">
              <label htmlFor="st-wf">{t('brand.set.approval_mode')}</label>
              <select
                id="st-wf"
                className="inp"
                value={bpWorkflow}
                onChange={(e) => setBpWorkflow(e.target.value)}
              >
                {APPROVAL_WORKFLOW_OPTIONS.map((opt) => (
                  <option value={opt.value} key={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <button
              type="button"
              className="btn primary"
              onClick={() =>
                runAction(async () => {
                  await updateBrandProfile(workspaceId, {
                    monthly_budget_minor: bpBudgetEur * 100,
                    approval_workflow: bpWorkflow,
                  });
                  onBanner(t('common.save'));
                  await onRefresh();
                })
              }
            >
              {t('common.save')}
            </button>
          </div>
        </div>

        {/* 2. Notifications Settings */}
        <div className="card raised stack sm">
          <div className="between wrap" style={{ gap: 8 }}>
            <div>
              <h2 className="h3">{t('nav.notifications')}</h2>
              <p className="small muted">
                {'Manage real-time browser push alerts for campaign applications, deliverable reviews, and milestone updates.'}
              </p>
            </div>
            <button
              type="button"
              className="btn sm"
              onClick={() => onNavigateHash('#/b/notifications')}
            >
              {t('nav.notifications')}
            </button>
          </div>
          <label className="row small" style={{ cursor: 'pointer', gap: 10 }}>
            <input
              type="checkbox"
              checked={pushOn}
              onChange={(e) => {
                const next = e.target.checked;
                setPushOn(next);
                void runAction(async () => {
                  await togglePushNotifications(next);
                  onBanner(next ? 'Browser push alerts enabled.' : 'Browser push alerts disabled.');
                });
              }}
            />
            <span>{'Enable browser push notifications for campaign & deliverable updates'}</span>
          </label>
        </div>

        {/* 3. Payment & Payout Methods (IBAN, Stripe, MasterCard) */}
        <div className="card raised stack sm">
          <div className="between wrap" style={{ gap: 8 }}>
            <div>
              <h2 className="h3">{t('v3.brand.saved_pm_title')}</h2>
              <p className="small muted">
                {'Set up a tokenized Stripe payment method (SetupIntent) required before funding Milestone 1 and publishing campaigns live.'}
              </p>
            </div>
            <div className="row wrap" style={{ gap: 6 }}>
              <button
                type="button"
                className="btn primary sm"
                disabled={!canManagePayments}
                title={!canManagePayments ? BRAND_COPY.rbacOwnerAdminPayments : undefined}
                onClick={() => setStripeSetupOpen((prev) => !prev)}
              >
                <CanopyIcon name="pay" size={14} />
                <span>{BRAND_COPY.stripeAttachCardBtn}</span>
              </button>
              <button
                type="button"
                className="btn sm"
                onClick={() => onNavigateHash('#/b/payments')}
              >
                {t('brand.sub.payments')}
              </button>
            </div>
          </div>

          {renderStripeSetupIntentForm('st')}

          {effectivePaymentMethods.length === 0 ? (
            <p className="small muted">{BRAND_COPY.pmEmpty}</p>
          ) : (
            <div className="stack sm">
              {effectivePaymentMethods.map((pm) => (
                <div className="well between wrap" key={pm.id}>
                  <div className="row wrap" style={{ gap: 8 }}>
                    <span className="tag sky">{humanizeToken(pm.method_type || pm.kind || 'card')}</span>
                    <strong className="small">
                      {pm.label || `${pm.brand || pm.provider || 'Method'} ${pm.last4 || ''}`.trim()}
                    </strong>
                    {pm.is_default && (
                      <StatusPill status="active" labelOverride={BRAND_COPY.pmDefaultBadge} />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    );
  }

  // ============================================================================
  // SETTINGS 5: BILLING, US EIN TAX STATUS, FLEXIBLE DIRECT PAYMENT & INVOICES (`#/b/billing`, correction_v4)
  // ============================================================================
  if (cleanRoute === '/b/billing') {
    const einConfigured = bpTaxMode === 'us_ein_configured' && Boolean(bpEin.trim());

    return (
      <section className="stack">
        {/* 1. US Operations Tax Notice + Billing Preferences (US EIN, Auto-Pay & Default Card/Bank) */}
        <div className="card raised stack">
          <div className="between wrap">
            <h2>{t('brand.set.billing_title')}</h2>
            <div className="row wrap" style={{ gap: 8 }}>
              <StatusPill
                status={einConfigured ? 'verified' : 'pending'}
                labelOverride={
                  einConfigured
                    ? BRAND_COPY.taxStatusConfiguredBadge
                    : BRAND_COPY.taxStatusPendingBadge
                }
              />
              <span className="tag sky">{`${humanizeToken(ws.country)} · ${ws.currency}`}</span>
            </div>
          </div>

          <div className="note info">
            <CanopyIcon name="shield" size={16} />
            <div className="stack sm" style={{ gap: 4 }}>
              <strong>{t('v4.brand.ein_notice')}</strong>
              <span className="small">{t('brand.set.billing_split_note')}</span>
            </div>
          </div>

          {/* US EIN & Direct Payment Preferences Form (saveBrandBillingPrefs) */}
          <form
            className="well stack sm"
            onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                await saveBrandBillingPrefs(workspaceId, {
                  ein_number: bpEin.trim(),
                  tax_mode: bpTaxMode,
                  default_payment_method_type: bpDefaultPmType,
                  auto_pay_enabled: bpAutoPay,
                });
                onBanner(BRAND_COPY.billingPrefsSaved);
                await onRefresh();
              });
            }}
          >
            <h3 className="h4">{BRAND_COPY.einSectionTitle}</h3>
            {!canManagePayments && (
              <div className="note">
                <CanopyIcon name="lock" size={16} />
                <span>{BRAND_COPY.rbacOwnerAdminPayments}</span>
              </div>
            )}
            <div className="grid2">
              <div className="field">
                <label htmlFor="bl-ein">{BRAND_COPY.einNumberLabel}</label>
                <input
                  id="bl-ein"
                  className="inp"
                  placeholder={BRAND_COPY.phEinNumber}
                  value={bpEin}
                  onChange={(e) => setBpEin(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="bl-tax-mode">{BRAND_COPY.taxModeLabel}</label>
                <select
                  id="bl-tax-mode"
                  className="inp"
                  value={bpTaxMode}
                  onChange={(e) =>
                    setBpTaxMode(
                      e.target.value as 'us_ein_pending' | 'us_ein_configured' | 'deferred'
                    )
                  }
                >
                  <option value="us_ein_pending">{BRAND_COPY.taxModePending}</option>
                  <option value="us_ein_configured">{BRAND_COPY.taxModeConfigured}</option>
                  <option value="deferred">{BRAND_COPY.taxModeDeferred}</option>
                </select>
              </div>
            </div>

            <div className="field">
              <label>{BRAND_COPY.defaultMethodTypeLabel}</label>
              <div className="chips">
                <button
                  type="button"
                  className={`chip ${bpDefaultPmType === 'card' ? 'on' : ''}`}
                  aria-pressed={bpDefaultPmType === 'card'}
                  onClick={() => setBpDefaultPmType('card')}
                >
                  {BRAND_COPY.methodTypeCard}
                </button>
                <button
                  type="button"
                  className={`chip ${bpDefaultPmType === 'bank_account' ? 'on' : ''}`}
                  aria-pressed={bpDefaultPmType === 'bank_account'}
                  onClick={() => setBpDefaultPmType('bank_account')}
                >
                  {BRAND_COPY.methodTypeBank}
                </button>
              </div>
            </div>

            <label className="row small" style={{ cursor: 'pointer', gap: 8 }}>
              <input
                type="checkbox"
                checked={bpAutoPay}
                onChange={(e) => setBpAutoPay(e.target.checked)}
              />
              <span>
                <strong className="block">{BRAND_COPY.autoPayLabel}</strong>
                <span className="tiny muted">{BRAND_COPY.autoPayDesc}</span>
              </span>
            </label>

            <div>
              <button
                type="submit"
                className="btn primary sm"
                disabled={!canManagePayments}
                title={!canManagePayments ? BRAND_COPY.rbacOwnerAdminPayments : undefined}
              >
                <CanopyIcon name="check" size={14} />
                <span>{BRAND_COPY.saveBillingPrefsBtn}</span>
              </button>
            </div>
          </form>

          {/* Legal Entity & Billing Address */}
          <div className="grid2">
            <div className="field">
              <label htmlFor="bl-ent">{t('brand.set.entity_label')}</label>
              <input
                id="bl-ent"
                className="inp"
                value={bpEntity}
                onChange={(e) => setBpEntity(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="bl-addr">{BRAND_COPY.billingAddressLabel}</label>
              <input
                id="bl-addr"
                className="inp"
                value={bpBillingAddr}
                onChange={(e) => setBpBillingAddr(e.target.value)}
              />
            </div>
          </div>
          <div>
            <button
              type="button"
              className="btn sm"
              onClick={() =>
                runAction(async () => {
                  await updateBrandProfile(workspaceId, {
                    legal_entity_name: bpEntity,
                    billing_address: bpBillingAddr,
                  });
                  onBanner(t('common.save'));
                  await onRefresh();
                })
              }
            >
              {t('common.save')}
            </button>
          </div>
        </div>

        {/* 2. Optional Bank Account (IBAN) Checksum Verification */}
        <section className="card raised stack sm">
          <div className="between">
            <h2 className="h3">{BRAND_COPY.ibanSectionTitle}</h2>
            {(ibanResult?.masked_iban || bp.iban_masked) && (
              <span className="tag sky">
                {`${BRAND_COPY.ibanSavedPrefix} ${ibanResult?.masked_iban ?? bp.iban_masked}`}
              </span>
            )}
          </div>
          <div className="row wrap" style={{ alignItems: 'end' }}>
            <div className="field" style={{ flex: 1, minWidth: 260 }}>
              <label htmlFor="bl-iban">{BRAND_COPY.ibanInputLabel}</label>
              <input
                id="bl-iban"
                className="inp"
                placeholder={BRAND_COPY.phIban}
                value={ibanInput}
                onChange={(e) => setIbanInput(e.target.value)}
              />
            </div>
            <button
              type="button"
              className="btn primary sm"
              disabled={!ibanInput.trim()}
              onClick={() =>
                runAction(async () => {
                  const res = await validateIban(ibanInput.trim(), workspaceId);
                  setIbanResult(res);
                  if (res.valid) {
                    setIbanInput('');
                    onBanner(`${BRAND_COPY.ibanValidMsg} (${res.masked_iban})`);
                    await onRefresh();
                  } else {
                    onError(BRAND_COPY.ibanInvalidMsg);
                  }
                })
              }
            >
              <CanopyIcon name="shield" size={14} />
              <span>{t('v3.brand.validate_iban')}</span>
            </button>
          </div>
          {ibanResult && (
            <div className={`note ${ibanResult.valid ? 'info' : 'bad'}`}>
              <span>
                {ibanResult.valid
                  ? `${BRAND_COPY.ibanValidMsg} ${ibanResult.masked_iban} (${ibanResult.country_code})`
                  : BRAND_COPY.ibanInvalidMsg}
              </span>
            </div>
          )}
        </section>

        {/* 3. Split Invoices Table (US EIN deferred tax note) */}
        <section className="card raised stack sm">
          <h2 className="h3">{t('brand.payments.history')}</h2>
          {bootstrap.invoices.length === 0 ? (
            <EmptyState
              title={t('brand.set.billing_title')}
              body={t('agency.billing.empty')}
            />
          ) : (
            <div className="tbl-wrap flat">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>{'ID'}</th>
                    <th>{t('creator.wallet.col_item')}</th>
                    <th>{t('creator.wallet.col_date')}</th>
                    <th className="r">{BRAND_COPY.colSubtotal}</th>
                    <th className="r">{BRAND_COPY.colTax}</th>
                    <th className="r">{BRAND_COPY.colTotal}</th>
                    <th>{t('shipping.col_status')}</th>
                  </tr>
                </thead>
                <tbody>
                  {bootstrap.invoices.map((iv) => (
                    <tr key={iv.id}>
                      <td className="num">{iv.invoice_number}</td>
                      <td>
                        <div>{iv.items_summary}</div>
                        {iv.issuer_label && <span className="tiny muted">{iv.issuer_label}</span>}
                      </td>
                      <td>{formatFriendlyDate(iv.issued_at, 'detail')}</td>
                      <td className="num r">{formatMoneyMinor(iv.subtotal_minor, iv.currency)}</td>
                      <td className="num r">
                        {iv.tax_minor > 0
                          ? formatMoneyMinor(iv.tax_minor, iv.currency)
                          : BRAND_COPY.taxDeferredCell}
                      </td>
                      <td className="num r">{formatMoneyMinor(iv.total_minor, iv.currency)}</td>
                      <td>
                        <StatusPill status={iv.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </section>
    );
  }

  // ============================================================================
  // BUDGET & PAYMENTS (`#/b/payments`): US EIN Note, Flexible Card/Bank Direct Payment & Set Default (correction_v4)
  // ============================================================================
  if (cleanRoute === '/b/payments') {
    const einConfigured = bpTaxMode === 'us_ein_configured' && Boolean(bpEin.trim());

    return (
      <section className="stack">
        <div className="page-head">
          <div>
            <h1>{t('brand.dash.budget_payments')}</h1>
            <p>{BRAND_COPY.paymentsSub}</p>
          </div>
          <div className="row wrap">
            <button
              type="button"
              className="btn sm"
              onClick={() => onNavigateHash('#/b/goals')}
            >
              {BRAND_COPY.editMonthlyBudget}
            </button>
            <button
              type="button"
              className="btn sm"
              onClick={() => onNavigateHash('#/b/billing')}
            >
              {t('brand.sub.billing')}
            </button>
          </div>
        </div>

        {/* US Operations Tax / EIN Deferred Notice */}
        <div className="note info">
          <CanopyIcon name="shield" size={16} />
          <div className="stack sm" style={{ gap: 2 }}>
            <strong>{t('v4.brand.ein_notice')}</strong>
            <span className="small">{t('brand.set.billing_split_note')}</span>
          </div>
        </div>

        {/* 4 cool-blue KPI cards */}
        <div className="grid4">
          <KpiCard
            tone="blue"
            label={BRAND_COPY.kpiMonthlyBudget}
            value={formatMoneyMinor(bset.monthly_budget_minor, ws.currency)}
          />
          <KpiCard
            tone="blue"
            label={BRAND_COPY.kpiAllocated}
            value={formatMoneyMinor(ws.monthly_committed_minor, ws.currency)}
            detail={`${budgetPct}%`}
          />
          <KpiCard
            tone="blue"
            label={t('brand.dash.kpi_funding_held')}
            value={formatMoneyMinor(fundingTotals.held, ws.currency)}
          />
          <KpiCard
            tone="blue"
            label={BRAND_COPY.kpiPaidOut}
            value={formatMoneyMinor(fundingTotals.paid, ws.currency)}
          />
        </div>

        {/* Direct Payment & US EIN Preferences Card (Card OR Bank Account + Auto-Pay) */}
        <form
          className="card raised stack sm"
          onSubmit={(e) => {
            e.preventDefault();
            runAction(async () => {
              await saveBrandBillingPrefs(workspaceId, {
                ein_number: bpEin.trim(),
                tax_mode: bpTaxMode,
                default_payment_method_type: bpDefaultPmType,
                auto_pay_enabled: bpAutoPay,
              });
              onBanner(BRAND_COPY.billingPrefsSaved);
              await onRefresh();
            });
          }}
        >
          <div className="between wrap">
            <div>
              <h2 className="h3">{t('brand.set.payments_title')}</h2>
              <p className="small muted">{t('brand.set.payments_body')}</p>
            </div>
            <StatusPill
              status={einConfigured ? 'verified' : 'pending'}
              labelOverride={
                einConfigured
                  ? BRAND_COPY.taxStatusConfiguredBadge
                  : BRAND_COPY.taxStatusPendingBadge
              }
            />
          </div>
          <div className="grid3" style={{ alignItems: 'end' }}>
            <div className="field">
              <label>{BRAND_COPY.defaultMethodTypeLabel}</label>
              <div className="chips">
                <button
                  type="button"
                  className={`chip ${bpDefaultPmType === 'card' ? 'on' : ''}`}
                  aria-pressed={bpDefaultPmType === 'card'}
                  onClick={() => setBpDefaultPmType('card')}
                >
                  {BRAND_COPY.methodTypeCard}
                </button>
                <button
                  type="button"
                  className={`chip ${bpDefaultPmType === 'bank_account' ? 'on' : ''}`}
                  aria-pressed={bpDefaultPmType === 'bank_account'}
                  onClick={() => setBpDefaultPmType('bank_account')}
                >
                  {BRAND_COPY.methodTypeBank}
                </button>
              </div>
            </div>
            <div className="field">
              <label htmlFor="pm-ein">{BRAND_COPY.einNumberLabel}</label>
              <input
                id="pm-ein"
                className="inp"
                placeholder={BRAND_COPY.phEinNumber}
                value={bpEin}
                onChange={(e) => setBpEin(e.target.value)}
              />
            </div>
            <label className="row small" style={{ cursor: 'pointer', gap: 8, paddingBottom: 8 }}>
              <input
                type="checkbox"
                checked={bpAutoPay}
                onChange={(e) => setBpAutoPay(e.target.checked)}
              />
              <span>{BRAND_COPY.autoPayLabel}</span>
            </label>
          </div>
          <div>
            <button
              type="submit"
              className="btn primary sm"
              disabled={!canManagePayments}
              title={!canManagePayments ? BRAND_COPY.rbacOwnerAdminPayments : undefined}
            >
              {BRAND_COPY.saveBillingPrefsBtn}
            </button>
          </div>
        </form>

        {/* Interactive Clickable Saved Payment Methods Card (Card & Bank Account + Set as Default) */}
        <section className="card raised stack sm">
          <div className="between wrap" style={{ gap: 8 }}>
            <div>
              <h2 className="h3">{t('v3.brand.saved_pm_title')}</h2>
              <p className="small muted">{t('brand.set.payments_body')}</p>
            </div>
            <div className="row wrap" style={{ gap: 6 }}>
              <button
                type="button"
                className="btn primary sm"
                disabled={!canManagePayments}
                title={!canManagePayments ? BRAND_COPY.rbacOwnerAdminPayments : undefined}
                onClick={() => setStripeSetupOpen((prev) => !prev)}
              >
                <CanopyIcon name="pay" size={14} />
                <span>{BRAND_COPY.stripeAttachCardBtn}</span>
              </button>
            </div>
          </div>

          {!canManagePayments && (
            <div className="note">
              <CanopyIcon name="lock" size={16} />
              <span>{BRAND_COPY.rbacOwnerAdminPayments}</span>
            </div>
          )}

          {renderStripeSetupIntentForm('pay')}

          {effectivePaymentMethods.length === 0 ? (
            <p className="small muted">{BRAND_COPY.pmEmpty}</p>
          ) : (
            <div className="stack sm">
              {effectivePaymentMethods.map((pm) => (
                <div className="well between wrap" key={pm.id}>
                  <div className="row wrap" style={{ gap: 8 }}>
                    <span className="tag sky">
                      {humanizeToken(pm.method_type || pm.kind || 'card')}
                    </span>
                    <strong className="small">
                      {pm.label || `${pm.brand || pm.provider || 'Method'} ${pm.last4 || ''}`.trim()}
                    </strong>
                    {pm.exp && <span className="tiny muted">{pm.exp}</span>}
                    {pm.is_default && (
                      <StatusPill
                        status="active"
                        labelOverride={BRAND_COPY.pmDefaultBadge}
                      />
                    )}
                  </div>
                  <div className="row wrap" style={{ gap: 6 }}>
                    {!pm.is_default && (
                      <button
                        type="button"
                        className="btn primary sm"
                        disabled={!canManagePayments}
                        title={!canManagePayments ? BRAND_COPY.rbacOwnerAdminPayments : undefined}
                        onClick={() =>
                          runAction(async () => {
                            await setDefaultWorkspacePaymentMethod(workspaceId, pm.id);
                            onBanner(BRAND_COPY.pmDefaultUpdated);
                            await onRefresh();
                          })
                        }
                      >
                        {BRAND_COPY.pmSetDefaultBtn}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn bad sm"
                      disabled={!canManagePayments}
                      title={!canManagePayments ? BRAND_COPY.rbacOwnerAdminPayments : undefined}
                      onClick={() =>
                        runAction(async () => {
                          await deleteWorkspacePaymentMethod(workspaceId, pm.id);
                          onBanner(BRAND_COPY.pmRemoved);
                          await onRefresh();
                        })
                      }
                    >
                      {BRAND_COPY.removeLabel}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* FundingExplainer */}
        <section className="card raised stack">
          <h2 className="h3">{t('brand.payments.how_funding_works')}</h2>
          <p className="small ink2">{t('wizard.step5.funding_hint')}</p>
          <FundingExplainer totalMinor={30000} currency={ws.currency} />
        </section>

        {/* Per-campaign PaymentMilestonesBlock cards */}
        <section className="stack">
          <h2 className="h3">{t('brand.payments.campaign_alloc')}</h2>
          {bootstrap.jobs.length > 0 ? (
            bootstrap.jobs.map((j) => (
              <section className="card raised stack" key={j.job_id}>
                <div className="between">
                  <div className="row">
                    <BrandLogoSquare name={ws.name} size={34} />
                    <div>
                      <button
                        type="button"
                        className="linkish strong"
                        style={{ textDecoration: 'none' }}
                        onClick={() =>
                          onNavigateHash(
                            j.campaign_id ? `#/b/c/${j.campaign_id}/payments` : '#/b/campaigns'
                          )
                        }
                      >
                        {j.campaign_title}
                      </button>
                      <div className="tiny muted">{j.creator_name}</div>
                    </div>
                  </div>
                  <StatusPill status={j.status} />
                </div>

                <PaymentMilestonesBlock
                  budgetMinor={j.budget_minor}
                  usageRightsMinor={j.usage_rights_fee_minor}
                  usageRightsMode={j.usage_rights_mode}
                  currency={j.currency}
                  m1Funded={j.m1_funded}
                  m2Funded={j.m2_funded}
                  m3Funded={j.m3_funded}
                  jobStatus={j.status === 'paid' ? 'paid_out' : j.status}
                  role="brand"
                />

                <div className="row wrap">
                  {!j.m2_funded && !isJobPaidOut(j.status) && (
                    <button
                      type="button"
                      className="btn primary sm"
                      onClick={() =>
                        runAction(async () => {
                          await fundJobM2(workspaceId, j.job_id);
                          onBanner(t('brand.apps.m2_funded_notice'));
                          await onRefresh();
                        })
                      }
                    >
                      {t('brand.apps.fund_m2_btn')}
                    </button>
                  )}
                  {j.status === 'submitted_for_review' && (
                    <button
                      type="button"
                      className="btn good sm"
                      onClick={() => onNavigateHash(`#/b/review/${j.job_id}`)}
                    >
                      {t('brand.camps.review_cut')}
                    </button>
                  )}
                </div>
              </section>
            ))
          ) : activeCampaigns.length > 0 ? (
            <div className="grid2">
              {activeCampaigns.map((c) => {
                const rf = resolveCampaignFunding(c, []);
                return (
                  <div className="card raised stack sm" key={c.id}>
                    <div className="between">
                      <strong>{c.title}</strong>
                      <StatusPill status={c.status} />
                    </div>
                    <FundingBar
                      budgetMinor={rf.totalBudgetMinor}
                      currency={c.currency}
                      m1State={rf.states[0]}
                      m2State={rf.states[1]}
                      m3State={rf.states[2]}
                      hideStepFractions
                    />
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="card">
              <p className="small muted">{BRAND_COPY.noFundingJobsYet}</p>
            </div>
          )}
        </section>

        {/* Split-invoice / payment history table */}
        <section className="card raised stack sm">
          <h2 className="h3">{t('brand.payments.history')}</h2>
          <div className="note info">
            <CanopyIcon name="shield" size={16} />
            <span>{t('brand.set.billing_split_note')}</span>
          </div>
          {bootstrap.invoices.length === 0 ? (
            <p className="small muted">{t('agency.billing.empty')}</p>
          ) : (
            <div className="tbl-wrap flat">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>{'ID'}</th>
                    <th>{t('creator.wallet.col_item')}</th>
                    <th>{t('creator.wallet.col_date')}</th>
                    <th className="r">{t('creator.wallet.col_gross')}</th>
                    <th>{t('shipping.col_status')}</th>
                  </tr>
                </thead>
                <tbody>
                  {bootstrap.invoices.map((iv) => (
                    <tr key={iv.id}>
                      <td className="num">{iv.invoice_number}</td>
                      <td>
                        <div>{iv.items_summary}</div>
                        {iv.issuer_label && <span className="tiny muted">{iv.issuer_label}</span>}
                      </td>
                      <td>{formatFriendlyDate(iv.issued_at, 'detail')}</td>
                      <td className="num r">{formatMoneyMinor(iv.total_minor, iv.currency)}</td>
                      <td>
                        <StatusPill status={iv.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </section>
    );
  }

  // Blocker B6: Never fall through to unrelated "Published assets and performance"!
  return (
    <AccessDeniedView
      title={t('access.denied.title')}
      description={t('access.denied.desc')}
      homeLabel={t('access.denied.home')}
      onGoHome={() => onNavigateHash('#/b/dash')}
    />
  );
}
